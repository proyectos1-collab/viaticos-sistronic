// 1.95: sin anticipo, cada persona que registró gastos hace su propia legalización y el saldo a favor es de ella; el costo total del proyecto queda
// en la legalización de quien creó el viaje, sin sumarse a su saldo ni contarse dos veces. Si llega un anticipo, lo no enviado vuelve. Correr con npm run todo.
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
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
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8795);
const b = await chromium.launch(); const errs = [];
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); if (!localStorage.getItem('fb:mig:' + e)) localStorage.setItem('fb:mig:' + e, JSON.stringify({ ok: true, fecha: new Date().toISOString(), visto: true, viajes: 0, gastos: 0, anticipos: 0, cortes: 0 })); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8795/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  return p;
}
const shot = (p, n) => SHOT ? p.screenshot({ path: path.join(SHOT, n + '.png'), fullPage: true }) : null;
const leer = async ruta => { let r; await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), ruta)); r = s.exists() ? s.data() : null; }); return r; };
const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';


const espera = (p, f, a, ms = 25000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true).catch(() => false);
const duerme = ms => new Promise(r => setTimeout(r, ms));
const nuevoDe = (p, d) => p.evaluate(async d => { const v = nuevoViaje(d); S.viajes.push(v); S.activo = v.id; await guardar(); tab = 'inicio'; render(); return v.id; }, d);
const gastoLuis = async (k, valor, prov, fac) => { await pl.evaluate(k => { colabPreparar(k); abrirGasto(); }, k); await pl.fill('#g-valor', String(valor)); await pl.fill('#g-prov', prov); await pl.fill('#g-factura', fac); await pl.fill('#g-nit', '900123456').catch(() => {}); await pl.evaluate(f => { fotoTmp = f; editando.concepto = 'Alimentación'; }, FOTO); await pl.evaluate(() => guardarGasto()); };
const vivos = async () => { const o = {}; await env.withSecurityRulesDisabled(async c => { for (const e of [ANA, LUIS]) (await getDocs(collection(c.firestore(), 'datos', e, 'recs'))).forEach(d => { const x = d.data(), r = JSON.parse(x.j); if (x.t === 'g' && !r.x) (o[decodeURIComponent(d.id).slice(2)] ||= []).push(e); }); }); return o; };

const base = { cliente: 'Empacor', cot: '56-7', os: '900', servicio: 'Migración drivers', ciudad: 'Cali', inicio: hoy, fin: hoy, trabajador: 'Ana Prueba', cedula: '123', colab: [LUIS], colabF: { [LUIS]: Date.now() } };
const pa = await abrir(ANA), pl = await abrir(LUIS);
await pl.evaluate(async () => { S.perfil = { trabajador: 'Luis Pérez', cedula: '456', lugar: 'Yumbo' }; await guardar(); });
await duerme(3000);
console.log('\n1. Viaje sin anticipo');
const V1 = await nuevoDe(pa, { ...base, gastos: [{ id: 'ga1', fecha: hoy, concepto: 'Alojamiento', proveedor: 'Hotel Cali', valor: 540000, pagadoPor: 'Empleado', factura: 'H1', soporte: 'Sí', foto: false }] }), K1 = ANA + '__' + V1;
t('a Luis le dice que él legaliza lo suyo', await espera(pl, k => CO.lista[k] && esSeparado(CO.lista[k]), K1));
await pl.evaluate(k => abrirColab(k), K1); t('…y lo lee en la pantalla', await pl.evaluate(() => /usted legaliza lo que registre/.test($('#main').innerText)));
t('sin gastos todavía no tiene viaje propio', await pl.evaluate(k => !propioDe(k), K1));
await gastoLuis(K1, 38000, 'Restaurante El Paso', 'FE-991');
t('con el primer gasto queda un viaje propio de Luis', await espera(pl, k => { const v = propioDe(k); return v && v.gastos.length === 1 && v.gastos[0].foto; }, K1));
await duerme(1500);
const vl = await pl.evaluate(k => { const v = propioDe(k), I = indicadores(v); return { c: v.cliente, cot: v.cot, os: v.os, t: v.trabajador, ced: v.cedula, saldo: I.saldo, activo: S.activo === v.id, sheet: $('#sheet').innerHTML, falta: faltanDatos(v), arch: nombreArchivoViaje(v), carp: carpetaProyecto(v) }; }, K1);
t('con los datos del viaje de Ana y a nombre de Luis', vl.c === 'Empacor' && vl.cot === '56-7' && vl.os === '900' && vl.t === 'Luis Pérez' && vl.ced === '456' && !vl.falta.length, JSON.stringify(vl));
t('el saldo a favor es de Luis ($38.000)', vl.saldo === -38000);
t('queda abierto en su viaje', vl.activo && !vl.sheet);
await pl.evaluate(() => { tab = 'inicio'; render(); }); await shot(pl, '1-luis-inicio');
await pl.evaluate(() => { tab = 'legal'; render(); }); await shot(pl, '2-luis-legalizacion');
t('Ana ve el costo total con lo de Luis', await espera(pa, id => { const c = costoDe(S.viajes.find(v => v.id === id)); return c && c.total === 578000; }, V1), JSON.stringify(await pa.evaluate(id => S.viajes.find(v => v.id === id).partes, V1)));
// 1.97: Andres no veía el gasto de Sebastián: el total estaba solo en Legalizar y en la ventana de colaboradores
const verTab = (p, x) => p.evaluate(x => { tab = x; render(); return $('#main').innerText.replace(/\s+/g, ' '); }, x);
let vt = await verTab(pa, 'inicio'); t('Ana lo ve en Inicio', /Costo total del proyecto/i.test(vt) && /578\.000/.test(vt) && /Luis Pérez \$ ?38\.000/.test(vt), vt.slice(0, 400)); await shot(pa, '7-ana-inicio');
vt = await verTab(pa, 'gastos'); t('…en Gastos, con la factura de Luis', /De los colaboradores/i.test(vt) && /Restaurante El Paso/.test(vt) && /FE-991/.test(vt) && /578\.000/.test(vt), vt.slice(0, 500)); await shot(pa, '8-ana-gastos');
vt = await verTab(pa, 'resumen'); t('…y en Resumen', /578\.000/.test(vt)); await shot(pa, '9-ana-resumen');
// 2.13: a Sebastián, colaborador, no le salía el total por persona
await espera(pl, k => { const c = costoVer(propioDe(k)); return c && c.total === 578000; }, K1);
vt = await verTab(pl, 'inicio'); t('Luis también lo ve en Inicio, por persona, y su saldo no cambia', /Costo total del proyecto/i.test(vt) && /578\.000/.test(vt) && /Usted \$ ?38\.000/.test(vt) && /Ana Prueba \$ ?540\.000/.test(vt) && /-\$ ?38\.000/.test(vt), vt.slice(0, 400)); await shot(pl, '10-luis-inicio-total');
vt = await verTab(pl, 'gastos'); t('…en Gastos, con lo de Ana', /De los demás/i.test(vt) && /Hotel Cali/.test(vt) && /578\.000/.test(vt), vt.slice(0, 500)); await shot(pl, '11-luis-gastos');
vt = await verTab(pl, 'resumen'); t('…y en Resumen', /578\.000/.test(vt) && /Ana Prueba/.test(vt), vt.slice(-300)); await shot(pl, '12-luis-resumen');
t('en lo que envía Luis no va el total de los demás', await pl.evaluate(k => costoDe(propioDe(k)) === null, K1));
const va = await pa.evaluate(id => { const v = S.viajes.find(x => x.id === id); return { n: v.gastos.length, saldo: indicadores(v).saldo, arch: nombreArchivoViaje(v), carp: carpetaProyecto(v) }; }, V1);
t('el gasto de Luis no entra en la cuenta de Ana ni en su saldo', va.n === 1 && va.saldo === -540000, JSON.stringify(va));
t('misma carpeta de Drive; el archivo de Luis lleva su nombre y el de Ana queda igual', va.carp === vl.carp && vl.arch === va.arch + ' - Luis Pérez' && !/Ana/.test(va.arch), va.arch + ' | ' + vl.arch);
await pa.evaluate(() => { abrirColabGestion(); }); await duerme(400); if (SHOT) await pa.screenshot({ path: path.join(SHOT, '3-ana-colaboradores.png') });
t('la tarjeta de colaboradores dice cómo va Luis', await pa.evaluate(() => /Sin enviar/.test($('#sheet').innerText) && /Costo total/i.test($('#sheet').innerText)));
await pa.evaluate(() => { cerrarSheet(); tab = 'legal'; render(); }); await shot(pa, '4-ana-legalizacion');

console.log('\n2. Excel');
const excel = (p, id) => p.evaluate(async id => { const v = S.viajes.find(x => x.id === id), { blob, nombre } = await exportarExcel(true, vistaAbierta(v)), z = await JSZip.loadAsync(blob), L = await lectorExcel(z), R2 = L(await z.file('xl/worksheets/sheet2.xml').async('string')), R4 = L(await z.file('xl/worksheets/sheet4.xml').async('string'));
  const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return { nombre, b37: R2.val('B37'), f: [39, 40, 41].map(r => [R2.val('B' + r), R2.val('C' + r), R2.val('D' + r)]), b19: R4.val('B19'), tot: R4.val('H17'), ant: R4.val('F17'), b64: btoa(s) }; }, id);
const xa = await excel(pa, V1), xl = await excel(pl, 'co' + V1);
if (SHOT) { fs.writeFileSync(path.join(SHOT, xa.nombre), Buffer.from(xa.b64, 'base64')); fs.writeFileSync(path.join(SHOT, xl.nombre), Buffer.from(xl.b64, 'base64')); }
t('el Excel de Ana trae el cuadro del costo total', xa.b37 === 'COSTO TOTAL DEL PROYECTO' && xa.f[0].join('|') === 'Ana Prueba|540000|Esta legalización' && xa.f[1].join('|') === 'Luis Pérez|38000|Sin enviar' && xa.f[2][1] === 578000, JSON.stringify(xa.f));
t('…y la línea en el FO-AD-03, sin cambiar su total', /^Costo total del proyecto: \$\s?578\.000/.test(xa.b19) && xa.tot === 540000, xa.b19 + ' ' + xa.tot);
t('el de Luis trae solo lo suyo', xl.tot === 38000 && !xl.b19 && xl.b37 === '', JSON.stringify([xl.tot, xl.b19, xl.b37]));

console.log('\n3. Ana envía primero; Luis sigue');
const subido = (p, id) => espera(p, id => !SM.pendiente && !syncCorriendo && S.viajes.find(v => v.id === id).gastos.every(g => FBX.recs['g:' + g.id] && !FBX.recs['g:' + g.id].x), id);
const enviar = async (p, id) => await subido(p, id) && p.evaluate(async id => { const v = S.viajes.find(x => x.id === id); marcarRevision(v, 'enviado'); await guardar(); await new Promise(r => setTimeout(r, 1500)); const d = datosFicha({ ctx: { viajeId: id, tipo: 'xlsx' } }); await fsPublicarLeg(d, id + ':viaje', 'drv-' + id); }, id);
await enviar(pa, V1);
const l1 = await leer('legalizaciones/' + ANA + '__' + V1 + ':viaje'), d1 = JSON.parse(l1.d);
t('la de Ana va por $540.000 y lleva el costo total de $578.000', d1.total === 540000 && d1.saldo === -540000 && d1.costo.total === 578000, JSON.stringify([d1.total, d1.saldo, d1.costo]));
t('Luis no queda como colaborador de esa legalización', l1.colab.length === 0);
const gid = await pl.evaluate(k => propioDe(k).gastos[0].id, K1);
await espera(pl, k => CO.lista[k].estado === 'enviado', K1);
await pl.evaluate(id => { S.activo = S.viajes.find(v => v.gastos.some(g => g.id === id)).id; tab = 'gastos'; render(); abrirGasto(id); }, gid);
await pl.fill('#g-valor', '42000'); await pl.evaluate(() => guardarGasto());
t('Luis corrige lo suyo aunque Ana ya envió, y el costo total se actualiza', await espera(pa, id => costoDe(S.viajes.find(v => v.id === id)).total === 582000, V1));
await enviar(pl, 'co' + V1);
t('Luis envía la suya y Ana ve "Enviada"', await espera(pa, id => S.viajes.find(v => v.id === id).partes[0].estado === 'enviado', V1));
const l2 = await leer('legalizaciones/' + LUIS + '__co' + V1 + ':viaje'); t('la de Luis va con saldo a favor de $42.000', l2 && JSON.parse(l2.d).saldo === -42000);
const act = await pa.evaluate(async ([id, b64]) => { const z = await JSZip.loadAsync(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), antes = await z.file('xl/worksheets/sheet1.xml').async('string'), ct = costoDe(S.viajes.find(v => v.id === id)); const r1 = await costoEnExcel(z, ct), r2 = await costoEnExcel(z, ct), L = await lectorExcel(z), R2 = L(await z.file('xl/worksheets/sheet2.xml').async('string')), R4 = L(await z.file('xl/worksheets/sheet4.xml').async('string'));
  return { r1, r2, c: R2.val('C40'), d: R2.val('D40'), t: R2.val('C41'), b19: R4.val('B19'), igual: antes === await z.file('xl/worksheets/sheet1.xml').async('string'), veces: ((await z.file('xl/worksheets/sheet4.xml').async('string')).match(/ref="B19:I19"/g) || []).length }; }, [V1, xa.b64]);
t('el Excel ya enviado de Ana se pone al día sin tocar lo demás', act.r1 === true && act.r2 === false && act.c === 42000 && act.d === 'Enviada' && act.t === 582000 && /582\.000/.test(act.b19) && act.igual && act.veces === 1, JSON.stringify(act));

console.log('\n4. Administración');
const pr = await abrir(APR); await espera(pr, () => ADM.fichas && ADM.fichas.filter(f => f.fs).length === 2);
const abrirF = async e => { await pr.evaluate(e => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'leg'; ADM.filtro = 'pendiente'; ADM.abierta = ADM.fichas.find(f => duenoFicha(f) === e).id; render(); }, e); await duerme(2500); return pr.evaluate(() => document.body.innerText); };
let tx = await abrirF(ANA); await shot(pr, '5-panel-ana');
t('en la de Ana ve el costo total al día', /582\.000/.test(tx) && /Luis Pérez/.test(tx) && /Enviada/.test(tx));
t('…y la puede revisar', await pr.evaluate(() => !!document.querySelector('[data-act="adm-aprobar"]')));
tx = await abrirF(LUIS); await shot(pr, '6-panel-luis');
t('en la de Luis dice de quién es el viaje', /en el viaje que creó Ana Prueba/.test(tx));

console.log('\n5. Llega un anticipo antes de enviar');
const V2 = await nuevoDe(pa, { ...base, cot: '60-1', cliente: 'Abbott', gastos: [] }), K2 = ANA + '__' + V2;
await espera(pl, k => CO.lista[k] && esSeparado(CO.lista[k]), K2); await gastoLuis(K2, 20000, 'Taxi Uno', 'T-551'); await espera(pl, k => !!propioDe(k), K2);
await espera(pa, id => S.viajes.find(v => v.id === id).partes?.[0]?.n === 1, V2);
const poner = (id, val) => pa.evaluate(async ([id, val]) => { const v = S.viajes.find(x => x.id === id); v.anticipos = val ? [{ id: 'aa', fecha: todayISO(), valor: val, destino: 'empleado', nota: '' }] : []; sincAnticipo(v); await guardar(); colabRevisar(); }, [id, val]);
await duerme(1500); await poner(V2, 100000);
t('el gasto de Luis vuelve a la legalización de Ana, con foto', await espera(pa, id => { const v = S.viajes.find(x => x.id === id); return v.gastos.length === 1 && v.gastos[0].por && v.gastos[0].foto && !v.partes.length && !v.aparte; }, V2, 40000));
t('…y Luis ya no lo tiene en un viaje suyo', await espera(pl, k => !propioDe(k), K2));
t('el saldo de Ana cuenta ese gasto', await pa.evaluate(id => indicadores(S.viajes.find(v => v.id === id)).saldo === 80000, V2));

console.log('\n6. Viaje en curso que ya tenía juntos los gastos (se corrigió uno)');
await pa.evaluate(async id => { const g = S.viajes.find(v => v.id === id).gastos[0]; g.valor = 25000; await guardar(); }, V2); await duerme(4000); await poner(V2, 0);
t('sin anticipo pasa a un viaje propio de Luis, con la corrección de Ana', await espera(pl, k => { const v = propioDe(k); return v && v.gastos.length === 1 && Number(v.gastos[0].valor) === 25000 && v.gastos[0].foto; }, K2, 40000));
t('…y sale del de Ana', await espera(pa, id => { const v = S.viajes.find(x => x.id === id); return !v.gastos.length && v.partes[0]?.emp === 25000; }, V2));
await duerme(3000);
console.log('\n7. Lo ya enviado no se toca si llega un anticipo');
await enviar(pl, 'co' + V2); await espera(pa, id => S.viajes.find(v => v.id === id).partes[0]?.estado === 'enviado', V2); await poner(V2, 50000); await duerme(9000);
t('la de Luis sigue siendo suya', await pl.evaluate(k => !!propioDe(k), K2) && await pa.evaluate(id => { const v = S.viajes.find(x => x.id === id); return !v.gastos.length && v.partes.length === 1 && indicadores(v).saldo === 50000; }, V2));
const vv = await vivos(), dobles = Object.entries(vv).filter(([, l]) => l.length > 1);
t('ningún gasto queda en dos cuentas (reportes y Gastos por OS)', Object.keys(vv).length === 3 && !dobles.length, JSON.stringify(vv));

console.log('\n8. Eliminar un gasto y reglas');
const V3 = await nuevoDe(pa, { ...base, cot: '70-1', cliente: 'Bime', gastos: [] }), K3 = ANA + '__' + V3; await espera(pl, k => CO.lista[k] && esSeparado(CO.lista[k]), K3);
await gastoLuis(K3, 10000, 'Peaje', 'P-101'); await espera(pl, k => !!propioDe(k), K3); await pa.evaluate(id => { S.activo = id; tab = 'inicio'; render(); abrirColabGestion(); }, V3); await gastoLuis(K3, 7000, 'Peaje Dos', 'P-102');
t('Luis suma otro gasto', await espera(pa, id => S.viajes.find(v => v.id === id).partes?.[0]?.emp === 17000, V3));
await pa.evaluate(() => cerrarSheet()); t('si llegó con una ventana abierta, Ana lo ve al cerrarla', await espera(pa, () => /17\.000/.test($('#main').innerText), null, 9000));
t('…y le queda en su viaje', await espera(pl, k => propioDe(k).gastos.length === 2, K3));
await duerme(3000); await pl.evaluate(async k => { const v = propioDe(k); v.gastos = v.gastos.filter(g => g.factura !== 'P-102'); await guardar(); }, K3);
t('si lo elimina, sale del costo total y no vuelve', await espera(pa, id => S.viajes.find(v => v.id === id).partes?.[0]?.emp === 10000, V3) && (await duerme(6000), await pl.evaluate(k => propioDe(k).gastos.length === 1, K3)), JSON.stringify(await pl.evaluate(k => ({ tiene: propioDe(k).gastos.map(g => [g.id, g.factura]), copia: Object.entries(CO.mias[k] || {}).map(([i, a]) => [i, a.x, (FBX.recs['g:' + i] || {}).x, SM.del['g:' + i]]), pend: SM.pendiente }), K3)));
await pa.evaluate(async ([id, e]) => { S.activo = id; await colabQuitar(e); }, [V3, LUIS]); await duerme(3000);
t('si Ana lo quita, Luis conserva su viaje para legalizar', await pl.evaluate(k => !CO.lista[k] && !!propioDe(k), K3));

console.log('\n9. Corte de mes del colaborador (2.14)');
const V4 = await nuevoDe(pa, { ...base, cot: '80-1', cliente: 'Corte SA', gastos: [] }), K4 = ANA + '__' + V4; await espera(pl, k => CO.lista[k] && esSeparado(CO.lista[k]), K4);
await gastoLuis(K4, 30000, 'Hotel Uno', 'C-101'); await espera(pl, k => !!propioDe(k), K4); await subido(pl, 'co' + V4);
await pl.evaluate(async k => { const v = propioDe(k), c = { id: uid(), n: 1, desde: v.inicio, hasta: v.gastos[0].fecha, adicional: 0, creado: new Date().toISOString(), revision: { estado: 'enviado', fecha: new Date().toISOString() } }; cortesDe(v).push(c); v.gastos.forEach(g => { g.corte = c.id; }); await guardar(); }, K4);
const parteTx = (id, x) => espera(pa, ([id, x]) => { const p = (S.viajes.find(v => v.id === id).partes || [])[0]; return p && parteTxt(p) === x; }, [id, x]);
t('con corte de mes, Ana ve "Con cortes" y no "Enviada"', await parteTx(V4, 'Con cortes'), JSON.stringify(await pa.evaluate(id => S.viajes.find(v => v.id === id).partes, V4)));
await pl.evaluate(k => { S.activo = propioDe(k).id; tab = 'inicio'; render(); abrirGasto(); }, K4); await pl.fill('#g-valor', '15000'); await pl.fill('#g-prov', 'Taxi Dos'); await pl.fill('#g-factura', 'C-102'); await pl.evaluate(f => { fotoTmp = f; editando.concepto = 'Transporte'; }, FOTO); await pl.evaluate(() => guardarGasto());
t('Luis sigue registrando y el costo total suma', await espera(pa, id => costoDe(S.viajes.find(v => v.id === id)).total === 45000, V4));
await pl.evaluate(async k => { cortesDe(propioDe(k))[0].revision = { estado: 'devuelto', fecha: new Date().toISOString() }; await guardar(); }, K4); t('si le devuelven el corte, dice "Devuelta"', await espera(pa, id => /Devuelta/.test(parteTxt(S.viajes.find(v => v.id === id).partes[0])), V4));

const dbL = env.authenticatedContext('luis', { email: LUIS, email_verified: true }).firestore(), dbO = env.authenticatedContext('otro', { email: 'otro@sistronic.com.co', email_verified: true }).firestore(), dbA = env.authenticatedContext('ana', { email: ANA, email_verified: true }).firestore();
const parte = { estado: 'abierto', cons: '', nombre: 'X', n: 1, emp: 1, sis: 0, fijo: false, mod: 1 }, no = async p => { try { await assertFails(p); return true; } catch { return false; } }, si = async p => { try { await assertSucceeds(p); return true; } catch { return false; } };
t('nadie escribe la parte de otra persona', await no(setDoc(doc(dbL, `colab/${K1}/partes/${ANA}`), parte)) && await no(setDoc(doc(dbA, `colab/${K1}/partes/${LUIS}`), parte)));
t('quien no colabora no escribe ni lee partes', await no(setDoc(doc(dbO, `colab/${K1}/partes/otro@sistronic.com.co`), parte)) && await no(getDoc(doc(dbO, `colab/${K1}/partes/${LUIS}`))));
t('no se aceptan datos de más', await no(setDoc(doc(dbL, `colab/${K1}/partes/${LUIS}`), { ...parte, otra: 1 })) && await si(setDoc(doc(dbL, `colab/${K1}/partes/${LUIS}`), parte)));

console.log('errores:', errs);
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`);
process.exit(mal || errs.length ? 1 : 0);
