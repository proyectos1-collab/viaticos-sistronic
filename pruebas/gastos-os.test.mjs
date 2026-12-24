// 1.73: Gastos por OS: lo de todas las personas en cada orden de servicio. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8797);
const hoy = new Date(Date.now() - 864e5).toISOString().slice(0, 10), ahora = Date.now(), ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', CONTA = 'contabilidad@sistronic.com.co', NOM = { [ANA]: 'Ana Prueba', [LUIS]: 'Luis Prueba' };
const dMes = new Date(); dMes.setDate(1); dMes.setMonth(dMes.getMonth() - 1); const mesAntes = dMes.toISOString().slice(0, 7), viejo = new Date(ahora - 300 * 864e5).toISOString().slice(0, 10);
const rec = (k, d, viaje, mod = ahora) => ({ k, t: k[0], mod, viaje, corte: '', j: JSON.stringify({ mod, d, f: {} }) });
const G = (fecha, concepto, valor, mas = {}) => ({ fecha, concepto, valor, pagadoPor: 'Empleado', proveedor: 'Proveedor ' + valor, ...mas });
// Ana y Luis gastan en la 3201 (una escrita "OS 3201"); en servicios diarios la OS va en cada gasto
const V = [
  [ANA, 'v1', { cliente: 'Abbott', cot: '1-1', os: '3201', servicio: 'Mantenimiento planta', ciudad: 'Cali' }, [G(hoy, 'HOSPEDAJE', 200000), G(mesAntes + '-10', 'ALIMENTACION', 50000), G(hoy, 'TRANSPORTE', 400000, { pagadoPor: 'Sistronic', sub: 'Tiquete aéreo' })]],
  [LUIS, 'v2', { cliente: 'Abbott', cot: '1-1', os: 'OS 3201', servicio: 'Mantenimiento planta', ciudad: 'Cali', revision: { estado: 'enviado' } }, [G(hoy, 'ALIMENTACION', 30000)]],
  [LUIS, 'v3', { tipo: 'servicios', os: 'Servicios diarios' }, [G(hoy, 'TRANSPORTE', 20000, { os: '3188', osCliente: 'Amcor' }), G(hoy, 'TRANSPORTE', 7000, { os: '3201', osCliente: 'ABBOTT' }), G(hoy, 'ALIMENTACION', 9000)]],
  [ANA, 'v4', { cliente: 'Postobón', cot: '2-2', os: '3100', servicio: 'Visita', ciudad: 'Yumbo', inicio: viejo, fin: viejo, revision: { estado: 'aprobado' } }, [G(viejo, 'ALIMENTACION', 60000)], ahora - 300 * 864e5]];
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  for (const e of [ANA, LUIS]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: NOM[e], viajes: [] });
  await setDoc(doc(d, 'config', 'empresa'), { admin: 'proyectos1@sistronic.com.co', actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [], perfiles: { [CONTA]: 'cont' } });
  await setDoc(doc(d, 'config', 'acceso'), { aprobadores: [], bloqueados: [], externos: [], contadores: [CONTA], lectores: [CONTA], admins: [] });
  for (const [e, id, v, gs, mod] of V) {
    await setDoc(doc(d, 'datos', e, 'recs', 'v%3A' + id), rec('v:' + id, { id, inicio: hoy, fin: hoy, trabajador: NOM[e], anticipos: [], ...v }, id, mod));
    for (const [i, g] of gs.entries()) await setDoc(doc(d, 'datos', e, 'recs', `g%3A${id}_${i}`), rec(`g:${id}_${i}`, { id: `${id}_${i}`, _viaje: id, ...g }, id, mod));
  }
});
const b = await chromium.launch();
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 950 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8797/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
  return { p, errs, ctx };
}
const entrar = async p => { await p.evaluate(() => { try { cerrarSheet(); } catch {} abrirMenu(); }); await p.click('#drawer [data-act="panel-ir"][data-v="os"]'); await p.waitForFunction(() => cursoTodos().length >= 3 && cursoTodos().every(x => x.v.gastos.length), null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(600); };
const lista = p => p.evaluate(() => [...document.querySelectorAll('[data-act="os-abrir"]')].map(x => x.querySelector('.t').textContent + '=' + x.querySelector('.a').textContent.replace(/\D/g, '')).join('|'));
const foto = async (p, n) => { if (OUT) { await p.evaluate(() => { window.scrollTo(0, 0); $('#toast').hidden = true; }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, n + '.png') }); } };
console.log('Gastos por OS');
{
  const { p, errs, ctx } = await abrir('proyectos1@sistronic.com.co'); let r; await entrar(p);
  t('junta lo de todos en cada OS, sin importar cómo se escribió', (r = await lista(p)) === 'OS 3201 · Abbott=687000|OS 3188 · Amcor=20000|⚠ Sin OS=9000', r); await foto(p, '1-lista');
  t('dice cuántas personas y gastos', (r = await p.evaluate(() => document.querySelector('[data-id="3201"]').innerText)).includes('2 personas · 5 gastos'), r);
  await p.click('#os-q'); await p.keyboard.type('os 318'); t('busca por número', (r = await lista(p)) === 'OS 3188 · Amcor=20000', r);
  await p.evaluate(() => cursoPintar()); await p.waitForTimeout(500); await p.keyboard.type('8'); t('si llegan datos mientras escribe, no pierde el texto', await p.evaluate(() => $('#os-q').value === 'os 3188' && document.activeElement.id === 'os-q'));
  await p.fill('#os-q', 'ábbott'); t('busca por cliente, sin importar tildes', (r = await lista(p)) === 'OS 3201 · Abbott=687000', r); await p.fill('#os-q', '');
  await p.selectOption('#os-cli', 'Amcor'); t('filtra por cliente', (r = await lista(p)) === 'OS 3188 · Amcor=20000', r); await p.selectOption('#os-cli', '');
  await p.selectOption('#os-mes', mesAntes); t('filtra por mes', (r = await lista(p)) === 'OS 3201 · Abbott=50000', r); await p.selectOption('#os-mes', '');
  await p.click('[data-id="3201"]');
  t('el detalle separa lo que pagó el empleado y Sistronic', (r = await p.evaluate(() => [...document.querySelectorAll('.adm-cab .adm-kpis b')].map(x => x.textContent.replace(/\D/g, '')).join())) === '687000,287000,400000', r);
  t('muestra por persona y por concepto', (r = await p.evaluate(() => [...document.querySelectorAll('#main table')].map(x => [...x.querySelectorAll('tr td:first-child')].map(y => y.textContent).join()).join('|'))) === 'Ana Prueba,Luis Prueba|TRANSPORTE,HOSPEDAJE,ALIMENTACION', r);
  t('y cada gasto, con su estado', (r = await p.evaluate(() => [...document.querySelectorAll('.os-gs .item')].map(x => x.innerText))).length === 5 && r.some(x => /Luis Prueba/.test(x) && /Enviada/.test(x)), JSON.stringify(r)); await foto(p, '2-detalle');
  t('no se sale de la pantalla', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  r = await p.evaluate(async () => { let n, bl; window.entregarArchivo = async (b, x) => { bl = b; n = x; }; await osExcel(); const X = await cargarXLSX(), w = X.read(await bl.arrayBuffer(), { type: 'array' }); return { n, g: X.utils.sheet_to_json(w.Sheets.Gastos).length, res: X.utils.sheet_to_json(w.Sheets.Resumen, { header: 1 }) }; });
  t('el Excel trae los gastos de esa OS y su total', /^Gastos OS 3201 - /.test(r.n) && r.g === 5 && r.res.some(f => f[0] === 'OS 3201 · Abbott' && f[4] === 687000), JSON.stringify(r));
  await p.goBack(); await p.waitForTimeout(400); t('el botón atrás vuelve a la lista', (await lista(p)).split('|').length === 3);
  r = await p.evaluate(async () => { ADM.vista = 'rep'; REP.por = 'os'; REP.mes = ''; REP._ini = 1; let n, bl; window.entregarArchivo = async (b, x) => { bl = b; n = x; }; await repExcel(); const X = await cargarXLSX(), w = X.read(await bl.arrayBuffer(), { type: 'array' }); return n + ' ' + X.utils.sheet_to_json(w.Sheets.Gastos).length + ' ' + X.utils.sheet_to_json(w.Sheets.Resumen, { header: 1 })[0][0]; });
  t('el Excel de Reportes sigue igual', /^Viáticos de todos - Todo el tiempo - \S+\.xlsx 7 Resumen por OS · Todo el tiempo$/.test(r), r);
  await entrar(p); await p.click('[data-act="cu-historial"]'); await p.waitForFunction(() => /OS 3100/.test($('#os-lista').innerText), null, { timeout: 10000 }).catch(() => {});
  t('con todo el historial salen las OS viejas', /OS 3100 · Postobón=60000/.test(r = await lista(p)), r);
  t('sin errores', !errs.length, errs.join(' | ')); await ctx.close();
}
{
  const { p, errs, ctx } = await abrir(CONTA); await entrar(p); t('Contabilidad, que ve Reportes, también las ve', (await lista(p)).startsWith('OS 3201'), await lista(p)); t('sin errores (Contabilidad)', !errs.length, errs.join(' | ')); await ctx.close();
}
{
  const { p, ctx } = await abrir(ANA); t('quien no ve Reportes no tiene esta opción', await p.evaluate(() => { try { cerrarSheet(); } catch {} abrirMenu(); return !document.querySelector('#drawer [data-v="os"]'); })); await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
