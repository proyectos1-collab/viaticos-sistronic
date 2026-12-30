// Pruebas de la app en un navegador contra el emulador de Firebase. Correr: npm run app
// Revisa los cálculos que no pueden fallar (estado de cada gasto, saldos, totales del Excel FO-AD-03),
// la carga de viajes de los últimos 2 meses, la copia de seguridad y la recuperación, y que la legalización lleve la hora del servidor.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import QRCode from 'qrcode';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co';
const ahora = Date.now(), viejo = ahora - 200 * 864e5, hoyISO = new Date().toISOString().slice(0, 10);
const rec = (k, mod, d, viaje) => ({ k, t: k.split(':')[0], mod, viaje, corte: '', j: JSON.stringify({ mod, d, f: {} }) });
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  await setDoc(doc(d, 'usuarios', ANA), { email: ANA, nombre: 'Ana Prueba', viajes: [] });
  for (const [id, cli, mod, est, ini] of [['vA', 'Abierto', ahora, null, hoyISO], ['vB', 'Viejo aprobado', viejo, 'aprobado', '2025-01-10'], ['vC', 'Reciente aprobado', ahora - 10 * 864e5, 'aprobado', hoyISO]]) {
    await setDoc(doc(d, 'datos', ANA, 'recs', 'v%3A' + id), rec('v:' + id, mod, { id, cliente: cli, cot: '1-' + id, inicio: ini, fin: ini, trabajador: 'Ana Prueba', ...(est ? { revision: { estado: est } } : {}), anticipos: [] }, id));
    for (let i = 0; i < 3; i++) await setDoc(doc(d, 'datos', ANA, 'recs', `g%3A${id}${i}`), rec('g:' + id + i, mod, { id: id + i, _viaje: id, fecha: ini, concepto: 'ALIMENTACION', valor: 10000 * (i + 1), pagadoPor: 'Empleado' }, id));
  }
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8780);
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort()); // sin Google de verdad: Drive y Gmail no se prueban aquí
await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, ADM);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8780/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
t('la app abre y se conecta a la base central', await p.evaluate(() => fbListo()));

console.log('Cálculos');
const C = await p.evaluate(async () => {
  const gs = [{ id: 'a', valor: 50000, pagadoPor: 'Empleado', factura: 'FE-1', soporte: 'Sí', concepto: 'ALIMENTACION', fecha: '2026-11-02' }, { id: 'b', valor: 30000, pagadoPor: 'Empleado', soporte: 'No', concepto: 'TRANSPORTE', fecha: '2026-11-02' },
    { id: 'c', valor: 200000, pagadoPor: 'Sistronic', soporte: 'Sí', concepto: 'HOSPEDAJE', fecha: '2026-11-03' }, { id: 'd', valor: 8000, pagadoPor: 'Empleado', soporte: 'Excepción', concepto: 'TRANSPORTE', fecha: '2026-11-03' }];
  const v = { id: 'calc', cliente: 'Prueba', cot: '9-9', trabajador: 'Ana', ciudad: 'Cali', inicio: '2026-11-02', fin: '2026-11-03', anticipo: 100000, anticipos: [], gastos: gs };
  const I = indicadores(v), est = gs.map(estado);
  let xl = null; try { const { blob } = await exportarExcel(true, v); const X = await cargarXLSX(), wb = X.read(new Uint8Array(await blob.arrayBuffer()), { type: 'array' }); const nums = []; for (const n of wb.SheetNames) for (const [k, c] of Object.entries(wb.Sheets[n])) if (k[0] !== '!' && typeof c.v === 'number') nums.push([n, c.v]); xl = { hojas: wb.SheetNames, tiene88: nums.some(([, x]) => x === 88000), tiene12: nums.some(([, x]) => x === 12000) }; } catch (e) { xl = { error: e.message }; }
  return { I, est, xl };
});
t('estado de cada gasto (legalizado, pendiente, Sistronic, excepción)', JSON.stringify(C.est) === JSON.stringify(['LEGALIZADO', 'PENDIENTE', 'PAGADO POR SISTRONIC', 'NO REQUIERE SOPORTE']), JSON.stringify(C.est));
t('gastado por el empleado = 88.000', C.I.gastado === 88000, C.I.gastado);
t('saldo del anticipo = 12.000', C.I.saldo === 12000, C.I.saldo);
t('pagado por Sistronic = 200.000', C.I.sistronic === 200000, C.I.sistronic);
t('pendiente de soporte = 30.000', C.I.pendiente === 30000, C.I.pendiente);
t('el Excel FO-AD-03 se genera con sus hojas', C.xl && Array.isArray(C.xl.hojas) && C.xl.hojas.length >= 3, JSON.stringify(C.xl));
t('el Excel trae el total del empleado (88.000) y el saldo (12.000)', C.xl && C.xl.tiene88 && C.xl.tiene12, JSON.stringify(C.xl));

console.log('Reportes: últimos 2 meses');
await p.evaluate(() => { try { cerrarSheet(); } catch {} ponerModoAdmin(true); ADM.vista = 'rep'; cursoIniciar(); render(); });
await p.waitForFunction(() => cursoTodos().length >= 2, null, { timeout: 15000 }).catch(() => {});
const r1 = await p.evaluate(() => cursoTodos().map(x => x.v.cliente).sort().join(','));
t('sin historial: solo el abierto y el aprobado reciente', r1 === 'Abierto,Reciente aprobado', r1);
await p.evaluate(() => cursoCargarHistorial()); await p.waitForFunction(() => cursoTodos().some(x => x.v.cliente === 'Viejo aprobado' && x.v.gastos.length === 3), null, { timeout: 15000 }).catch(() => {});
t('con historial: también el viejo, con sus 3 gastos', await p.evaluate(() => cursoTodos().some(x => x.v.cliente === 'Viejo aprobado' && x.v.gastos.length === 3)));

console.log('Copia de seguridad y recuperación');
const cop = await p.evaluate(async () => { const C = await copiaLeerBase(() => {}); COPIA.datos = C; return { per: Object.keys(C.datos).length, n: Object.keys(C.datos['ana@sistronic.com.co'] || {}).length }; });
t('la copia lee los viajes y gastos de todos', cop.n === 12, JSON.stringify(cop));
await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); for (const k of ['v:vB', 'g:vB0', 'g:vB1', 'g:vB2']) await setDoc(doc(d, 'datos', ANA, 'recs', encodeURIComponent(k)), { k, t: k[0], mod: Date.now(), viaje: 'vB', corte: '', j: JSON.stringify({ mod: Date.now(), x: 1 }) }); });
await p.evaluate(async () => { await copiaComparar('ana@sistronic.com.co'); });
t('la comparación marca el viaje borrado', await p.evaluate(() => COPIA.comp.some(v => v.borrado && COPIA.marcar[v.id])));
await p.evaluate(async () => { await copiaRecuperar(); });
t('el viaje borrado se recupera con sus gastos', await p.evaluate(() => COPIA.estado === 'ok' && COPIA.comp.every(v => !v.borrado && !v.faltan)), await p.evaluate(() => COPIA.msg));

console.log('Legalización');
const leg = await p.evaluate(async () => { await fsPublicarLeg({ viajeId: 'vZ', corteId: '', clase: 'viaje', enviado: new Date().toISOString(), envios: 1, trabajador: 'x' }, 'vZ:viaje', ''); const d = await FBX.M.getDocFromServer(FBX.M.doc(FBX.db, 'legalizaciones', correoActual() + '__vZ:viaje')); return d.exists() && !!d.data().enviadoSrv; });
t('se envía con la hora del servidor', leg);
console.log('Facturas repetidas y resumen por OS');
await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'facturas', 'N_900123456_FE77'), { email: ANA, nombre: 'Ana Prueba', estado: 'asignada', gid: 'otro', viaje: 'COT 1-vA', valor: 45000 }); });
const fd = await p.evaluate(async () => { const g = { id: 'nuevo1', valor: 45000, nit: '900123456', factura: 'FE-77', pagadoPor: 'Empleado' }; const o = await facOtra(g); const g2 = { id: 'nuevo2', valor: 1, nit: '900123456', factura: 'FE-78' }; return { o, libre: await facOtra(g2) }; });
t('avisa que otra persona ya registró la factura', fd.o && fd.o.email === ANA, JSON.stringify(fd));
t('una factura nueva no da aviso', fd.libre === null);
const os = await p.evaluate(async () => { const v = { id: 'vOS', cliente: 'Abbott', cot: '5-1', os: 'OS 3201', inicio: '2026-11-01', fin: '2026-11-02', anticipo: 0, anticipos: [], gastos: [{ id: 'o1', fecha: '2026-11-01', concepto: 'ALIMENTACION', valor: 20000, pagadoPor: 'Empleado', soporte: 'Sí' }, { id: 'o2', fecha: '2026-11-02', concepto: 'HOSPEDAJE', valor: 150000, pagadoPor: 'Sistronic', soporte: 'Sí' }] };
  S.viajes.push(v); try { localStorage.removeItem('os:pub:' + correoActual()); } catch {} await osPublicar(); S.viajes = S.viajes.filter(x => x.id !== 'vOS');
  const d = await FBX.M.getDocFromServer(FBX.M.doc(FBX.db, 'os', '3201', 'personas', correoActual())); return d.exists() ? d.data() : null; });
t('publica el resumen de la OS 3201 (total, empleado, Sistronic)', os && os.total === 170000 && os.emp === 20000 && os.sis === 150000 && os.gastos.length === 2, JSON.stringify(os && { total: os.total, emp: os.emp, sis: os.sis }));
console.log('v107: QR, moneda extranjera y kilometraje');
const CUFE = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
const QRTXT = `NumFac: FEV1234\nFecFac: 2026-11-20\nHorFac: 14:32:10-05:00\nNitFac: 890100577\nDocAdq: 890321256\nValFac: 100000.00\nValIva: 19000.00\nValOtroIm: 0.00\nValTolFac: 119000.00\nCUFE: ${CUFE}\nQRCode: https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=${CUFE}`;
const qrPng = await QRCode.toDataURL(QRTXT, { margin: 4, scale: 6 });
const Q = await p.evaluate(async ([txt, png, cufe]) => {
  const a = leerQRDian(txt), u = leerQRDian('https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=' + cufe), basura = leerQRDian('hola mundo');
  const leido = await qrDecodificar(png);
  return { a, u, basura, leido, n: [qrNum('1.190.000,00'), qrNum('119000.00'), qrNum('1,190.50'), numDec('4.020,35'), numDec('4020.35'), numDec('120,5'), numDec('4.020')] };
}, [QRTXT, qrPng, CUFE]);
t('lee los datos del QR DIAN (factura, fecha, NIT, total, CUFE)', Q.a && Q.a.factura === 'FEV1234' && Q.a.fecha === '2026-11-20' && Q.a.nit === '890100577' && Q.a.valor === 119000 && Q.a.subtotal === 100000 && Q.a.iva === 19000 && Q.a.cufe === CUFE && Q.a.hora === '14:32', JSON.stringify(Q.a));
t('un QR que solo trae el enlace de la DIAN da el CUFE', Q.u && Q.u.cufe === CUFE && Q.u.valor === '', JSON.stringify(Q.u));
t('un QR que no es de factura no se usa', Q.basura === null);
t('encuentra y decodifica el QR en una imagen', Q.leido === QRTXT, String(Q.leido).slice(0, 60));
t('lee números con puntos y comas', JSON.stringify(Q.n) === JSON.stringify([1190000, 119000, 1191, 4020.35, 4020.35, 120.5, 4020]), JSON.stringify(Q.n));
await p.evaluate(() => { ponerModoAdmin(false); tab = 'gastos'; CENTRAL = { ...central(), tarifaKm: 1200 }; S.viajes.push({ id: 'v107', cliente: 'Prueba 107', cot: '7-7', inicio: '2026-11-18', fin: '2026-11-22', anticipo: 0, anticipos: [], gastos: [] }); S.activo = 'v107'; render(); abrirGasto(); });
const F = await p.evaluate(async ([png]) => {
  const out = {};
  aplicarQR(await qrDecodificar(png)); pintarGasto();
  out.qr = { valor: editando.valor, factura: editando.factura, nit: editando.nit, cufe: editando.cufe, nota: !!document.querySelector('#g-form .note.ok') && document.querySelector('#g-form').textContent.includes('Leído del código QR') };
  await guardarGasto(); const g1 = viaje().gastos.find(g => g.factura === 'FEV1234'); out.qrGuardado = g1 && g1.valor === 119000 && !('_qr' in g1);
  abrirGasto(); document.querySelector('[data-seg="moneda"] [data-val="EUR"]').click(); await new Promise(r => setTimeout(r, 50));
  const vm = document.querySelector('#g-vmon'), tr = document.querySelector('#g-trm');
  vm.value = '120,50'; vm.dispatchEvent(new Event('input', { bubbles: true })); tr.value = '4.500'; tr.dispatchEvent(new Event('input', { bubbles: true }));
  out.monVivo = document.querySelector('#g-valor').value; out.monNota = document.querySelector('#g-trmnota').textContent;
  document.querySelector('#g-fecha').value = '2026-11-19';
  await guardarGasto(); const g2 = viaje().gastos.find(g => g.moneda === 'EUR'); out.mon = g2 && { valor: g2.valor, valorMon: g2.valorMon, trm: g2.trm, txt: txtExtraGasto(g2) };
  abrirGasto(); editando.concepto = 'Transporte'; pintarGasto(); out.kmOpcion = [...document.querySelectorAll('#g-sub option')].some(o => o.textContent === KM_SUB);
  const s = document.querySelector('#g-sub'); s.value = KM_SUB; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 50));
  const km = document.querySelector('#g-km'); km.value = '85'; km.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#g-recorrido').value = 'Cali – Buga';
  out.kmVivo = document.querySelector('#g-valor').value; out.kmSoloLectura = document.querySelector('#g-valor').readOnly;
  await guardarGasto(); const g3 = viaje().gastos.find(g => g.km); out.km = g3 && { valor: g3.valor, tarifaKm: g3.tarifaKm, soporte: g3.soporte, prov: g3.proveedor, txt: txtExtraGasto(g3) };
  CENTRAL = { ...central(), tarifaKm: 1500 }; abrirGasto(g3.id); out.kmTarifaFija = editando.tarifaKm === 1200 && document.querySelector('#g-kmnota').textContent.includes('102.000'); cerrarSheet();
  try { const { blob } = await exportarExcel(true, viaje()); const X = await cargarXLSX(), wb = X.read(new Uint8Array(await blob.arrayBuffer()), { type: 'array' }); const txt = []; for (const n of wb.SheetNames) for (const [k, c] of Object.entries(wb.Sheets[n])) if (k[0] !== '!' && typeof c.v === 'string') txt.push(c.v); out.xl = { eur: txt.some(x => x.includes('120,5 EUR × tasa 4.500')), km: txt.some(x => x.includes('Kilometraje: 85 km')) }; } catch (e) { out.xl = { error: e.message }; }
  S.viajes = S.viajes.filter(v => v.id !== 'v107');
  return out;
}, [qrPng]);
t('el QR llena valor, N° de factura, NIT y CUFE en el formulario', F.qr.valor === 119000 && F.qr.factura === 'FEV1234' && F.qr.nit === '890100577' && F.qr.cufe === CUFE && F.qr.nota, JSON.stringify(F.qr));
t('el gasto leído del QR se guarda con su valor', F.qrGuardado);
t('moneda extranjera: 120,50 EUR × 4.500 = 542.250 mientras escribe', F.monVivo === '542.250', F.monVivo + ' | ' + F.monNota);
t('moneda extranjera: se guarda el valor en pesos, el original y la tasa', F.mon && F.mon.valor === 542250 && F.mon.valorMon === 120.5 && F.mon.trm === 4500, JSON.stringify(F.mon));
t('con tarifa, Transporte ofrece el subconcepto de kilometraje', F.kmOpcion);
t('kilometraje: 85 km × 1.200 = 102.000, valor no editable', F.kmVivo === '102.000' && F.kmSoloLectura, F.kmVivo);
t('kilometraje: se guarda con su tarifa, sin foto queda como Excepción', F.km && F.km.valor === 102000 && F.km.tarifaKm === 1200 && F.km.soporte === 'Excepción' && F.km.prov === 'Vehículo propio', JSON.stringify(F.km));
t('si el administrador cambia la tarifa, el gasto conserva la suya', F.kmTarifaFija);
t('el Excel FO-AD-03 muestra el valor original con la tasa y los km', F.xl && F.xl.eur && F.xl.km, JSON.stringify(F.xl));
console.log('v109: eliminar del historial');
const legD = { email: ANA, fichaId: 'vD:viaje', driveId: 'drvD', viajeId: 'vD', corteId: '', clase: 'viaje', estado: 'aprobado', enviado: new Date().toISOString(), enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: 'administracion@sistronic.com.co', decididoEn: new Date().toISOString(), firmado: '', aprob: null, nombre: 'Ana Prueba', d: JSON.stringify({ viajeId: 'vD', tipoLeg: 'Legalización', trabajador: 'Ana Prueba', email: ANA, cliente: 'Borrar', cot: '4-4', total: 30000, saldo: 0 }) };
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  await setDoc(doc(d, 'datos', ANA, 'recs', 'v%3AvD'), rec('v:vD', ahora, { id: 'vD', cliente: 'Borrar', cot: '4-4', inicio: hoyISO, fin: hoyISO, trabajador: 'Ana Prueba', revision: { estado: 'aprobado' }, anticipos: [] }, 'vD'));
  for (let i = 0; i < 2; i++) await setDoc(doc(d, 'datos', ANA, 'recs', `g%3AvD${i}`), rec('g:vD' + i, ahora, { id: 'vD' + i, _viaje: 'vD', fecha: hoyISO, concepto: 'ALIMENTACION', valor: 15000, pagadoPor: 'Empleado', nit: '900555111', factura: 'FX-' + i }, 'vD'));
  await setDoc(doc(d, 'legalizaciones', ANA + '__vD:viaje'), legD);
  await setDoc(doc(d, 'facturas', 'N_900555111_FX0'), { email: ANA, nombre: 'Ana Prueba', estado: 'asignada', gid: 'vD0', valor: 15000 });
});
await p.waitForFunction(() => ADM.fichas.some(f => f.fs === 'ana@sistronic.com.co__vD:viaje'), null, { timeout: 15000 }).catch(() => {});
const H = await p.evaluate(async () => {
  const out = {}; GW.valido = () => true; GW.subir = async (bytes, nombre) => { (out.subidos = out.subidos || []).push(nombre); return {}; }; window.guardarCentral = async () => {};
  const f = ADM.fichas.find(x => x.fs === 'ana@sistronic.com.co__vD:viaje'); if (!f) return { sinFicha: true };
  ADM.abierta = f.id; ponerModoAdmin(true); ADM.vista = 'leg'; render(); out.boton = !!document.querySelector('[data-act="hist-uno"]');
  await histPreparar([histLegItem(f)], true, 'leg:' + f.id);
  out.plan = { legs: HIST.plan.legs.size, borrar: HIST.plan.borrar.length, gastos: HIST.plan.gastos.length, viajes: HIST.plan.nViajes };
  out.conf = !!document.querySelector('#hist-ok-btn[disabled]') && document.querySelector('#hist-conf').textContent.includes('Se elimina');
  await histEjecutar(); out.sinTexto = HIST.estado === 'confirmar';
  HIST.txt = 'ELIMINAR'; await histEjecutar(); out.sinMotivo = HIST.estado === 'confirmar'; HIST.mot = 'Registro de prueba'; await histEjecutar(); out.estado = HIST.estado; out.msg = HIST.hecho || HIST.msg;
  const M = FBX.M, db = FBX.db, e = 'ana@sistronic.com.co';
  out.legExiste = (await M.getDocFromServer(M.doc(db, 'legalizaciones', e + '__vD:viaje'))).exists();
  out.borrados = []; for (const k of ['v%3AvD', 'g%3AvD0', 'g%3AvD1']) { const d = await M.getDocFromServer(M.doc(db, 'datos', e, 'recs', k)); out.borrados.push(!!JSON.parse(d.data().j).x); }
  out.factura = (await M.getDocFromServer(M.doc(db, 'facturas', 'N_900555111_FX0'))).data().estado;
  out.enLista = ADM.fichas.some(x => x.fs === e + '__vD:viaje');
  ponerModoAdmin(false); return out;
});
t('el administrador ve el botón Eliminar del historial', H.boton, JSON.stringify(H));
t('revisa qué se borra: 1 legalización, el viaje y sus 2 gastos', H.plan && H.plan.legs === 1 && H.plan.borrar === 3 && H.plan.gastos === 2 && H.plan.viajes === 1, JSON.stringify(H.plan));
t('pide escribir ELIMINAR (botón gris hasta escribirla)', H.conf && H.sinTexto);
t('2.04: y el motivo', H.sinMotivo);
t('guarda la copia en Drive antes de borrar', H.subidos && H.subidos.some(n => /antes-de-eliminar\.zip$/.test(n)), JSON.stringify(H.subidos));
t('elimina la legalización y queda fuera de la lista', H.estado === 'hecho' && !H.legExiste && !H.enLista, H.msg);
t('el viaje y sus gastos quedan borrados para la persona', H.borrados && H.borrados.every(Boolean), JSON.stringify(H.borrados));
t('la factura queda libre', H.factura === 'liberada', H.factura);
t('sin errores de la página', !errs.length, errs.slice(0, 3).join(' | '));
if (OUT) await p.screenshot({ path: path.join(OUT, 'app.png') });
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`); process.exit(mal ? 1 : 0);
