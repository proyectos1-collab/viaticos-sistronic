// Fase 4 (v1.18): con los datos en la base central, la copia oculta en Drive (viaticos-datos.json) es solo una copia de seguridad diaria.
// Revisa con un Drive simulado: que se lea y escriba una vez al día, que "Hacer copia ahora" la haga a mano, que una falla de Drive
// no frene la sincronización con la base central y que quien no pasó a la base central siga sincronizando por Drive como antes.
// Correr: firebase emulators:exec --only firestore,auth --project viaticos-sistronic-4507d "node fase4.test.mjs"
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const YO = 'proyectos1@sistronic.com.co';
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);

// Drive simulado: solo la carpeta privada de la app (appDataFolder)
const D = { files: {}, n: 0, lee: 0, escribe: 0, lista: 0, falla: false };
const datosDrive = () => { const f = Object.values(D.files).find(x => x.name === 'viaticos-datos.json'); return f ? JSON.parse(f.body) : null; };
const parte = (req) => { const b = /boundary=(\S+)/.exec(req.headers()['content-type'] || '')[1], ps = (req.postData() || '').split('--' + b); const meta = JSON.parse(ps[1].split('\r\n\r\n')[1].trim()); const body = ps[2].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''); return { meta, body }; };
async function drive(route) {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  const json = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
  if (D.falla) return json({ error: { message: 'Backend Error' } }, 500);
  if (m === 'GET' && u.pathname === '/drive/v3/files' && u.searchParams.get('spaces') === 'appDataFolder') { D.lista++; return json({ files: Object.values(D.files).map(f => ({ id: f.id, name: f.name, appProperties: f.props })) }); }
  let mm = /^\/drive\/v3\/files\/([^/]+)$/.exec(u.pathname);
  if (m === 'GET' && mm && u.searchParams.get('alt') === 'media') { const f = D.files[mm[1]]; if (!f) return json({}, 404); if (f.name === 'viaticos-datos.json') D.lee++; return route.fulfill({ status: 200, contentType: 'text/plain', body: f.body }); }
  if (m === 'POST' && u.pathname === '/upload/drive/v3/files') { const { meta, body } = parte(req), id = 'f' + (++D.n); D.files[id] = { id, name: meta.name, props: meta.appProperties || {}, body }; if (meta.name === 'viaticos-datos.json') D.escribe++; return json({ id }); }
  mm = /^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(u.pathname);
  if (m === 'PATCH' && mm) { const { meta, body } = parte(req), f = D.files[mm[1]]; f.body = body; f.props = meta.appProperties || f.props; if (f.name === 'viaticos-datos.json') D.escribe++; return json({ id: f.id }); }
  if (m === 'DELETE' && mm) { delete D.files[mm[1]]; return json({}); }
  return route.abort();
}

const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.route(/^https:\/\/www\.googleapis\.com\/(upload\/)?drive\/v3\/files/, drive); // la última ruta registrada se revisa primero
await ctx.addInitScript(e => {
  window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5));
  if (!localStorage.getItem('fb:mig:' + e)) localStorage.setItem('fb:mig:' + e, JSON.stringify({ ok: true, fecha: new Date().toISOString(), visto: true, viajes: 1, gastos: 0, anticipos: 0, cortes: 0 }));
}, YO);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8782/');
await p.waitForFunction(() => window.fsDatosListos && fsDatosListos(), null, { timeout: 30000 }).catch(() => {});
t('la app abre con los datos en la base central', await p.evaluate(() => fsDatosListos() && soloBase()));
const sync = () => p.evaluate(async () => { await sincronizar(false); for (let i = 0; i < 40 && (syncCorriendo || syncTimer); i++) await new Promise(r => setTimeout(r, 150)); return syncEstado.estado; });
const nuevoGasto = (id, valor) => p.evaluate(async ([id, valor]) => { if (!viaje()) { const n = nuevoViaje({ cliente: 'Prueba', servicio: 'S', ciudad: 'Cali' }); S.viajes.push(n); S.activo = n.id; await guardarYa(); } viaje().gastos.push({ id, fecha: todayISO(), concepto: 'ALIMENTACION', valor, pagadoPor: 'Empleado', soporte: 'Sí' }); await guardarYa(); }, [id, valor]);
const enBase = async id => { let x = false; await env.withSecurityRulesDisabled(async c => { const s = await c.firestore().collection('datos').doc(YO).collection('recs').doc('g%3A' + id).get(); x = s.exists; }); return x; };
const esperar = async (f, ms = 8000) => { for (let i = 0; i < ms / 200; i++) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };

console.log('Copia diaria');
await sync();
t('la primera vez del día se guarda la copia en Drive', !!datosDrive() && D.escribe >= 1, JSON.stringify(D));
t('y queda anotada la fecha de hoy', await p.evaluate(() => (respDe() || {}).dia === todayISO()));
const e0 = D.escribe, l0 = D.lee;
await nuevoGasto('g4a', 11111); const st = await sync();
t('un gasto nuevo se sincroniza bien', st === 'ok', st);
t('el gasto llega a la base central', await esperar(() => enBase('g4a')));
t('la copia en Drive NO se lee ni se reescribe otra vez el mismo día', D.escribe === e0 && D.lee === l0, JSON.stringify({ e0, l0, e: D.escribe, l: D.lee }));
t('el gasto todavía no está en la copia de Drive', !datosDrive().recs['g:g4a']);
await p.evaluate(() => { const r = respDe(); r.dia = '2000-01-01'; localStorage.setItem(respKey(), JSON.stringify(r)); });
await sync();
t('al día siguiente se vuelve a guardar la copia, con el gasto', D.escribe === e0 + 1 && !!datosDrive().recs['g:g4a'], JSON.stringify({ e0, e: D.escribe }));

console.log('Hacer copia ahora');
await nuevoGasto('g4b', 22222); await sync();
await p.evaluate(() => { cerrarSheet && cerrarSheet(); tab = 'config'; cfgAbierta = true; render(); });
const txt = await p.evaluate(() => document.body.innerText);
t('Configuración dice "Copia de seguridad diaria en su Drive · última: hoy"', /Copia de seguridad diaria en su Drive · última: hoy \d\d:\d\d/.test(txt));
const btn = p.locator('[data-act="copia-drive-ahora"]');
t('hay botón "Hacer copia ahora"', await btn.count() === 1);
if (OUT) await btn.scrollIntoViewIfNeeded().then(() => p.screenshot({ path: OUT + '/fase4-config.png' })).catch(() => {});
const e1 = D.escribe; await btn.click();
t('el botón guarda la copia en Drive con el gasto nuevo', await esperar(() => D.escribe === e1 + 1 && !!datosDrive().recs['g:g4b']), JSON.stringify({ e1, e: D.escribe }));
t('y avisa que quedó guardada', await esperar(() => p.evaluate(() => /Copia de seguridad guardada/.test(document.getElementById('toast').textContent))));

console.log('Drive caído');
D.falla = true; await nuevoGasto('g4c', 33333); const st2 = await sync();
t('si Drive falla, la sincronización sigue bien', st2 === 'ok', st2);
t('y el gasto llega a la base central igual', await esperar(() => enBase('g4c')));
D.falla = false;

console.log('Quien no pasó a la base central sigue como antes');
await p.evaluate(() => localStorage.setItem(fbOffKey(), '1'));
t('sin la base central no aplica la copia diaria', !(await p.evaluate(() => soloBase())));
const e2 = D.escribe; await nuevoGasto('g4d', 44444); await sync();
t('sincroniza por Drive en cada cambio (escribe la copia con el gasto)', D.escribe === e2 + 1 && !!datosDrive().recs['g:g4d'], JSON.stringify({ e2, e: D.escribe }));
const l2 = D.lee; await nuevoGasto('g4e', 55555); await sync();
t('y la vuelve a leer en la siguiente', D.lee > l2, JSON.stringify({ l2, l: D.lee }));
await p.evaluate(() => localStorage.removeItem(fbOffKey()));

t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
