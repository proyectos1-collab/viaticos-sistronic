// v111: solicitudes en dos pasos (líder del área → Administración) en la app, contra el emulador. Correr con npm run todo.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOT = process.env.OUT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co', MARIA = 'maria@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [LUIS, APR], areas: { ing: { nombre: 'Ingeniería', lider: LUIS }, com: { nombre: 'Comercial', lider: '' } }, areaDe: { [ANA]: 'ing' }, liderDe: { [ANA]: LUIS }, lideres: [LUIS], revisores: [APR], perfiles: { [LUIS]: 'lider', [APR]: 'adm', [MARIA]: 'adm' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, APR, MARIA], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Líder'], [APR, 'Administración'], [MARIA, 'María Admin'], ['pepe@sistronic.com.co', 'Pepe Nuevo']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8781);
const b = await chromium.launch(); const errs = [];
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8781/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => central().lideres && central().lideres.length, null, { timeout: 15000 }).catch(() => {});
  return p;
}
const FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const sol = async id => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'solicitudes', id))).data(); }); return r; };
// 1. Ana envía
const pa = await abrir(ANA);
t('Ana: lider de su área = Luis', await pa.evaluate(() => liderDe(correoActual())) === LUIS);
// 1.60: OS obligatoria y fecha automática
await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Bogotá', responsable: 'Ana Prueba', cliente: 'Abbott', servicio: 'Mantenimiento', lineas: [{ c: 'Alimentación', v: 60000, n: 5 }] }); render(); });
t('sin OS no se puede enviar y avisa qué falta', await pa.evaluate(() => document.querySelector('#sf-ok').disabled && document.querySelector('#sf-falta').textContent === 'Falta: OS No.'), await pa.evaluate(() => document.querySelector('#sf-falta').textContent));
t('la fecha sale puesta y no se puede cambiar', await pa.evaluate(() => { const i = document.querySelector('#sf-fecha'); return i.readOnly && i.value === fmtFecha(todayISO()) && !document.querySelector('[data-sf="fecha"]'); }));
if (SHOT) await pa.screenshot({ path: path.join(SHOT, 'celular-falta-os.png') });
if (SHOT) { await pa.setViewportSize({ width: 1280, height: 760 }); await pa.waitForTimeout(400); await pa.screenshot({ path: path.join(SHOT, 'computador-falta-os.png') }); await pa.setViewportSize({ width: 420, height: 900 }); }
await pa.fill('[data-sf="os"]', '3201');
t('con la OS ya se puede enviar (la COT sigue opcional)', await pa.evaluate(() => !document.querySelector('#sf-ok').disabled && !SOL.form.cot));
await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Bogotá', responsable: 'Ana Prueba', cliente: 'Abbott', servicio: 'Mantenimiento', cot: '2231', os: '3201', fecha: '2020-01-01', lineas: [{ c: 'Alimentación', v: 60000, n: 5 }, { c: 'Alojamiento', v: 200000, n: 4 }] }); return solEnviar(); });
await pa.waitForFunction(() => Object.keys(SOL.mias).length && !SOL.enviando, null, { timeout: 15000 }).catch(() => {});
const idA = await pa.evaluate(() => Object.keys(SOL.mias)[0]); 
let x = await sol(idA); t('enviada en paso 1 con líder Luis', x && x.paso === 1 && x.lider === LUIS, JSON.stringify(x && { paso: x.paso, lider: x.lider }));
t('queda con la OS y con la fecha del día en que se envió', JSON.parse(x.d).os === '3201' && JSON.parse(x.d).fecha === await pa.evaluate(() => todayISO()), x.d);
// 2. Luis (líder) aprueba paso 1
const pl = await abrir(LUIS);
await pl.waitForFunction(id => SOL.todas[id], idA, { timeout: 15000 }).catch(() => {});
t('Luis: le toca (1 por aprobar)', await pl.evaluate(() => solPend()) === 1);
await pl.evaluate(f => { S.firma = f; }, FIRMA);
await pl.evaluate(id => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'sol'; SOL.admAbierta = id; render(); }, idA);
if (SHOT) await pl.screenshot({ path: path.join(SHOT, 'lider-paso1.png'), fullPage: true });
await pl.evaluate(() => solDecidir('aprobado')); await pl.waitForTimeout(1500);
x = await sol(idA); t('tras el líder: pendiente, paso 2, firma aprob1 de Luis', x.estado === 'pendiente' && x.paso === 2 && x.aprob1 && x.aprob1.por === LUIS, JSON.stringify({ e: x.estado, p: x.paso }));
t('Luis ya no la tiene por aprobar', await pl.evaluate(() => solPend()) === 0);
// Ana ve el recorrido
await pa.waitForTimeout(1000); await pa.evaluate(id => { tab = 'solicitudes'; SOL.abierta = id; render(); }, idA);
if (SHOT) await pa.screenshot({ path: path.join(SHOT, 'ana-recorrido.png'), fullPage: true });
t('Ana ve "Revisión de Administración" pendiente', await pa.evaluate(() => /Revisión de Administración/.test(document.body.innerText) && /Aprobada por el líder/.test(document.body.innerText)));
// 3. Administración da el OK
const pr = await abrir(APR);
await pr.waitForFunction(id => SOL.todas[id], idA, { timeout: 15000 }).catch(() => {});
t('Administración: 1 por revisar', await pr.evaluate(() => solPend()) === 1);
await pr.evaluate(f => { S.firma = f; }, FIRMA);
await pr.evaluate(id => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'sol'; SOL.admAbierta = id; render(); }, idA);
if (SHOT) await pr.screenshot({ path: path.join(SHOT, 'adm-paso2.png'), fullPage: true });
await pr.evaluate(() => solDecidir('aprobado')); await pr.waitForTimeout(1500);
x = await sol(idA); t('aprobada por Administración', x.estado === 'aprobado' && x.aprob && x.aprob.por === APR);
await pa.waitForFunction(id => S.viajes.some(v => v.solicitud && v.solicitud.id === id), idA, { timeout: 15000 }).catch(() => {});
console.log('viajeCreado', (await sol(idA)).viajeCreado, await pa.evaluate(() => S.viajes.length));
t('a Ana se le creó el viaje con el anticipo', await pa.evaluate(id => S.viajes.some(v => v.solicitud && v.solicitud.id === id && anticiposDe(v).some(a => a.valor === 1100000)), idA));
const pdf = await pa.evaluate(async id => { const x = SOL.mias[id]; const f = solFirmas(x); return { rev: f.rev && f.rev.por, apr: f.apr && f.apr.por }; }, idA);
t('firmas FO-AD-02: REVISÓ Administración, APROBÓ Luis', pdf.rev === APR && pdf.apr === LUIS, JSON.stringify(pdf));
// 4. Luis (líder) pide: directo a Administración
await pl.evaluate(() => { tab = 'solicitudes'; ponerModoAdmin(false); SOL.form = solNuevoForm({ ciudad: 'Cali', responsable: 'Luis Líder', cliente: 'Amcor', servicio: 'Visita', os: '3202', lineas: [{ c: 'Alimentación', v: 50000, n: 2 }] }); return solEnviar(); });
await pl.waitForFunction(() => Object.keys(SOL.mias).length && !SOL.enviando, null, { timeout: 15000 }).catch(() => {});
const idL = await pl.evaluate(() => Object.keys(SOL.mias)[0]); x = await sol(idL);
t('la del líder va directo al paso 2', x && x.paso === 2 && !x.lider, JSON.stringify(x && { paso: x.paso }));
await pr.waitForTimeout(1000);
t('Administración la tiene por revisar', await pr.evaluate(() => solPend()) === 1);
await pr.evaluate(id => { SOL.admAbierta = id; render(); }, idL); await pr.evaluate(() => solDecidir('aprobado')); await pr.waitForTimeout(1200);
x = await sol(idL); t('con el REVISÓ queda aprobada', x.estado === 'aprobado');
// 5. Admin: pantalla Quién aprueba (v1.21: por perfil, sin áreas)
const pd = await abrir(ADM);
await pd.evaluate(() => { ponerModoAdmin(false); tab = 'admin'; cfgAbierta = true; admVista = 'usuarios'; USR.tab = 'areas'; render(); }).catch(e => console.log(e.message));
await pd.waitForTimeout(2500); await pd.evaluate(() => render());
if (SHOT) await pd.screenshot({ path: path.join(SHOT, 'areas.png'), fullPage: true });
t('pantalla Quién aprueba (por perfil)', await pd.evaluate(() => /Quién aprueba las solicitudes/i.test(document.body.innerText) && !!document.querySelector('[data-aprob-agregar="ing"]') && !document.querySelector('[data-area-de]')));
// 6. v1.41: la revisión final por perfil: cualquiera con el perfil Administración puede dar el REVISÓ
const emp = async () => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'config/empresa'))).data(); }); return r; };
t('María (Administración) todavía no hace la revisión final', !(await emp()).revisores.includes(MARIA));
await pd.evaluate(() => guardarCentralFB({ revPerfiles: ['adm'], revFijos: revFijosLista() })); await pd.waitForTimeout(800);
let E = await emp(); t('al marcar el perfil Administración, revisores = Administración + María', E.revisores.includes(MARIA) && E.revisores.includes(APR) && E.revPerfiles[0] === 'adm', JSON.stringify(E.revisores));
await pd.evaluate(() => render()); await pd.waitForTimeout(300);
if (SHOT) await pd.screenshot({ path: path.join(SHOT, 'revision-por-perfil.png'), fullPage: true });
t('pantalla: casilla del perfil Administración marcada', await pd.evaluate(() => !!document.querySelector('[data-rev-perfil="adm"]:checked')));
await pl.evaluate(() => { SOL.form = solNuevoForm({ ciudad: 'Pasto', responsable: 'Luis Líder', cliente: 'Nestlé', servicio: 'Visita', os: '3202', lineas: [{ c: 'Alimentación', v: 40000, n: 2 }] }); return solEnviar(); });
await pl.waitForFunction(n => Object.keys(SOL.mias).length > n && !SOL.enviando, 1, { timeout: 15000 }).catch(() => {});
const idM = await pl.evaluate(idL => Object.keys(SOL.mias).find(k => k !== idL), idL);
const pm = await abrir(MARIA);
await pm.waitForFunction(id => SOL.todas[id], idM, { timeout: 15000 }).catch(() => {});
t('María: la tiene por revisar', await pm.evaluate(() => solPend()) === 1);
await pm.evaluate(f => { S.firma = f; }, FIRMA);
await pm.evaluate(id => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'sol'; SOL.admAbierta = id; render(); }, idM);
await pm.evaluate(() => solDecidir('aprobado')); await pm.waitForTimeout(1500);
x = await sol(idM); t('María da el REVISÓ y queda aprobada (el servidor lo permite)', x && x.estado === 'aprobado' && x.aprob && x.aprob.por === MARIA, JSON.stringify(x && { e: x.estado }));
await pd.evaluate(() => guardarCentralFB({ perfiles: { ...perfilesMapa(), 'maria@sistronic.com.co': 'ing' } })); await pd.waitForTimeout(800);
E = await emp(); t('si a María le quitan el perfil, sale de la revisión final', !E.revisores.includes(MARIA) && E.revisores.includes(APR), JSON.stringify(E.revisores));
console.log('errores:', errs);
console.log(`${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
