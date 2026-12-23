// 1.68 (pedido de Andres): en Anticipos por persona y en Saldos a favor, lo que hay a favor de la persona frente a lo que le sobró y es de la empresa.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(8783, r));
const JA = 'jaime@sistronic.com.co', ANA = 'administracion@sistronic.com.co', D = '2026-12-10';
const leg = (id, viajeId, estado, num, clase, d) => [JA + '__' + id, { email: JA, nombre: 'Jaime Vivas', driveId: 'drv-' + id, fichaId: viajeId + ':' + id, viajeId, corteId: clase === 'parcial' ? id : '', clase, estado, enviado: D + 'T10:00:00.000Z', enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: num ? ANA : '', decididoEn: num ? D + 'T12:00:00.000Z' : '', firmado: '', ruta: 'adm', num, cons: num ? 'LG-00' + String(num).padStart(2, '0') : '',
  d: JSON.stringify({ app: 'viaticos-sistronic', viajeId, corteId: clase === 'parcial' ? id : '', clase, tipoLeg: 'Legalización de viáticos', trabajador: 'Jaime Vivas', email: JA, cliente: 'Bime', inicio: D, fin: D, anticipos: [], cuentas: 2, nGastos: 1, ...d }) }];
const L = [leg('vA', 'vA', 'aprobado', 5, 'unica', { cot: '110426HS-18', total: 718002, anticipo: 400000, saldo: -318002 }),
  leg('k1', 'vF', 'aprobado', 9, 'parcial', { cliente: 'Fanalca', cot: '414', tipoLeg: 'Legalización parcial (Corte 1 - diciembre 2026)', total: 32640, anticipo: 0, saldo: -32640, lineas: [] }),
  leg('k2', 'vF', 'aprobado', 12, 'parcial', { cliente: 'Fanalca', cot: '414', tipoLeg: 'Legalización parcial (Corte 2 - diciembre 2026)', total: 73500, anticipo: -32640, saldo: -106140, cuentas: undefined, lineas: [] }),
  leg('s1', 'vS', 'pendiente', 0, 'parcial', { servicios: true, tipoLeg: 'Legalización parcial (Corte 1 - diciembre 2026)', total: 249840, anticipo: 0, saldo: -249840 }),
  leg('vB', 'vB', 'pendiente', 0, 'unica', { cot: '120126HS-202 V1', total: 81500, anticipo: 500000, saldo: 418500 }), leg('vC', 'vC', 'pendiente', 0, 'unica', { cot: '121126HS-276 V1', total: 221200, anticipo: 400000, saldo: 178800 })];
const vj = (id, titulo, total, estado, enRevision) => ({ id, titulo, inicio: D, fin: D, centro: '', empleado: 0, tarjeta: total, total, gastado: 0, legalizado: 0, pendiente: total, desde: D, dias: 13, enRevision, estado });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); for (const [id, x] of L) await setDoc(doc(d, 'legalizaciones', id), x);
  await setDoc(doc(d, 'usuarios', JA), { email: JA, nombre: 'Jaime Vivas', viajes: [vj('vA', 'Bime · COT 110426HS-18', 400000, 'enviada', true), vj('vB', 'Bime · COT 120126HS-202 V1', 500000, 'enviada', true), vj('vC', 'Bime · COT 121126HS-276 V1', 400000, 'enviada', true)] }); });
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' }), errs = [];
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, 'proyectos1@sistronic.com.co');
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8783/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && USR.lista.length && ADM.fichas.length >= 6, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1000);
const cta = () => p.evaluate(e => { const c = cuentasPersona(e); return JSON.stringify([c.favor, c.sobro, c.neto, c.enCurso]); }, JA), txt = () => p.evaluate(() => $('#main').innerText.replace(/\u00a0/g, ' '));
await p.evaluate(e => { cerrarSheet(); cfgAbierta = true; ANTV.per = e; abrirAdmin('anticipos'); }, JA); await p.waitForTimeout(400);
let c = await cta(), x = await txt();
t('a favor $673.982, le sobró $597.300, la empresa le debe $76.682', c === '[[424142,249840],[0,597300],76682,0]', c);
t('se ve en Anticipos por persona', /A favor de Jaime\s+\$ 424\.142\s+\$ 249\.840\s+\$ 673\.982/.test(x) && /Le sobró, es de la empresa\s+\$ 0\s+\$ 597\.300\s+\$ 597\.300/.test(x) && /La empresa le debe a Jaime\s+\$ 76\.682/.test(x), x);
t('explica por qué siguen los $900.000: falta que los revisen', /\$ 900\.000/.test(x) && /ya lo envió, falta que lo revisen/.test(x), x);
await p.evaluate(() => { $('.cta-per details').open = true; }); x = await txt();
t('el detalle nombra cada legalización', ['LG-0005', 'LG-0009', 'LG-0012', 'Servicios diarios', '202 V1 (por revisar)', '276 V1 (por revisar)'].every(k => x.includes(k)), x);
t('no se sale de la pantalla del celular', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.cta-per *')].every(e => e.getBoundingClientRect().right <= innerWidth)));
if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; }); await p.locator('.ant-usr').first().screenshot({ path: OUT + '/2-cuentas-jaime.png' }); }
await p.evaluate(e => { PAGV.per = e; PAGV.f = 'esp'; abrirAdmin('pagos'); }, JA); await p.waitForTimeout(300);
t('también en Saldos a favor por pagar, al escoger la persona', /La empresa le debe a Jaime\s+\$ 76\.682/.test(await txt()));
// Revisan Bime 202 y Administración cruza la LG-0005 con lo que sobró; luego le pagan la LG-0009
await p.evaluate(e => { const f = ADM.fichas.find(z => z.d.viajeId === 'vB'); f.p = { ...f.p, estado: 'aprobado' }; const fsA = ADM.fichas.find(z => z.cons === 'LG-0005').fs, fs9 = ADM.fichas.find(z => z.cons === 'LG-0009').fs;
  PAGOS = { a: { _id: 'a', email: e, leg: fsA, valor: 318002, medio: 'Cruce con anticipo', viaje: 'vB' }, b: { _id: 'b', email: e, leg: fs9, valor: 32640, medio: 'Transferencia' } }; }, JA);
c = await cta(); t('el cruce baja los dos lados y el pago baja lo que se le debe', c === '[[73500,249840],[100498,178800],44042,0]', c);
await p.evaluate(e => { PAGOS = {}; const f = ADM.fichas.find(z => z.d.viajeId === 'vC'); f.p = { ...f.p, estado: 'devuelto' }; const a = ADM.fichas.find(z => z.d.viajeId === 'vA'); a.d = { ...a.d, total: 400000, saldo: 0 }; ADM.fichas = ADM.fichas.filter(z => !['vF', 'vS'].includes(z.d.viajeId)); }, JA);
c = await cta(); t('una devuelta vuelve a contar como anticipo sin enviar, y si sobra más la persona le debe a la empresa', c === '[[0,0],[418500,0],-418500,400000]', c);
await p.evaluate(e => { ANTV.per = e; abrirAdmin('anticipos'); }, JA); await p.waitForTimeout(300);
x = await txt(); t('lo dice con palabras', /Jaime le debe a la empresa\s+\$ 418\.500/.test(x) && /Además tiene \$ 400\.000 de anticipos en viajes que no ha enviado/.test(x), x);
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
