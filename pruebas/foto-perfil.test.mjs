// 1.72: la foto y el nombre de Google se vuelven a leer al abrir la app (antes solo al iniciar sesión). Google simulado, sin emulador.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8798);
const b = await chromium.launch();
const YO = 'ana@sistronic.com.co', VIEJA = 'https://lh3.googleusercontent.com/a/vieja', NUEVA = 'https://lh3.googleusercontent.com/a/nueva';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
async function abrir({ correo = YO, vence = 3600e3, falla = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\//, r => { const u = r.request().url();
    if (/lh3\.googleusercontent/.test(u)) return r.fulfill({ contentType: 'image/png', body: PNG });
    if (/oauth2\/v3\/userinfo/.test(u) && !falla) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ email: correo, name: 'Ana Prueba', given_name: 'Ana', picture: NUEVA }) });
    return r.abort(); });
  await ctx.addInitScript(([e, v, foto]) => { if (localStorage.getItem('g:email')) return; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + v])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('g:perfil', JSON.stringify({ email: e, name: 'Ana Prueba', given_name: 'Ana', picture: foto })); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, [YO, vence, VIEJA]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8798/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && document.querySelector('.drw-u .avatar'), null, { timeout: 30000 }); await p.waitForTimeout(2500);
  return { p, ctx, errs };
}
const foto = p => p.evaluate(() => { const i = document.querySelector('.drw-u .avatar img'); return i ? i.src : ''; });
const guardado = p => p.evaluate(() => JSON.parse(localStorage.getItem('g:perfil') || '{}'));

{ const { p, ctx, errs } = await abrir();
  t('al abrir, el menú del computador cambia la foto vieja por la de Google', await foto(p) === NUEVA, await foto(p));
  t('queda guardada en el equipo', (await guardado(p)).picture === NUEVA); t('sin errores', !errs.length, errs.join(' | ')); await ctx.close(); }
{ const { p, ctx } = await abrir({ vence: -1000 });
  t('con el permiso vencido sigue la que había', await foto(p) === VIEJA, await foto(p));
  await p.evaluate(async () => { GW.tok = 'nuevo'; GW.exp = Date.now() + 3600e3; await GW.perfilRefrescar(); });
  t('y se actualiza al renovarlo', await foto(p) === NUEVA, await foto(p)); await ctx.close(); }
{ const { p, ctx } = await abrir({ correo: 'otra@sistronic.com.co' });
  t('si Google responde con otra cuenta no cambia nada', await foto(p) === VIEJA && await p.evaluate(() => GW.ls('email')) === YO); await ctx.close(); }
{ const { p, ctx } = await abrir({ falla: true });
  t('si Google no responde sigue la que había', await foto(p) === VIEJA); await ctx.close(); }
await b.close(); srv.close();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
