// 1.45: Anticipos por persona usa las legalizaciones revisadas aunque la persona no haya abierto la app; un saldo a favor espera si quedan anticipos sin legalizar. Correr con el emulador (npm run todo).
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
async function abrir(email, antes) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8781/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8781/');
  await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
const JA = 'jaime@sistronic.com.co', ANA = 'ana@sistronic.com.co', hoy = new Date().toISOString().slice(0, 10);
const vj = (id, titulo, total, est, rev) => ({ id, titulo, cliente: 'Bime', cot: titulo, inicio: '2026-11-17', fin: '2026-11-26', centro: '', anticipos: [{ fecha: '2026-11-17', valor: total, destino: 'empleado' }], empleado: total, tarjeta: 0, total, gastado: 0, legalizado: 0, pendiente: total, desde: '2026-11-17', dias: 23, enRevision: rev, estado: est });
const leg = (e, nombre, viajeId, total, anticipo, cons) => ({ email: e, nombre, driveId: 'drv-' + viajeId, fichaId: viajeId + ':viaje', viajeId, corteId: '', clase: 'unica', estado: 'aprobado', enviado: hoy + 'T10:00:00.000Z', enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: 'administracion@sistronic.com.co', decididoEn: hoy + 'T12:00:00.000Z', firmado: '', ruta: 'adm', num: 5, cons,
  d: JSON.stringify({ app: 'viaticos-sistronic', viajeId, corteId: '', clase: 'unica', tipoLeg: 'Legalización de viáticos', trabajador: nombre, email: e, cliente: 'Bime', cot: viajeId === 'vA' ? '110426HS-18' : '9-1', inicio: '2026-11-17', fin: '2026-11-26', total, anticipo, saldo: anticipo - total, anticipos: [] }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  // Jaime todavía no abre la app: su resumen dice que la legalización sigue enviada (en revisión)
  await setDoc(doc(d, 'usuarios', JA), { email: JA, nombre: 'Jaime Andres Vivas Mosquera', viajes: [vj('vA', 'Bime · COT 110426HS-18', 400000, 'enviada', true), { ...vj('vB', 'Bime · COT 120126HS-202 V1', 500000, 'sin enviar', false), inicio: hoy, fin: hoy, desde: hoy, dias: 0 }] });
  await setDoc(doc(d, 'usuarios', ANA), { email: ANA, nombre: 'Ana Prueba', viajes: [{ ...vj('vC', 'Imec · COT 9-1', 100000, 'aprobada', false), legalizado: 100000, pendiente: 0, dias: 0 }] });
  await setDoc(doc(d, 'legalizaciones', JA + '__vA'), leg(JA, 'Jaime Andres Vivas Mosquera', 'vA', 718002, 400000, 'LG-0005'));
  await setDoc(doc(d, 'legalizaciones', ANA + '__vC'), leg(ANA, 'Ana Prueba', 'vC', 163000, 100000, 'LG-0003'));
});
console.log('1.45: anticipos por persona toma las legalizaciones revisadas y los saldos a favor esperan');
{
  const { p, errs, ctx } = await abrir('proyectos1@sistronic.com.co');
  await p.waitForFunction(() => USR.lista.length >= 2 && ADM.fichas.length >= 2, null, { timeout: 20000 }).catch(() => {});
  await p.evaluate(() => { cerrarSheet(); cfgAbierta = true; abrirAdmin('anticipos'); }); await p.waitForTimeout(500);
  const ja = await p.evaluate(e => { const x = antPersonas().find(y => y.u.email === e); return x && { leg: x.t.legalizado, pend: x.t.pendiente, rev: x.t.revision, vA: x.vs.find(v => v.id === 'vA') }; }, JA);
  t('el viaje revisado de Jaime cuenta como legalizado', ja && ja.vA.legalizado === 400000 && ja.vA.pendiente === 0 && ja.vA.estado === 'revisada', JSON.stringify(ja));
  t('Jaime queda con solo el anticipo nuevo sin legalizar', ja && ja.pend === 500000 && ja.leg === 400000 && ja.rev === 0, JSON.stringify(ja));
  await p.evaluate(e => { admAbierto = e; render(); }, JA); await p.waitForTimeout(300);
  if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/1-anticipos-jaime.png', fullPage: true }); }
  await p.evaluate(() => { cfgAbierta = true; abrirAdmin('pagos'); }); await p.waitForTimeout(500);
  const pg = await p.evaluate(() => pagLista().map(x => [x.e, x.debe, x.espera]));
  t('el saldo de Jaime queda en espera (tiene $500.000 sin legalizar)', pg.some(([e, d, w]) => e === 'jaime@sistronic.com.co' && d === 318002 && w === 500000), JSON.stringify(pg));
  t('el de Ana (sin anticipos pendientes) sigue por pagar', pg.some(([e, d, w]) => e === 'ana@sistronic.com.co' && d === 63000 && !w), JSON.stringify(pg));
  const txt = await p.evaluate(() => $('#main').innerText);
  t('Por pagar no muestra a Jaime', !/Jaime/.test(txt.split('Saldo a favor =')[0].split('Historial')[1] || ''), txt.slice(0, 600));
  t('el total por pagar no suma lo que está en espera', /63\.000/.test(txt) && !/381\.002/.test(txt));
  if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/2-por-pagar.png' }); }
  await p.evaluate(() => { PAGV.f = 'esp'; render(); }); await p.waitForTimeout(300);
  t('En espera muestra a Jaime con el motivo', await p.evaluate(() => /Jaime/.test($('#main').innerText) && /500\.000 de anticipos sin legalizar/.test($('#main').innerText)));
  if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/3-en-espera.png' }); }
  t('sin errores en la página', !errs.length, errs.join(' | '));
  await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
