// 1.66 (caso Jaime, Bime COT 120126HS-202 V1): la legalización suma solo los gastos del viaje; lo usado en Servicios diarios y el saldo a favor de LG-0005
// se restan del anticipo. Las que se enviaron antes se ven igual sin reenviarlas, y si se devuelve, Administración hace el cruce a mano.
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
const JA = 'jaime@sistronic.com.co', ANA = 'administracion@sistronic.com.co', AD = 'proyectos1@sistronic.com.co', hoy = new Date().toISOString().slice(0, 10);
const leg = (viajeId, estado, x, d) => ({ email: JA, nombre: 'Jaime Prueba', driveId: 'drv-' + viajeId, fichaId: viajeId + ':viaje', viajeId, corteId: '', clase: 'unica', estado, enviado: hoy + 'T10:00:00.000Z', enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', ruta: 'adm', num: 0, cons: '', ...x,
  d: JSON.stringify({ app: 'viaticos-sistronic', viajeId, corteId: '', clase: 'unica', tipoLeg: 'Legalización de viáticos', trabajador: 'Jaime Prueba', email: JA, cliente: 'Bime', inicio: hoy, fin: hoy, anticipos: [], nGastos: 1, nFotos: 1, ...d }) });
const BIME = { cot: '120126HS-202 V1', total: 529502, anticipo: 500000, saldo: -29502, cruce: { valor: 318002, legs: [{ fs: JA + '__vA', cons: 'LG-0005', valor: 318002 }] },
  lineas: [{ d: 'Almuerzo', n: 1, t: 81500, f: '7765' }, { d: 'Anticipo usado en gastos de Servicios diarios · Jaime', n: 1, t: 130000, f: 'Traslado' }, { d: 'Saldo a favor cruzado (LG-0005)', n: 1, t: 318002, f: 'Cruce' }] };
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'legalizaciones', JA + '__vA'), leg('vA', 'aprobado', { num: 5, cons: 'LG-0005' }, { cot: '110426HS-18', total: 718002, anticipo: 400000, saldo: -318002, lineas: [{ d: 'Hotel', n: 1, t: 718002, f: 'H1' }] }));
  await setDoc(doc(d, 'legalizaciones', JA + '__vB'), leg('vB', 'pendiente', {}, BIME));
});
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8781/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500);
  return { p, ctx, errs };
}
const foto = async (p, n) => { if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); } };
const plata = s => s.replace(/\u00a0/g, ' ');

console.log('Una legalización enviada antes de la 1.66');
{
  const { p, ctx, errs } = await abrir(AD);
  await p.waitForFunction(() => ADM.fichas.length >= 2, null, { timeout: 20000 }).catch(() => {});
  await p.evaluate(() => { cerrarSheet(); cfgAbierta = true; abrirAdmin('legal'); }); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const f = ADM.fichas.find(x => x.id === 'drv-vB'), o = ADM.fichas.find(x => x.id === 'drv-vA'); $('#main').innerHTML = vFichaDetalle(f); return { d: f.d, o: o.d, txt: $('#main').innerText, otra: vFichaDetalle(o) }; });
  t('se ve con total = solo el almuerzo ($81.500)', r.d.total === 81500 && r.d.lineas.length === 1, JSON.stringify(r.d));
  t('el anticipo para este viaje es 500.000 − 130.000 − 318.002 = 51.998 y el saldo no cambia', r.d.anticipo === 51998 && r.d.entregado === 500000 && r.d.saldo === -29502 && r.d.total - r.d.anticipo === 29502, JSON.stringify(r.d));
  t('el revisor ve de dónde sale ese anticipo', /De dónde sale el anticipo/i.test(r.txt) && /Se usó en gastos de Servicios diarios · Jaime/.test(r.txt) && /saldo a favor de LG-0005/.test(r.txt) && /51\.998/.test(plata(r.txt)), r.txt.slice(0, 900));
  t('una legalización sin descuentos se ve como siempre', r.o.total === 718002 && r.o.anticipo === 400000 && !r.o.descuentos && !/De dónde sale/.test(r.otra), JSON.stringify(r.o));
  await foto(p, '1-revisor');
  t('sin errores en la página del revisor', !errs.length, errs.join(' | ')); await ctx.close();
}

console.log('Se devuelve: el cruce se suelta y Administración lo hace a mano');
await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'legalizaciones', JA + '__vB'), leg('vB', 'devuelto', { nota: 'Se corrige el cruce', decididoPor: AD, decididoEn: hoy + 'T12:00:00.000Z' }, BIME)); });
const J = await abrir(JA);
await J.p.evaluate(h => {
  const g = (id, valor, x) => ({ id, fecha: h, concepto: 'Alimentación', sub: 'Almuerzo', proveedor: 'Restaurante', valor, pagadoPor: 'Empleado', factura: 'F-' + id, soporte: 'Sí', ...x });
  S.viajes = [
    { id: 'vB', cliente: 'Bime', cot: '120126HS-202 V1', inicio: h, fin: h, trabajador: 'Jaime Prueba', gastos: [g('b1', 81500)], anticipos: [{ id: 'x2', fecha: h, valor: 500000, destino: 'tarjeta' }], cruce: { valor: 318002, legs: [{ fs: 'jaime@sistronic.com.co__vA', cons: 'LG-0005', valor: 318002 }] }, revision: { estado: 'devuelto', fecha: h + 'T12:00:00.000Z' } },
    { id: 'vC', cliente: 'Otro', cot: 'Servicios', inicio: h, fin: h, trabajador: 'Jaime Prueba', gastos: [g('c1', 130000, { antDe: 'vB', antMonto: 130000 })], anticipos: [] }];
  S.activo = 'vB'; recalcAnticipos(); CRU_MEMO = null; tab = 'inicio'; render();
}, hoy);
const s0 = await J.p.evaluate(() => ({ cr: cruceValor(viaje()), saldo: indicadores(viaje()).saldo, res: datosResumen().viajes.find(v => v.id === 'vB') }));
t('al devolverla, en la app de Jaime ya no está el cruce viejo y le quedan $288.500', s0.cr === 0 && s0.saldo === 288500 && s0.res.libre === 288500, JSON.stringify(s0));
await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'usuarios', JA), { email: JA, nombre: 'Jaime Prueba', viajes: JSON.parse(JSON.stringify([s0.res])) });
  // El permiso de registrar pagos de Administración (la app del administrador, abierta arriba, escribe este documento)
  await setDoc(doc(c.firestore(), 'config', 'acceso'), { bloqueados: [], externos: [], admins: [], contadores: [], aprobadores: [ANA], lectores: [ANA], pagadores: [ANA] }); });
{
  const { p, ctx, errs } = await abrir(ANA);
  await p.waitForFunction(() => USR.lista.some(u => u.email === 'jaime@sistronic.com.co') && ADM.fichas.length >= 2, null, { timeout: 20000 }).catch(() => {});
  await p.evaluate(() => { cerrarSheet(); cfgAbierta = true; abrirAdmin('pagos'); }); await p.waitForTimeout(500);
  const a = await p.evaluate(() => { const x = pagLista().find(y => y.f.cons === 'LG-0005'); if (!x) return null; PAGV.f = x.espera ? 'esp' : 'pend'; PAGV.abierta = PAGV.cruAbierto = x.f.fs; PAGV.cruV = 'vB'; render(); return { debe: x.debe, val: ($('#cru-valor') || {}).value, nota: ($('#cru-libre') || {}).innerText }; });
  t('los $318.002 de LG-0005 vuelven a quedar por pagar', a && a.debe === 318002, JSON.stringify(a));
  t('la app le propone cruzar solo lo que queda de ese anticipo ($288.500)', a && a.val === '288.500' && /288\.500/.test(a.nota || ''), JSON.stringify(a));
  await foto(p, '2-ana-cruza');
  if (a && a.val) await p.click('[data-act="cru-guardar"]');
  await p.waitForFunction(() => Object.keys(PAGOS).length > 0, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400);
  const d = await p.evaluate(() => pagLista().filter(x => x.f.cons === 'LG-0005').map(x => [x.debe, x.cruzado]));
  t('a Jaime le quedan por pagar $29.502', JSON.stringify(d) === '[[29502,288500]]', JSON.stringify(d));
  t('sin errores en la página de Administración', !errs.length, errs.join(' | ')); await ctx.close();
}
console.log('Jaime la vuelve a enviar');
await J.p.waitForFunction(() => Object.keys(PAGOS).length > 0, null, { timeout: 15000 }).catch(() => {});
const f = await J.p.evaluate(() => { CRU_MEMO = null; tab = 'legal'; render(); const v = viaje(); marcarRevision(v, 'enviado'); return { d: datosFicha({ ctx: { viajeId: v.id, tipo: 'viaje' } }), txt: $('#main').innerText }; });
t('la nueva sale por $81.500, con $81.500 de anticipo para el viaje y saldo $0', f.d.total === 81500 && f.d.anticipo === 81500 && f.d.saldo === 0 && f.d.lineas.length === 1, JSON.stringify(f.d));
t('en Legalizar también se ve de dónde sale el anticipo', /De dónde sale el anticipo/.test(f.txt) && /288\.500/.test(plata(f.txt)), f.txt.slice(0, 600));
await foto(J.p, '3-jaime-legalizar');
if (OUT) { const x = await J.p.evaluate(async () => { const r = await exportarExcel(true, viaje()); return Array.from(new Uint8Array(await r.blob.arrayBuffer())); }); fs.writeFileSync(OUT + '/jaime.xlsx', Buffer.from(x)); }
t('sin errores en la página de Jaime', !J.errs.length, J.errs.join(' | '));
await J.ctx.close(); await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
