// 1.79: varias personas aprueban las solicitudes de un perfil y revisan las legalizaciones de una ruta; basta con que una lo haga.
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
const PAULA = 'paula@sistronic.com.co';
const leg = (vid, cli) => ({ email: ANA, nombre: 'Ana Prueba', driveId: 'dr-' + vid, fichaId: vid + ':viaje', viajeId: vid, clase: 'viaje', estado: 'pendiente', ruta: 'ing', enviado: '2026-12-10T15:00:00.000Z', enviadoMs: 1, envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', aprob: null,
  d: JSON.stringify({ email: ANA, trabajador: 'Ana Prueba', viajeId: vid, cliente: cli, cot: '5-' + vid, tipoLeg: 'Legalización de viaje', inicio: '2026-12-01', fin: '2026-12-05', ciudad: 'Bogotá', nGastos: 2, nFotos: 2, total: 700000, anticipo: 800000, saldo: 100000, anticipos: [{ valor: 800000, destino: 'tarjeta', fecha: '2026-11-30' }] }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2026-01-01T00:00:00.000Z', aprobadores: [LUIS, PAULA, APR], liderPerfil: { ing: LUIS, lider: APR }, liderBase: LUIS, liderDe: { [ANA]: LUIS, [LUIS]: APR, [PAULA]: APR }, lideres: [LUIS, APR], revisores: [APR], revLeg: { adm: APR, ing: LUIS }, revLegDe: { adm: APR, ing: LUIS }, perfiles: { [ANA]: 'ing', [LUIS]: 'lider', [PAULA]: 'lider', [APR]: 'adm' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, PAULA, APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Líder'], [PAULA, 'Paula Segunda'], [APR, 'Diana Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
  await setDoc(doc(d, 'legalizaciones', ANA + '__vA:viaje'), leg('vA', 'Abbott')); await setDoc(doc(d, 'legalizaciones', ANA + '__vB:viaje'), leg('vB', 'Amcor'));
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8794);
const b = await chromium.launch(); const errs = [];
async function abrir(email, q = '') {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8794/' + q); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => central().liderPerfil, null, { timeout: 15000 }).catch(() => {});
  // los correos no salen: se guardan para revisarlos
  await p.evaluate(() => { window.CORREOS = []; GW.valido = () => true; GW.mail = async (para, asunto, html) => { CORREOS.push({ para, asunto, html }); return {}; }; });
  return p;
}
const FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const lee = async r => { let x; await env.withSecurityRulesDisabled(async c => { x = (await getDoc(doc(c.firestore(), r))).data(); }); return x; };
const foto = async (p, n, full = true) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, n), fullPage: full }); };
const hasta = async (f, ms = 12000) => { const h = Date.now() + ms; let r; while (!(r = await f()) && Date.now() < h) await new Promise(z => setTimeout(z, 200)); return r; };
const [pd, pl, pp, pa] = await Promise.all([ADM, LUIS, PAULA, ANA].map(e => abrir(e)));
// 1. Antes de guardar listas todo sigue igual: solo Luis
t('sin listas guardadas aprueba solo quien estaba', await pp.evaluate(() => solLideres({ email: 'ana@sistronic.com.co', lider: 'luis@sistronic.com.co' }).join()) === LUIS);
// 2. El administrador agrega a Paula en Ingeniería y en la tarjeta de ingeniería, tocando la pantalla
await pd.evaluate(() => { window.guardarCentral = x => guardarCentralFB(x); ponerModoAdmin(false); tab = 'admin'; cfgAbierta = true; admVista = 'usuarios'; USR.tab = 'areas'; render(); });
await pd.waitForSelector('[data-aprob-agregar="ing"]'); await pd.waitForFunction(() => USR.lista.length >= 4); await pd.evaluate(() => render());
await pd.selectOption('[data-aprob-agregar="ing"]', PAULA);
const E1 = await hasta(async () => { const e = await lee('config/empresa'); return e.aprobPerfil && e; });
t('Ingeniería queda con Luis y Paula', E1 && E1.aprobDe[ANA].join() === [LUIS, PAULA].join(), JSON.stringify(E1 && E1.aprobDe));
t('los demás perfiles conservan su aprobador', E1.aprobPerfil.lider.join() === APR && E1.liderDe[LUIS] === APR && E1.liderDe[ANA] === LUIS);
await pd.waitForFunction(() => areaEstado && areaEstado.estado === 'ok');
await pd.selectOption('[data-rev-leg-agregar="ing"]', PAULA);
const E2 = await hasta(async () => { const e = await lee('config/empresa'); return e.revLegTodos && e.revLegTodos.ing.length === 2 && e; });
t('la tarjeta de ingeniería la revisan Luis y Paula; la cuenta sigue con Administración', E2 && E2.revLegTodos.ing.join() === [LUIS, PAULA].join() && E2.revLegTodos.adm.join() === APR, JSON.stringify(E2 && E2.revLegTodos));
await pd.waitForFunction(() => areaEstado && areaEstado.estado === 'ok');
t('no sale ningún aviso de la base central', await pd.evaluate(() => !/En la base central/.test(document.body.innerText)));
t('en legalizaciones no deja quitar a la única persona', !(await pd.$('.leg-ruta[data-ruta="adm"] [data-act="rev-leg-quitar"]')) && !!(await pd.$('.leg-ruta[data-ruta="ing"] [data-act="rev-leg-quitar"]')));
await foto(pd, '1-quien-aprueba.png');
// 3. Ana envía dos solicitudes: les llegan a las dos personas, por la app y por correo
await pa.waitForFunction(() => central().aprobDe);
const enviar = async cli => { await pa.evaluate(c => { CORREOS.length = 0; tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Cali', responsable: 'Ana Prueba', cliente: c, servicio: 'Visita', cot: '1', os: '2', lineas: [{ c: 'Alimentación', v: 50000, n: 2 }] }); return solEnviar(); }, cli);
  return pa.evaluate(c => (Object.values(SOL.mias).find(x => JSON.parse(x.d).cliente === c) || {})._id, cli); };
const s1 = await enviar('Amcor');
t('el correo va a Luis, a Paula y al administrador', await pa.evaluate(() => CORREOS[0] && CORREOS[0].para.slice().sort().join()) === [LUIS, PAULA, ADM].sort().join());
t('Ana ve a las dos en el recorrido', await pa.evaluate(() => /Luis Líder o Paula Segunda|luis o paula/i.test(document.body.innerText)), await pa.evaluate(() => document.body.innerText.slice(0, 700)));
await foto(pa, '2-ana-recorrido.png');
const s2 = await enviar('Postobón');
for (const p of [pl, pp]) await p.waitForFunction(n => solPend() === n, 2, { timeout: 12000 }).catch(() => {});
t('las dos solicitudes les aparecen a Luis y a Paula', await pl.evaluate(() => solPend()) === 2 && await pp.evaluate(() => solPend()) === 2);
// 4. Paula (la segunda) aprueba una: a Luis se le quita
const abreSol = (p, id) => p.evaluate(([i, f]) => { S.firma = f; ADM.tipo = 'sol'; SOL.admAbierta = i; return solDecidir('aprobado', ''); }, [id, FIRMA]);
await abreSol(pp, s1);
const x1 = await lee('solicitudes/' + s1); t('Paula la aprueba y pasa a la revisión final con su firma', x1.paso === 2 && x1.aprob1.por === PAULA, JSON.stringify([x1.paso, x1.aprob1 && x1.aprob1.por]));
await pl.waitForFunction(() => solPend() === 1, null, { timeout: 12000 }).catch(() => {});
t('a Luis ya no le aparece esa', await pl.evaluate(() => solPend()) === 1);
// 5. Quitar a Luis: la pendiente queda solo para Paula
await pd.click('[data-act="perf-aprob-quitar"][data-id="ing"][data-e="' + LUIS + '"]');
await pl.waitForFunction(() => solPend() === 0, null, { timeout: 12000 }).catch(() => {});
{ const q = [await pl.evaluate(() => solPend()), await pp.evaluate(() => solPend())]; t('al quitar a Luis deja de aparecerle la pendiente y a Paula no', q.join() === '0,1', q.join() + ' ' + JSON.stringify((await lee('config/empresa')).aprobDe)); }
await abreSol(pp, s2); t('Paula aprueba la que se envió a nombre de Luis', (await lee('solicitudes/' + s2)).paso === 2);
// 6. Legalizaciones: les tocan a las dos; si una ya la revisó, la otra no pisa la firma
const drive = p => p.evaluate(f => { S.firma = f; GW.api = async () => ({ appProperties: { enviado: '2026-12-10T15:00:00.000Z' } }); window.admCargar = async () => {}; }, FIRMA);
await Promise.all([pl, pp].map(drive));
for (const p of [pl, pp]) await p.waitForFunction(() => admPend() === 2, null, { timeout: 12000 }).catch(() => {});
t('las legalizaciones de la tarjeta les tocan a Luis y a Paula', await pl.evaluate(() => admPend()) === 2 && await pp.evaluate(() => admPend()) === 2, String(await pl.evaluate(() => admPend())) + '/' + await pp.evaluate(() => admPend()));
const revisar = p => p.evaluate(async () => { const f = ADM.fichas.find(x => x.d.cliente === 'Abbott'); ADM.abierta = f.id; f.p.estado = 'pendiente'; f.p.enviado = '2026-12-10T15:00:00.000Z'; await admDecidir('aprobado', ''); return document.querySelector('#toast').innerText; });
await revisar(pp);
const l1 = await lee('legalizaciones/' + ANA + '__vA:viaje'); t('Paula la revisa y toma el consecutivo', l1.estado === 'aprobado' && l1.decididoPor === PAULA && l1.cons === 'LG-0001', JSON.stringify([l1.estado, l1.decididoPor, l1.cons]));
const msg = await revisar(pl), l2 = await lee('legalizaciones/' + ANA + '__vA:viaje');
t('si Luis la tenía abierta, la app le dice quién ya la revisó y no la cambia', /ya la revisó/.test(msg) && l2.decididoPor === PAULA && l2.cons === 'LG-0001', msg);
// 7. Quitar a Luis también de la revisión de la tarjeta
await pd.waitForFunction(() => areaEstado && areaEstado.estado === 'ok'); await pd.click('[data-act="rev-leg-quitar"][data-id="ing"][data-e="' + LUIS + '"]');
const E3 = await hasta(async () => { const e = await lee('config/empresa'); return e.revLegTodos.ing.length === 1 && e; });
t('al quitarlo de la tarjeta de ingeniería queda solo Paula', E3 && E3.revLegTodos.ing.join() === PAULA && E3.revLegDe.ing === PAULA);
console.log('errores:', errs); t('sin errores en la página', !errs.length, errs.join(' | '));
console.log(`${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
