// 1.75: mientras la app termina de abrir (llegan datos y el menú se vuelve a pintar) la lista del menú no se devuelve arriba. Google simulado, sin emulador.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = p === '/index.html' && process.env.INDEX ? process.env.INDEX : path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8799);
const b = await chromium.launch();
const YO = 'proyectos1@sistronic.com.co';
async function abrir(viewport, tactil) {
  const ctx = await b.newContext({ viewport, hasTouch: tactil, isMobile: tactil, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(e => { localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('g:perfil', JSON.stringify({ email: e, name: 'Ana Prueba', given_name: 'Ana' })); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, YO);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8799/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && !document.querySelector('#splash'), null, { timeout: 30000 });
  return { p, ctx, errs };
}
const pos = p => p.evaluate(() => Math.round(document.querySelector('.drw-b').scrollTop));
const bajar = p => p.evaluate(() => { const c = document.querySelector('.drw-b'); c.scrollTop = 200; return Math.round(c.scrollTop); });

for (const [n, vp, tactil] of [['celular', { width: 390, height: 600 }, true], ['computador', { width: 1280, height: 500 }, false]]) {
  const { p, ctx, errs } = await abrir(vp, tactil);
  if (tactil) { await p.click('#menu-btn'); await p.waitForTimeout(400); }
  const y = await bajar(p); t(`${n}: el menú se puede desplazar`, y > 100, y);
  // lo que pasa de verdad en los primeros segundos: se mira la posición mientras la app termina de cargar
  let min = y; for (let i = 0; i < 40; i++) { await p.waitForTimeout(150); min = Math.min(min, await pos(p)); }
  t(`${n}: no se devuelve mientras abre`, min === y, `${y} → ${min}`);
  await bajar(p); await p.evaluate(() => { for (let i = 0; i < 5; i++) { render(); pintarMenu(); } });
  t(`${n}: ni al volver a pintar la pantalla`, await pos(p) === y, await pos(p));
  // con un dato nuevo cambia el texto, sin mover la lista ni rehacer los botones que siguen igual
  const r = await p.evaluate(() => { const cfg = document.querySelector('.drw-b [data-act="config"]'); PRES.off = () => {}; USR.lista = [{ email: 'x@sistronic.com.co', ultima: new Date().toISOString() }]; pintarMenu(); return { txt: document.querySelector('.drw-b').textContent.includes('1 en línea'), igual: cfg === document.querySelector('.drw-b [data-act="config"]') }; });
  t(`${n}: un dato nuevo sí sale en el menú`, r.txt); t(`${n}: el resto del menú queda igual`, r.igual); t(`${n}: y no se mueve`, await pos(p) === y, await pos(p));
  if (tactil) {
    await p.evaluate(() => cerrarMenu()); await p.waitForTimeout(300); await p.click('#menu-btn'); await p.waitForTimeout(300);
    t(`${n}: al abrirlo otra vez empieza arriba`, await pos(p) === 0, await pos(p));
    await p.click('.drw-b [data-act="config"]'); await p.waitForTimeout(300);
    t(`${n}: los botones siguen funcionando`, await p.evaluate(() => tab === 'config' && !menuAbierto()));
    // la pantalla de atrás tampoco salta al volver a pintarse
    const h = await p.evaluate(() => { scrollTo(0, 250); const a = scrollY; for (let i = 0; i < 5; i++) render(); return [a, scrollY]; });
    t(`${n}: la pantalla no salta al volver a pintarse`, h[0] > 100 && h[0] === h[1], h.join(' → '));
  }
  t(`${n}: sin errores`, !errs.length, errs.join(' | ')); await ctx.close();
}
await b.close(); srv.close();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
