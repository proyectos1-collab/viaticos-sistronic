// 1.51: las legalizaciones de quien tiene el perfil Comercial las revisa quien aprueba ese perfil (el líder comercial),
// con cualquier anticipo; nunca le llegan al líder de ingeniería. Si la base central todavía no tiene guardada la ruta, siguen como antes.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const ADM = 'proyectos1@sistronic.com.co', APR = 'administracion@sistronic.com.co', LUIS = 'luis@sistronic.com.co', ANA = 'ana@sistronic.com.co',
  LCOM = 'lidercomercial@sistronic.com.co', LING = 'lideringenieria@sistronic.com.co';
const empresa = conRuta => ({ admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR],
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
console.log('Base central sin la ruta guardada todavía (antes de tocar Activar)');
await sembrar(false);
{
  const { p, errs, ctx } = await abrir(LUIS);
  t('el comercial sigue por el anticipo: tarjeta → ing', await p.evaluate(a => legRutaPara(correoActual(), a), tarjeta) === 'ing');
  t('aunque su celular crea que ya está activada, el servidor manda: tarjeta → ing', await p.evaluate(a => { localStorage.setItem('central:revCom', revLegDe().com || ''); return legRutaPara(correoActual(), a); }, tarjeta) === 'ing');
  await ctx.close();
  const A = await abrir(ADM);
  await A.p.evaluate(() => { ponerModoAdmin(false); tab = 'admin'; cfgAbierta = true; admVista = 'usuarios'; USR.tab = 'areas'; render(); }); await A.p.waitForTimeout(1500);
  const txt = await A.p.evaluate(() => document.body.innerText);
  t('el administrador ve el aviso para activarla', /Legalizaciones del perfil Comercial/.test(txt) && !!(await A.p.$('[data-act="rev-com-activar"]')), txt.slice(-900));
  if (OUT) { await A.p.evaluate(() => document.querySelector('.leg-com').scrollIntoView({ block: 'center' })); await A.p.screenshot({ path: OUT + '/1-quien-aprueba-activar.png' }); }
  t('sin errores (administrador)', !A.errs.length && !errs.length, [...A.errs, ...errs].join(' | '));
  await A.ctx.close();
}
console.log('Con la ruta guardada en la base central');
await sembrar(true);
{
  const A = await abrir(ADM);
  await A.p.evaluate(() => { ponerModoAdmin(false); tab = 'admin'; cfgAbierta = true; admVista = 'usuarios'; USR.tab = 'areas'; render(); }); await A.p.waitForTimeout(1500);
  const txt = await A.p.evaluate(() => document.body.innerText);
  t('dice quién revisa las del perfil Comercial', /Las revisa Carlos Líder Comercial/.test(txt) && !(await A.p.$('[data-act="rev-com-activar"]')), txt.slice(-900));
  if (OUT) { await A.p.evaluate(() => document.querySelector('.leg-com').scrollIntoView({ block: 'start' })); await A.p.evaluate(() => window.scrollBy(0, -60)); await A.p.screenshot({ path: OUT + '/2-quien-aprueba.png' }); }
  await A.ctx.close();
}
{
  const { p, errs, ctx } = await abrir(LUIS);
  t('comercial con anticipo a la tarjeta → com', await p.evaluate(a => legRutaPara(correoActual(), a), tarjeta) === 'com');
  t('comercial con anticipo a su cuenta → com', await p.evaluate(a => legRutaPara(correoActual(), a), cuenta) === 'com');
  t('comercial sin anticipo → com', await p.evaluate(() => legRutaPara(correoActual(), [])) === 'com');
  t('sin errores (comercial)', !errs.length, errs.join(' | '));
  await ctx.close();
}
{
  const { p, ctx } = await abrir(ANA);
  t('Ingeniería sigue igual: tarjeta → ing', await p.evaluate(a => legRutaPara(correoActual(), a), tarjeta) === 'ing');
  t('Ingeniería sigue igual: cuenta → adm', await p.evaluate(a => legRutaPara(correoActual(), a), cuenta) === 'adm');
  await ctx.close();
}
{
  const { p, ctx } = await abrir(LCOM);
  t('si el líder comercial también fuera Comercial, la suya no se la revisa él', await p.evaluate(a => legRevCom(correoActual()), tarjeta) === '');
  await ctx.close();
}
async function bandeja(email, png) {
  const { p, errs, ctx } = await abrir(email);
  await p.evaluate(() => { abrirMenu(); }); await p.waitForTimeout(300);
  await p.click('#drawer [data-act="panel-ir"][data-t="leg"]'); await p.waitForTimeout(2500);
  const txt = await p.evaluate(() => document.body.innerText);
  if (OUT && png) await p.screenshot({ path: OUT + '/' + png });
  const r = { txt, errs, p, ctx }; return r;
}
{
  const r = await bandeja(LCOM, '3-lider-comercial.png');
  t('al líder comercial le llega la de Luis (comercial, anticipo a la tarjeta)', /Luis Comercial/.test(r.txt) && !/Ana Ingeniera/.test(r.txt), r.txt.slice(0, 600));
  await r.p.click('text=Luis Comercial'); await r.p.waitForTimeout(1200);
  const d = await r.p.evaluate(() => document.body.innerText);
  t('la puede revisar (botón Revisado)', !!(await r.p.$('[data-act="adm-aprobar"]')) && /Perfil Comercial/.test(d), d.slice(0, 800));
  if (OUT) await r.p.screenshot({ path: OUT + '/4-lider-comercial-detalle.png' });
  t('sin errores (líder comercial)', !r.errs.length, r.errs.join(' | '));
  await r.ctx.close();
}
{
  const r = await bandeja(LING, '5-lider-ingenieria.png');
  t('al líder de ingeniería no le llega la del comercial', !/Luis Comercial/.test(r.txt) && /Ana Ingeniera/.test(r.txt), r.txt.slice(0, 600));
  await r.ctx.close();
}
await b.close(); srv.close();
console.log(`${ok} pruebas bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
