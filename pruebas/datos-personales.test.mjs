// 1.44: cada persona cambia sus datos personales (nombre, cédula, ciudad) en Configuración. Correr con el emulador (npm run todo).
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
  const ctx = await b.newContext({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8781/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8781/');
  await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
console.log('1.44: datos personales en Configuración');
{
  const { p, errs, ctx } = await abrir('juan@sistronic.com.co', async () => {
    S.perfil = { trabajador: 'Juan Perez', cedula: '1144', lugar: 'Yumbo' };
    const v1 = nuevoViaje({ cliente: 'Abbott', servicio: 'Montaje', cot: '12-3', os: '4501', ciudad: 'Cali' });
    const v2 = nuevoViaje({ cliente: 'Amcor', servicio: 'Visita', cot: '9-1', os: '4400', ciudad: 'Bogotá' }); v2.revision = { estado: 'enviado' };
    S.viajes = [v1, v2]; S.activo = v1.id; await guardarYa();
  });
  await p.evaluate(() => abrirConfig()); await p.waitForTimeout(400);
  t('Configuración tiene "Sus datos personales"', await p.evaluate(() => /Sus datos personales/i.test($('#main').textContent) && !!document.querySelector('[data-pd="trabajador"]')));
  t('muestra el nombre, la cédula y la ciudad guardados', await p.evaluate(() => ['trabajador', 'cedula', 'lugar'].map(k => document.querySelector(`[data-pd="${k}"]`).value).join('|') === 'Juan Perez|1144|Yumbo'));
  t('sin cambios, Guardar está apagado', await p.evaluate(() => $('#pd-ok').disabled));
  t('es para todos los perfiles (esta cuenta es de Ingeniería)', await p.evaluate(() => miRol() === 'ing' || !puede('usr')));
  if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/1-datos-personales.png' }); }
  const escribe = async (k, x) => { await p.fill(`[data-pd="${k}"]`, x); };
  await escribe('cedula', '');
  await p.evaluate(() => document.querySelector('#pd-ok').click()); await p.waitForTimeout(300);
  t('sin cédula no guarda', await p.evaluate(() => S.perfil.cedula === '1144' && /cédula/.test($('#datos-cfg').innerText)));
  await escribe('trabajador', 'Juan Camilo Pérez Gómez'); await escribe('cedula', '1.144.555.666'); await escribe('lugar', 'Cali');
  t('con cambios, Guardar se prende', await p.evaluate(() => !$('#pd-ok').disabled));
  await p.evaluate(() => document.querySelector('#pd-ok').click()); await p.waitForTimeout(600);
  const r = await p.evaluate(() => ({ per: S.perfil, v1: S.viajes[0], v2: S.viajes[1], msg: $('#datos-cfg').innerText, res: datosResumen().nombre }));
  t('guarda el perfil (cédula solo números)', r.per.trabajador === 'Juan Camilo Pérez Gómez' && r.per.cedula === '1144555666' && r.per.lugar === 'Cali', JSON.stringify(r.per));
  t('cambia el viaje en curso', r.v1.trabajador === 'Juan Camilo Pérez Gómez' && r.v1.cedula === '1144555666' && r.v1.lugar === 'Cali');
  t('no toca la legalización enviada', r.v2.trabajador === 'Juan Perez' && r.v2.cedula === '1144');
  t('avisa cuántos viajes cambió', /1 viaje en curso/.test(r.msg), r.msg);
  t('la lista de usuarios toma el nombre nuevo', r.res === 'Juan Camilo Pérez Gómez', r.res);
  if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/2-guardado.png' }); }
  await p.evaluate(() => hojaNuevoViaje()); await p.evaluate(() => document.querySelector('[data-act="new-trip-tipo"][data-v="proyecto"]').click()); await p.waitForTimeout(300);
  t('Nuevo viaje usa los datos nuevos', await p.evaluate(() => /Juan Camilo Pérez Gómez · C\.C\. 1144555666/.test($('#sheet').innerText)));
  if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; }); await p.screenshot({ path: OUT + '/3-nuevo-viaje.png' }); }
  await p.evaluate(() => cerrarSheet());
  t('sin errores en la página', !errs.length, errs.join(' | '));
  await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
