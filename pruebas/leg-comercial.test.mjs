// 1.79 (pedido de Andres): las legalizaciones del perfil Comercial las revisa Administración con cualquier anticipo, también las que ya estaban
// pendientes del líder comercial (1.51); a él solo le llegan las solicitudes, y nunca van al líder de ingeniería.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const ADM = 'proyectos1@sistronic.com.co', APR = 'administracion@sistronic.com.co', LUIS = 'luis@sistronic.com.co', ANA = 'ana@sistronic.com.co',
  LCOM = 'lidercomercial@sistronic.com.co', LING = 'lideringenieria@sistronic.com.co';
const empresa = conRuta => ({ admin: ADM, actualizado: '2026-01-01T00:00:00.000Z', aprobadores: [APR],
  perfiles: { [LUIS]: 'com', [ANA]: 'ing', [LCOM]: 'lider', [LING]: 'lider', [APR]: 'adm' },
  perfilesDef: { com: { nombre: 'Comercial', desc: 'Legaliza y pide viáticos', p: { via: true, sol: true } } },
  liderPerfil: { com: LCOM, ing: LING }, liderDe: { [LUIS]: LCOM, [ANA]: LING }, liderBase: LING, lideres: [LCOM, LING],
  revLeg: { adm: APR, ing: LING }, revLegDe: { adm: APR, ing: LING, ...(conRuta ? { com: LCOM } : {}) } });
const leg = (e, nombre, vid, cli, ruta) => ({ email: e, nombre, driveId: 'dr-' + vid, fichaId: vid + ':viaje', viajeId: vid, clase: 'viaje', estado: 'pendiente', ruta, enviado: '2026-12-10T15:00:00.000Z', enviadoMs: 1, envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', aprob: null,
  d: JSON.stringify({ email: e, trabajador: nombre, viajeId: vid, cliente: cli, cot: '5-' + vid, tipoLeg: 'Legalización de viaje', inicio: '2026-12-01', fin: '2026-12-05', ciudad: 'Bogotá', nGastos: 12, nFotos: 12, total: 900000, anticipo: 800000, saldo: -100000, anticipos: [{ valor: 800000, destino: ruta === 'com' ? 'empleado' : 'tarjeta', fecha: '2026-11-30' }] }) });
async function sembrar(conRuta) {
  await env.withSecurityRulesDisabled(async c => {
    const d = c.firestore();
    await setDoc(doc(d, 'config/empresa'), empresa(conRuta));
    await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR, LCOM, LING], lectores: [APR], pagadores: [APR], contadores: [APR], admins: [], bloqueados: [], externos: [] });
    for (const [e, n] of [[LUIS, 'Luis Comercial'], [ANA, 'Ana Ingeniera'], [LCOM, 'Carlos Líder Comercial'], [LING, 'Iván Líder Ingeniería'], [APR, 'Diana Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, act: new Date().toISOString() });
    await setDoc(doc(d, 'legalizaciones', LUIS + '__vL:viaje'), leg(LUIS, 'Luis Comercial', 'vL', 'Postobón', 'com'));
    await setDoc(doc(d, 'legalizaciones', ANA + '__vA:viaje'), leg(ANA, 'Ana Ingeniera', 'vA', 'Abbott', 'ing'));
  });
}
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch();
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8782/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
const tarjeta = [{ valor: 800000, destino: 'tarjeta' }], cuenta = [{ valor: 800000, destino: 'empleado' }];
const cfg = async () => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'config/empresa'))).data(); }); return r; };
async function bandeja(email, png) {
  const { p, errs, ctx } = await abrir(email);
  await p.evaluate(() => { abrirMenu(); }); await p.waitForTimeout(300);
  await p.click('#drawer [data-act="panel-ir"][data-t="leg"]'); await p.waitForTimeout(2500);
  const txt = await p.evaluate(() => document.body.innerText);
  if (OUT && png) await p.screenshot({ path: OUT + '/' + png });
  const r = { txt, errs, p, ctx }; return r;
}
console.log('La base central viene de la 1.78: la de Luis está pendiente del líder comercial');
await sembrar(true);
{
  const A = await abrir(ADM); // al abrir la app del administrador pasa sola a Administración
  let c = await cfg(); for (let i = 0; i < 40 && c.revLegDe.com !== APR; i++) { await A.p.waitForTimeout(250); c = await cfg(); }
  t('la base central queda con Administración para las de comerciales', c.revLegDe.com === APR && c.revLegTodos.com.join() === APR, JSON.stringify([c.revLegDe, c.revLegTodos]));
  t('las solicitudes de Comercial siguen con el líder comercial', c.liderDe[LUIS] === LCOM && c.liderPerfil.com === LCOM);
  t('la tarjeta de ingeniería sigue con el líder de ingeniería', c.revLegTodos.ing.join() === LING);
  await A.p.evaluate(() => { window.guardarCentral = x => guardarCentralFB(x); ponerModoAdmin(false); tab = 'admin'; cfgAbierta = true; admVista = 'usuarios'; USR.tab = 'areas'; render(); }); await A.p.waitForTimeout(1500);
  t('la pantalla muestra la lista de comerciales con Diana', await A.p.evaluate(() => /Diana Administración/.test(document.querySelector('.leg-ruta[data-ruta="com"]').innerText)));
  if (OUT) { await A.p.evaluate(() => { document.querySelector('.leg-ruta[data-ruta="com"]').scrollIntoView({ block: 'start' }); window.scrollBy(0, -170); }); await A.p.screenshot({ path: OUT + '/1-comerciales.png' }); }
  t('sin errores (administrador)', !A.errs.length, A.errs.join(' | '));
  const [com, ing, luis, ana] = await Promise.all([bandeja(LCOM), bandeja(LING), abrir(LUIS), abrir(ANA)]);
  t('al líder comercial ya no le llega la de Luis', !/Luis Comercial/.test(com.txt) && await com.p.evaluate(() => admPend()) === 0, com.txt.slice(0, 500));
  t('al líder de ingeniería tampoco (solo la de Ana)', !/Luis Comercial/.test(ing.txt) && /Ana Ingeniera/.test(ing.txt), ing.txt.slice(0, 500));
  for (const [n, a] of [['tarjeta', tarjeta], ['cuenta', cuenta], ['sin anticipo', []]]) t(`comercial, ${n} → Administración`, await luis.p.evaluate(async x => revLegTodos()[await legRutaPara(correoActual(), x)].join(), a) === APR);
  t('Ingeniería sigue igual: tarjeta → ing, cuenta → adm', await ana.p.evaluate(async ([x, y]) => [await legRutaPara(correoActual(), x), await legRutaPara(correoActual(), y)].join(), [tarjeta, cuenta]) === 'ing,adm');
  const r = await bandeja(APR);
  t('a Administración le llega la de Luis, que ya estaba pendiente', /Luis Comercial/.test(r.txt), r.txt.slice(0, 600));
  await r.p.click('text=Luis Comercial'); await r.p.waitForTimeout(1200);
  t('la puede revisar (botón Revisado)', !!(await r.p.$('[data-act="adm-aprobar"]')) && /Pendiente · (Diana A|a)dministraci[oó]n/.test(await r.p.evaluate(() => document.body.innerText)));
  if (OUT) await r.p.screenshot({ path: OUT + '/2-administracion.png' });
  const d = await r.p.evaluate(async id => { try { const M = FBX.M; await anotarDoc(M.doc(FBX.db, 'legalizaciones', id), { estado: 'devuelto', nota: 'x', decididoPor: correoActual(), decididoEn: 'x' }, { col: 'legalizaciones', id, acc: 'devuelto', email: id.split('__')[0] }, { merge: true }); return 'ok'; } catch (e) { return e.code; } }, LUIS + '__vL:viaje');
  t('el servidor le deja decidirla', d === 'ok', d);
  await A.p.selectOption('[data-rev-leg-agregar="com"]', LCOM); await A.p.waitForTimeout(2000); c = await cfg();
  t('se pueden agregar otras personas solo para comerciales', c.revLegTodos.com.join() === [APR, LCOM].join() && c.revLegTodos.adm.join() === APR, JSON.stringify(c.revLegTodos));
  t('sin errores', ![com, ing, luis, ana, r].some(x => x.errs.length), [com, ing, luis, ana, r].flatMap(x => x.errs).join(' | '));
}
await b.close(); srv.close();
console.log(`${ok} pruebas bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
