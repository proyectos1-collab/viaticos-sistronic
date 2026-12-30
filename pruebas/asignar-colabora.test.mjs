// 2.08: al asignar un tiquete o una cuenta de cobro salen también los viajes donde se colabora, y el gasto le llega al responsable. Correr con npm run todo.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, deleteDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOT = process.env.OUT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const hoy = new Date().toISOString().slice(0, 10), ahora = Date.now();
const rec = (k, d, viaje) => ({ k, t: k.split(':')[0], mod: ahora, viaje, corte: '', j: JSON.stringify({ mod: ahora, d, f: {} }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR], perfiles: { [APR]: 'adm', [LUIS]: 'ing' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Pérez'], [APR, 'Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8797);
const b = await chromium.launch(); const errs = [];
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); if (!localStorage.getItem('fb:mig:' + e)) localStorage.setItem('fb:mig:' + e, JSON.stringify({ ok: true, fecha: new Date().toISOString(), visto: true, viajes: 0, gastos: 0, anticipos: 0, cortes: 0 })); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive https://www.googleapis.com/auth/gmail.readonly'); localStorage.setItem('tq:on:' + e, '1'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8797/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  return p;
}
const leer = async ruta => { let r; await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), ruta)); r = s.exists() ? s.data() : null; }); return r; };
const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';


const espera = (p, f, a, ms = 25000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true).catch(() => false);
const duerme = ms => new Promise(r => setTimeout(r, ms));
const nuevoDe = (p, d) => p.evaluate(async d => { const v = nuevoViaje(d); S.viajes.push(v); S.activo = v.id; await guardar(); tab = 'inicio'; render(); return v.id; }, d);
const base = { cliente: 'Empacor', cot: '56-7', os: '900', servicio: 'Migración drivers', ciudad: 'Cali', inicio: hoy, fin: hoy, trabajador: 'Ana Prueba', cedula: '123', anticipos: [{ id: 'a1', fecha: hoy, valor: 500000, destino: 'cuenta' }], colab: [LUIS], colabF: { [LUIS]: Date.now() } };
const pa = await abrir(ANA), pl = await abrir(LUIS);
await pl.evaluate(async () => { S.perfil = { trabajador: 'Luis Pérez', cedula: '456', lugar: 'Yumbo' }; await guardar(); });
await duerme(3000);
const llenar = async (valor, prov, fac) => { await pl.fill('#g-valor', String(valor)); await pl.fill('#g-prov', prov); await pl.fill('#g-factura', fac); await pl.fill('#g-nit', '900123456').catch(() => {}); await pl.evaluate(f => { fotoTmp = f; editando.concepto = 'Alimentación'; }, FOTO); await pl.evaluate(() => guardarGasto()); await duerme(900); };
const txt = sel => pl.evaluate(s => document.querySelector(s).innerText, sel);

const TQ_NUEVO = (id, fac, extra = {}) => ({ id, msg: 'm' + id, asunto: `890100577;AEROVIAS DEL CONTINENTE;${fac};01;`, de: 'facturas@avianca.test', recibido: new Date().toISOString(), creado: new Date().toISOString(), estado: 'pendiente', numero: '', reserva: '', ruta: 'CLO-BOG', ida: hoy, pasajeros: ['PEREZ/LUIS'], pdf: '', g: { id: 'g' + id, fecha: hoy, concepto: 'Transporte', sub: 'Tiquete aéreo', proveedor: 'Avianca', desc: 'Tiquete aéreo CLO-BOG', valor: 993760, pagadoPor: 'Sistronic', factura: fac, nit: '890100577', soporte: 'Sí', obs: '', foto: false, tq: id }, ...extra });
const CC_NUEVA = (id, nit, valor) => ({ id, tipo: 'cc', msg: 'm' + id, asunto: 'Cuenta de cobro', de: 'x@correo.test', recibido: new Date().toISOString(), creado: new Date().toISOString(), estado: 'pendiente', llave: `CC_${nit}_${hoy}_${valor}`, tipoId: 'CC', adj: 'a.pdf', adjTipo: 'pdf', g: { id: 'g' + id, fecha: hoy, concepto: 'Transporte', sub: '', proveedor: 'Persona de Ejemplo', nit, tipoDoc: 'Cuenta de cobro', desc: 'Transporte de equipos', valor, factura: '001', soporte: 'Sí', obs: '', foto: false, cc: id, cck: `CC_${nit}_${hoy}_${valor}` } });
const pon = xs => pl.evaluate(async ([xs, f]) => { S.tiquetes = S.tiquetes || {}; for (const x of xs) { S.tiquetes[x.id] = x; await DB.set('foto:' + x.g.id, f); } await guardar(); render(); }, [xs, FOTO]);
const ir = (p, x) => p.evaluate(x => { cerrarSheet(); tab = x; render(); }, x);
const clic = (p, sel) => p.evaluate(s => document.querySelector(s).click(), sel);
const est = id => pl.evaluate(id => ({ ...S.tiquetes[id] }), id);

console.log('\n1. Viajes que salen al asignar un tiquete');
const PROPIO = await nuevoDe(pl, { cliente: 'Siemens', cot: '31-0', os: '700', servicio: 'Mantenimiento', ciudad: 'Yumbo', inicio: '2026-01-05', fin: '2026-01-06', trabajador: 'Luis Pérez', cedula: '456', anticipos: [{ id: 'a2', fecha: hoy, valor: 100000, destino: 'cuenta' }] });
const V = await nuevoDe(pa, base), K = ANA + '__' + V;
const VS = await nuevoDe(pa, { ...base, cliente: 'Agofer', cot: '57-1', anticipos: [] }), KS = ANA + '__' + VS;
const VE = await nuevoDe(pa, { ...base, cliente: 'Enviado SA', cot: '58-1' }), KE = ANA + '__' + VE;
await pa.evaluate(async id => { S.viajes.find(v => v.id === id).revision = { estado: 'enviado', fecha: new Date().toISOString() }; await guardar(); }, VE);
t('a Luis le llegan los tres', await espera(pl, ([k, s, e]) => CO.lista[k] && CO.lista[s] && esSeparado(CO.lista[s]) && CO.lista[e] && CO.lista[e].estado === 'enviado' && [k, s, e].every(x => CO.miasOk[x]), [K, KS, KE]));
await pon([TQ_NUEVO('t1', 'TQT1001'), TQ_NUEVO('t2', 'TQT1002'), TQ_NUEVO('t3', 'TQT1003'), CC_NUEVA('c1', '1111111111', 380000), CC_NUEVA('c2', '2222222222', 90000)]);
await ir(pl, 'tiquetes'); await clic(pl, '[data-act="tq-asignar"][data-id="t1"]'); await duerme(400);
let h = await txt('#sheet');
t('salen el propio y los dos donde colabora, con la marca y el responsable', /Siemens/.test(h) && /Empacor · COT 56-7/.test(h) && /Agofer/.test(h) && (h.match(/COLABORA/gi) || []).length === 2 && /Responsable: Ana Prueba/.test(h), h);
t('el que ya se envió no sale', !/Enviado SA/.test(h));
t('sugiere el de la fecha del vuelo aunque sea de colaboración', await pl.evaluate(() => /^co:/.test(document.querySelector('#sheet [data-act="tq-a-viaje"]').dataset.v) && /SUGERIDO/i.test(document.querySelector('#sheet [data-act="tq-a-viaje"]').innerText)));
if (SHOT) await pl.evaluate(() => document.querySelectorAll('.toast,#toast').forEach(x => x.style.visibility = 'hidden')); if (SHOT) await pl.screenshot({ path: path.join(SHOT, '1-tiquete.png') });

console.log('\n2. Asignar el tiquete al viaje de Ana');
await clic(pl, `#sheet [data-v="co:${K}"]`);
t('Luis ve que quedó asignado', await espera(pl, () => S.tiquetes.t1.estado === 'asignado' && !document.querySelector('#sheet').innerHTML));
t('a Ana le llega, marcado como registrado por Luis y pagado por Sistronic, con el PDF', await espera(pa, id => S.viajes.find(v => v.id === id).gastos.some(g => g.id === 'gt1' && g.por && g.pagadoPor === 'Sistronic' && g.valor === 993760 && g.foto), V));
t('no quedó en el viaje propio de Luis', await pl.evaluate(id => !S.viajes.find(v => v.id === id).gastos.length, PROPIO));
const reg = await leer('tiquetes/F_TQT1001'); t('queda en el registro para que nadie más lo asigne', reg && reg.email === LUIS && reg.estado === 'asignado', JSON.stringify(reg));
await ir(pl, 'tiquetes'); await clic(pl, '[data-act="tq-asignar"][data-id="t2"]'); await duerme(300); await ir(pl, 'tiquetes');
t('buscar otra vez no lo devuelve a Por asignar', await pl.evaluate(() => tqRevivir() === 0 && S.tiquetes.t1.estado === 'asignado'));
t('ni cuando los viajes ajenos todavía no han cargado', await pl.evaluate(() => { const l = CO.lista; CO.lista = {}; const r = tqRevivir(); CO.lista = l; return r === 0; }));
await pl.evaluate(() => { S.tiquetes.dup = { ...JSON.parse(JSON.stringify(S.tiquetes.t2)), id: 'dup', msg: 'otro', g: { ...S.tiquetes.t2.g, id: 'gdup', tq: 'dup', factura: 'TQT1001' } }; });
await pl.evaluate(() => tqElegirViaje('dup')); await duerme(300);
t('la misma factura no se puede asignar otra vez', (await est('dup')).estado === 'asignado' && !(await pl.evaluate(() => $('#sheet').innerHTML)));
await pl.evaluate(async () => { delete S.tiquetes.dup; await guardar(); });

console.log('\n3. Cuenta de cobro');
await ir(pl, 'cuentas'); await clic(pl, '[data-act="cc-asignar"][data-id="c1"]'); await duerme(300);
h = await txt('#sheet'); t('salen los viajes donde colabora', /Empacor/.test(h) && /Agofer/.test(h) && !/Enviado SA/.test(h) && (h.match(/COLABORA/gi) || []).length === 2, h);
await clic(pl, '#sheet [data-act="cc-pago"][data-v="Empleado"]'); await duerme(200);
if (SHOT) await pl.evaluate(() => document.querySelectorAll('.toast,#toast').forEach(x => x.style.visibility = 'hidden')); if (SHOT) await pl.screenshot({ path: path.join(SHOT, '2-cuenta.png') });
await clic(pl, `#sheet [data-v="co:${K}"]`);
t('a Ana le llega como pagada por el empleado', await espera(pa, id => S.viajes.find(v => v.id === id).gastos.some(g => g.id === 'gc1' && g.por && g.pagadoPor === 'Empleado' && g.valor === 380000), V));
t('queda asignada y no revive', await pl.evaluate(() => S.tiquetes.c1.estado === 'asignado' && ccRevivir() === 0));

console.log('\n4. Viaje sin anticipo: cada uno legaliza lo suyo');
await pl.evaluate(k => tqAsignar('t2', 'co:' + k), KS);
t('el tiquete pasa al viaje propio de Luis', await espera(pl, k => { const v = propioDe(k); return v && v.gastos.some(g => g.id === 'gt2'); }, KS));
t('sigue asignado', await pl.evaluate(() => tqRevivir() === 0 && S.tiquetes.t2.estado === 'asignado' && tqDondeEsta(S.tiquetes.t2).deColab));
await pl.evaluate(() => tqElegirViaje('t3')); await duerme(300);
t('ese viaje sale una sola vez en la lista', await pl.evaluate(() => [...document.querySelectorAll('#sheet [data-act="tq-a-viaje"]')].filter(x => /Agofer/.test(x.innerText)).length === 1));

console.log('\n5. Lo enviado, lo borrado y lo que se elimina');
await pa.evaluate(async id => { S.viajes.find(v => v.id === id).revision = { estado: 'enviado', fecha: new Date().toISOString() }; await guardar(); colabRevisar(); }, V);
await espera(pl, k => CO.lista[k].estado === 'enviado', K);
await pl.evaluate(k => tqAsignar('t3', 'co:' + k), K); await duerme(500);
t('si Ana lo envió con la ventana abierta, no lo asigna', (await est('t3')).estado === 'pendiente');
const LG = `legalizaciones/${K}:viaje`, legal = d => env.withSecurityRulesDisabled(c => d ? setDoc(doc(c.firestore(), LG), d) : deleteDoc(doc(c.firestore(), LG)));
await legal({ email: ANA, estado: 'pendiente' });
await pl.evaluate(async k => { const d = CO.lista[k]; CO.lista[k] = { ...d, estado: 'abierto' }; await tqAsignar('t3', 'co:' + k); CO.lista[k] = d; }, K);
t('si el servidor no lo deja, sigue por asignar', (await est('t3')).estado === 'pendiente' && !(await leer('tiquetes/F_TQT1003')));
await legal(null);
await pa.evaluate(async id => { delete S.viajes.find(v => v.id === id).revision; await guardar(); colabRevisar(); }, V);
await espera(pl, k => CO.lista[k].estado === 'abierto', K);
await pl.evaluate(async k => { colabPreparar(k); await colabBorrar(CO.v.gastos.find(g => g.id === 'gt1')); }, K);
t('si Luis borra el gasto, el tiquete vuelve a Por asignar y queda libre', await pl.evaluate(() => tqRevivir() === 1 && S.tiquetes.t1.estado === 'pendiente' && !S.tiquetes.t1.colab) && await (async () => { await duerme(600); return (await leer('tiquetes/F_TQT1001')).estado === 'liberado'; })());
await pl.evaluate(k => colabSalir(k), K); await duerme(800);
t('si Luis sale del viaje, lo que asignó sigue asignado', await pl.evaluate(() => ccRevivir() === 0 && S.tiquetes.c1.estado === 'asignado' && /Empacor/.test(tqNomViaje(ccDondeEsta(S.tiquetes.c1)))));
await env.withSecurityRulesDisabled(async c => { const r = doc(c.firestore(), 'tiquetes', 'CC_1111111111_' + hoy + '_380000'); await setDoc(r, { ...(await getDoc(r)).data(), estado: 'liberado' }); });
t('si el administrador eliminó ese viaje, vuelve a Por asignar', await pl.evaluate(async () => (await tqLiberados(ccTodos())) === 1 && S.tiquetes.c1.estado === 'pendiente'));
await pl.evaluate(id => tqAsignar('t3', id), PROPIO); await duerme(400);
t('en un viaje propio sigue igual que antes', await pl.evaluate(id => S.viajes.find(v => v.id === id).gastos.some(g => g.id === 'gt3') && !S.tiquetes.t3.colab, PROPIO));
t('sin errores en la pantalla', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
