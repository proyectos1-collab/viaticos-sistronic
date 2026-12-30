// 2.05: la app abre primero la copia guardada (sin esperar a internet ni quedarse en blanco sin señal), el logo no tiene tiempo fijo, index.html sale compacto y lo publicado corresponde a fuente/src. Sin emulador.
import { chromium } from 'playwright';
import fs from 'fs'; import os from 'os'; import https from 'https'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

console.log('Archivo publicado');
{
  const antes = [leer('index.html'), leer('sw.js')];
  execFileSync('python3', [path.join(RAIZ, 'fuente/build.py')], { stdio: 'ignore' });
  t('index.html y la huella de sw.js corresponden a fuente/src (si falla: python3 fuente/build.py)', antes[0] === leer('index.html') && antes[1] === leer('sw.js'));
  t('pesa menos de 1,25 MB', antes[0].length < 1.25e6, antes[0].length);
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'via-')), K = path.join(dir, 'k.pem'), C = path.join(dir, 'c.pem');
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', K, '-out', C, '-days', '2', '-subj', '/CN=localhost'], { stdio: 'ignore' });
let modo = 'bien', nueva = false; // bien, lento (5 s por archivo) o caido
const srv = https.createServer({ key: fs.readFileSync(K), cert: fs.readFileSync(C) }, async (q, r) => {
  if (modo === 'caido') return q.socket.destroy();
  if (modo === 'lento') await new Promise(x => setTimeout(x, 5000));
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' });
  let b = fs.readFileSync(f);
  if (nueva && p === '/index.html') b = b.toString().replace('<header', '<i id="otra"></i><header');
  if (nueva && p === '/sw.js') b = b.toString().replace(/const CACHE = '[^']*'/, "const CACHE = 'viaticos-otra'");
  r.end(b);
}).listen(8796);
const b = await chromium.launch({ args: ['--ignore-certificate-errors', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 700 }, ignoreHTTPSErrors: true });
await ctx.addInitScript(e => { localStorage.setItem('g:email', e); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, 'ana@sistronic.com.co');
const errs = [];
const abrir = async (q = '') => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); const t0 = Date.now(); await p.goto('https://localhost:8796/' + q); await p.waitForFunction(() => typeof S !== 'undefined' && S && navListo && !document.querySelector('#splash'), null, { timeout: 30000 }); return { p, ms: Date.now() - t0 }; };

console.log('Primera vez');
{ const { p } = await abrir(); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller); t('abre y queda guardada en el equipo', true); await p.close(); }

console.log('Señal muy débil');
modo = 'lento';
{ const { p, ms } = await abrir(); t('abre sin esperar a internet', ms < 3000, ms + ' ms'); await p.close(); }

console.log('Sin conexión');
modo = 'caido';
{
  const { p, ms } = await abrir('?os=3201&cliente=Abbott'); t('abre, también desde un enlace con datos', ms < 3000, ms + ' ms');
  t('carga el Excel, el lector de PDF y la plantilla', await p.evaluate(async () => { const X = await cargarXLSX(), Z = await cargarScript('vendor/jszip.min.js', 'JSZip'), P = await import(new URL('vendor/pdf.min.mjs', location.href).href), r = await fetch('vendor/plantilla.xlsx'); return !!(X && Z && P.getDocument && r.ok); }));
  t('el logo se ve en el menú', await p.evaluate(async () => { const i = new Image(); i.src = logoEmp(); await i.decode(); return i.naturalWidth === 560; }));
  await p.close();
}

console.log('Versión nueva');
modo = 'bien'; nueva = true;
{
  const { p } = await abrir(); t('al abrir sale la que ya estaba guardada', await p.evaluate(() => !document.querySelector('#otra')));
  let ks = ''; for (let i = 0; i < 40 && ks !== 'viaticos-otra'; i++) { await p.waitForTimeout(500); ks = await p.evaluate(async () => (await caches.keys()).join()); }
  t('la nueva se instala por detrás y borra la anterior', ks === 'viaticos-otra', ks);
  await p.close(); modo = 'caido';
  const { p: p2 } = await abrir(); t('la siguiente vez abre la nueva, aun sin conexión', await p2.evaluate(() => !!document.querySelector('#otra'))); await p2.close();
}
t('sin errores', !errs.length, errs.join(' | '));
await b.close(); srv.close(); srv.closeAllConnections?.(); fs.rmSync(dir, { recursive: true, force: true });
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
