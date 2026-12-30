// 1.94 (pedido de Andres, caso Johan / Lafrancol): lo que no tiene número de factura o comprobante no cuenta como soportado, aunque diga "Sí".
// Una legalización ya enviada y por revisar lo muestra a quien revisa, y su Excel de Drive se corrige al abrirla o al marcarla Revisada.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '', REAL = process.env.REAL || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true }); // REAL: un Excel de verdad para corregirlo y revisarlo a mano
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const APR = 'administracion@sistronic.com.co', JO = 'johan@sistronic.com.co', ADM = 'proyectos1@sistronic.com.co', enviado = '2026-12-28T03:10:00.000Z';
const g = (id, dia, concepto, sub, proveedor, valor, factura, mas = {}) => ({ id, fecha: '2026-12-' + dia, concepto, sub, proveedor, desc: '', valor, pagadoPor: 'Empleado', factura, soporte: 'Sí', obs: '', foto: !!factura, ...mas });
const GASTOS = [g('a', 11, 'Otros gastos', 'Materiales', 'Electrónica', 13000, 'FCPE176140', { compradorNit: '890321256', compradorNombre: 'SISTRONIC SAS' }), g('b', 19, 'Alimentación', '', 'Sodexo', 62400, ''), g('c', 20, 'Otros gastos', '', '', 25000, ' ', { desc: 'Transporte de insumos' }),
  g('d', 21, 'Otros gastos', '', 'Tornillos', 100000, 'S/N', { compradorNit: '890321256', compradorNombre: 'SISTRONIC SAS' }), g('e', 23, 'Alimentación', 'Almuerzo', 'Restaurante', 38000, '0320'), g('f', 23, 'Transporte', 'Kilometraje (vehículo propio)', 'Vehículo propio', 9000, '', { km: 10, tarifaKm: 900 }),
  g('h', 23, 'Alojamiento', 'Hotel', 'Hotel', 50000, '', { pagadoPor: 'Sistronic' }), g('i', 23, 'Transporte', 'Taxi', 'Taxi', 7000, '', { soporte: 'Excepción' })];
const VIAJE = { id: 'vJ', cliente: 'Lafrancol', cot: '817-2', os: '3199', servicio: 'Doble cono 1', ciudad: 'Yumbo', inicio: '2026-12-15', fin: '2026-12-27', trabajador: 'Johan Prueba', cedula: '1', anticipos: [], anticipo: 0, cortes: [], gastos: [] };
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR], perfiles: { [JO]: 'ing', [APR]: 'adm' }, revLegDe: { adm: APR, ing: APR }, revLegTodos: { adm: [APR], ing: [APR], com: [APR] } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], lectores: [APR], pagadores: [], contadores: [APR], admins: [], bloqueados: [], externos: [] });
  for (const x of GASTOS) await setDoc(doc(d, 'datos', JO, 'recs', encodeURIComponent('g:' + x.id)), { t: 'g', viaje: 'vJ', j: JSON.stringify({ d: x }) });
  await setDoc(doc(d, 'legalizaciones', JO + '__vJ:viaje'), { email: JO, nombre: 'Johan Prueba', driveId: 'dr-vJ', fichaId: 'vJ:viaje', viajeId: 'vJ', corteId: '', clase: 'unica', estado: 'pendiente', ruta: 'adm', enviado, enviadoMs: 1, envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', aprob: null,
    d: JSON.stringify({ email: JO, trabajador: 'Johan Prueba', viajeId: 'vJ', corteId: '', clase: 'unica', cliente: 'Lafrancol', cot: '817-2', tipoLeg: 'Legalización de viáticos', inicio: '2026-12-15', fin: '2026-12-27', ciudad: 'Yumbo', nGastos: 8, nFotos: 2, total: 254400, anticipo: 0, saldo: -254400, cuentas: 2, anticipos: [], fmes: [], archivos: [{ id: 'xl-vJ', nombre: 'COT_817-2.xlsx', link: 'https://drive.google.com/x' }] }) });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(), errs = []; let excel = null, subidas = 0;
const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 }), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => { const q = r.request(), u = q.url(), m = q.method();
  if (!/files\/xl-vJ/.test(u)) return r.abort(); if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: H });
  if (m === 'GET') return /alt=media/.test(u) ? r.fulfill({ status: 200, headers: H, body: excel }) : r.fulfill({ status: 200, headers: H, json: { contentRestrictions: [] } });
  if (/upload/.test(u)) { excel = q.postDataBuffer(); subidas++; } return r.fulfill({ status: 200, headers: H, json: { id: 'xl-vJ' } }); });
await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, APR);
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8782/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && ADM.fichas.length === 1, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1000);

console.log('La regla');
const A = await p.evaluate(async ([V, G]) => {
  const v = { ...V, gastos: G }, antes = [S.viajes, S.activo]; S.viajes = [v]; S.activo = v.id;
  const I = indicadores(v), { blob } = await exportarExcel(true, vistaAbierta(v)), base = datosFicha({ ctx: { viajeId: v.id, tipo: 'xlsx' } }), con = firmaVivo(v), sin = firmaVivo({ ...v, gastos: G.map(g => ({ ...g, factura: '1' })) });
  const r = { est: Object.fromEntries(G.map(g => [g.id, estado(g)])), I: [I.conSoporte, I.pendiente, I.gastado, I.saldo], sin: base.sinSop, total: base.total, dif: con !== sin, xl: Array.from(new Uint8Array(await blob.arrayBuffer())) };
  [S.viajes, S.activo] = antes; return r;
}, [VIAJE, GASTOS]);
t('sin número (vacío, espacio o "S/N") queda PENDIENTE; con número, LEGALIZADO', A.est.b === 'PENDIENTE' && A.est.c === 'PENDIENTE' && A.est.d === 'PENDIENTE' && A.est.a === 'LEGALIZADO' && A.est.e === 'LEGALIZADO', JSON.stringify(A.est));
t('kilometraje, excepción y pagado por Sistronic no cambian', A.est.f === 'LEGALIZADO' && A.est.i === 'NO REQUIERE SOPORTE' && A.est.h === 'PAGADO POR SISTRONIC', JSON.stringify(A.est));
t('con soporte $60.000, pendiente $187.400; el gastado y el saldo no cambian', JSON.stringify(A.I) === '[60000,187400,254400,-254400]', JSON.stringify(A.I));
t('la legalización nueva lleva la lista de los que no tienen soporte', A.sin.length === 3 && A.total === 254400, JSON.stringify(A.sin));

// El Excel como lo dejaba la 1.93: todo "Sí" y LEGALIZADO
excel = Buffer.from(await p.evaluate(async ([a, G]) => { const z = await JSZip.loadAsync(new Uint8Array(a)), W = 'xl/worksheets/', ed = async (f, cs) => { const h = hojaXML(await z.file(W + f).async('string')); cs.forEach(([r, x]) => h.set(r, x)); z.file(W + f, h.xml()); };
  const L = await lectorExcel(z), leer = async f => L(await z.file(W + f).async('string')), R = await leer('sheet1.xml'), m = []; for (let r = 14; r < 14 + G.length; r++) if (R.val('J' + r) === 'No') m.push(r);
  await ed('sheet1.xml', [...m.flatMap(r => [['J' + r, 'Sí'], ...(R.val('K' + r) === 'PENDIENTE' ? [['K' + r, 'LEGALIZADO']] : [])]), ['J10', 247400], ['L10', 0], ['M10', 0]]);
  await ed('sheet2.xml', [['C16', 0]]); await ed('sheet3.xml', [['C5', 247400], ['D5', 6], ['C6', 0], ['D6', 0], ['D11', 0], ...m.flatMap(r => [['G' + (r + 1), 'Sí'], ...(R.val('K' + r) === 'PENDIENTE' ? [['H' + (r + 1), 'LEGALIZADO']] : [])])]);
  for (const f of ['sheetDetalle.xml', 'sheetDetalle2.xml']) { const D = await leer(f), c = f === 'sheetDetalle.xml' ? ['AB', 'AC'] : ['AC', 'AD'], cs = []; for (let r = 2; r < 12; r++) if (m.includes(D.val('A' + r))) { cs.push([c[0] + r, 'Sí']); if (D.val(c[1] + r) === 'PENDIENTE') cs.push([c[1] + r, 'LEGALIZADO']); } await ed(f, cs); }
  return Array.from(await z.generateAsync({ type: 'uint8array' })); }, [A.xl, GASTOS]));
const viejo = excel;
const comparar = (x, y) => p.evaluate(async ([x, y]) => { const leer = async a => { const z = await JSZip.loadAsync(new Uint8Array(a)), o = {}; for (const n of Object.keys(z.files)) if (/worksheets\/sheet\w+\.xml$/.test(n)) { const s = await z.file(n).async('string'), d = new DOMParser().parseFromString(s, 'application/xml'); for (const c of d.getElementsByTagName('c')) if (c.textContent) o[n + '!' + c.getAttribute('r')] = c.textContent + '/' + (c.getAttribute('s') || ''); o[n] = /<sheetProtection/.test(s); } return o; };
  const a = await leer(x), b = await leer(y); return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]).map(k => `${k}: ${a[k]} ≠ ${b[k]}`); }, [Array.from(x), Array.from(y)]);
t('(el Excel de antes sí era distinto)', (await comparar(viejo, A.xl)).length > 15);

console.log('La que ya estaba enviada');
const abrir = v => p.evaluate(async v => { for (const k in SINSOP) delete SINSOP[k]; for (const k in SOP_XL) delete SOP_XL[k]; GW.valido = () => v; ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'leg'; ADM.abierta = ADM.fichas[0].id; render(); }, v);
const txt = () => p.evaluate(() => $('#main').innerText.replace(/\u00a0/g, ' ')), xlOk = () => p.waitForFunction(() => /ya está corregido/.test(($('#sop-xl') || {}).innerText || ''), null, { timeout: 15000 }).catch(() => {});
await abrir(false); await p.waitForFunction(() => $('[data-act="sop-xl"]'), null, { timeout: 15000 }).catch(() => {});
t('quien revisa ve cuáles son y cuánto suman', /3 gastos sin soporte por \$ 187\.400/.test(await txt()) && /Tornillos/.test(await txt()), await txt());
t('sin permiso de Google no toca el Excel y ofrece el botón', subidas === 0 && await p.locator('[data-act="sop-xl"]').count() === 1);
await p.evaluate(() => { GW.valido = () => true; GW.pedir = async () => 'falso'; }); await p.click('[data-act="sop-xl"]'); await xlOk();
t('el Excel de Drive queda corregido', subidas === 1 && /ya está corregido/.test(await txt()), String(subidas));
{ const dif = await comparar(excel, A.xl); t('idéntico al que saca la app ahora, en todas las hojas y con su protección', !dif.length, dif.slice(0, 8).join('\n')); }
if (OUT) { await p.evaluate(() => $('.sin-sop').scrollIntoView({ block: 'center' })); await p.screenshot({ path: OUT + '/1-al-revisar.png' }); }
await abrir(true); await xlOk(); t('si se vuelve a abrir, no se sube otra vez', subidas === 1, String(subidas));
const alRevisar = await p.evaluate(async a => { const z = await JSZip.loadAsync(new Uint8Array(a)); return [await sopCorregir(z), await sopCorregir(z)]; }, Array.from(viejo));
t('la corrección se hace una sola vez', JSON.stringify(alRevisar) === '[true,false]', JSON.stringify(alRevisar));

console.log('Al registrar');
await p.evaluate(V => { ponerModoAdmin(false); S.viajes = [{ ...V, id: 'vN', gastos: [] }]; S.activo = 'vN'; tab = 'gastos'; render(); abrirGasto(); }, VIAJE);
const est = () => p.evaluate(() => [$('#g-estado').textContent, /Falta el N°/.test($('#g-sinnum').innerText)].join());
t('sin número avisa y queda pendiente', await est() === 'Pendiente,true', await est());
if (OUT) { await p.evaluate(() => $('#g-sinnum').scrollIntoView({ block: 'center' })); await p.screenshot({ path: OUT + '/2-al-registrar.png' }); }
await p.fill('#g-factura', 'FE-12'); t('al escribir el número pasa a legalizado', await est() === 'Legalizado,false', await est());
await p.fill('#g-factura', ''); t('y si se borra vuelve a pendiente', await est() === 'Pendiente,true', await est());
if (REAL) fs.writeFileSync(REAL + '.corregido.xlsx', Buffer.from(await p.evaluate(async a => { const z = await JSZip.loadAsync(new Uint8Array(a)); await sopCorregir(z); return Array.from(await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })); }, Array.from(fs.readFileSync(REAL)))));
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
