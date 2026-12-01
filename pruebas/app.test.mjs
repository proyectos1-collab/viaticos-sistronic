// Pruebas de la app en un navegador contra el emulador de Firebase. Correr: npm run app
// Revisa los cálculos que no pueden fallar (estado de cada gasto, saldos, totales del Excel FO-AD-03),
// la carga de viajes de los últimos 2 meses, la copia de seguridad y la recuperación, y que la legalización lleve la hora del servidor.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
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
  const gs = [{ id: 'a', valor: 50000, pagadoPor: 'Empleado', soporte: 'Sí', concepto: 'ALIMENTACION', fecha: '2026-11-02' }, { id: 'b', valor: 30000, pagadoPor: 'Empleado', soporte: 'No', concepto: 'TRANSPORTE', fecha: '2026-11-02' },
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
t('sin errores de la página', !errs.length, errs.slice(0, 3).join(' | '));
if (OUT) await p.screenshot({ path: path.join(OUT, 'app.png') });
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`); process.exit(mal ? 1 : 0);
