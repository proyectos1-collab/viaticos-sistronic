// 1.40: en "Saldo a favor" cada persona ve solo lo que la empresa le debe a ella; solo quien tiene "pag" o "verP" ve el de todos.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co';
const leg = (e, nombre, vid, cli, total, anticipo, cons) => ({ email: e, nombre, driveId: 'dr-' + vid, fichaId: vid + ':viaje', viajeId: vid, clase: 'viaje', estado: 'aprobado', enviado: '2026-11-20T10:00:00.000Z', enviadoMs: 1, decididoEn: '2026-11-22T10:00:00.000Z', cons, num: 1,
  d: JSON.stringify({ email: e, trabajador: nombre, viajeId: vid, cliente: cli, cot: '5-' + vid, tipoLeg: 'Legalización de viaje', total, anticipo, saldo: anticipo - total }) });
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  await setDoc(doc(d, 'legalizaciones', ANA + '__vA:viaje'), leg(ANA, 'Ana Prueba', 'vA', 'Abbott', 850000, 600000, 'LG-0007'));
  await setDoc(doc(d, 'legalizaciones', ANA + '__vB:viaje'), leg(ANA, 'Ana Prueba', 'vB', 'Amcor', 400000, 300000, 'LG-0004'));
  await setDoc(doc(d, 'legalizaciones', LUIS + '__vL:viaje'), leg(LUIS, 'Luis Prueba', 'vL', 'Postobón', 1200000, 500000, 'LG-0009'));
  await setDoc(doc(d, 'pagosSaldo', 'p1'), { leg: ANA + '__vB:viaje', email: ANA, nombre: 'Ana Prueba', leg_txt: 'Amcor', saldo: 100000, valor: 100000, fecha: '2026-11-28', medio: 'Transferencia', obs: 'Bancolombia', por: 'administracion@sistronic.com.co', creado: Timestamp.now(), anulado: null });
  await setDoc(doc(d, 'pagosSaldo', 'p2'), { leg: LUIS + '__vL:viaje', email: LUIS, nombre: 'Luis Prueba', leg_txt: 'Postobón', saldo: 700000, valor: 200000, fecha: '2026-11-29', medio: 'Transferencia', obs: '', por: 'administracion@sistronic.com.co', creado: Timestamp.now(), anulado: null });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8781);
const b = await chromium.launch();
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8781/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
console.log('Ana (sin permiso de pagos)');
{
  const { p, errs, ctx } = await abrir(ANA);
  t('Ana no tiene el permiso de ver todos', !(await p.evaluate(() => vePagos())));
  await p.evaluate(() => { abrirMenu(); }); await p.waitForTimeout(300);
  const menu = await p.evaluate(() => $('#drawer').textContent);
  t('el menú de Ana dice "Mi saldo a favor"', /Mi saldo a favor/.test(menu) && !/Saldos a favor por pagar/.test(menu), menu.slice(0, 300));
  if (OUT) await p.screenshot({ path: OUT + '/0-ana-menu.png' });
  await p.click('#drawer [data-act="pag-ir"]'); await p.waitForTimeout(800);
  const txt = await p.evaluate(() => document.body.innerText);
  t('Ana ve su saldo pendiente (Abbott 250.000)', /Abbott/.test(txt) && /250\.000/.test(txt), txt.slice(0, 500));
  t('Ana no ve a Luis', !/Luis|Postob/.test(txt));
  t('sin selector de personas ni formulario de pago', !(await p.$('#pag-per')) && !(await p.$('#pag-valor')));
  if (OUT) await p.screenshot({ path: OUT + '/1-ana-por-pagar.png' });
  await p.evaluate(() => { PAGV.f = 'pag'; render(); }); await p.waitForTimeout(300);
  const t2 = await p.evaluate(() => document.body.innerText);
  t('Ana ve su legalización pagada con la fecha', /Amcor/.test(t2) && /Bancolombia/.test(t2) && !/Postob/.test(t2));
  if (OUT) await p.screenshot({ path: OUT + '/2-ana-pagadas.png' });
  t('sin errores en la página de Ana', !errs.length, errs.join(' | '));
  await ctx.close();
}
console.log('Administrador (ve el de todos)');
{
  const { p, errs, ctx } = await abrir(ADM);
  t('el administrador sí ve todos', await p.evaluate(() => vePagos()));
  await p.evaluate(() => { abrirMenu(); }); await p.waitForTimeout(300); await p.click('#drawer [data-act="pag-ir"]'); await p.waitForTimeout(1500);
  const txt = await p.evaluate(() => document.body.innerText);
  t('ve a Ana y a Luis', /Ana Prueba/.test(txt) && /Luis Prueba/.test(txt), txt.slice(0, 500));
  t('tiene selector de personas', !!(await p.$('#pag-per')));
  if (OUT) await p.screenshot({ path: OUT + '/3-admin-todos.png' });
  t('sin errores en la página del administrador', !errs.length, errs.join(' | '));
  await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`); process.exit(mal ? 1 : 0);
