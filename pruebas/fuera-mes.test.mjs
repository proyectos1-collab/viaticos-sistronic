// 1.78: una factura se recibe en su mes y hasta 8 días calendario después. Pasado el plazo sale en rojo a quien registra y a quien revisa. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '', PUERTO = 8799;
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const ADM = 'proyectos1@sistronic.com.co', APR = 'administracion@sistronic.com.co', ANA = 'ana@sistronic.com.co';
const iso = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, H = new Date();
const hoy = iso(H), vieja = iso(new Date(H.getFullYear(), H.getMonth() - 2, 20)), vieja2 = iso(new Date(H.getFullYear(), H.getMonth() - 2, 24)); // hace dos meses: siempre fuera de plazo
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PUERTO);
const b = await chromium.launch();
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${PUERTO}/`); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  const foto = async (n, sel) => { if (!OUT) return; await p.evaluate(s => { $('#toast').hidden = true; if (s) document.querySelector(s).scrollIntoView({ block: 'center' }); }, sel || ''); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${n}.png` }); };
  return { p, errs, ctx, foto };
}
const leg = (vid, nombre, extra, enviado = new Date().toISOString()) => ({ email: ANA, nombre, driveId: 'dr-' + vid, fichaId: vid + ':viaje', viajeId: vid, clase: 'unica', estado: 'pendiente', ruta: 'adm', enviado, enviadoMs: 1, envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', aprob: null,
  d: JSON.stringify({ email: ANA, trabajador: nombre, viajeId: vid, clase: 'unica', cuentas: 2, cliente: 'Cliente de ejemplo', cot: '1-2', os: '4512', tipoLeg: 'Legalización de viáticos', inicio: vieja, fin: hoy, ciudad: 'Cali', nGastos: 3, nFotos: 3, total: 230000, anticipo: 300000, saldo: 70000, anticipos: [], ...extra }) });
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR], perfiles: { [ANA]: 'ing', [APR]: 'adm' }, revLeg: { adm: APR }, revLegDe: { adm: APR, ing: APR } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], lectores: [APR], pagadores: [], contadores: [APR], admins: [], bloqueados: [], externos: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [APR, 'Diana Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, act: new Date().toISOString() });
});

console.log('Lo que registra la persona');
const A = await abrir(ANA), p = A.p;
const plazo = f => p.evaluate(f => plazoFactura(f), f), fuera = (f, dia) => p.evaluate(([f, dia]) => plazoFactura(f) < dia, [f, dia]);
t('el plazo es el día 8 del mes siguiente', await plazo('2026-11-03') === '2026-12-08' && await plazo('2026-11-30') === '2026-12-08' && await plazo('2026-12-31') === '2027-01-08' && await plazo('2027-01-31') === '2027-02-08');
t('el día 8 todavía entra y el 9 ya no', !await fuera('2026-11-30', '2026-12-08') && await fuera('2026-11-30', '2026-12-09'));
await p.evaluate(async ([ini, fin, v2]) => {
  const g = (id, fecha, proveedor, factura, valor, sub) => ({ id, fecha, concepto: 'Alimentación', sub, proveedor, desc: '', valor, pagadoPor: 'Empleado', factura, soporte: 'Sí', obs: '', foto: false });
  const v = nuevoViaje({ id: 'v1', cliente: 'Cliente de ejemplo', cot: '1-2', os: '4512', servicio: 'Montaje', ciudad: 'Cali', trabajador: 'Ana Prueba', cedula: '1', inicio: ini, fin, anticipos: [], cortes: [],
    gastos: [g('a', ini, 'Restaurante El Puerto', '182', 38000, 'Almuerzo'), g('b', v2, 'Hotel Central', '9031', 162000, 'Cena'), g('c', fin, 'Cafetería La 14', '77', 30000, 'Desayuno')] });
  S.viajes = [v]; S.activo = 'v1'; await guardar(); tab = 'gastos'; render();
}, [vieja, hoy, vieja2]); await p.waitForTimeout(1500);
const marca = id => p.evaluate(id => /Fuera del mes/.test(document.querySelector(`[data-edit="${id}"]`).innerText), id);
t('la lista marca en rojo solo las que están fuera', await marca('a') && await marca('b') && !await marca('c')); await A.foto('2-lista-gastos');
await p.evaluate(() => { tab = 'legal'; render(); });
t('al legalizar dice cuántas y cuáles', await p.evaluate(() => { const x = ($('.fuera-mes') || {}).innerText || ''; return /2 facturas ya no se pueden recibir/.test(x) && /El Puerto/.test(x) && /Hotel Central/.test(x) && !/La 14/.test(x); }));
await A.foto('3-legalizar');
await p.evaluate(f => { abrirGasto(); editando.valor = 15000; editando.proveedor = 'Restaurante Prueba'; editando.factura = '183'; editando.concepto = 'Alimentación'; editando.fecha = f; pintarGasto(); }, vieja);
const aviso = () => p.evaluate(() => $('#g-fecha-av').innerText);
t('al registrar avisa que ya no se puede recibir', /ya no se puede recibir/.test(await aviso()), await aviso()); await A.foto('1-registrar', '#g-fecha');
await p.fill('#g-fecha', hoy); await p.dispatchEvent('#g-fecha', 'change'); t('una de este mes no avisa', !await aviso());
await p.fill('#g-fecha', vieja); await p.dispatchEvent('#g-fecha', 'change'); await p.evaluate(() => guardarGasto()); await p.waitForTimeout(500);
t('es un aviso: deja guardar', await p.evaluate(() => viaje().gastos.length === 4)); await p.evaluate(async () => { try { cerrarSheet(); } catch {} viaje().gastos.pop(); await guardar(); });

console.log('1.87: advertencia al abrir la app');
await p.evaluate(async ([v1, v2]) => { const g = (id, fecha, prov) => ({ id, fecha, concepto: 'Alimentación', sub: 'Almuerzo', proveedor: prov, desc: '', valor: 20000, pagadoPor: 'Empleado', factura: id, soporte: 'Sí', obs: '', foto: false });
  const otro = (id, cliente, est, gs) => nuevoViaje({ id, cliente, cot: '7-7', os: '1', servicio: 'X', ciudad: 'Cali', trabajador: 'Ana Prueba', cedula: '1', inicio: v1, fin: v1, anticipos: [], cortes: [], revision: est ? { estado: est, fecha: new Date().toISOString() } : null, gastos: gs });
  S.viajes.push(otro('v2', 'Empresa enviada', 'enviado', [g('e1', v2, 'Peaje')]), otro('v3', 'Empresa revisada', 'aprobado', [g('r1', v2, 'Taxi')]), otro('v4', 'Empresa al día', '', [g('d1', todayISO(), 'Pan')])); tab = 'inicio'; render(); }, [vieja, vieja2]);
const fT = await p.evaluate(() => ($('#main .fuera-todos') || document.querySelector('.fuera-todos') || {}).innerText || '');
t('Inicio dice cuántas, en todos los viajes', /Tiene 3 facturas fuera del mes: no serán recibidas/.test(fT) && /Sin enviar \(2\)/.test(fT) && /por revisar \(1\)/.test(fT) && /Empresa enviada/.test(fT), fT);
t('lo ya revisado y lo que está al día no salen', !/revisada|al día/.test(fT), fT); await A.foto('7-inicio');
t('también en la campana', await p.evaluate(() => listaAvisos().some(x => /fuera-todos/.test(x.h))));
await p.click('.fuera-todos [data-act="fm-ver"]'); t('el botón de una enviada abre sus gastos', await p.evaluate(() => S.activo === 'v2' && tab === 'gastos' && /Fuera del mes/.test(document.body.innerText)));
await p.evaluate(() => { tab = 'inicio'; render(); }); await p.click('.fuera-todos [data-act="rec-ir"]'); t('el de una sin enviar abre Legalizar', await p.evaluate(() => S.activo === 'v1' && tab === 'legal'));
await p.evaluate(() => { S.viajes = S.viajes.filter(v => v.id === 'v1'); });

console.log('Facturas por vencer');
const vence = (dia, fecha) => p.evaluate(([dia, fecha]) => { const D0 = Date, f = new D0(dia + 'T10:00:00').getTime(); window.Date = class extends D0 { constructor(...a) { a.length ? super(...a) : super(f); } static now() { return f; } };
  const v = viaje(), g0 = v.gastos; v.gastos = [{ ...g0[0], fecha }, { ...g0[1], fecha: dia }]; try { const d = document.createElement('div'); d.innerHTML = vPorVencer(); return d.innerText.trim(); } finally { v.gastos = g0; window.Date = D0; } }, [dia, fecha]);
t('del 1 al 8 avisa lo del mes que cerró', /1 factura de diciembre de 2026 sin enviar: vence el 08\/01\/2027 \(en 3 días\)/.test(await vence('2027-01-05', '2026-12-20')), await vence('2027-01-05', '2026-12-20'));
t('el 7 dice mañana y el 8 dice hoy', /mañana/.test(await vence('2027-01-07', '2026-12-20')) && /vence hoy/.test(await vence('2027-01-08', '2026-12-20')));
t('antes de cerrar el mes y después del plazo no sale', !await vence('2026-12-30', '2026-12-20') && !await vence('2027-01-09', '2026-12-20'));
t('tocar el aviso abre Legalizar', await p.evaluate(() => { tab = 'inicio'; render(); notiAbrirPush('Rven'); return tab === 'legal'; }));
if (OUT) { await p.evaluate(() => { const D0 = Date, f = new D0('2027-01-05T10:00:00').getTime(); window.Date = class extends D0 { constructor(...a) { a.length ? super(...a) : super(f); } static now() { return f; } }; window._g = viaje().gastos; viaje().gastos = _g.map((g, i) => ({ ...g, fecha: '2026-12-' + (18 + i) })); tab = 'legal'; render(); window.Date = D0; }); await A.foto('6-por-vencer'); await p.evaluate(() => { viaje().gastos = _g; render(); }); }

console.log('Lo que viaja con la legalización');
const f1 = await p.evaluate(() => datosFicha({ ctx: { viajeId: 'v1', tipo: 'xlsx' } }));
t('lleva las que están fuera', f1.fmes.length === 2 && f1.fmes[0].factura === '182' && f1.env1.c === hoy, JSON.stringify(f1.fmes));
const dev = await p.evaluate(([dia, v1]) => { const L0 = MIS_LEGS; MIS_LEGS = { x: { viajeId: 'v1', clase: 'unica', enviado: new Date().toISOString(), d: JSON.stringify({ env1: { a: dia } }) } }; const f = datosFicha({ ctx: { viajeId: 'v1', tipo: 'xlsx' } }); MIS_LEGS = L0; return f; }, [vieja2, '']);
t('devuelta y reenviada: la que ya iba a tiempo sigue a tiempo; la agregada después no', dev.fmes.map(x => x.factura).join() === '9031' && dev.env1.a === vieja2, JSON.stringify(dev.fmes));
t('lo ya revisado no se marca', await p.evaluate(() => { const v = JSON.parse(JSON.stringify(viaje())); v.revision = { estado: 'aprobado', fecha: new Date().toISOString() }; const L0 = MIS_LEGS; MIS_LEGS = {}; const n = facturasFuera(v).length; MIS_LEGS = L0; return n === 0; }));
await p.waitForTimeout(3000);
t('sin errores (quien registra)', !A.errs.length, A.errs.join(' | '));

console.log('Lo que ve quien revisa');
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'legalizaciones', ANA + '__n1:viaje'), leg('n1', 'Ana Prueba', { fmes: f1.fmes }));
  await setDoc(doc(d, 'legalizaciones', ANA + '__n2:viaje'), leg('n2', 'Luis Prueba', { fmes: [] }));
  await setDoc(doc(d, 'legalizaciones', ANA + '__v1:viaje'), leg('v1', 'Eva Prueba', {}));
  for (const [id, fecha, x] of [['a', vieja, {}], ['b', vieja2, {}], ['c', hoy, {}], ['z', vieja, { corte: 'k9' }]]) await setDoc(doc(d, 'datos', ANA, 'recs', 'g%3A' + id), { t: 'g', viaje: 'v1', mod: 1, j: JSON.stringify({ mod: 1, d: { id, _viaje: 'v1', fecha, proveedor: 'X' + id, factura: id, valor: 1000, ...x } }) }); }); // enviada con una versión anterior: no trae la lista
const R = await abrir(APR), q = R.p;
await q.evaluate(() => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.filtro = 'pendiente'; render(); }); await q.waitForTimeout(2500);
const fila = id => q.evaluate(id => (document.querySelector(`[data-act="adm-abrir"][data-id="${id}"]`) || {}).innerText || '', id);
t('la lista dice cuántas', /2 facturas fuera del mes/.test(await fila('dr-n1')), await fila('dr-n1'));
t('la que está bien no dice nada', /Luis/.test(await fila('dr-n2')) && !/fuera del mes/.test(await fila('dr-n2')));
t('también en las enviadas antes de la 1.78', /2 facturas fuera del mes/.test(await fila('dr-v1')), await fila('dr-v1')); await R.foto('4-panel-lista');
await q.click('[data-act="adm-abrir"][data-id="dr-n1"]'); await q.waitForTimeout(400);
const det = await q.evaluate(() => ($('.fuera-mes') || {}).innerText || '');
t('al abrirla dice cuáles y cuánto suman', /El Puerto/.test(det) && /182/.test(det) && /9031/.test(det) && /200\.000/.test(det) && /ya no se pueden recibir/.test(det), det);
t('no frena la revisión', await q.evaluate(() => { const x = document.querySelector('[data-act="adm-aprobar"]'); return !!x && !x.disabled; })); await R.foto('5-panel-detalle', '.fuera-mes');
t('sin errores (quien revisa)', !R.errs.length, R.errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
