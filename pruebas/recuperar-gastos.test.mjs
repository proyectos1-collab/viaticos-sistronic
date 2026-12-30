// 2.15: recuperar gastos sueltos desde la copia (caso Jaime: borró tres gastos de Servicios diarios y de Algreco). Datos inventados.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (n, c, det = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, det); } };
const ADM = 'proyectos1@sistronic.com.co', JAI = 'jaime@sistronic.com.co', ahora = Date.now(), antes = ahora - 7 * 864e5;
const enc = k => encodeURIComponent(k), rec = (k, mod, d, viaje) => ({ k, t: k[0], mod, viaje, corte: d.corte || '', j: JSON.stringify({ mod, d, f: {} }) }), tumba = (k, viaje) => ({ k, t: 'g', mod: ahora + 60000, viaje, corte: '', j: JSON.stringify({ mod: ahora + 60000, x: 1 }) });
const G = (id, viaje, fecha, proveedor, factura, valor, mas = {}) => ({ id, _viaje: viaje, _orden: 0, fecha, concepto: 'Alimentación', sub: 'Almuerzo', proveedor, desc: 'Almuerzo', valor, pagadoPor: 'Empleado', factura, soporte: 'Sí', obs: '', ...mas });
const rev = (estado) => ({ estado, nota: '', fecha: new Date(antes).toISOString() });
const V = (id, cliente, mas) => ({ id, trabajador: 'Jaime Prueba', cedula: '1', cliente, servicio: 'Prueba', cot: '11-2', os: '3257', ciudad: 'Yumbo', inicio: '2026-11-03', fin: '2026-12-30', anticipos: [], cortes: [], ...mas });
const copiaV = [V('vS', 'Varios', { tipo: 'servicios', cot: 'Servicios diarios', cortes: [{ id: 'c1', n: 1, desde: '2026-11-03', hasta: '2026-12-22', revision: rev('enviado') }] }), V('vA', 'Algreco')];
const NIT = '900123456';
const copiaG = [G('s1', 'vS', '2026-12-15', 'Expreso', 'D-1', 59500, { corte: 'c1' }), G('s2', 'vS', '2026-10-15', 'Sabor', '0027', 30000, { antDe: 'vX', antMonto: 30000 }), G('s3', 'vS', '2026-11-03', 'Maran', '182', 15000), G('a1', 'vA', '2026-11-18', 'Porfirio', 'FEP 10992', 22000, { nit: NIT, foto: true, fotoV: 5 }),
  G('a2', 'vA', '2026-11-20', 'Repetido', 'RP-555', 9000), G('a3', 'vA', '2026-11-21', 'De otro', 'OT-777', 8000, { por: 'ana@sistronic.com.co', porNombre: 'Ana' }), G('s4', 'vS', '2026-12-16', 'Cortado', 'CT-888', 7000, { corte: 'c1' })];
const hoyS = { ...copiaV[0], cortes: [{ ...copiaV[0].cortes[0], revision: rev('aprobado'), cons: 'LG-0099' }] }, FAC = `N_${NIT}_FEP10992`;
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(), R = (id, x) => setDoc(doc(d, 'datos', JAI, 'recs', enc(id)), x);
  await setDoc(doc(d, 'usuarios', JAI), { email: JAI, nombre: 'Jaime Prueba', viajes: [] });
  await R('v:vS', rec('v:vS', ahora, hoyS, 'vS')); await R('v:vA', rec('v:vA', ahora, { ...copiaV[1], ciudad: 'Cali' }, 'vA'));
  await R('g:s1', rec('g:s1', antes, copiaG[0], 'vS'));
  for (const [id, v] of [['s2', 'vS'], ['s3', 'vS'], ['s4', 'vS'], ['a1', 'vA'], ['a2', 'vA'], ['a3', 'vA']]) await R('g:' + id, tumba('g:' + id, v));
  await R('g:nuevo', rec('g:nuevo', ahora, G('nuevo', 'vA', '2026-12-29', 'La Mona', 'RP-555', 9000), 'vA'));
  await setDoc(doc(d, 'facturas', FAC), { email: JAI, nombre: 'Jaime', estado: 'liberada', gid: 'a1', valor: 22000 });
});
const leer = async (...r) => { let o; await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), ...r)); o = s.exists() ? s.data() : null; }); return o; };
const recs = async id => { const x = await leer('datos', JAI, 'recs', enc(id)); return x && { ...x, j: JSON.parse(x.j) }; };
const PORT = 8796;
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /\.m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const b = await chromium.launch(), errs = [];
const abrir = async correo => {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('fb:mig:' + e, JSON.stringify({ ok: true, fecha: new Date().toISOString(), visto: true, viajes: 0, gastos: 0, anticipos: 0, cortes: 0 })); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, correo);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && FBX.recsListo, null, { timeout: 30000 }); return p;
};
const p = await abrir(ADM), datos = Object.fromEntries([...copiaV.map(v => ['v:' + v.id, rec('v:' + v.id, antes, v, v.id)]), ...copiaG.map(g => ['g:' + g.id, rec('g:' + g.id, antes, g, g._viaje)])].map(([k, x]) => [enc(k), x]));

console.log('Escoger qué vuelve');
await p.evaluate(async ([d, e]) => { COPIA.datos = { app: 'viaticos', tipo: 'copia-base', datos: { [e]: d }, colecciones: { usuarios: { [e]: { nombre: 'Jaime Prueba' } } } }; COPIA.lista = []; tab = 'config'; await copiaComparar(e); }, [datos, JAI]);
const L = await p.evaluate(() => ({ marc: Object.values(COPIA.marcar).some(Boolean), no: Object.fromEntries(COPIA.comp.flatMap(v => v.falta.map(g => [decodeURIComponent(g.id), g.no]))) }));
t('nada viene marcado si el viaje todavía existe', !L.marc);
t('salen los gastos que faltan y los tres de Jaime se pueden devolver', Object.keys(L.no).length === 6 && !L.no['g:s2'] && !L.no['g:s3'] && !L.no['g:a1'], JSON.stringify(L.no));
t('no deja el que ya se registró otra vez, el del colaborador ni el del corte enviado', /ya está registrada/.test(L.no['g:a2']) && /colaborador/.test(L.no['g:a3']) && /ya se envió/.test(L.no['g:s4']), JSON.stringify(L.no));
await p.evaluate(() => { const h = document.createElement('div'); h.id = 'prueba-copia'; h.className = 'card form'; const m = document.getElementById('main'); m.innerHTML = ''; m.append(h); window.render = () => { h.innerHTML = vCopiaCfg(); }; render(); document.querySelectorAll('nav, header, .topbar, .bottom').forEach(n => { n.style.visibility = 'hidden'; }); });
for (const id of ['s2', 's3', 'a1']) await p.locator(`[data-copiag="${enc('g:' + id)}"]`).check();
const bt = p.locator('[data-act="copia-recuperar"]');
t('el botón dice cuántos vuelven', (await bt.textContent()) === 'Recuperar 3 gastos', await bt.textContent());
t('nada se sale de la pantalla y cada fila mide 44 px o más', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.copia-fila')].filter(x => x.offsetParent).every(x => x.offsetHeight >= 44)));
if (OUT) await p.locator('#prueba-copia').screenshot({ path: path.join(OUT, '1-escoger.png') });

console.log('Jaime tiene la app abierta con los gastos borrados');
const j = await abrir(JAI); await j.waitForFunction(() => S.viajes.some(v => v.id === 'vA' && v.gastos.length === 1), null, { timeout: 20000 });
await bt.click(); await p.waitForFunction(() => /^(ok|error)$/.test(COPIA.estado), null, { timeout: 20000 });
const msg = await p.evaluate(() => COPIA.estado + ' ' + COPIA.msg); t('avisa que volvieron 3 gastos', /^ok .*volvieron 3 gastos/.test(msg), msg);
if (OUT) await p.locator('#prueba-copia').screenshot({ path: path.join(OUT, '2-listo.png') });
const [s2, s3, a1, vS, vA, a2] = await Promise.all(['g:s2', 'g:s3', 'g:a1', 'v:vS', 'v:vA', 'g:a2'].map(recs));
t('vuelven con su valor, factura y fecha', s2.j.d.valor === 30000 && s3.j.d.factura === '182' && a1.j.d.fecha === '2026-11-18');
t('vuelven después de la eliminación y con el correo de quien los devolvió', [s2, s3, a1].every(x => x.mod > ahora + 60000 && x.j.mod === x.mod && x.rest === ADM));
t('sin el anticipo viejo de otro viaje', !s2.j.d.antDe && !s2.j.d.antMonto);
t('el corte ya revisado y el viaje quedan igual', vS.mod === ahora && vS.j.d.cortes[0].revision.estado === 'aprobado' && vA.mod === ahora && vA.j.d.ciudad === 'Cali');
t('los no marcados siguen eliminados', !!a2.j.x);
t('la factura queda otra vez a nombre de Jaime', (await leer('facturas', FAC)).estado === 'asignada');
await j.evaluate(() => sincronizar(false)); const ll = await j.waitForFunction(() => S.viajes.find(v => v.id === 'vA').gastos.length === 2 && S.viajes.find(v => v.id === 'vS').gastos.length === 3, null, { timeout: 20000 }).then(() => true, () => false);
t('a Jaime le aparecen en sus viajes sin perder el nuevo', ll, await j.evaluate(() => JSON.stringify(S.viajes.map(v => [v.id, v.gastos.map(g => g.id)]))));
t('y los puede editar', await j.evaluate(() => S.viajes.flatMap(v => v.gastos).filter(g => ['s2', 's3', 'a1'].includes(g.id)).every(g => !bloqueado(g))));
await j.evaluate(() => { S.activo = 'vA'; abrirGasto('a1'); }); const falta = await j.waitForFunction(() => { const n = document.getElementById('g-foto-falta'); return n && !n.hidden; }, null, { timeout: 5000 }).then(() => true, () => false);
t('al abrirlo le dice que falta la foto', falta);
if (OUT && falta) { await j.locator('#g-foto-falta').scrollIntoViewIfNeeded(); await j.screenshot({ path: path.join(OUT, '3-foto.png') }); }

console.log('Factura que otra persona registró mientras tanto');
await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await setDoc(doc(d, 'datos', JAI, 'recs', enc('g:a1')), { ...tumba('g:a1', 'vA'), mod: Date.now() + 9e5, j: JSON.stringify({ mod: Date.now() + 9e5, x: 1 }) }); await setDoc(doc(d, 'facturas', FAC), { email: 'ana@sistronic.com.co', estado: 'asignada', gid: 'z', valor: 22000 }); });
await p.evaluate(async e => { await copiaComparar(e); COPIA.mg[encodeURIComponent('g:a1')] = true; await copiaRecuperar(); }, JAI);
t('no lo devuelve y lo dice', !!(await recs('g:a1')).j.x && /1 no volvió porque su factura/.test(await p.evaluate(() => COPIA.msg)), await p.evaluate(() => COPIA.msg));
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
