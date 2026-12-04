// 1.39: quien ingresa sin viajes no ve un "Viaje sin nombre": no sale ninguno hasta que cree uno. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8781);
const b = await chromium.launch();
async function abrir(email, antes) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8781/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8781/');
  await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
console.log('Cuenta nueva, sin viajes');
{
  const { p, errs, ctx } = await abrir('nuevo@sistronic.com.co');
  await p.evaluate(() => { try { cerrarSheet(); } catch {} tab = 'inicio'; render(); });
  const r = await p.evaluate(() => ({ n: S.viajes.length, titulo: $('#trip-name').textContent, main: $('#main').innerText }));
  t('no se crea ningún viaje', r.n === 0, r.n);
  t('no sale "Viaje sin nombre"', !/sin nombre/i.test(r.titulo + r.main), r.titulo);
  t('sale el aviso para crear un viaje', /Todavía no tiene viajes/.test(r.main), r.main.slice(0, 200));
  if (OUT) (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/1-sin-viajes.png' }));
  for (const tb of ['gastos', 'resumen', 'legal', 'viaje']) { await p.evaluate(x => { tab = x; render(); }, tb); t('pestaña ' + tb + ' sin viaje no falla', /Todavía no tiene viajes/.test(await p.evaluate(() => $('#main').innerText))); }
  await p.evaluate(() => { const x = document.createElement('button'); x.dataset.act = 'nuevo-gasto'; document.body.appendChild(x); x.click(); x.remove(); }); // el de la barra y el del menú await p.waitForTimeout(300);
  t('"Registrar" sin viaje abre "Nuevo viaje"', await p.evaluate(() => /Qué va a legalizar/.test($('#sheet').innerText)));
  if (OUT) (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/2-registrar-pide-viaje.png' }));
  await p.evaluate(() => document.querySelector('[data-act="new-trip-tipo"][data-v="proyecto"]').click()); await p.waitForTimeout(300);
  t('la primera vez pide su cédula', await p.evaluate(() => !!document.querySelector('[data-nv="cedula"]')));
  await p.evaluate(() => { Object.assign(NV, { trabajador: 'Nuevo Prueba', cedula: '123', cliente: 'Cliente X', servicio: 'Montaje', ciudad: 'Cali' }); pintarFormViaje(false); nvRevisar(); });
  t('sin COT ni OS no deja crear el viaje', await p.evaluate(() => $('#nv-ok').disabled && /COT, OS/.test($('#nv-falta').textContent)), await p.evaluate(() => $('#nv-falta').textContent));
  await p.evaluate(() => { Object.assign(NV, { cot: '12-3', os: '4501' }); pintarFormViaje(false); nvRevisar(); });
  t('con todo lleno se puede crear', await p.evaluate(() => !$('#nv-ok').disabled));
  if (OUT) (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/2b-nuevo-viaje-lleno.png' }));
  await p.evaluate(() => document.querySelector('#nv-ok').click()); await p.waitForTimeout(800);
  const r2 = await p.evaluate(() => ({ n: S.viajes.length, titulo: $('#trip-name').textContent }));
  t('al crear el viaje, ese es el único', r2.n === 1 && /Cliente X/.test(r2.titulo), JSON.stringify(r2));
  if (OUT) { await p.evaluate(() => { tab = 'inicio'; render(); }); (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/3-viaje-creado.png' })); }
  await p.evaluate(() => hojaNuevoViaje()); await p.evaluate(() => document.querySelector('[data-act="new-trip-tipo"][data-v="proyecto"]').click()); await p.waitForTimeout(300);
  t('el segundo viaje ya no pide nombre ni cédula', await p.evaluate(() => !document.querySelector('[data-nv="trabajador"]') && !document.querySelector('[data-nv="cedula"]') && /Nuevo Prueba · C\.C\. 123/.test($('#sheet').innerText)));
  if (OUT) (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/4-segundo-viaje.png' }));
  await p.evaluate(() => cerrarSheet());
  await p.evaluate(() => { tab = 'viaje'; render(); });
  t('la pestaña Viaje ya no muestra los datos del viaje', await p.evaluate(() => !document.querySelector('#main [data-vf]') && !/4501/.test($('#main').innerText) && /Anticipos/.test($('#main').innerText)));
  if (OUT) (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/5-pestana-viaje.png' }));
  await p.evaluate(() => document.querySelector('[data-act="trips"]').click()); await p.waitForTimeout(300);
  t('la lista de viajes tiene Editar y Eliminar', await p.evaluate(() => !!document.querySelector('.trip-list [data-act="vj-editar"]') && !!document.querySelector('.trip-list [data-act="vj-borrar"]')));
  if (OUT) (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/6-lista-viajes.png' }));
  await p.evaluate(() => document.querySelector('.trip-list [data-act="vj-editar"]').click()); await p.waitForTimeout(300);
  t('Editar abre los datos del viaje', await p.evaluate(() => /Datos del viaje/.test($('#sheet').innerText) && NV.os === '4501'));
  await p.evaluate(() => { NV.ciudad = 'Bogotá'; pintarFormViaje(false); nvRevisar(); document.querySelector('#nv-ok').click(); }); await p.waitForTimeout(600);
  t('Editar cambia el viaje', await p.evaluate(() => viaje().ciudad === 'Bogotá'));
  await p.evaluate(() => document.querySelector('[data-act="trips"]').click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('.trip-list [data-act="vj-borrar"]').click()); await p.waitForTimeout(300);
  t('Eliminar pide confirmar en la lista', await p.evaluate(() => !!document.querySelector('.trip-list [data-act="del-trip-ok"]')));
  if (OUT) (await p.evaluate(() => { $('#toast').hidden = true; }), await p.screenshot({ path: OUT + '/7-eliminar.png' }));
  await p.evaluate(() => document.querySelector('.trip-list [data-act="del-trip-ok"]').click()); await p.waitForTimeout(800);
  t('Eliminar viaje lo borra y vuelve a "Todavía no tiene viajes"', await p.evaluate(() => S.viajes.length === 0 && /Todavía no tiene viajes/.test($('#main').innerText)));
  t('sin errores en la página', !errs.length, errs.join(' | '));
  await ctx.close();
}
console.log('Equipo que ya tenía el "Viaje sin nombre" vacío');
{
  const { p, errs, ctx } = await abrir('viejo@sistronic.com.co', async () => {
    const v1 = nuevoViaje(), v2 = nuevoViaje({ cliente: 'Real', servicio: 'S', cot: '1-2' }); v2.gastos.push({ id: 'gx', fecha: todayISO(), concepto: 'TRANSPORTE', valor: 5000, pagadoPor: 'Empleado' });
    const v3 = nuevoViaje(); v3.anticipos = [{ id: 'a1', fecha: todayISO(), valor: 100000, destino: 'empleado' }];
    S.viajes = [v1, v2, v3]; S.activo = v1.id; await guardarYa();
  });
  const r = await p.evaluate(() => ({ n: S.viajes.length, cli: S.viajes.map(v => v.cliente || '(vacío)').join(','), titulo: $('#trip-name').textContent }));
  t('se quita el viaje en blanco y quedan los que tienen datos', r.n === 2 && /Real/.test(r.cli), JSON.stringify(r));
  t('el viaje en blanco con anticipo se conserva', r.n === 2);
  t('sin errores en la página', !errs.length, errs.join(' | '));
  await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
