// 2.11: consumo de Firebase, "en línea" solo en Usuarios y los viajes de todos sueltos al dejar el celular. Correr con npm run todo.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', FIRMA = '';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, String(d).slice(0, 900)); } };
const libre = f => env.withSecurityRulesDisabled(async c => f(c.firestore())), lee = async r => { let x; await libre(async d => { x = (await getDoc(doc(d, r))).data(); }); return x; };
const hoy = new Date().toISOString().slice(0, 10), dia = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
const rec = (k, d, viaje) => ({ k, t: k[0], mod: Date.now(), viaje, corte: '', j: JSON.stringify({ mod: Date.now(), d, f: {} }) });
const gasto = (id, valor) => libre(d => setDoc(doc(d, 'datos', ANA, 'recs', 'g%3A' + id), rec('g:' + id, { id, _viaje: 'v1', fecha: hoy, concepto: 'ALIMENTACION', valor, pagadoPor: 'Empleado' }, 'v1')));
const cupo = x => libre(d => setDoc(doc(d, 'config/cupo'), { d: dia, lect: 14000, esc: 1200, max: 19500, maxF: '2026-12-22', act: Date.now(), ...x }));
await libre(async d => {
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2026-01-01T00:00:00.000Z', aprobadores: [], liderPerfil: { ing: ADM } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [], bloqueados: [], externos: [], admins: [] });
  await setDoc(doc(d, 'usuarios', ANA), { email: ANA, nombre: 'Ana Prueba', viajes: [], ultima: '2026-01-01T00:00:00.000Z' });
  await setDoc(doc(d, 'datos', ANA, 'recs', 'v%3Av1'), rec('v:v1', { id: 'v1', cliente: 'Abbott', cot: '1-1', inicio: hoy, fin: hoy, trabajador: 'Ana Prueba', anticipos: [] }, 'v1'));
});
await gasto('g1', 10000); await cupo({});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8821);
const b = await chromium.launch(), errs = [];
async function abrir(email, nombre, ancho = 420, ua) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2, ...(ua ? { userAgent: ua } : {}) }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ name: n, nombre: n, email: e })); }, [email, nombre]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8821/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && central().liderPerfil, null, { timeout: 40000 }).catch(e => errs.push(email + ' no abrió: ' + e.message));
  await p.evaluate(f => { S.firma = f; window._sub = []; GW.valido = () => true; GW.mail = async () => ({}); GW.subir = async (x, n) => { _sub.push(n); return {}; }; GW.api = async () => ({ appProperties: { enviado: '2026-12-10T15:00:00.000Z' } }); window.admCargar = async () => {}; }, FIRMA);
  return p;
}
const hasta = async (f, ms = 12000) => { const z = Date.now() + ms; let r; while (!(r = await f()) && Date.now() < z) await new Promise(y => setTimeout(y, 150)); return r; };
const foto = async (p, n) => { if (OUT) { await p.waitForTimeout(3500); await (await p.$('#uso')).screenshot({ path: `${OUT}/${n}.png` }); } };
const a = await abrir(ADM, 'Andres Prueba', 420, 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36');
console.log('Cupo de Firebase');
await a.evaluate(() => { cerrarSheet(); tab = 'config'; render(); });
const uso = () => a.evaluate(() => (document.querySelector('#uso') || {}).textContent || '');
t('muestra lecturas, guardados y el día más alto', await hasta(async () => { const x = await uso(); return /14\.000 de 50\.000 lecturas \(28 %\)/.test(x) && /1\.200 de 20\.000/.test(x) && /19\.500 \(39 %\)/.test(x) && !/Si llega/.test(x); }), await uso()); await foto(a, 'normal');
t('sin aviso mientras no llega al 70 %', !(await a.evaluate(() => notiNoLeidas().some(x => x.id === 'Rcupo'))));
await cupo({ lect: 36000 }); t('al 70 % cambia sola y explica qué pasa', await hasta(async () => /72 %/.test(await uso()) && /Si llega al 100 %/.test(await uso())), await uso()); await foto(a, 'setenta');
t('y queda en la campana, una sola vez', await a.evaluate(() => notiNoLeidas().filter(x => x.id === 'Rcupo').length) === 1);
await a.evaluate(() => { notiAbrir('Rcupo'); }); await cupo({ lect: 36500 }); await a.waitForTimeout(800);
t('leído el del 70 %, no vuelve a salir hasta el 90 %', !(await a.evaluate(() => notiNoLeidas().some(x => x.id === 'Rcupo'))));
await cupo({ lect: 46000 }); t('al 90 % avisa otra vez', await hasta(() => a.evaluate(() => notiNoLeidas().some(x => x.id === 'Rcupo' && /92 %/.test(x.titulo)))));
await cupo({ act: Date.now() - 3 * 3600e3 }); t('si el servicio dejó de reportar, vuelve a la suma a mano', await hasta(async () => /aproximada/.test(await uso())), await uso());
t('la hora en que vuelve a cero', [2, 3].includes(await a.evaluate(() => cupoHora())));

console.log('En línea');
const an = await abrir(ANA, 'Ana Prueba', 420); const p1 = await hasta(async () => (await lee('uso/' + ANA) || {}).on);
t('la hora de cada persona queda aparte', !!p1);
await an.waitForTimeout(5000); await an.evaluate(() => fbPublicarUsuario()); await an.waitForTimeout(800); const u1 = (await lee('usuarios/' + ANA)).ultima;
await an.evaluate(async () => { await presenciaPublicar(); await fbPublicarUsuario(); }); await an.waitForTimeout(500);
t('la ficha no se vuelve a guardar si no cambió', (await lee('usuarios/' + ANA)).ultima === u1 && (await lee('uso/' + ANA)).on > p1);
t('fuera de Usuarios no se lee', await a.evaluate(() => !PRES.off));
await libre(d => setDoc(doc(d, 'usuarios', ANA), { ultima: '2026-01-01T00:00:00.000Z' }, { merge: true }));
await a.evaluate(() => { tab = 'admin'; admVista = 'usuarios'; cfgAbierta = true; render(); });
t('en Usuarios sale en línea', await hasta(() => a.evaluate(() => [...document.querySelectorAll('.item.usr')].some(x => /Ana Prueba/.test(x.textContent) && /en línea/.test(x.textContent)))));
await a.evaluate(() => { tab = 'config'; render(); }); t('al salir deja de leer', await hasta(() => a.evaluate(() => !PRES.off), 5000));

console.log('Viajes de todos');
await a.evaluate(() => { ponerModoAdmin(true); tab = 'inicio'; ADM.vista = 'ds'; render(); fbEscuchar(); }); await a.waitForTimeout(500);
t('Documentos soporte no los carga', await a.evaluate(() => !CURSO.on));
const ver = () => a.evaluate(() => { const x = cursoTodos().find(y => y.v.id === 'v1'); return x ? x.v.gastos.reduce((s, g) => s + g.valor, 0) : 0; });
await a.evaluate(() => { ADM.vista = 'curso'; cursoIniciar(); render(); }); t('Proyectos en curso sí', await hasta(async () => await ver() === 10000), await ver());
const oculta = si => a.evaluate(s => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, si);
await oculta(true); t('en esa pantalla no se sueltan al dejar la app', await a.evaluate(() => CURSO.on)); await oculta(false);
await gasto('g2', 5000); t('y siguen en vivo', await hasta(async () => await ver() === 15000), await ver());
await a.evaluate(() => { ADM.vista = 'leg'; render(); }); await oculta(true); const n = await a.evaluate(() => [CURSO.on, CURSO.offs.length]); await oculta(false);
t('en otra pantalla se sueltan al dejar la app', n[0] === false && n[1] === 0, n.join()); t('lo cargado sigue ahí', await ver() === 15000);
await gasto('g3', 1000); await a.waitForTimeout(700); t('mientras tanto no lee', await ver() === 15000);
const vio = await a.evaluate(async () => { const o = new Set(), z = setInterval(() => { const x = cursoTodos().find(y => y.v.id === 'v1'); o.add(x ? x.v.gastos.reduce((s, g) => s + g.valor, 0) : 0); }, 5); ADM.vista = 'curso'; cursoIniciar(); render(); await new Promise(r => setTimeout(r, 4000)); clearInterval(z); return [...o]; });
t('al volver se pone al día, sin pasar por cero', vio.at(-1) === 16000 && !vio.includes(0), vio.join());
await gasto('g4', 500); t('y sigue en vivo', await hasta(async () => await ver() === 16500), await ver());

console.log('Cuenta de lecturas');
const cta = () => a.evaluate(() => ({ n: lectLeer().n, w: LECT.w })), c0 = await cta();
await a.evaluate(async () => { const m = FBX.M; await m.setDoc(m.doc(FBX.db, 'uso', FBX.email), { on: 'x' }, { merge: true }); const b = m.writeBatch(FBX.db); b.set(m.doc(FBX.db, 'uso', FBX.email), { on: 'y' }, { merge: true }); await b.commit(); }); const c1 = await cta();
t('cuenta los guardados, también los de un lote', c1.w === c0.w + 2 && c1.n >= c0.n + 2, JSON.stringify([c0, c1]));
const re = await a.evaluate(() => { // con una base de mentira, para que nada más de la app sume en el medio
  const ls = lectSumar, hora = localStorage.getItem('fb:lcon:p'), sn = (size, fromCache, c) => ({ size, docs: [], docChanges: () => Array(c), metadata: { fromCache } }), una = min => {
    let n = 0, f; lectSumar = k => { n += k; }; localStorage.setItem('fb:lcon:p', String(Date.now() - min * 60000)); const off = lectEnvolver({ onSnapshot: (q, cb) => { f = cb; return () => {}; } }).onSnapshot({}, () => {});
    f(sn(40, true, 40)); f(sn(41, false, 1)); off(); return n; };
  try { return [una(45), una(10)]; } finally { lectSumar = ls; localStorage.setItem('fb:lcon:p', hora || ''); } });
t('reconectar tras 30 minutos cuenta la consulta completa; antes, solo lo que cambió', re.join() === '42,2', re.join());
const pu = await a.evaluate(() => { const s = [...LECT.q].reduce((x, q) => x + q.n + 1, 0), x = lectLeer().n; LECT.tick = Date.now() - 3600e3; lectPulso(); const d = lectLeer().n - x; lectPulso(); return [s, d, lectLeer().n - x]; });
t('al despertar el celular también, y una sola vez', pu[0] > 5 && pu[1] === pu[0] && pu[2] === pu[0], pu.join());
await a.evaluate(() => presenciaPublicar()); await a.waitForTimeout(500); { const u = await lee('uso/' + ADM), m = Object.values(u).find(x => x && x.d === dia); t('y lo publica para que el servicio lo sume', m && m.n > 0 && m.w > 0, JSON.stringify(u)); }
t('sin errores', !errs.length, errs.join(' | '));
console.log(`\n${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
