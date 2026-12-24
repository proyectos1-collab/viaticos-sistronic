// 1.77: la lista de clientes se llena sola, sin repetidos; el administrador une, corrige y quita. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8803);
const b = await chromium.launch();
async function abrir(email, antes) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); if (e.startsWith('proyectos1@')) localStorage.setItem('g:perfil', JSON.stringify({ email: e, name: 'Edison Prueba' })); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8803/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8803/');
  await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co';
const vj = (id, cliente, x = {}) => ({ ['v:' + id]: { t: 'v', viaje: id, j: JSON.stringify({ mod: Date.now(), d: { id, cliente, cot: '1-' + id, os: '45', servicio: 'Montaje', ciudad: 'Cali', trabajador: 'Luis', inicio: '2026-12-01', fin: '2026-12-02', anticipos: [], cortes: [], ...x } }) } });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [], perfiles: { [ANA]: 'ing', [LUIS]: 'ing' }, bloqueados: [] });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ADM, 'Edison Prueba'], [ANA, 'Ana Prueba'], [LUIS, 'Luis Prueba']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
  // Luis no ha abierto la versión nueva: sus viajes ya están en la base central
  for (const R of [vj('a1', 'ABBOTT S.A.S.'), vj('a2', 'Abbott'), vj('a3', 'Abbott'), vj('a4', 'Cartonera Nal', { revision: { estado: 'aprobado' } }), vj('a5', 'Varios (ver OS)', { tipo: 'servicios' })]) for (const [k, x] of Object.entries(R)) await setDoc(doc(d, 'datos', LUIS, 'recs', encodeURIComponent(k)), { ...x, mod: Date.now() });
  await setDoc(doc(d, 'solicitudes', LUIS + '__s1'), { email: LUIS, id: 's1', nombre: 'Luis', estado: 'pendiente', enviado: new Date().toISOString(), enviadoMs: 1, consecutivo: 'SV-0001', num: 1, total: 0, d: JSON.stringify({ cliente: 'Fanalca S.A.', lineas: [] }) });
});
const lista = async () => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'config/clientes'))).data(); }); return r || { c: {} }; };
const hasta = async f => { for (let i = 0; i < 40; i++) { const r = await lista(); if (f(r)) return r; await new Promise(z => setTimeout(z, 250)); } return lista(); };
const foto = async (p, n) => { if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; }); await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const enPantalla = p => p.evaluate(() => [...document.querySelectorAll('#cli-lista .aprob-list b')].map(x => x.textContent));

console.log('Ana (Ingeniería) abre la versión nueva');
const A = await abrir(ANA, async () => { const v = nuevoViaje({ id: 'n1', cliente: 'Cartonera  Nacional', cot: '9-1', os: '77', servicio: 'Ajuste', ciudad: 'Villa Rica' }), s = nuevoViaje({ id: 'n2' }); hacerServicios(s, true); s.gastos = [{ id: 'g1', fecha: '2026-12-02', concepto: 'Peajes', valor: 5000, os: '88', osCliente: 'Amcor' }]; S.viajes = [v, s]; S.activo = 'n1'; await guardarYa(); });
{ const r = await hasta(r => r.c && Object.keys(r.c).length >= 2);
  t('sus clientes (viaje y OS) entran solos', JSON.stringify(Object.values(r.c).map(x => x.n).sort()) === '["Amcor","Cartonera Nacional"]', JSON.stringify(r)); }

console.log('El administrador abre la lista');
const D = await abrir(ADM);
await D.p.evaluate(() => { abrirConfig(); abrirAdmin('proyectos'); });
{ const r = await hasta(r => Object.keys(r.c).length >= 5);
  t('entran los de todos, aunque la persona no haya abierto la app, y los de solicitudes', JSON.stringify(Object.keys(r.c).sort()) === '["abbott","amcor","cartoneranacional","cartoneranal","fanalca"]', JSON.stringify(r));
  t('"ABBOTT S.A.S." y "Abbott" son uno solo, con el nombre más usado', r.c.abbott && r.c.abbott.n === 'Abbott'); }
await D.p.waitForFunction(() => document.querySelectorAll('#cli-lista .aprob-list b').length === 5, null, { timeout: 8000 }).catch(() => {});
t('dice en cuántos viajes sale', await D.p.evaluate(() => /Abbott\s*3 viajes · 1 persona/.test($('#cli-lista').innerText)), await D.p.evaluate(() => $('#cli-lista').innerText));
await foto(D.p, '1-lista');
t('pregunta por los parecidos', await D.p.evaluate(() => /Cartonera/.test($('#cli-par').innerText)));
await D.p.fill('#cli-q', 'fana'); t('busca', JSON.stringify(await enPantalla(D.p)) === '["Fanalca S.A."]', JSON.stringify(await enPantalla(D.p))); await D.p.fill('#cli-q', '');
await D.p.evaluate(() => cliUnir('cartoneranal', 'cartoneranacional')); await hasta(r => r.c.cartoneranal.a);
await D.p.waitForTimeout(400);
t('al unir queda uno', !(await enPantalla(D.p)).includes('Cartonera Nal') && (await enPantalla(D.p)).includes('Cartonera Nacional'), JSON.stringify(await enPantalla(D.p)));
t('el viaje ya registrado no cambia', await D.p.evaluate(() => cursoTodos(true).some(x => x.v.cliente === 'Cartonera Nal')));
await D.p.click('[data-act="cli-editar"][data-k="fanalca"]'); await foto(D.p, '2-editar'); await D.p.fill('#cli-nom', 'Abbott SAS'); await D.p.click('[data-act="cli-guardar"]'); await D.p.waitForTimeout(300);
t('no deja ponerle el nombre de otro', (await lista()).c.fanalca.n === 'Fanalca S.A.');
await D.p.fill('#cli-nom', 'Fanalca Yumbo'); await D.p.click('[data-act="cli-guardar"]'); await hasta(r => r.c.fanalcayumbo);
t('al corregir el nombre, el viejo y el nuevo son el mismo cliente', await D.p.evaluate(() => cliNombre('FANALCA') === 'Fanalca Yumbo' && cliNombre('fanalca yumbo') === 'Fanalca Yumbo'));
await D.p.fill('#cli-nuevo', 'amcor ltda.'); await D.p.click('[data-act="cli-agregar"]'); await D.p.waitForTimeout(400);
t('a mano tampoco deja repetir', !(await lista()).c.amcorltda && (await lista()).c.amcor.n === 'Amcor');
await D.p.fill('#cli-nuevo', 'Colombina'); await D.p.click('[data-act="cli-agregar"]'); t('agrega a mano', !!(await hasta(r => r.c.colombina)).c.colombina);
await D.p.click('[data-act="cli-editar"][data-k="amcor"]'); await D.p.click('[data-act="cli-quitar"]'); await hasta(r => r.c.amcor.x); await A.p.waitForTimeout(2500);
t('uno quitado no vuelve solo', (await lista()).c.amcor.x === 1 && !(await enPantalla(D.p)).includes('Amcor'));
t('sin errores (administrador)', !D.errs.length, D.errs.join(' | ')); 

console.log('Ana registra un viaje');
{ const p = A.p; await p.evaluate(() => abrirFormViaje('proyecto')); const c = '[data-nv="cliente"]', sug = () => p.evaluate(() => [...document.querySelectorAll('#sheet .cli-sug button')].map(b => b.textContent));
  await p.fill(c, 'carton'); await p.waitForTimeout(100); t('al escribir sale el cliente de la lista, una sola vez', JSON.stringify(await sug()) === '["Cartonera Nacional"]', JSON.stringify(await sug())); await foto(p, '3-sugerencia');
  await p.click('#sheet .cli-sug button'); t('al tocarlo queda puesto', await p.inputValue(c) === 'Cartonera Nacional' && await p.evaluate(() => NV.cliente) === 'Cartonera Nacional');
  await p.fill(c, 'ABBOTT S.A.S.'); t('avisa que ya está con otro nombre', await p.evaluate(() => /Ya está en la lista como Abbott/.test($('#sheet .cli-sug').innerText))); await foto(p, '4-ya-esta');
  for (const [k, x] of Object.entries({ servicio: 'Montaje', cot: '5-5', os: '90', ciudad: 'Cali' })) await p.fill(`[data-nv="${k}"]`, x);
  for (const k of ['trabajador', 'cedula']) if (await p.$(`[data-nv="${k}"]`)) await p.fill(`[data-nv="${k}"]`, '1');
  await p.evaluate(() => { NV.trabajador = NV.trabajador || 'Ana'; NV.cedula = NV.cedula || '1'; return guardarFormViaje(); });
  t('el viaje queda con el nombre de la lista', await p.evaluate(() => viaje().cliente) === 'Abbott', await p.evaluate(() => viaje().cliente));
  await p.evaluate(async () => { const v = S.viajes.find(x => x.id === 'n1'); v.cliente = 'Cartonera Nal'; await guardarYa(); abrirFormViaje(null, v); NV.ciudad = 'Cali'; NV.trabajador = 'Ana'; NV.cedula = '1'; await guardarFormViaje(); });
  t('editar otro dato no cambia el cliente de un viaje viejo', await p.evaluate(() => { const v = S.viajes.find(x => x.id === 'n1'); return v.ciudad === 'Cali' && v.cliente === 'Cartonera Nal'; }));
  await p.evaluate(() => abrirFormViaje('proyecto')); await p.evaluate(() => { Object.assign(NV, { cliente: 'Tecnoquímicas S.A.', servicio: 'x', cot: '1', os: '2', ciudad: 'Cali', trabajador: 'Ana', cedula: '1' }); return guardarFormViaje(); });
  const r = await hasta(r => r.c.tecnoquimicas); t('uno nuevo entra solo a la lista', r.c.tecnoquimicas && r.c.tecnoquimicas.por === ANA, JSON.stringify(r.c.tecnoquimicas));
  await D.p.waitForTimeout(1200); t('y al administrador le sale sin recargar', (await enPantalla(D.p)).includes('Tecnoquímicas S.A.'));
  await p.evaluate(() => { tab = 'solicitudes'; render(); }); await p.click('[data-act="sol-nueva"]'); await p.fill('[data-sf="cliente"]', 'fanal'); await p.waitForTimeout(100);
  t('en la solicitud también sugiere', await p.evaluate(() => [...document.querySelectorAll('.cli-sug button')].some(b => b.textContent === 'Fanalca Yumbo') && !!SOL.form)); await foto(p, '5-solicitud');
  t('sin errores (Ana)', !A.errs.length, A.errs.join(' | ')); }

console.log('Parecidos');
{ const par = (a, b) => A.p.evaluate(([a, b]) => cliParecidos(cliPal(a), cliPal(b)), [a, b]);
  for (const [a, b, s] of [['Cartonera Nacional', 'Cartonera Nal', true], ['Colombina', 'Colombina La Paila', true], ['Fanalca', 'Fanalka', true], ['Planta 1', 'Planta 2', false], ['Abbott', 'Amcor', false], ['Carvajal Empaques', 'Carvajal Pulpa', false]]) t(`${a} / ${b}: ${s ? 'pregunta' : 'no pregunta'}`, await par(a, b) === s);
  t('llave sin tildes, signos ni sociedad', await A.p.evaluate(() => cliKey('Coca-Cola S. A. S.') === 'cocacola' && cliKey('Tecnoquímicas S.A.') === 'tecnoquimicas' && cliKey('J&M Ltda.') === 'jym' && !cliVale('Varios (ver OS)') && !cliVale('N/A') && !cliVale('---'))); }
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
