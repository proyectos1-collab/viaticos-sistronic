// 1.66 (caso Jaime): cada legalización lleva su anticipo completo y solo sus gastos; la app no reparte ni cruza anticipos sola.
// Después, Administración cruza los saldos a favor con lo que sobró en las legalizaciones revisadas o con un anticipo sin enviar.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8781);
const b = await chromium.launch();
const JA = 'jaime@sistronic.com.co', ANA = 'administracion@sistronic.com.co', AD = 'proyectos1@sistronic.com.co', hoy = new Date().toISOString().slice(0, 10);
// Enviadas a la medianoche UTC de hoy: con una hora fija más tarde, de 7 PM a 5 AM en Bogotá el envío quedaba en el futuro y la revisión no se aplicaba
const leg = (viajeId, estado, x, d) => ({ email: JA, nombre: 'Jaime Prueba', driveId: 'drv-' + viajeId, fichaId: viajeId + ':viaje', viajeId, corteId: '', clase: 'unica', estado, enviado: hoy + 'T00:00:00.000Z', enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', ruta: 'adm', num: 0, cons: '', ...x,
  d: JSON.stringify({ app: 'viaticos-sistronic', viajeId, corteId: '', clase: 'unica', tipoLeg: 'Legalización de viáticos', trabajador: 'Jaime Prueba', email: JA, cliente: 'Bime', inicio: hoy, fin: hoy, anticipos: [], nGastos: 1, nFotos: 1, ...d }) });
const BIME = { cot: '120126HS-202 V1', total: 529502, anticipo: 500000, saldo: -29502, archivos: [{ id: 'xl-vB', nombre: 'B.xlsx' }, { id: 'pdf-vB', nombre: 'B.pdf', pdf: true }], cruce: { valor: 318002, legs: [{ fs: JA + '__vA', cons: 'LG-0005', valor: 318002 }] },
  lineas: [{ d: 'Almuerzo', n: 1, t: 81500, f: '7765' }, { d: 'Anticipo usado en gastos de Servicios diarios · Jaime', n: 1, t: 130000, f: 'Traslado' }, { d: 'Saldo a favor cruzado (LG-0005)', n: 1, t: 318002, f: 'Cruce' }] };
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'legalizaciones', JA + '__vA'), leg('vA', 'aprobado', { num: 5, cons: 'LG-0005' }, { cot: '110426HS-18', total: 718002, anticipo: 400000, saldo: -318002, lineas: [{ d: 'Hotel', n: 1, t: 718002, f: 'H1' }] }));
  await setDoc(doc(d, 'legalizaciones', JA + '__vB'), leg('vB', 'pendiente', {}, BIME));
  await setDoc(doc(d, 'legalizaciones', JA + '__vD'), leg('vD', 'pendiente', {}, { cot: '121126HS-276 V1', total: 283540, anticipo: 400000, saldo: 116460, archivos: [{ id: 'xl-vD', nombre: 'D.xlsx' }], lineas: [{ d: 'Almuerzo', n: 1, t: 251200, f: 'F-d1' }, { d: 'Anticipo usado en gastos de Servicios diarios · Jaime', n: 1, t: 32340, f: 'Traslado' }] }));
  await setDoc(doc(d, 'legalizaciones', JA + '__k1'), { ...leg('vS', 'pendiente', { driveId: 'drv-k1', corteId: 'k1', clase: 'parcial', fichaId: 'vS:k1' }, { corteId: 'k1', clase: 'parcial', servicios: true, nGastos: 2, total: 249840, anticipo: 162340, saldo: -87500, archivos: [{ id: 'xl-k1', nombre: 'K.xlsx' }], anticipos: [{ fecha: hoy, valor: 130000, destino: 'tarjeta', nota: 'Gastos pagados con el anticipo de Bime' }, { fecha: hoy, valor: 32340, destino: 'tarjeta', nota: 'Gastos pagados con el anticipo de Bime' }], lineas: [{ d: 'Alimentación', n: 2, t: 249840, f: '2 facturas' }] }) });
});
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8781/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500);
  return { p, ctx, errs };
}
const foto = async (p, n) => { if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); } };
const plata = s => s.replace(/\u00a0/g, ' ');

console.log('Una legalización enviada antes de la 1.66');
{
  const { p, ctx, errs } = await abrir(AD);
  await p.waitForFunction(() => ADM.fichas.length >= 2, null, { timeout: 20000 }).catch(() => {});
  await p.evaluate(() => { cerrarSheet(); cfgAbierta = true; abrirAdmin('legal'); }); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const f = ADM.fichas.find(x => x.id === 'drv-vB'), o = ADM.fichas.find(x => x.id === 'drv-vA'); $('#main').innerHTML = vFichaDetalle(f); const lg = pagLista().find(x => x.f.cons === 'LG-0005'); return { lg: lg && { debe: lg.debe, cruzado: lg.cruzado }, d: f.d, o: o.d, txt: $('#main').innerText, otra: vFichaDetalle(o) }; });
  t('se ve con total = solo el almuerzo ($81.500)', r.d.total === 81500 && r.d.lineas.length === 1, JSON.stringify(r.d));
  t('el anticipo para este viaje es 500.000 − 130.000 − 318.002 = 51.998 y el saldo no cambia', r.d.anticipo === 51998 && r.d.entregado === 500000 && r.d.saldo === -29502 && r.d.total - r.d.anticipo === 29502, JSON.stringify(r.d));
  t('el revisor ve de dónde sale ese anticipo', /De dónde sale el anticipo/i.test(r.txt) && /Se usó en gastos de Servicios diarios · Jaime/.test(r.txt) && /saldo a favor de LG-0005/.test(r.txt) && /51\.998/.test(plata(r.txt)), r.txt.slice(0, 900));
  t('avisa que se actualiza sola y no deja revisarla mientras tanto', /No hay que devolverla: se actualiza sola/.test(r.txt) && !/✔ Revisado/.test(r.txt) && /Devolver/.test(r.txt), r.txt.slice(-500));
  t('sin esperar nada más, la LG-0005 (cerrada) sale con $318.002 En espera', r.lg && r.lg.debe === 318002 && r.lg.cruzado === 0, JSON.stringify(r.lg));
  t('una legalización sin descuentos se ve como siempre', r.o.total === 718002 && r.o.anticipo === 400000 && !r.o.descuentos && !/De dónde sale/.test(r.otra), JSON.stringify(r.o));
  await foto(p, '1-revisor');
  t('sin errores en la página del revisor', !errs.length, errs.join(' | ')); await ctx.close();
}

console.log('Jaime abre la app: las tres enviadas se ponen al día solas, sin devolverlas');
const J = await abrir(JA);
const F = await J.p.evaluate(async h => {
  const g = (id, valor, x) => ({ id, fecha: h, concepto: 'Alimentación', sub: 'Almuerzo', proveedor: 'Restaurante', valor, pagadoPor: 'Empleado', factura: 'F-' + id, soporte: 'Sí', ...x }), dev = { estado: 'enviado', fecha: h + 'T00:00:00.000Z' };
  S.viajes = [
    { id: 'vB', cliente: 'Bime', cot: '120126HS-202 V1', inicio: h, fin: h, trabajador: 'Jaime Prueba', gastos: [g('b1', 81500, { factura: '7765' })], anticipos: [{ id: 'x2', fecha: h, valor: 500000, destino: 'tarjeta' }], cruce: { valor: 318002, legs: [{ fs: 'x', cons: 'LG-0005', valor: 318002 }] }, revision: dev },
    { id: 'vD', cliente: 'Bime', cot: '121126HS-276 V1', inicio: h, fin: h, trabajador: 'Jaime Prueba', gastos: [g('d1', 251200)], anticipos: [{ id: 'x3', fecha: h, valor: 400000, destino: 'tarjeta' }], revision: dev },
    { id: 'vS', tipo: 'servicios', inicio: h, fin: h, trabajador: 'Jaime Prueba', anticipos: [], cortes: [{ id: 'k1', desde: h, hasta: h, revision: dev }], gastos: [g('s1', 130000, { antDe: 'vB', antMonto: 130000, corte: 'k1' }), g('s2', 119840, { antDe: 'vD', antMonto: 32340, corte: 'k1' })] }];
  S.activo = 'vB'; recalcAnticipos(); tab = 'legal'; render();
  const nuevo = g('n1', 50000, { antDe: 'vD', antMonto: 50000 }); quitarTraslado(nuevo, S.viajes[2]);
  const SUB = {}; window.Android = { ...(window.Android || {}), web: true, getEmail: () => 'jaime@sistronic.com.co' }; GW.valido = () => true;
  GW.api = async (m, u, b) => { const id = (u.match(/files\/([^?]+)/) || [])[1]; if (m === 'PATCH' && /upload/.test(u)) SUB[id] = Array.from(new Uint8Array(await b.arrayBuffer())); return { id, capabilities: { canRemoveContentRestriction: true }, contentRestrictions: [] }; };
  const n = await legPonerAlDia(), otra = legsViejas().length;
  await new Promise(r => setTimeout(r, 800));
  const L = Object.fromEntries(Object.values(MIS_LEGS).map(x => [x._id.split('__')[1], { estado: x.estado, enviado: x.enviado, envios: x.envios, d: JSON.parse(x.d) }]));
  return { n, L, quedan: legsViejas().length, SUB, nuevo: nuevo.antDe || '', txt: $('#main').innerText, inicio: indicadores(S.viajes[0]).saldo };
}, hoy);
const B = F.L.vB.d, D = F.L.vD.d, K = F.L.k1.d, tres = d => [d.anticipo, d.total, d.saldo];
t('se actualizaron las 3, siguen enviadas, con la misma fecha y sin reenvío', F.n === 3 && F.quedan === 0 && ['vB', 'vD', 'k1'].every(k => F.L[k].estado === 'pendiente' && F.L[k].enviado === hoy + 'T00:00:00.000Z' && F.L[k].envios === 1), JSON.stringify([F.n, F.quedan]));
t('se reemplazó el mismo Excel de Drive de cada una y no el PDF', JSON.stringify(Object.keys(F.SUB).sort()) === '["xl-k1","xl-vB","xl-vD"]' && B.archivos.length === 2 && F.SUB['xl-vB'].length > 5000, Object.keys(F.SUB).join());
t('la LG-0005 no se tocó', F.L.vA.estado === 'aprobado' && F.L.vA.d.total === 718002 && !F.L.vA.d.cuentas);
t('Bime 202: anticipo $500.000, legalizado $81.500, saldo $418.500', JSON.stringify(tres(B)) === '[500000,81500,418500]' && !B.descuentos && !B.cruce, JSON.stringify(B));
t('Bime 276: anticipo $400.000 y solo sus gastos', JSON.stringify(tres(D)) === '[400000,251200,148800]', JSON.stringify(D));
t('Servicios diarios: sin plata de otros anticipos, $249.840 a favor de Jaime', JSON.stringify(tres(K)) === '[0,249840,-249840]' && !K.anticipos.length, JSON.stringify(K));
t('un gasto nuevo ya no toma plata de otro anticipo', !F.nuevo);
await foto(J.p, '3-jaime-legalizar');
if (OUT) fs.writeFileSync(OUT + '/jaime.xlsx', Buffer.from(F.SUB['xl-vB']));
t('sin errores en la página de Jaime', !J.errs.length, J.errs.join(' | '));
const T = await J.p.evaluate(() => { S.activo = 'vD'; tab = 'inicio'; render(); return $('#sal-todos').innerText.replace(/\u00a0/g, ' '); });
t('en el Inicio ve sus anticipos sin legalizar ($900.000, por revisar) y lo gastado en curso', /\$ 0 · Enviados, por revisar \$ 900\.000\s+\$ 900\.000/.test(T) && /en curso \(1\)[\s\S]*\$ 249\.840/.test(T), T);
await foto(J.p, '4-inicio');
const RES = await J.p.evaluate(() => datosResumen());

console.log('Las revisan y Administración decide los cruces');
const env2 = (id, x, d) => ({ ...leg(id, 'aprobado', x, {}), fichaId: id + ':' + (d.corteId || 'viaje'), corteId: d.corteId || '', clase: d.clase, enviado: new Date().toISOString(), decididoPor: ANA, decididoEn: new Date().toISOString(), d: JSON.stringify(d) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'legalizaciones', JA + '__vB'), env2('vB', { num: 6, cons: 'LG-0006' }, B)); await setDoc(doc(d, 'legalizaciones', JA + '__vD'), env2('vD', { num: 7, cons: 'LG-0007' }, D));
  await setDoc(doc(d, 'legalizaciones', JA + '__k1'), env2('vS', { num: 8, cons: 'LG-0008', driveId: 'drv-k1' }, K));
  await setDoc(doc(d, 'usuarios', JA), { email: JA, nombre: 'Jaime Prueba', viajes: JSON.parse(JSON.stringify(RES.viajes)) });
  // El permiso de registrar pagos de Administración (la app del administrador, abierta arriba, escribe este documento)
  await setDoc(doc(d, 'config', 'acceso'), { bloqueados: [], externos: [], admins: [], contadores: [], aprobadores: [ANA], lectores: [ANA], pagadores: [ANA] }); });
await J.p.waitForFunction(() => S.viajes[0].revision.estado === 'aprobado' && S.viajes[2].cortes[0].revision.estado === 'aprobado', null, { timeout: 10000 }).catch(() => {}); await J.p.waitForTimeout(500);
const JR = await J.p.evaluate(() => { recalcAnticipos(); const L = legalizacion(S.viajes[0]); return { e: S.viajes[0].revision, L: [L.anticipo, L.total, L.diferencia], serv: S.viajes[2].anticipo, cr: cruceValor(S.viajes[0]) }; });
t('ya revisada, en la app de Jaime sigue con las cuentas nuevas', JR.e.estado === 'aprobado' && JR.e.cta === 2 && JSON.stringify(JR.L) === '[500000,81500,418500]' && JR.serv === 0 && JR.cr === 0, JSON.stringify(JR));
await J.ctx.close();
{
  const { p, ctx, errs } = await abrir(ANA);
  await p.waitForFunction(() => USR.lista.some(u => u.email === 'jaime@sistronic.com.co') && ADM.fichas.length >= 4, null, { timeout: 15000 }).catch(() => {});
  await p.evaluate(() => { cerrarSheet(); cfgAbierta = true; abrirAdmin('pagos'); PAGV.f = 'esp'; render(); }); await p.waitForTimeout(400);
  const lista = () => p.evaluate(() => Object.fromEntries(pagLista().map(x => [x.f.cons, [x.debe, x.cruzado, x.espera]])));
  let l = await lista();
  t('En espera: LG-0005 por $318.002 y Servicios diarios por $249.840', JSON.stringify(l['LG-0005']) === '[318002,0,567300]' && JSON.stringify(l['LG-0008']) === '[249840,0,567300]' && await p.evaluate(() => /LG-0005/.test($('#main').innerText) && /LG-0008/.test($('#main').innerText)), JSON.stringify(l));
  const cruzar = async (cons, viaje, n) => {
    await p.evaluate(([cons, viaje]) => { const x = pagLista().find(y => y.f.cons === cons); PAGV.f = 'esp'; PAGV.abierta = PAGV.cruAbierto = x.f.fs; PAGV.cruV = viaje; render(); }, [cons, viaje]); await p.waitForTimeout(250);
    const f = await p.evaluate(() => ({ ops: [...document.querySelectorAll('#cru-viaje option')].map(o => o.textContent), val: ($('#cru-valor') || {}).value }));
    if (n === 1) await foto(p, '2-ana-cruza');
    if (f.val) await p.click('[data-act="cru-guardar"]');
    await p.waitForFunction(n => Object.keys(PAGOS).length >= n, n, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(300); return f;
  };
  const c1 = await cruzar('LG-0005', 'vB', 1);
  t('Ana puede escoger entre los dos anticipos que sobraron', c1.ops.length === 2 && c1.ops.some(o => /418\.500.*202/.test(o)) && c1.ops.some(o => /148\.800.*276/.test(o)) && c1.val === '318.002', JSON.stringify(c1));
  l = await lista();
  t('LG-0005 queda en $0 y del anticipo de Bime 202 quedan $100.498', JSON.stringify(l['LG-0005']) === '[0,318002,0]' && await p.evaluate(e => sobranteDe(e, 'vB'), JA) === 100498, JSON.stringify(l));
  await cruzar('LG-0008', 'vD', 2); await cruzar('LG-0008', 'vB', 3);
  l = await lista();
  t('cruzando el resto, a Jaime se le deben $542 (lo mismo que con las cuentas de antes)', JSON.stringify(l['LG-0008']) === '[542,249298,0]' && !l['LG-0006'] && !l['LG-0007'], JSON.stringify(l));
  const v = await p.evaluate(() => { $('#main').innerHTML = vFichaDetalle(ADM.fichas.find(f => f.cons === 'LG-0006')); return $('#main').innerText; });
  t('la legalización de Bime no cambia con los cruces y avisa cuánto se cruzó', /500\.000/.test(plata(v)) && /81\.500/.test(plata(v)) && /418\.500/.test(plata(v)) && /ya cruzó \$ 418\.500/.test(plata(v)), v.slice(0, 900));
  await foto(p, '1-bime-nueva');
  t('sin errores en la página de Administración', !errs.length, errs.join(' | ')); await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
