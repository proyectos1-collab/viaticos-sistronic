// 1.40: en "Saldo a favor" cada persona ve solo lo que la empresa le debe a ella; solo quien tiene "pag" o "verP" ve el de todos.
// 1.47: Ingeniería y Comercial solo ven lo suyo aunque su perfil tenga "verP"; el cruce con sus anticipos sin legalizar (1.46) también sale en su vista.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
{ // 1.53: toda función de Firebase que la app usa debe venir en vendor/firebase.mjs (antes faltaron updateDoc y addDoc)
  const app = fs.readFileSync(path.join(RAIZ, 'fuente/src/app.js'), 'utf8'), ven = fs.readFileSync(path.join(RAIZ, 'vendor/firebase.mjs'), 'utf8');
  const hay = new Set([...(ven.match(/export\{([^}]*)\}/) || ['', ''])[1].matchAll(/as (\w+)/g)].map(m => m[1]));
  const usa = ['addDoc', 'updateDoc', 'deleteDoc', 'getDocs', 'getDoc', 'increment', 'arrayUnion', 'arrayRemove', 'deleteField', 'runTransaction', 'orderBy', 'limit', 'Timestamp', 'setDoc', 'doc', 'collection', 'query', 'where', 'onSnapshot', 'writeBatch', 'serverTimestamp', 'getDocFromServer', 'getDocsFromServer'].filter(n => new RegExp('\\bM\\.' + n + '\\(').test(app));
  const faltan = usa.filter(n => !hay.has(n));
  t('las funciones de Firebase que usa la app están en vendor/firebase.mjs', hay.size > 10 && !faltan.length, 'faltan: ' + faltan.join(', '));
}
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co';
const leg = (e, nombre, vid, cli, total, anticipo, cons) => ({ email: e, nombre, driveId: 'dr-' + vid, fichaId: vid + ':viaje', viajeId: vid, clase: 'viaje', estado: 'aprobado', enviado: '2026-11-20T10:00:00.000Z', enviadoMs: 1, decididoEn: '2026-11-22T10:00:00.000Z', cons, num: 1,
  d: JSON.stringify({ email: e, trabajador: nombre, viajeId: vid, cliente: cli, cot: '5-' + vid, tipoLeg: 'Legalización de viaje', total, anticipo, saldo: anticipo - total }) });
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  // Ana es de Ingeniería y Luis de Comercial; a los dos perfiles les marcaron "Ver saldos a favor" (verP). Administración registra pagos.
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR], perfiles: { [ANA]: 'ing', [LUIS]: 'com', [APR]: 'adm' },
    perfilesDef: { ing: { nombre: 'Ingeniería', desc: '', p: { via: true, sol: true, tq: true, verP: true } }, com: { nombre: 'Comercial', desc: '', p: { via: true, sol: true, verP: true } } } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], lectores: [APR], pagadores: [APR], contadores: [], admins: [], bloqueados: [], externos: [] });
  await setDoc(doc(d, 'legalizaciones', ANA + '__vA:viaje'), leg(ANA, 'Ana Prueba', 'vA', 'Abbott', 850000, 600000, 'LG-0007'));
  await setDoc(doc(d, 'legalizaciones', ANA + '__vB:viaje'), leg(ANA, 'Ana Prueba', 'vB', 'Amcor', 400000, 300000, 'LG-0004'));
  await setDoc(doc(d, 'legalizaciones', LUIS + '__vL:viaje'), leg(LUIS, 'Luis Prueba', 'vL', 'Postobón', 1200000, 500000, 'LG-0009'));
  await setDoc(doc(d, 'pagosSaldo', 'p1'), { leg: ANA + '__vB:viaje', email: ANA, nombre: 'Ana Prueba', leg_txt: 'Amcor', saldo: 100000, valor: 100000, fecha: '2026-11-28', medio: 'Transferencia', obs: 'Bancolombia', por: 'administracion@sistronic.com.co', creado: Timestamp.now(), anulado: null });
  // 1.57: Administración cruzó a mano 100.000 del saldo de Abbott con el anticipo de Ana en el viaje vX
  await setDoc(doc(d, 'pagosSaldo', 'p3'), { leg: ANA + '__vA:viaje', email: ANA, nombre: 'Ana Prueba', leg_txt: 'Abbott', saldo: 250000, valor: 100000, fecha: '2026-12-02', medio: 'Cruce con anticipo', obs: '', viaje: 'vX', viaje_txt: 'Bime · COT 9-vX', por: 'administracion@sistronic.com.co', creado: Timestamp.now(), anulado: null });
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
  t('Ana (Ingeniería con verP) no ve los saldos de todos', !(await p.evaluate(() => vePagos())));
  // Ana tiene en su celular un anticipo de 100.000 sin legalizar en otro viaje: Administración cruzó con él 100.000 de su saldo a favor de Abbott (1.57: a mano)
  await p.evaluate(() => { S.viajes.push({ id: 'vX', cliente: 'Bime', cot: '9-vX', inicio: '2026-12-01', fin: '2026-12-05', trabajador: 'Ana Prueba', gastos: [], anticipos: [{ id: 'a1', fecha: '2026-12-01', valor: 100000, destino: 'empleado' }] }); });
  await p.evaluate(() => { abrirMenu(); }); await p.waitForTimeout(300);
  const menu = await p.evaluate(() => $('#drawer').textContent);
  t('el menú de Ana dice "Mi saldo a favor"', /Mi saldo a favor/.test(menu) && !/Saldos a favor por pagar/.test(menu), menu.slice(0, 300));
  if (OUT) await p.screenshot({ path: OUT + '/0-ana-menu.png' });
  await p.click('#drawer [data-act="pag-ir"]'); await p.waitForTimeout(800);
  const txt = await p.evaluate(() => document.body.innerText);
  t('Ana ve su saldo de Abbott cruzado con su anticipo: le deben 150.000', /Abbott/.test(txt) && /150\.000/.test(txt) && /se cruzó con sus anticipos/.test(txt), txt.slice(0, 700));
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
console.log('Luis (Comercial con verP)');
{
  const { p, errs, ctx } = await abrir(LUIS);
  t('Luis no ve los saldos de todos', !(await p.evaluate(() => vePagos())));
  await p.evaluate(() => { abrirMenu(); }); await p.waitForTimeout(300); await p.click('#drawer [data-act="pag-ir"]'); await p.waitForTimeout(800);
  const txt = await p.evaluate(() => document.body.innerText);
  t('Luis ve solo lo suyo (Postobón, le deben 500.000)', /Postob/.test(txt) && /500\.000/.test(txt) && !/Abbott|Amcor|Ana/.test(txt), txt.slice(0, 500));
  if (OUT) await p.screenshot({ path: OUT + '/4-luis-comercial.png' });
  t('sin errores en la página de Luis', !errs.length, errs.join(' | '));
  await ctx.close();
}
console.log('Administración (registra pagos: ve el de todos)');
{
  const { p, errs, ctx } = await abrir(APR);
  t('Administración ve los saldos de todos', await p.evaluate(() => vePagos() && registraPagos()));
  await p.evaluate(() => { abrirMenu(); }); await p.waitForTimeout(300); await p.click('#drawer [data-act="pag-ir"]'); await p.waitForTimeout(1500);
  const txt = await p.evaluate(() => document.body.innerText);
  t('Administración ve a Ana y a Luis', /Ana Prueba/.test(txt) && /Luis Prueba/.test(txt), txt.slice(0, 500));
  // 1.53: "Marcar como pagado" fallaba con "M.addDoc is not a function" (addDoc no viene en vendor/firebase.mjs)
  await p.click(`[data-act="pag-abrir"][data-id="${LUIS}__vL:viaje"]`); await p.waitForTimeout(400);
  await p.fill('#pag-valor', '150000'); await p.fill('#pag-obs', 'Prueba 1.53');
  if (OUT) await p.screenshot({ path: OUT + '/5-admin-marcar.png' });
  // 1.76: "Marcar como pagado" se salía y volvía a entrar: la pantalla se pintaba 4 veces, borraba lo escrito y saltaba
  await p.evaluate(() => { render(); });
  t('lo escrito no se borra si llegan datos y la pantalla se vuelve a pintar', await p.evaluate(() => $('#pag-valor').value === '150000' && $('#pag-obs').value === 'Prueba 1.53'));
  await p.fill('#pag-valor', '1000000000'); await p.click('[data-act="pag-guardar"]'); await p.waitForTimeout(200); // las reglas no lo dejan guardar
  const mirar = () => p.evaluate(() => { window.PASOS = []; let u = ''; if (window.MIRA) MIRA.disconnect(); const f = () => { const it = document.querySelector('[data-act="pag-abrir"][data-id^="luis"]'), s = [it ? 'tarjeta' : 'sin tarjeta', $('#pag-valor') ? 'abierta ' + $('#pag-valor').value : 'cerrada', it ? it.querySelector('.a').textContent.trim() : ''].join(' · '); if (s !== u) { u = s; PASOS.push(s); } }; f(); window.MIRA = new MutationObserver(f); MIRA.observe($('#main'), { childList: true, subtree: true }); });
  await mirar(); await p.click('[data-act="pag-guardar"]'); await p.waitForTimeout(1500);
  const f1 = await p.evaluate(() => ({ pasos: PASOS, obs: ($('#pag-obs') || {}).value, off: ($('[data-act="pag-guardar"]') || {}).disabled, toast: $('#toast').textContent }));
  t('si no se pudo guardar, la tarjeta no se mueve y queda lo escrito', f1.pasos.length === 1 && f1.obs === 'Prueba 1.53' && f1.off === false && /No se pudo guardar/.test(f1.toast), JSON.stringify(f1));
  await p.fill('#pag-valor', '150000'); await mirar();
  await p.click('[data-act="pag-guardar"]'); await p.waitForTimeout(2000);
  const f2 = await p.evaluate(() => PASOS);
  t('al guardar, la tarjeta cambia una sola vez: de abierta a cerrada con el saldo nuevo', f2.length === 2 && /abierta 150000/.test(f2[0]) && /^tarjeta · cerrada · .*350\.000/.test(f2[1]), JSON.stringify(f2));
  const t3 = await p.evaluate(() => document.body.innerText);
  t('Administración marca como pagado sin error', /registrado/.test(t3) && !/No se pudo guardar/.test(t3), t3.slice(0, 600));
  let nuevo = null; await env.withSecurityRulesDisabled(async c => { const { getDocs, collection } = await import('firebase/firestore'); (await getDocs(collection(c.firestore(), 'pagosSaldo'))).forEach(x => { if ((x.data().obs || '') === 'Prueba 1.53') nuevo = x.data(); }); });
  t('el pago queda guardado en la base central', nuevo && nuevo.valor === 150000 && nuevo.email === LUIS && nuevo.por === APR, JSON.stringify(nuevo));
  if (OUT) await p.screenshot({ path: OUT + '/6-admin-pagado.png' });
  t('sin errores en la página de Administración', !errs.length, errs.join(' | '));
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
