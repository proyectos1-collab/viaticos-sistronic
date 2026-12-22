// 1.64: Proyectos en curso se filtra por estado (sin enviar, enviadas, devueltas, aprobadas, cerradas) y por tipo (proyectos o servicios diarios). Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8793);
const hoy = new Date().toISOString().slice(0, 10), ahora = Date.now(), ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', CONTA = 'contabilidad@sistronic.com.co', LIDER = 'lider@sistronic.com.co', NOM = { [ANA]: 'Ana Prueba', [LUIS]: 'Luis Prueba' };
const rec = (k, d, viaje) => ({ k, t: k[0], mod: ahora, viaje, corte: '', j: JSON.stringify({ mod: ahora, d, f: {} }) });
// [persona, id, cliente, revisión que tiene el viaje de la persona, legalizaciones en la base central, más datos del viaje]
const V = [
  [ANA, 'v1', 'Abbott', null, []],
  [ANA, 'v2', 'Bime', 'enviado', [['unica', 'pendiente']]],
  [LUIS, 'v3', 'Imec', 'enviado', [['unica', 'devuelto']]], // Luis no ha abierto la app: su viaje todavía dice "enviado"
  [LUIS, 'v4', 'Abbott', 'enviado', [['unica', 'aprobado']]], // igual: ya se la revisaron
  [ANA, 'v5', 'Imec', 'aprobado', [['unica', 'aprobado', { num: 'NC-10' }]]],
  [LUIS, 'v6', '', null, [], { tipo: 'servicios' }],
  [ANA, 'v7', '', 'enviado', [['unica', 'pendiente']], { tipo: 'servicios' }],
  [ANA, 'v8', 'Corte', null, [['parcial', 'aprobado']], { cortes: [{ id: 'k1', n: 1, desde: hoy, hasta: hoy, adicional: 0, revision: { estado: 'aprobado' } }] }]];
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  for (const e of [ANA, LUIS]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: NOM[e], viajes: [] });
  await setDoc(doc(d, 'config', 'empresa'), { admin: 'proyectos1@sistronic.com.co', actualizado: '2030-01-01T00:00:00.000Z', aprobadores: ['administracion@sistronic.com.co'], perfiles: { [CONTA]: 'cont', [LIDER]: 'lider' } });
  for (const [e, id, cliente, est, legs, mas] of V) {
    await setDoc(doc(d, 'datos', e, 'recs', 'v%3A' + id), rec('v:' + id, { id, cliente, cot: cliente ? '1-' + id : '', inicio: hoy, fin: hoy, trabajador: NOM[e], anticipos: [], ...(est ? { revision: { estado: est } } : {}), ...(mas || {}) }, id));
    await setDoc(doc(d, 'datos', e, 'recs', 'g%3A' + id), rec('g:' + id, { id: 'g' + id, _viaje: id, fecha: hoy, concepto: 'ALIMENTACION', valor: 10000, pagadoPor: 'Empleado' }, id));
    for (const [clase, estado, nc] of legs) { const co = clase === 'parcial' ? 'k1' : '';
      await setDoc(doc(d, 'legalizaciones', `${e}__${id}:${co || 'viaje'}`), { email: e, nombre: NOM[e], driveId: 'drv' + id, fichaId: `${id}:${co || 'viaje'}`, viajeId: id, corteId: co, clase, estado, enviado: hoy + 'T10:00:00.000Z', enviadoMs: ahora, envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', ruta: 'adm', nc: nc || null, d: JSON.stringify({ viajeId: id, corteId: co, clase, tipoLeg: 'Legalización', trabajador: NOM[e], email: e, cliente, total: 10000, saldo: 0, anticipos: [] }) }); }
  }
});
const b = await chromium.launch();
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 950 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8793/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { try { cerrarSheet(); } catch {} ponerModoAdmin(true); tab = 'inicio'; ADM.vista = 'curso'; cursoIniciar(); render(); });
  await p.waitForFunction(() => cursoTodos().length >= 8 && cursoTodos().every(x => x.v.gastos.length) && ADM.fichas.length >= 6, null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(600);
  return { p, errs, ctx };
}
const ids = p => p.evaluate(() => [...document.querySelectorAll('[data-act="cu-abrir"]')].map(x => x.dataset.id.split('|')[1]).sort().join(','));
const est = async (p, f) => { await p.click(`[data-act="cu-est"][data-f="${f}"]`); return ids(p); };
const tipo = async (p, f) => { await p.click(`[data-act="cu-tipo"][data-f="${f}"]`); return ids(p); };
const foto = async (p, n) => { if (OUT) { await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: path.join(OUT, n + '.png') }); } };
console.log('1.64: filtros de Proyectos en curso');
{
  const { p, errs, ctx } = await abrir('proyectos1@sistronic.com.co'); let r;
  t('el administrador empieza viendo todas', (r = await ids(p)) === 'v1,v2,v3,v4,v5,v6,v7,v8', r);
  t('Sin enviar: con las devueltas y los que solo tienen cortes', (r = await est(p, 'sin')) === 'v1,v3,v6,v8', r); await foto(p, '1-sin-enviar');
  t('Enviadas', (r = await est(p, 'enviado')) === 'v2,v7', r); await foto(p, '2-enviadas');
  t('Devueltas: aunque la persona no haya abierto la app', (r = await est(p, 'devuelto')) === 'v3', r);
  t('Aprobadas: aunque la persona no haya abierto la app', (r = await est(p, 'aprobado')) === 'v4', r);
  t('Cerradas: las que ya tienen nota contable', (r = await est(p, 'cerrado')) === 'v5', r);
  t('Todas', (r = await est(p, 'todas')) === 'v1,v2,v3,v4,v5,v6,v7,v8', r); await foto(p, '3-todas');
  t('el número de cada filtro es lo que muestra', (r = await p.evaluate(() => [...document.querySelectorAll('[data-act="cu-est"] b')].map(x => x.textContent).join(','))) === '8,4,2,1,1,1', r);
  t('cada viaje muestra su estado', (r = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-act="cu-abrir"]')].map(x => [x.dataset.id.split('|')[1], x.querySelector('.chip').textContent])))) && r.v3 === 'DEVUELTA' && r.v4 === 'APROBADA' && r.v5 === 'CERRADA' && r.v8 === 'CON CORTES', JSON.stringify(r));
  t('Servicios diarios', (r = await tipo(p, 'serv')) === 'v6,v7', r); await foto(p, '4-servicios');
  t('Servicios diarios enviados', (r = await est(p, 'enviado')) === 'v7', r);
  await p.click('[data-act="cu-abrir"]'); t('el detalle dice el estado y al volver sigue el filtro', await p.evaluate(() => document.querySelector('.adm-cab .chip').textContent === 'ENVIADA')); await p.click('[data-act="cu-volver"]'); t('sigue filtrado', (r = await ids(p)) === 'v7', r);
  await est(p, 'todas'); await tipo(p, ''); await p.selectOption('#cu-p', LUIS); t('se combina con la persona', (r = await ids(p)) === 'v3,v4,v6', r);
  t('los filtros no se salen de la pantalla', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  t('sin errores de la página', !errs.length, errs.join(' | ')); await ctx.close();
}
{
  const { p, errs, ctx } = await abrir(CONTA); let r;
  t('Contabilidad empieza viendo todas', (r = await ids(p)) === 'v1,v2,v3,v4,v5,v6,v7,v8', r);
  await est(p, 'enviado'); t('Contabilidad: los totales siguen el filtro', (r = await p.evaluate(() => document.querySelector('.adm-kpis b').textContent)).includes('20.000'), r); await foto(p, '5-contabilidad');
  t('sin errores de la página (Contabilidad)', !errs.length, errs.join(' | ')); await ctx.close();
}
{
  const { p, errs, ctx } = await abrir(LIDER); let r;
  t('el líder empieza, como antes, en lo que falta por enviar', (r = await ids(p)) === 'v1,v3,v6,v8', r);
  t('el líder también puede ver las enviadas', (r = await est(p, 'enviado')) === 'v2,v7', r); await foto(p, '6-lider');
  t('sin errores de la página (líder)', !errs.length, errs.join(' | ')); await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`); process.exit(mal ? 1 : 0);
