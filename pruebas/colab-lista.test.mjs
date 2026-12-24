// 1.72: al agregar un colaborador salen los usuarios de la app y se filtran al escribir. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8799);
const b = await chromium.launch();
async function abrir(email, antes) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); if (e.startsWith('proyectos1@')) localStorage.setItem('g:perfil', JSON.stringify({ email: e, name: 'Edison Prueba' })); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8799/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8799/');
  await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', JOSE = 'ingenieria2@sistronic.com.co', FUERA = 'retirado@sistronic.com.co';
const U = [[ADM, 'Edison Prueba'], [ANA, 'Ana Prueba Sistronic'], [JOSE, 'José Pérez Gómez'], ['ventas@sistronic.com.co', 'María Torres'], ['contratista@gmail.com', 'Pedro Externo'], [FUERA, 'Persona Retirada']];
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  const sha = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(FUERA))).toString('hex');
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [], perfiles: { [JOSE]: 'ing' }, bloqueados: [sha] });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [], bloqueados: [FUERA], externos: ['contratista@gmail.com'], contadores: [], lectores: [], admins: [] });
  await setDoc(doc(d, 'config/avisos'), { url: '', vapid: 'NO-TOCAR', todos: true });
  for (const [e, n] of U) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const avisos = async () => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'config/avisos'))).data(); }); return r; };
const foto = async (p, n) => { if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; }); await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const viajeAna = p => p.evaluate(async () => { try { cerrarSheet(); } catch {} const v = nuevoViaje({ id: 'v1', cliente: 'Cliente de ejemplo', cot: '1-2', os: '4512', servicio: 'Montaje', ciudad: 'Cali', trabajador: 'Ana Prueba', cedula: '1', cortes: [], anticipos: [] }); S.viajes = [v]; S.activo = 'v1'; await guardar(); tab = 'inicio'; render(); abrirColabGestion(); });
const lista = p => p.evaluate(() => $('#co-lista-u').hidden ? null : [...document.querySelectorAll('#co-lista-u button b')].map(x => x.textContent));

console.log('Antes de que el administrador abra la versión nueva');
{ const { p, ctx } = await abrir(ANA); await viajeAna(p); await p.focus('#co-correo');
  t('salen los correos conocidos', JSON.stringify(await lista(p)) === '["ingenieria2"]', JSON.stringify(await lista(p))); await ctx.close(); }
console.log('El administrador publica los nombres');
{ const { ctx, errs } = await abrir(ADM); let a; for (let i = 0; i < 20 && !(a = await avisos()).directorio; i++) await new Promise(r => setTimeout(r, 500));
  t('quedan nombre y correo de todos, sin el bloqueado', a.directorio && a.directorio.length === 5 && !a.directorio.some(x => x.e === FUERA) && a.directorio.every(x => Object.keys(x).sort().join() === 'e,n'), JSON.stringify(a));
  t('no toca lo demás de los avisos', a.vapid === 'NO-TOCAR' && a.todos === true); t('sin errores', !errs.length, errs.join(' | ')); await ctx.close(); }
console.log('Ana agrega colaboradores');
{ const { p, ctx, errs } = await abrir(ANA); await p.waitForFunction(() => directorio().length, null, { timeout: 15000 }).catch(() => {}); await viajeAna(p);
  t('la lista empieza cerrada', await lista(p) === null);
  await p.click('#co-ver'); await foto(p, '1-lista');
  t('la flecha muestra a todos menos a ella, por nombre', JSON.stringify(await lista(p)) === JSON.stringify(['Edison Prueba', 'José Pérez Gómez', 'María Torres', 'Pedro Externo']), JSON.stringify(await lista(p)));
  await p.fill('#co-correo', 'jose go'); await foto(p, '2-filtrada');
  t('al escribir filtra, sin importar tildes', JSON.stringify(await lista(p)) === '["José Pérez Gómez"]', JSON.stringify(await lista(p)));
  await p.fill('#co-correo', 'ventas'); t('también filtra por correo', JSON.stringify(await lista(p)) === '["María Torres"]');
  await p.fill('#co-correo', 'zzz'); t('si nadie coincide lo dice', await p.evaluate(() => /Ningún usuario coincide/.test($('#co-lista-u').innerText)));
  await p.fill('#co-correo', 'jose'); await p.click('#co-lista-u button'); await p.waitForTimeout(600);
  t('al tocar un nombre queda agregado', await p.evaluate(e => JSON.stringify(viaje().colab) === JSON.stringify([e]), JOSE)); await foto(p, '3-agregado');
  t('sale con su nombre, y ya no está en la lista', await p.evaluate(() => /José Pérez Gómez/.test(document.querySelector('.co-l').innerText)) && !(await p.click('#co-ver'), await lista(p)).includes('José Pérez Gómez'));
  await p.fill('#co-correo', 'e'); await p.click('#sheet [data-act="co-agregar"]'); await p.waitForTimeout(300);
  t('si hay varios que coinciden no agrega a ninguno', await p.evaluate(() => viaje().colab.length === 1));
  await p.fill('#co-correo', 'otro@gmail.com'); await p.click('#sheet [data-act="co-agregar"]'); await p.waitForTimeout(600);
  t('se puede escribir un correo que no está en la lista', await p.evaluate(() => viaje().colab.includes('otro@gmail.com')));
  await p.evaluate(() => { cerrarSheet(); tab = 'viaje'; render(); }); await p.focus('#main #co-correo'); t('también funciona en la pestaña Viaje', (await lista(p) || []).length === 3);
  t('sin errores', !errs.length, errs.join(' | ')); await ctx.close(); }
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
