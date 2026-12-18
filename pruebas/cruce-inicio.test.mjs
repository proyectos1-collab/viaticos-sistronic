// 1.55: en el Inicio de la persona, lo que se cruzó de su saldo a favor con el anticipo de un viaje (1.46) se descuenta del saldo disponible
// (caso Jaime: $318.002 a favor de LG-0005 cruzados con el anticipo de $500.000 de Bime · COT 120126HS-202 V1).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8781);
const b = await chromium.launch();
const JA = 'jaime@sistronic.com.co', hoy = new Date().toISOString().slice(0, 10);
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'legalizaciones', JA + '__vA'), { email: JA, nombre: 'Jaime Prueba', driveId: 'drv-vA', fichaId: 'vA:viaje', viajeId: 'vA', corteId: '', clase: 'unica', estado: 'aprobado', enviado: hoy + 'T10:00:00.000Z', enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: 'administracion@sistronic.com.co', decididoEn: hoy + 'T12:00:00.000Z', firmado: '', ruta: 'adm', num: 5, cons: 'LG-0005',
    d: JSON.stringify({ app: 'viaticos-sistronic', viajeId: 'vA', corteId: '', clase: 'unica', tipoLeg: 'Legalización de viáticos', trabajador: 'Jaime Prueba', email: JA, cliente: 'Bime', cot: '110426HS-18', inicio: '2026-11-17', fin: '2026-11-26', total: 718002, anticipo: 400000, saldo: -318002, anticipos: [] }) });
  // 1.57: el cruce ya no es automático: Administración lo hizo a mano en Saldos a favor por pagar
  await setDoc(doc(d, 'pagosSaldo', 'cruce1'), { leg: JA + '__vA', email: JA, nombre: 'Jaime Prueba', leg_txt: 'Bime · LG-0005', saldo: 318002, valor: 318002, fecha: hoy, medio: 'Cruce con anticipo', obs: '', viaje: 'vB', viaje_txt: 'Bime · COT 120126HS-202 V1', por: 'administracion@sistronic.com.co', porNombre: 'Administración', creado: new Date(), anulado: null });
});
const ctx = await b.newContext({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, JA);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8781/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(2500);
await p.evaluate(h => {
  const g = (id, valor, fecha) => ({ id, fecha, concepto: 'Alimentación', sub: 'Almuerzo', proveedor: 'Restaurante', valor, pagadoPor: 'Empleado', factura: 'F-' + id, soporte: 'Sí' });
  S.viajes = [
    { id: 'vA', cliente: 'Bime', cot: '110426HS-18', inicio: '2026-11-17', fin: '2026-11-26', trabajador: 'Jaime Prueba', gastos: [g('a1', 718002, '2026-11-20')], anticipos: [{ id: 'x1', fecha: '2026-11-17', valor: 400000, destino: 'empleado' }], revision: { estado: 'aprobado', fecha: h + 'T12:00:00.000Z', rev: true } },
    { id: 'vB', cliente: 'Bime', cot: '120126HS-202 V1', descripcion: 'Servicio eléctrico para conexión tableros', inicio: h, fin: h, trabajador: 'Jaime Prueba', gastos: [g('b1', 81500, h)], anticipos: [{ id: 'x2', fecha: h, valor: 500000, destino: 'empleado' }] },
    { id: 'vC', cliente: 'Bime', cot: '120126HS-203', inicio: h, fin: h, trabajador: 'Jaime Prueba', gastos: [{ ...g('c1', 157156, h), antDe: 'vB', antMonto: 157156 }], anticipos: [] }];
  S.activo = 'vB'; recalcAnticipos(); tab = 'inicio'; render();
}, hoy);
await p.waitForTimeout(800);
const r = await p.evaluate(() => ({ cr: { por: { vB: cruceValor(viaje()) } }, id: viaje() && viaje().id, txt: $('#main').innerText }));
t('el cruce de $318.002 cae en el anticipo de Bime 120126HS-202', r.cr.por.vB === 318002, JSON.stringify(r.cr));
t('estamos en el viaje de Bime 120126HS-202', r.id === 'vB', r.id);
t('saldo disponible = 500.000 − 81.500 − 157.156 − 318.002 = −56.658', /-\s?\$\s?56\.658|\$\s?-56\.658|−\s?\$\s?56\.658/.test(r.txt), r.txt.slice(0, 700));
t('dice que el saldo a favor de LG-0005 se cruzó con este anticipo', /318\.002 de su saldo a favor \(LG-0005\) cruzado con este anticipo/.test(r.txt), r.txt.slice(0, 700));
t('Sus viajes en curso también lo descuenta', /incluye \$\s?318\.002 de su saldo a favor/.test(r.txt), r.txt.slice(0, 900));
if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/1-inicio-jaime.png' }); }
const L = await p.evaluate(() => { const L = legalizacion(viaje()); return { lineas: L.lineas.map(l => [l.d, l.t]), dif: L.diferencia, ok: L.ok }; });
t('la legalización trae la línea del saldo a favor cruzado', L.lineas.some(([d, x]) => d === 'Saldo a favor cruzado (LG-0005)' && x === 318002), JSON.stringify(L));
t('la legalización cuadra y su saldo es −56.658 (a favor de Jaime)', L.ok && L.dif === -56658, JSON.stringify(L));
const X = await p.evaluate(async () => { const r = await exportarExcel(true, viaje()); const z = await JSZip.loadAsync(await r.blob.arrayBuffer()); let txt = ''; for (const f of Object.keys(z.files).filter(n => /sharedStrings|sheet1\.xml/.test(n))) txt += await z.file(f).async('string'); return { cruce: /Cruce de saldo a favor/.test(txt), lg: /LG-0005/.test(txt) }; });
t('el Excel de la legalización trae la fila del cruce', X.cruce && X.lg, JSON.stringify(X));
await p.evaluate(() => { tab = 'legal'; render(); }); await p.waitForTimeout(400);
if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/2-legalizacion-jaime.png', fullPage: true }); }
// Jaime envía la legalización: el cruce queda fijo en el viaje y en la ficha
const ficha = await p.evaluate(() => { const v = viaje(); marcarRevision(v, 'enviado'); const d = datosFicha({ ctx: { viajeId: v.id, tipo: 'viaje' } }); return { fijo: v.cruce, d }; });
t('al enviar, el cruce queda fijo en el viaje', ficha.fijo && ficha.fijo.valor === 318002 && ficha.fijo.legs[0].cons === 'LG-0005', JSON.stringify(ficha.fijo));
t('la ficha que ven los revisores lleva el cruce y el saldo −56.658', ficha.d.cruce && ficha.d.cruce.valor === 318002 && ficha.d.saldo === -56658, JSON.stringify({ cruce: ficha.d.cruce, saldo: ficha.d.saldo }));
// La revisan: el cruce no se suelta y lo que queda a favor de Jaime son $56.658
await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'legalizaciones', JA + '__vB'), { email: JA, nombre: 'Jaime Prueba', driveId: 'drv-vB', fichaId: 'vB:viaje', viajeId: 'vB', corteId: '', clase: 'unica', estado: 'aprobado', enviado: new Date().toISOString(), enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: 'administracion@sistronic.com.co', decididoEn: new Date().toISOString(), firmado: '', ruta: 'adm', num: 6, cons: 'LG-0006', d: JSON.stringify({ ...ficha.d, clase: 'unica' }) }); });
await p.waitForFunction(() => Object.keys(MIS_LEGS).length >= 2, null, { timeout: 15000 }).catch(() => {});
await p.evaluate(() => { const v = viaje(); v.revision = { ...v.revision, estado: 'aprobado', rev: true }; CRU_MEMO = null; });
const pg = await p.evaluate(() => pagLista().map(x => [x.f.cons, x.favor, x.cruzado, x.debe]));
t('LG-0005 sigue cruzada aunque ya revisaron el viaje del anticipo', pg.some(x => x[0] === 'LG-0005' && x[2] === 318002 && x[3] === 0), JSON.stringify(pg));
t('a Jaime le deben $56.658 de LG-0006', pg.some(x => x[0] === 'LG-0006' && x[3] === 56658), JSON.stringify(pg));
t('sin errores en la página', !errs.length, errs.join(' | '));
await ctx.close(); await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
