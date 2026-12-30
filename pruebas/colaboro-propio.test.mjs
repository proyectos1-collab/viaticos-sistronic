// 1.96: el viaje donde se colabora sale en la lista de viajes y se abre con las mismas pestañas que uno propio, sin tocar los viajes de la persona. Correr con npm run todo.
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOT = process.env.OUT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const hoy = new Date().toISOString().slice(0, 10), ahora = Date.now();
const rec = (k, d, viaje) => ({ k, t: k.split(':')[0], mod: ahora, viaje, corte: '', j: JSON.stringify({ mod: ahora, d, f: {} }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR], perfiles: { [APR]: 'adm', [LUIS]: 'ing' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Pérez'], [APR, 'Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8797);
const b = await chromium.launch(); const errs = [];
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); if (!localStorage.getItem('fb:mig:' + e)) localStorage.setItem('fb:mig:' + e, JSON.stringify({ ok: true, fecha: new Date().toISOString(), visto: true, viajes: 0, gastos: 0, anticipos: 0, cortes: 0 })); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8797/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  return p;
}
const shot = (p, n) => SHOT ? p.screenshot({ path: path.join(SHOT, n + '.png'), fullPage: true }) : null;
const leer = async ruta => { let r; await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), ruta)); r = s.exists() ? s.data() : null; }); return r; };
const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';


const espera = (p, f, a, ms = 25000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true).catch(() => false);
const duerme = ms => new Promise(r => setTimeout(r, ms));
const nuevoDe = (p, d) => p.evaluate(async d => { const v = nuevoViaje(d); S.viajes.push(v); S.activo = v.id; await guardar(); tab = 'inicio'; render(); return v.id; }, d);
const base = { cliente: 'Empacor', cot: '56-7', os: '900', servicio: 'Migración drivers', ciudad: 'Cali', inicio: hoy, fin: hoy, trabajador: 'Ana Prueba', cedula: '123', anticipos: [{ id: 'a1', fecha: hoy, valor: 500000, destino: 'cuenta' }], colab: [LUIS], colabF: { [LUIS]: Date.now() } };
const pa = await abrir(ANA), pl = await abrir(LUIS);
await pl.evaluate(async () => { S.perfil = { trabajador: 'Luis Pérez', cedula: '456', lugar: 'Yumbo' }; await guardar(); });
await duerme(3000);
const llenar = async (valor, prov, fac) => { await pl.fill('#g-valor', String(valor)); await pl.fill('#g-prov', prov); await pl.fill('#g-factura', fac); await pl.fill('#g-nit', '900123456').catch(() => {}); await pl.evaluate(f => { fotoTmp = f; editando.concepto = 'Alimentación'; }, FOTO); await pl.evaluate(() => guardarGasto()); await duerme(900); };
const txt = sel => pl.evaluate(s => document.querySelector(s).innerText, sel);

console.log('\n1. Luis tiene un viaje propio y colabora en uno de Ana con anticipo');
const PROPIO = await nuevoDe(pl, { cliente: 'Siemens', cot: '31-0', os: '700', servicio: 'Mantenimiento', ciudad: 'Yumbo', inicio: hoy, fin: hoy, trabajador: 'Luis Pérez', cedula: '456', anticipos: [{ id: 'a2', fecha: hoy, valor: 2800000, destino: 'cuenta' }] });
const V = await nuevoDe(pa, { ...base, gastos: [{ id: 'ga1', fecha: hoy, concepto: 'Alojamiento', proveedor: 'Hotel Cali', valor: 74000, pagadoPor: 'Empleado', factura: 'H1', soporte: 'Sí', foto: false }] }), K = ANA + '__' + V;
t('a Luis le llega el viaje', await espera(pl, k => CO.lista[k] && (CO.lista[k].resumen || []).length === 1, K));
t('sigue en su viaje propio, sin el recuadro aparte', /Siemens/.test(await txt('#trip-name')) && !/donde colaboro/i.test(await txt('body')));
await pl.click('#trip-btn'); await duerme(500);
t('la lista trae los dos, con la marca y el responsable', /En curso \(2\)/.test(await txt('#sheet')) && /👥 Colabora/.test(await txt('#sheet')) && /Responsable: Ana Prueba/.test(await txt('#sheet')));
t('el viaje de Ana no tiene Editar ni Eliminar', await pl.evaluate(() => { const f = document.querySelector('#sheet [data-act="co-abrir"]').closest('.vj-fila'); return !f.querySelector('.vj-acc') && document.querySelectorAll('#sheet .vj-acc').length === 1; }));
if (SHOT) await pl.screenshot({ path: path.join(SHOT, '1-lista.png') });
await pl.click('#sheet [data-act="co-abrir"]'); await duerme(500);
t('al tocarlo queda abierto en las mismas pestañas', /Empacor · COT 56-7/.test(await txt('#trip-name')) && !(await pl.evaluate(() => $('#sheet').innerHTML)) && await pl.evaluate(() => document.querySelectorAll('#tabs [data-tab]').length === 4));
t('el viaje propio activo no cambia', await pl.evaluate(id => S.activo === id && viaje().id === id, PROPIO));

console.log('\n2. Registrar');
await pl.click('#tabs [data-act="nuevo-gasto"]'); await duerme(300);
t('Registrar abre el gasto en el viaje de Ana', /Empacor/.test(await txt('#sheet .g-viaje')) && /Responsable: Ana Prueba/.test(await txt('#sheet .g-viaje')));
await llenar(38000, 'Restaurante El Paso', 'FE-991');
t('al guardar sigue en el viaje de Ana, con el gasto en Inicio', /Empacor/.test(await txt('#trip-name')) && /38\.000/.test(await txt('#main .hero')) && /El Paso/.test(await txt('#main')) && !(await pl.evaluate(() => $('#sheet').innerHTML)));
t('el gasto no queda en el viaje propio', await pl.evaluate(() => S.viajes.every(v => !v.gastos.length)));
t('Ana lo recibe', await espera(pa, id => S.viajes.find(v => v.id === id).gastos.some(g => g.por && g.valor === 38000), V));
t('gastado por todos: $112.000', await espera(pl, () => /112\.000/.test($('#main').innerText)));
await shot(pl, '2-inicio');
await pl.click('#tabs [data-tab="gastos"]'); await duerme(300);
t('Gastos separa los suyos y los de los demás', /Mis gastos \(1\)/i.test(await txt('#main')) && /De los demás \(1\)/i.test(await txt('#main')) && /Hotel Cali/.test(await txt('#main')));
await shot(pl, '3-gastos');
await pl.click('#main [data-act="co-edit"]'); await duerme(400);
await pl.fill('#g-valor', '42000'); await pl.evaluate(() => guardarGasto()); await duerme(900);
t('corrige el suyo y sigue en Gastos', /42\.000/.test(await txt('#main')) && await pl.evaluate(() => tab === 'gastos'));
await pl.click('#tabs [data-tab="legal"]'); await duerme(300);
t('Legalizar dice quién la envía y no deja enviarla', /La envía Ana Prueba/.test(await txt('#main')) && await pl.evaluate(() => !document.querySelector('#main [data-act="ir-enviar"], #main [data-act="drive-xlsx"]')));
await shot(pl, '4-legalizar');
await pl.click('#tabs [data-tab="viaje"]'); await duerme(300);
t('Viaje trae los datos y Salir, sin anticipos', /Responsable\s*Ana Prueba/.test(await txt('#main')) && /Salir de este viaje/.test(await txt('#main')) && !/500\.000/.test(await txt('#main')));
await shot(pl, '5-viaje');

console.log('\n3. Recargar, cambiar de viaje y envío');
await pl.reload(); await pl.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
t('si la app se recarga, vuelve al viaje de Ana', await espera(pl, () => /Empacor/.test($('#trip-name').textContent)));
await pl.evaluate(() => { tab = 'inicio'; render(); });
await pa.evaluate(async id => { marcarRevision(S.viajes.find(x => x.id === id), 'enviado'); await guardar(); colabRevisar(); }, V);
t('cuando Ana la envía, se ve bloqueado', await espera(pl, () => /ya envió la legalización/.test($('#main').innerText)));
t('ya no ofrece registrar', await pl.evaluate(() => !document.querySelector('#main [data-act="nuevo-gasto"]') && document.querySelector('#tabs .tab-nuevo').getAttribute('aria-disabled') === 'true'));
await pl.click('#trip-btn'); await duerme(400);
await pl.click(`#sheet [data-trip="${PROPIO}"]`); await duerme(500);
t('vuelve a su viaje propio aunque ya era el activo', /Siemens/.test(await txt('#trip-name')));
await pl.click('#tabs [data-act="nuevo-gasto"]'); await duerme(300);
t('y Registrar vuelve a ser en el suyo', /Siemens/.test(await txt('#sheet .g-viaje')));
await llenar(15000, 'Papelería', 'P-1');
t('ese gasto queda solo en su viaje', await pl.evaluate(id => S.viajes.find(v => v.id === id).gastos.length === 1, PROPIO) && /Siemens/.test(await txt('#trip-name')));

await pl.evaluate(k => abrirColab(k), K); await pl.evaluate(() => { tab = 'resumen'; render(); });
t('Resumen y gráficas es de los viajes propios: vuelve al suyo', /Siemens/.test(await txt('#trip-name')) && await pl.evaluate(() => !coVista()));
console.log('\n4. Lo quitan mientras lo está viendo');
const V2 = await nuevoDe(pa, { ...base, cliente: 'Abbott', cot: '12-3' }), K2 = ANA + '__' + V2;
await espera(pl, k => CO.lista[k], K2); await pl.evaluate(k => abrirColab(k), K2); await duerme(300);
await pa.evaluate(async id => { S.activo = id; await colabQuitar('luis@sistronic.com.co'); }, V2);
t('vuelve a su viaje propio', await espera(pl, () => /Siemens/.test($('#trip-name').textContent)));
const pc = await pl.context().newPage(); await pc.setViewportSize({ width: 1280, height: 800 }); await pc.goto('http://localhost:8797/'); await espera(pc, k => window.CO !== null && typeof CO !== 'undefined' && CO.lista[k], K); await pc.evaluate(k => abrirColab(k), K); await duerme(600);
t('en computador también', /Empacor/.test(await pc.evaluate(() => $('#trip-name').textContent)) && await pc.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(pc, '6-pc'); await pc.click('#trip-btn'); await duerme(500); await shot(pc, '7-pc-lista');

console.log('errores:', errs); console.log(`\n${ok} bien, ${mal} mal`);
await b.close(); srv.close(); await env.cleanup(); process.exit(mal || errs.length ? 1 : 0);
