// 1.50: el correo de la solicitud trae el detalle y un botón que abre la app en esa solicitud, lista para aprobar. Correr con npm run todo.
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
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [LUIS, APR], areas: { ing: { nombre: 'Ingeniería', lider: LUIS } }, areaDe: { [ANA]: 'ing' }, liderDe: { [ANA]: LUIS }, lideres: [LUIS], revisores: [APR], perfiles: { [LUIS]: 'lider', [APR]: 'adm' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Líder'], [APR, 'Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(); const errs = [];
async function abrir(email, q = '') {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8782/' + q); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => central().lideres && central().lideres.length, null, { timeout: 15000 }).catch(() => {});
  // los correos no salen: se guardan para revisarlos
  await p.evaluate(() => { window.CORREOS = []; GW.valido = () => true; GW.mail = async (para, asunto, html) => { CORREOS.push({ para, asunto, html }); return {}; }; });
  return p;
}
const FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const sol = async id => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'solicitudes', id))).data(); }); return r; };
const verCorreo = async (html, nombre) => { if (!SHOT) return; const p = await b.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 2 });
  await p.setContent(`<div style="font-family:Arial;background:#f1f3f4;padding:14px"><div style="background:#fff;border-radius:8px;padding:18px 22px;box-shadow:0 1px 3px #0002">${html}</div></div>`); await p.screenshot({ path: path.join(SHOT, nombre), fullPage: true }); await p.close(); };

// 1. Ana envía: a Luis le llega el correo con el detalle y el botón
const pa = await abrir(ANA);
await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Barranquilla', responsable: 'Ana Prueba', cliente: 'Abbott', servicio: 'Mantenimiento preventivo', cot: '2231', os: '3201', lineas: [{ c: 'Alimentación', v: 60000, n: 5 }, { c: 'Alojamiento', v: 200000, n: 4 }, { c: 'Transporte', det: 'Taxis aeropuerto', v: 45000, n: 2 }] }); return solEnviar(); });
await pa.waitForFunction(() => Object.keys(SOL.mias).length && !SOL.enviando && CORREOS.length, null, { timeout: 15000 }).catch(() => {});
const idA = await pa.evaluate(() => Object.keys(SOL.mias)[0]);
const c1 = await pa.evaluate(() => CORREOS[0]);
t('el correo va al líder (Luis)', c1 && c1.para.includes(LUIS), JSON.stringify(c1 && c1.para));
t('el correo trae cada concepto con su valor', c1 && /Alimentación/.test(c1.html) && /Alojamiento/.test(c1.html) && /Taxis aeropuerto/.test(c1.html) && /1\.190\.000/.test(c1.html));
t('el correo trae el botón con el enlace a esa solicitud', c1 && c1.html.includes('https://proyectos1-collab.github.io/viaticos-sistronic/?sol=' + encodeURIComponent(idA)));
t('el correo trae el enlace a la app', c1 && c1.html.includes('href="https://proyectos1-collab.github.io/viaticos-sistronic/"'));
if (c1) await verCorreo(c1.html, '1-correo-lider.png');

// 2. Luis toca el botón del correo: la app abre en esa solicitud y aprueba con un toque
const pl = await abrir(LUIS, '?sol=' + encodeURIComponent(idA));
await pl.evaluate(f => { S.firma = f; }, FIRMA);
await pl.waitForFunction(id => SOL.admAbierta === id && modoAdmin, idA, { timeout: 15000 }).catch(() => {});
t('Luis: la app abre directo en la solicitud', await pl.evaluate(id => SOL.admAbierta === id && modoAdmin && ADM.tipo === 'sol', idA));
t('el enlace se quita de la barra de direcciones', await pl.evaluate(() => !location.search.includes('sol=')));
await pl.evaluate(() => render());
t('sale el recuadro "Viene del correo" con Aprobar', await pl.evaluate(() => !!document.querySelector('.sol-correo [data-act="sol-aprobar"]')));
if (SHOT) await pl.screenshot({ path: path.join(SHOT, '2-app-desde-correo.png') });
await pl.click('.sol-correo [data-act="sol-aprobar"]'); await pl.waitForTimeout(1500);
let x = await sol(idA); t('con un toque: aprobada en el paso 1', x.estado === 'pendiente' && x.paso === 2 && x.aprob1 && x.aprob1.por === LUIS, JSON.stringify({ e: x.estado, p: x.paso }));
const c2 = await pl.evaluate(() => CORREOS[0]);
t('a Administración le llega el correo con detalle y botón', c2 && c2.para.includes(APR) && /Alojamiento/.test(c2.html) && c2.html.includes('?sol=' + encodeURIComponent(idA)));
if (c2) await verCorreo(c2.html, '3-correo-administracion.png');

// 3. Administración también desde el correo
const pr = await abrir(APR, '?sol=' + encodeURIComponent(idA));
await pr.evaluate(f => { S.firma = f; }, FIRMA);
await pr.waitForFunction(id => SOL.admAbierta === id && modoAdmin, idA, { timeout: 15000 }).catch(() => {});
await pr.evaluate(() => render());
t('Administración: abre en la solicitud con el botón', await pr.evaluate(() => !!document.querySelector('.sol-correo [data-act="sol-aprobar"]')));
await pr.click('.sol-correo [data-act="sol-aprobar"]'); await pr.waitForTimeout(1500);
x = await sol(idA); t('con el REVISÓ queda aprobada', x.estado === 'aprobado' && x.aprob && x.aprob.por === APR);

// 4. Si alguien vuelve a abrir el correo, la app dice que ya no hay nada pendiente
const pl2 = await abrir(LUIS, '?sol=' + encodeURIComponent(idA));
await pl2.waitForFunction(id => SOL.admAbierta === id, idA, { timeout: 15000 }).catch(() => {});
await pl2.evaluate(() => render());
t('ya aprobada: avisa y no muestra Aprobar', await pl2.evaluate(() => /ya fue aprobada/.test(document.body.innerText) && !document.querySelector('[data-act="sol-aprobar"]')));
if (SHOT) await pl2.screenshot({ path: path.join(SHOT, '4-ya-aprobada.png') });

// 5. Quien no aprueba (Ana) abre el enlace de su propia solicitud: ve su solicitud
const pa2 = await abrir(ANA, '?sol=' + encodeURIComponent(idA));
await pa2.waitForFunction(id => SOL.abierta === id, idA, { timeout: 15000 }).catch(() => {});
t('Ana: el enlace abre su solicitud (sin aprobar)', await pa2.evaluate(id => SOL.abierta === id && tab === 'solicitudes' && !document.querySelector('[data-act="sol-aprobar"]'), idA));

console.log('errores:', errs); t('sin errores en la página', !errs.length, errs.join(' | '));
console.log(`${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
