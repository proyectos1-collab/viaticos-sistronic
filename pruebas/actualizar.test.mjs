// 1.89: que las actualizaciones no se noten. Una versión nueva no recarga la app frente a la persona, y al llegar datos solo cambia lo distinto. Google simulado, sin emulador.
import { chromium } from 'playwright';
import fs from 'fs'; import os from 'os'; import https from 'https'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'via-')), K = path.join(dir, 'k.pem'), C = path.join(dir, 'c.pem'); // el service worker solo se registra con https
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', K, '-out', C, '-days', '2', '-subj', '/CN=localhost'], { stdio: 'ignore' });
let version = 'a';
const srv = https.createServer({ key: fs.readFileSync(K), cert: fs.readFileSync(C) }, (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = p === '/index.html' && process.env.INDEX ? process.env.INDEX : path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' });
  if (p === '/sw.js') return r.end(fs.readFileSync(f, 'utf8') + '\n// ' + version);
  fs.createReadStream(f).pipe(r);
}).listen(8798);
const b = await chromium.launch({ args: ['--ignore-certificate-errors'] });
const lista = p => p.waitForFunction(() => typeof S !== 'undefined' && S && navListo && !document.querySelector('#splash'), null, { timeout: 30000 });
async function abrir(vp, movil, YO) {
  const ctx = await b.newContext({ viewport: vp, isMobile: movil, hasTouch: movil, ignoreHTTPSErrors: true });
  await ctx.route(u => u.hostname !== 'localhost', r => r.abort());
  await ctx.addInitScript(e => {
    localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('g:perfil', JSON.stringify({ email: e, name: 'Ana Prueba', given_name: 'Ana' })); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5));
    let oculta = false; Object.defineProperty(document, 'visibilityState', { get: () => oculta ? 'hidden' : 'visible' });
    window.ocultar = x => { oculta = x; document.dispatchEvent(new Event('visibilitychange')); };
  }, YO);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://localhost:8798/'); await lista(p); await p.evaluate(() => navigator.serviceWorker.ready);
  if (!await p.evaluate(() => !!navigator.serviceWorker.controller)) { await p.reload(); await lista(p); }
  return { p, ctx, errs };
}
const publicar = async p => { version += 'a'; await p.evaluate(() => new Promise(r => { navigator.serviceWorker.addEventListener('controllerchange', () => setTimeout(r, 600), { once: true }); navigator.serviceWorker.getRegistration().then(x => x.update()); })); };

console.log('Versión nueva');
await Promise.all([['celular', { width: 390, height: 700 }, true], ['computador', { width: 1280, height: 600 }, false]].map(async ([n, vp, movil]) => {
  const { p, ctx, errs } = await abrir(vp, movil, 'ana@sistronic.com.co');
  await p.evaluate(() => { window.marca = 1; abrirFormViaje('proyecto'); const x = document.querySelector('#sheet input[type="text"], #sheet input:not([type])'); x.value = 'a medio escribir'; x.id = x.id || 'px'; window.campo = x.id; });
  await publicar(p);
  t(`${n}: con la app a la vista no se recarga`, await p.evaluate(() => window.marca === 1 && ACT.lista));
  t(`${n}: el formulario sigue como iba`, await p.evaluate(() => document.getElementById(campo).value === 'a medio escribir'));
  await p.evaluate(() => ocultar(true)); await p.waitForTimeout(5800);
  t(`${n}: con un formulario abierto tampoco, aunque salga de la app`, await p.evaluate(() => window.marca === 1 && actOcupada() === 'algo abierto'));
  await p.evaluate(() => { ocultar(false); cerrarSheet(); tab = 'config'; render(); scrollTo(0, 200); });
  const y = await p.evaluate(() => scrollY);
  t(`${n}: ni con algo escrito sin guardar`, await p.evaluate(() => { const x = document.querySelector('#main [data-pd="trabajador"]'); x.value = 'Ana M'; x.dispatchEvent(new Event('input', { bubbles: true })); ocultar(true); const r = actOcupada(); olvidarEscrito(); x.value = x.defaultValue; ocultar(false); return r === 'algo sin guardar'; }));
  t(`${n}: ni mientras escoge un archivo o sube a Drive`, await p.evaluate(() => { ocultar(true); ACT.archivo = Date.now(); const a = actOcupada(); ACT.archivo = 0; driveSubiendo = true; const c = actOcupada(); driveSubiendo = false; ocultar(false); return a === 'archivo o permiso' && c === 'trabajando'; }));
  await p.waitForFunction(() => !syncCorriendo, null, { timeout: 15000 });
  const nav = p.waitForNavigation({ timeout: 45000 }); await p.evaluate(() => ocultar(true)); await nav; await lista(p); await p.waitForTimeout(300);
  t(`${n}: al salir de la app sí entra la versión nueva`, await p.evaluate(() => window.marca === undefined));
  t(`${n}: sin mostrar el logo`, await p.evaluate(() => !document.querySelector('#splash')));
  const f = await p.evaluate(() => [tab, scrollY]); t(`${n}: vuelve a la misma pantalla y al mismo punto`, f[0] === 'config' && y > 50 && Math.abs(f[1] - y) < 3, `${y} → ${f}`);
  await p.evaluate(() => { window.marca = 2; ocultar(true); }); await p.waitForTimeout(5800);
  t(`${n}: y no se repite`, await p.evaluate(() => window.marca === 2));
  t(`${n}: sin errores`, !errs.length, errs.join(' | ')); await ctx.close();
}));

console.log('Datos que llegan');
{
  const { p, ctx, errs } = await abrir({ width: 1280, height: 600 }, false, 'proyectos1@sistronic.com.co');
  const r = await p.evaluate(async () => {
    const o = {}, m = document.querySelector('#main'), esp = ms => new Promise(x => setTimeout(x, ms));
    tab = 'config'; render(); const x = m.querySelector('[data-pd="trabajador"]'), d = m.querySelector('details'); x.focus(); x.value = 'Nombre a medio'; x.dispatchEvent(new Event('input', { bubbles: true })); x.setSelectionRange(3, 3);
    if (d) d.querySelector('summary').click(); await esp(50); x.focus(); x.setSelectionRange(3, 3); scrollTo(0, 100);
    for (let i = 0; i < 5; i++) render();
    o.texto = x.isConnected && x.value === 'Nombre a medio'; o.cursor = document.activeElement === x && x.selectionStart === 3; o.scroll = scrollY; o.det = !d || (d.isConnected && d.open);
    olvidarEscrito(); render(); o.limpia = x.value === x.defaultValue;
    // un dato nuevo cambia solo su parte
    ponerMain('<div id="uno"><p>a</p><input id="i" value="1"></div><ul><li data-id="x">x</li><li data-id="y">y</li></ul>'); const li = m.querySelector('[data-id="y"]'), inp = m.querySelector('#i');
    ponerMain('<div id="uno"><p>b</p><input id="i" value="2"></div><ul><li data-id="n">n</li><li data-id="x">x</li><li data-id="y">y</li></ul>');
    o.parcial = m.querySelector('[data-id="y"]') === li && m.querySelector('#i') === inp && inp.value === '2' && m.querySelector('p').textContent === 'b' && m.querySelectorAll('li').length === 3;
    // una casilla que la app no acepta vuelve a como estaba
    ponerMain('<input type="checkbox" id="c"><select id="s"><option>1<option selected>2</select>'); const c = m.querySelector('#c'); c.click(); m.querySelector('#s').selectedIndex = 0; ponerMain('<input type="checkbox" id="c"><select id="s"><option>1<option selected>2</select>'); o.revierte = !c.checked && m.querySelector('#s').value === '2';
    render();
    // lo que queda en pantalla es igual a pintar todo de nuevo, en cada sección
    o.dist = []; const igual = nom => { const a = m.innerHTML; pantallaAnt = ''; render(); if (a !== m.innerHTML) o.dist.push(nom); };
    for (const tb of ['inicio', 'gastos', 'resumen', 'legal', 'viaje', 'config', 'solicitudes', 'conceptos', 'rodamiento', 'tiquetes', 'cuentas']) { modoAdmin = false; tab = tb; render(); driveUltimo = { estado: 'subiendo', txt: 'Subiendo…' }; render(); driveUltimo = null; render(); igual(tb); }
    modoAdmin = true; tab = 'inicio'; ADM.fecha = Date.now(); render(); let pint = 0; const ob = new MutationObserver(l => { pint += l.length; }); ob.observe(m, { childList: true, subtree: true, attributes: true, characterData: true });
    const f0 = ADM.fecha; const hijos = [...m.children]; await admCargar(); await esp(50); o.panel = hijos.every(z => z.isConnected); o.pint = pint; ob.disconnect(); return o;
  });
  t('lo que está escribiendo no se borra', r.texto); t('el cursor queda donde iba', r.cursor); t('la pantalla no se mueve', r.scroll === 100, r.scroll); t('lo que abrió sigue abierto', r.det);
  t('al guardar o cancelar, el campo queda como dice la app', r.limpia); t('un dato nuevo cambia solo su parte', r.parcial); t('una casilla o lista que la app no acepta se devuelve', r.revierte);
  t('cada sección queda igual que pintándola completa', !r.dist.length, r.dist.join(', ')); t('la lista del panel no se rehace al revisarse sola', r.panel, r.pint);
  t('sin errores', !errs.length, errs.join(' | ')); await ctx.close();
}
await b.close(); srv.close(); srv.closeAllConnections?.(); fs.rmSync(dir, { recursive: true, force: true });
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
