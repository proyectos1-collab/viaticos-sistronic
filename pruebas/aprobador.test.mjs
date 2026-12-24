// 1.52: el aprobador de la solicitud sale de la base central (lo que revisan las reglas), y el administrador ve y arregla cuando la base central quedó con otro aprobador.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOT = process.env.OUT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [LUIS, APR], liderPerfil: { ing: LUIS, lider: APR }, liderBase: LUIS, liderDe: { [ANA]: APR, [LUIS]: APR }, lideres: [LUIS, APR], revisores: [APR], perfiles: { [ANA]: 'ing', [LUIS]: 'lider', [APR]: 'adm' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Líder'], [APR, 'Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8783);
const b = await chromium.launch(); const errs = [];
async function abrir(email, q = '') {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8783/' + q); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => central().liderPerfil, null, { timeout: 15000 }).catch(() => {});
  // los correos no salen: se guardan para revisarlos
  await p.evaluate(() => { window.CORREOS = []; GW.valido = () => true; GW.mail = async (para, asunto, html) => { CORREOS.push({ para, asunto, html }); return {}; }; });
  return p;
}
const FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const sol = async id => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'solicitudes', id))).data(); }); return r; };
const verCorreo = async (html, nombre) => { if (!SHOT) return; const p = await b.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 2 });
  await p.setContent(`<div style="font-family:Arial;background:#f1f3f4;padding:14px"><div style="background:#fff;border-radius:8px;padding:18px 22px;box-shadow:0 1px 3px #0002">${html}</div></div>`); await p.screenshot({ path: path.join(SHOT, nombre), fullPage: true }); await p.close(); };


const emp = async () => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'config/empresa'))).data(); }); return r; };
// 1. El administrador ve que la base central tiene otro aprobador para Ana y lo arregla
const pd = await abrir(ADM);
t('la app del admin calcula Luis para Ana', await pd.evaluate(() => liderDe('ana@sistronic.com.co')) === LUIS);
await pd.evaluate(() => { ponerModoAdmin(false); tab = 'admin'; cfgAbierta = true; admVista = 'usuarios'; USR.tab = 'areas'; render(); });
await pd.waitForTimeout(1500); await pd.evaluate(() => render());
const aviso = await pd.evaluate(() => (document.querySelector('[data-aprob-agregar="ing"]')?.closest('.area-card')?.innerText || ''));
t('en Ingeniería avisa que la base central tiene otro aprobador', /En la base central/.test(aviso) && /todavía tiene/.test(aviso), aviso);
if (SHOT) await pd.screenshot({ path: path.join(SHOT, '1-aviso-base-central.png'), fullPage: true });
// 2. Ana envía: la app usa lo que dice la base central (si no, el servidor la rechaza)
const pa = await abrir(ANA);
await pa.evaluate(() => { CENTRAL.liderDe = { 'ana@sistronic.com.co': 'luis@sistronic.com.co' }; }); // su equipo con la configuración distinta
await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Cali', responsable: 'Ana Prueba', cliente: 'Amcor', servicio: 'Visita', cot: '1', os: '2', lineas: [{ c: 'Alimentación', v: 50000, n: 2 }] }); return solEnviar(); });
await pa.waitForFunction(() => Object.keys(SOL.mias).length && !SOL.enviando, null, { timeout: 15000 }).catch(() => {});
const idA = await pa.evaluate(() => Object.keys(SOL.mias)[0]);
t('se envía igual (con el aprobador de la base central)', !!idA);
// 3. El admin toca "Volver a guardar en la base central"
await pd.click('.area-card [data-act="cfg-resubir"]'); await pd.waitForTimeout(2000);
const E = await emp(); t('la base central queda con Luis para Ana', E.liderDe && E.liderDe[ANA] === LUIS, JSON.stringify(E.liderDe));
await pd.evaluate(() => render()); await pd.waitForTimeout(300);
t('el aviso desaparece', await pd.evaluate(() => !/En la base central/.test(document.body.innerText)));
if (SHOT) await pd.screenshot({ path: path.join(SHOT, '2-arreglado.png'), fullPage: true });
// 4. Ana corrige y reenvía: ahora le llega a Luis
await pa.waitForTimeout(1500);
const re = await pa.evaluate(async id => { const x = SOL.mias[id]; SOL.form = { ...solNuevoForm({ ciudad: 'Cali', responsable: 'Ana Prueba', cliente: 'Amcor', servicio: 'Visita', cot: '1', os: '2', lineas: [{ c: 'Alimentación', v: 50000, n: 2 }] }), id: x.id }; await solEnviar(); return SOL.mias[id] && SOL.mias[id].lider; }, idA);
t('al reenviar le llega a Luis', re === LUIS, re);
// 5. 1.62: elegir en "Lo aprueba" con las áreas viejas guardadas deja a cada perfil con su aprobador (antes todos caían en el de Ingeniería)
await pd.evaluate(async () => {
  window.guardarCentral = parcial => guardarCentralFB(parcial); // sin Drive en la prueba
  await guardarAreas({ liderPerfil: { ing: 'luis@sistronic.com.co', lider: 'administracion@sistronic.com.co', adm: 'proyectos1@sistronic.com.co' } }, 'ok');
});
await pd.waitForTimeout(1500);
const E2 = await emp();
t('las áreas viejas siguen guardadas en la configuración', !!E2.areas, JSON.stringify(Object.keys(E2)));
t('cada persona queda con el aprobador de su perfil', E2.liderDe[ANA] === LUIS && E2.liderDe[LUIS] === APR && E2.liderDe[APR] === ADM, JSON.stringify(E2.liderDe));
t('los líderes siguen siendo líderes', [LUIS, APR].every(e => E2.lideres.includes(e)), JSON.stringify(E2.lideres));
await pd.evaluate(() => render()); await pd.waitForTimeout(300);
t('no sale ningún aviso de la base central', await pd.evaluate(() => !/En la base central/.test(document.body.innerText)));
console.log('errores:', errs); t('sin errores en la página', !errs.length, errs.join(' | '));
console.log(`${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
