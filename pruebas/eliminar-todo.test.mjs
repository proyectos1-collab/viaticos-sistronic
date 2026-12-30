// 2.02 (pedido de Andres): el administrador principal elimina cualquier registro: gasto suelto, nota contable, pago o cruce y viaje en cualquier estado
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection, query, where, writeBatch, serverTimestamp } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8').replace('function exige() { return false; }', 'function exige() { return true; }'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const ADM = 'proyectos1@sistronic.com.co', ANA = 'administracion@sistronic.com.co', JU = 'juan@sistronic.com.co', LU = 'lucia@sistronic.com.co';
const libre = f => env.withSecurityRulesDisabled(async c => f(c.firestore())), hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), AN = hoy.slice(0, 4);
await libre(async d => {
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [ANA], perfiles: { [JU]: 'ing', [LU]: 'ing', [ANA]: 'adm' }, revLegDe: { adm: ANA, ing: ANA }, revLegTodos: { adm: [ANA], ing: [ANA], com: [ANA] } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [ANA], lectores: [ANA], pagadores: [], contadores: [ANA], soportes: [ANA], admins: [], bloqueados: [], externos: [] });
  await setDoc(doc(d, 'config/retenciones'), { anios: { [AN]: { uvt: 52374, acts: [{ id: 'servicios', n: 'Servicios generales', b: 2, no: 6, si: 4 }, { id: 'honorarios', n: 'Honorarios y comisiones', b: 0, no: 10, si: 11 }], ica: [], por: ANA, en: AN + '-01-01T00:00:00.000Z' } }, por: ANA });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8787);
const b = await chromium.launch(), errs = [];
async function abrir(correo, nombre) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block', deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('fb:mig:' + e, JSON.stringify({ ok: true, fecha: new Date().toISOString(), visto: true, viajes: 0, gastos: 0, anticipos: 0, cortes: 0 })); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ nombre: n, email: e })); }, [correo, nombre]);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(correo + ': ' + e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('http://localhost:8787/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && DS.listo && DS.tablaLista, null, { timeout: 40000 }).catch(e => errs.push(correo + ' no abrió: ' + e.message)); await p.waitForTimeout(600); return p;
}
const foto = async (p, n, sel) => { if (!OUT) return; await p.waitForTimeout(3200); if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${n}.png` }); };
const txt = (p, s = '#main') => p.evaluate(s => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\u00a0/g, ' '), s);
const espera = (p, f, a) => p.waitForFunction(f, a, { timeout: 20000 }).then(() => true).catch(() => false);
const V = (id, mas = {}) => ({ id, cliente: 'Cliente ' + id, cot: '100-' + id, os: '3201', servicio: 'Tableros', ciudad: 'Yumbo', inicio: AN + '-01-01', fin: AN + '-12-31', trabajador: 'Juan Prueba', cedula: '16234567', anticipos: [], anticipo: 0, cortes: [], gastos: [], ...mas });
const G = (id, d, valor, desc, m = {}) => ({ id, fecha: AN + '-01-' + d, concepto: 'Transporte', sub: desc, valor, desc, proveedor: 'P ' + id, factura: '', soporte: 'No', pagadoPor: 'Empleado', ...m });
const REGLAS = fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8').replace('function exige() { return false; }', 'function exige() { return true; }') /* 2.04: como quedan al final, nada se acepta sin su línea en el historial */, ponerReglas = r => fetch('http://127.0.0.1:8085/emulator/v1/projects/viaticos-sistronic-4507d:securityRules', { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'r', content: r }] } }) }).then(r => r.ok);
const lee = async (...r) => { let x; await libre(async d => { const s = await getDoc(doc(d, ...r)); x = s.exists() ? s.data() : null; }); return x; };
const fdb = e => env.authenticatedContext(e, { email: e, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore();
const iso = n => new Date(Date.now() - n * 6e4).toISOString(), ANT = v => ({ anticipo: v, anticipos: [{ id: 'a1', fecha: AN + '-01-01', valor: v, destino: 'empleado', nota: '' }] });
const ju = await abrir(JU, 'Juan Prueba'), lu = await abrir(LU, 'Lucia Prueba');
await lu.evaluate(async v => { S.perfil = { trabajador: 'Lucia Prueba', cedula: '1', lugar: 'Cali' }; await guardar(); });
const rev = m => ({ estado: 'aprobado', nota: '', fecha: iso(60), por: ANA, rev: 1, ...m });
await ju.evaluate(async vs => { S.perfil = { trabajador: 'Juan Prueba', cedula: '16234567', lugar: 'Yumbo' }; S.viajes = vs; S.activo = 'v1'; await guardar(); render(); }, [
  V('v1', { ...ANT(100000), gastos: [G('g1', '05', 80000, 'Taxi', { factura: 'FE-1', nit: '900111222' }), G('g2', '06', 61000, 'Bus')], revision: rev({ cons: 'LG-0001', nc: { num: 'NC-9', obs: '', por: ANA, nombre: 'Ana', fecha: iso(50) } }) }),
  V('v2', { ...ANT(500000), colab: [LU], colabF: { [LU]: Date.now() }, gastos: [G('h1', '07', 30000, 'Peaje')] }),
  V('v3', { tipo: 'visita', cot: '', visitas: [{ id: 'x', cliente: 'Genfar', motivo: 'Cotizar', contacto: 'Eva', ciudad: 'Cali', fecha: AN + '-01-08' }], gastos: [G('k1', '08', 40000, 'Almuerzo')], revision: rev({ cons: 'LG-0002' }) })]);
const recs = async () => { const o = {}; await libre(async d => (await getDocs(collection(d, 'datos', JU, 'recs'))).forEach(x => { const r = JSON.parse(x.data().j); o[decodeURIComponent(x.id)] = !r.x; })); return o; };
for (let i = 0; i < 60; i++) { const r = await recs(); if (r['g:g1'] && r['g:g2'] && r['g:k1'] && r['g:h1']) break; await ju.waitForTimeout(400); } // antes de las legalizaciones: después ya no deja subirlos
const L = (vid, total, saldo, m) => ({ email: JU, nombre: 'Juan Prueba', fichaId: vid + ':viaje', driveId: 'D' + vid, viajeId: vid, corteId: '', clase: 'unica', estado: 'aprobado', enviado: iso(90), enviadoMs: Date.now() - 54e5, envios: 1, nota: '', ruta: 'adm', decididoPor: ANA, decididoEn: iso(60), firmado: 'si', aprob: null, colab: [], colabRes: [], d: JSON.stringify({ app: 'viaticos-sistronic', ver: 1, viajeId: vid, corteId: '', clase: 'unica', tipoLeg: 'Legalización de viáticos', trabajador: 'Juan Prueba', email: JU, cliente: 'Cliente ' + vid, cot: '100-' + vid, total, saldo, anticipo: total + saldo, cuentas: 2, nGastos: 2, archivos: [{ id: 'X' + vid, nombre: 'Leg.xlsx' }], inicio: AN + '-01-01', fin: AN + '-01-09' }), ...m });
const l1 = JU + '__v1:viaje', l3 = JU + '__v3:viaje', pago = m => ({ email: JU, nombre: 'Juan Prueba', leg_txt: 'x', saldo: 41000, fecha: AN + '-01-20', obs: '', por: ANA, porNombre: 'Ana', creado: serverTimestamp(), anulado: null, ...m });
await libre(async d => {
  await setDoc(doc(d, 'legalizaciones', l1), L('v1', 141000, -41000, { num: 1, cons: 'LG-0001', nc: { num: 'NC-9', obs: '', por: ANA, nombre: 'Ana', fecha: iso(50) } }));
  await setDoc(doc(d, 'legalizaciones', l3), L('v3', 40000, -40000, { num: 2, cons: 'LG-0002' }));
  await setDoc(doc(d, 'pagosSaldo', 'p1'), pago({ leg: l1, valor: 11000, medio: 'Transferencia' }));
  await setDoc(doc(d, 'pagosSaldo', 'p2'), pago({ leg: l1, valor: 5000, medio: 'Transferencia' }));
  await setDoc(doc(d, 'pagosSaldo', 'p3'), pago({ leg: l3, valor: 40000, medio: 'Transferencia' }));
  await setDoc(doc(d, 'pagosSaldo', 'p4'), pago({ leg: l1, valor: 7000, medio: 'Cruce con anticipo', viaje: 'v2', viaje_txt: 'Viaje 2' }));
  await setDoc(doc(d, 'docsoporte', JU + '__d1'), { email: JU, quien: 'Juan Prueba', dueno: JU, k: '', gid: 'g1', gs: [{ id: 'g1', v: 80000, f: AN + '-01-05', d: 'Taxi' }, { id: 'g2', v: 61000, f: AN + '-01-06', d: 'Bus' }], viaje: 'v1', cod: 'AB', concepto: 'Cargue', sub: 141000, total: 141000, fecha: AN + '-01-06', firma: 'data:x', estado: 'pendiente', num: 0, enviado: iso(90) });
});
const kc = JU + '__v2'; t('el viaje se publica para el colaborador', await espera(lu, k => !!CO.lista[k], kc));
await lu.waitForTimeout(500); await libre(async d => { for (const [id, v] of [['c1', 12000], ['c2', 13000]]) { await setDoc(doc(d, 'colab', kc, 'gastos', id), { por: LU, nombre: 'Lucia', mod: Date.now(), j: JSON.stringify(G(id, '09', v, 'Parqueadero')), foto: false, fv: 0, x: false }); await setDoc(doc(d, 'colab', kc, 'fotos', id), { por: LU, src: '' }); } });
t('al responsable le llegan los gastos del colaborador', await ju.waitForFunction(() => S.viajes.find(v => v.id === 'v2').gastos.length === 3, null, { timeout: 20000 }).then(() => true).catch(() => false));
for (let i = 0; i < 40; i++) { const r = await recs(); if (r['g:c1'] && r['g:c2']) break; await ju.waitForTimeout(500); }
await libre(async d => { await setDoc(doc(d, 'os', '3201', 'personas', JU), { os: '3201', email: JU, n: 2, emp: 141000, sis: 0, total: 141000, viajes: { v1: {} }, gastos: [{ id: 'g1', viaje: 'v1', valor: 80000, pagadoPor: 'Empleado' }, { id: 'g2', viaje: 'v1', valor: 61000, pagadoPor: 'Empleado' }] }); });
{ const r = await recs(); t('todo quedó en la base', r['v:v1'] && r['g:g1'] && r['g:c1'] && r['g:k1'], JSON.stringify(r)); }

console.log('Reglas');
{ const a = fdb(ANA), A = fdb(ADM), dev = e => ({ estado: 'devuelto', nota: 'x', decididoPor: e, decididoEn: iso(0), firmado: '', aprob: null, nc: null }), m = { merge: true };
  await assertFails(setDoc(doc(a, 'legalizaciones', l1), { nc: null }, m)); await assertFails(setDoc(doc(a, 'legalizaciones', l1), dev(ANA), m)); await assertFails(setDoc(doc(fdb(JU), 'legalizaciones', l1), { nc: null }, m));
  await assertFails(setDoc(doc(A, 'legalizaciones', l1), { ...dev(ADM), num: 7 }, m)); await assertFails(setDoc(doc(A, 'legalizaciones', l1), { nc: null, cons: 'LG-9' }, m));
  const borra = (e, ...r) => { const d = fdb(e), b = writeBatch(d); b.delete(doc(d, ...r)); return b.commit(); };
  for (const e of [ANA, LU]) for (const r of [['pagosSaldo', 'p1'], ['colab', kc], ['colab', kc, 'gastos', 'c1'], ['colab', kc, 'fotos', 'c1'], ['os', '3201', 'personas', JU], ['legalizaciones', l1]]) await assertFails(borra(e, ...r));
  await assertFails(setDoc(doc(a, 'colab', kc, 'gastos', 'c1'), { x: true, j: '' }, m)); await assertFails(setDoc(doc(A, 'colab', kc, 'gastos', 'c1'), { j: 'otro' }, m)); await assertFails(setDoc(doc(A, 'usuarios', JU), { nombre: 'otro' }, m));
  t('nadie más puede eliminar, y el administrador no puede cambiar otra cosa', true); }

const adm = await abrir(ADM, 'Andres Prueba');
await adm.evaluate(() => { GW.valido = () => true; window._sub = []; window._mail = []; window._xl = []; GW.subir = async (b, n) => { _sub.push(n); return {}; }; GW.api = async () => ({}); GW.mail = async (p, a, h) => { _mail.push([p.join(), a, h]); }; window.guardarCentral = async () => {}; window.editarExcelDrive = async (id, f) => { _xl.push([id, f.name]); }; cursoIniciar(); });
const uno = (tipo, id) => adm.evaluate(([t, id]) => { const it = histItem(t, id); return histPreparar([it], /^(leg|sol|viaje)$/.test(it.tipo), t + ':' + id); }, [tipo, id]);
const elim = async () => { await adm.evaluate(() => { HIST.txt = 'ELIMINAR'; HIST.mot = 'Prueba de eliminar'; return histEjecutar(); }); return adm.evaluate(() => HIST.estado + ' ' + HIST.msg + ' ' + HIST.hecho); };
t('carga los viajes de todos', await espera(adm, e => CURSO.recs[e] && CURSO.recs[e]['v:v1'] && CURSO.recs[e]['g:g1'] && ADM.fichas.length === 2 && Object.keys(PAGOS).length === 4, JU));
const abrirVista = f => adm.evaluate(f);

console.log('Pago o cruce');
await abrirVista(() => { cfgAbierta = true; abrirAdmin('pagos'); PAGV.f = 'hist'; render(); }); t('el historial de pagos tiene el botón', await adm.locator('[data-act="hist-uno"][data-t="pago"]').count() === 4, await txt(adm)); 
await adm.click('[data-act="hist-uno"][data-id="p2"]'); await adm.waitForSelector('#hist-ok-btn'); await foto(adm, '4-pago', '#hist-conf'); t('explica que el saldo vuelve a quedar por pagar', /vuelve a quedar por pagar/.test(await txt(adm, '#hist-conf'))); let r = await elim(); t('elimina solo ese pago', !(await lee('pagosSaldo', 'p2')) && !!(await lee('pagosSaldo', 'p1')), r);

console.log('Nota contable');
await abrirVista(() => { cfgAbierta = true; ponerModoAdmin(true); tab = 'inicio'; ADM.vista = 'leg'; ADM.abierta = ADM.fichas.find(f => f.nc).id; render(); }); t('el detalle tiene el botón', await adm.locator('[data-act="hist-uno"][data-t="nota"]').count() === 1);
await ponerReglas(REGLAS.replace(/      \/\/ v2\.02: el administrador principal quita la nota[\s\S]*?anotado\('legalizaciones', id\)\)\);\n/, '')); await adm.waitForTimeout(400);
await adm.click('[data-act="hist-uno"][data-t="nota"]'); await adm.waitForSelector('#hist-ok-btn'); await foto(adm, '3-nota', '#hist-conf'); r = await elim(); t('sin las reglas nuevas avisa y no borra nada', /v202/.test(r) && !!(await lee('legalizaciones', l1)).nc, r);
await ponerReglas(REGLAS); await adm.waitForTimeout(400); await uno('nota', await adm.evaluate(() => ADM.fichas.find(f => f.nc).id)); r = await elim();
{ const x = await lee('legalizaciones', l1); t('la nota se va y la legalización queda revisada con su número', !x.nc && x.estado === 'aprobado' && x.cons === 'LG-0001', r); } t('también la quita del Excel', await adm.evaluate(() => _xl.filter(x => x[0] === 'Xv1' && x[1] === 'notaQuitarExcel').length === 1), await adm.evaluate(() => JSON.stringify(_xl)));
t('a la persona se le quita la nota', await espera(ju, () => { const v = S.viajes.find(v => v.id === 'v1'); return v.revision.estado === 'aprobado' && !v.revision.nc; }));
{ const x = await adm.evaluate(async () => { const J = await cargarScript('vendor/jszip.min.js', 'JSZip'), z = await J.loadAsync(await (await fetch('vendor/plantilla.xlsx')).arrayBuffer()), h = 'xl/worksheets/sheet4.xml'; await notaContableEnExcel(z, { num: 'NC-9', obs: 'ojo', por: 'a', fecha: new Date().toISOString() }); const a = await z.file(h).async('string'); await notaQuitarExcel(z); const b = await z.file(h).async('string'); return [/NC-9/.test(a) && /ojo/.test(a), /NC-9|ojo/.test(b), new DOMParser().parseFromString(b, 'text/xml').querySelector('parsererror') === null]; }); t('en el Excel real la nota desaparece y el archivo sigue bien', x[0] && !x[1] && x[2], x.join()); }

console.log('Gasto suelto de una legalización revisada');
await libre(async d => setDoc(doc(d, 'legalizaciones', l1), { nc: { num: 'NC-10', obs: '', por: ANA, nombre: 'Ana', fecha: iso(1) } }, { merge: true })); await espera(adm, () => ADM.fichas.some(f => f.nc && f.nc.num === 'NC-10'));
await abrirVista(() => { cfgAbierta = true; ponerModoAdmin(false); tab = 'config'; HIST.tipo = 'gasto'; HIST.per = ''; HIST.estado = ''; render(); }); await adm.waitForSelector('#hist-per', { state: 'attached' });
await adm.evaluate(async e => { HIST.per = e; HIST.vj = 'v1'; await histCargarGastos(); }, JU); t('salen los gastos de ese viaje', await adm.evaluate(() => histLista().length) === 2);
await adm.evaluate(() => { HIST.sel = { g1: true }; render(); }); await foto(adm, '1-elegir', '#hist-vj'); await adm.evaluate(() => document.querySelector('[data-act="hist-revisar"]').click()); await adm.waitForSelector('#hist-ok-btn');
{ const x = await txt(adm, '#hist'); t('avisa que la legalización se devuelve y conserva su LG', /LG-0001 \(cerrada, \$ ?141\.000\) se devuelve a Juan/.test(x) && /conserva su número/.test(x) && /NC-10/.test(x) && /18\.000/.test(x), x); } await foto(adm, '2-confirmar', '#hist .hist-t');
r = await elim(); { const x = await lee('legalizaciones', l1), R = await recs(); t('se elimina solo ese gasto', !R['g:g1'] && R['g:g2'] && R['v:v1'], r); t('la legalización queda devuelta, sin nota y con su LG', x.estado === 'devuelto' && !x.nc && x.cons === 'LG-0001' && x.num === 1 && /Taxi.*80\.000/.test(x.nota), x.estado + x.nota);
  t('se avisa por correo a la persona', await adm.evaluate(e => _mail.length === 1 && _mail[0][0] === e && /DEVUELTA/.test(_mail[0][1]), JU)); t('se va el documento soporte que lo incluía', !(await lee('docsoporte', JU + '__d1'))); const o = await lee('os', '3201', 'personas', JU); t('el resumen por OS se ajusta', !(o.gastos || []).some(g => g.id === 'g1'), JSON.stringify(o)); }
t('a la persona le llega devuelta y sin el gasto', await espera(ju, () => { const v = S.viajes.find(v => v.id === 'v1'); return v.revision.estado === 'devuelto' && v.gastos.length === 1 && !viajeBloqueado(v); }), await ju.evaluate(() => JSON.stringify(S.viajes.find(v => v.id === 'v1')).slice(0, 500)));

console.log('Gasto que registró un colaborador');
await uno('gasto', JU + '|v2|c1'); r = await elim(); t('se marca también para el colaborador', (await lee('colab', kc, 'gastos', 'c1')).x === true && !(await lee('colab', kc, 'fotos', 'c1')), r);
await ju.waitForTimeout(7000); t('no vuelve a aparecer', await ju.evaluate(() => S.viajes.find(v => v.id === 'v2').gastos.map(g => g.id).sort().join()) === 'c2,h1' && !(await recs())['g:c1']); t('el colaborador tampoco lo ve', await lu.evaluate(k => CO.mias[k].c1.x === true && !CO.mias[k].c2.x, kc));

console.log('Viaje con colaboradores y visita ya revisada');
await uno('viaje', JU + '|v2'); r = await adm.evaluate(() => vHistConfirm()); t('avisa de los colaboradores y del cruce', /desaparece para sus colaboradores/.test(r) && /pago o cruce/.test(r), r); r = await elim();
t('se van el viaje, sus gastos y el cruce', !(await recs())['v:v2'] && !(await recs())['g:h1'] && !(await lee('pagosSaldo', 'p4')) && !!(await lee('pagosSaldo', 'p1')), r); t('se va lo de los colaboradores', !(await lee('colab', kc)) && !(await lee('colab', kc, 'gastos', 'c2')) && !(await lee('colab', kc, 'fotos', 'c2')));
t('desaparece para los dos', await espera(ju, () => !S.viajes.some(v => v.id === 'v2')) && await espera(lu, k => !CO.lista[k], kc)); await ju.waitForTimeout(6000); t('no se vuelve a publicar', !(await lee('colab', kc)));
await abrirVista(() => { cfgAbierta = true; ponerModoAdmin(true); tab = 'inicio'; ADM.vista = 'curso'; CURSO.fE = 'todas'; HIST.estado = ''; HIST.origen = ''; ADM.abierta = ''; }); await adm.evaluate(e => { CURSO.abierto = e + '|v3'; render(); }, JU); t('Proyectos en curso tiene los botones', await adm.locator('[data-act="hist-uno"][data-t="viaje"]').count() === 1 && await adm.locator('[data-act="hist-uno"][data-t="gasto"]').count() === 1); await foto(adm, '5-viaje', '.hist-zona');
await adm.click('[data-act="hist-uno"][data-t="viaje"]'); await adm.waitForSelector('#hist-ok-btn'); r = await elim(); t('la visita revisada se va con su legalización y su pago', !(await recs())['v:v3'] && !(await lee('legalizaciones', l3)) && !(await lee('pagosSaldo', 'p3')), r); t('cierra el detalle', await adm.evaluate(() => !CURSO.abierto));
{ let l = []; await libre(async d => { l = (await getDocs(collection(d, 'historial'))).docs.map(x => x.data()); }); const h = (acc, col, id, f = () => true) => l.filter(x => x.acc === acc && x.col === col && x.id === id && x.por === ADM && x.mot === 'Prueba de eliminar' && f(x)).length, tx = JSON.stringify(l.map(x => [x.acc, x.col, x.id, x.txt, x.valor]));
  console.log('2.04: queda en el historial'); t('el pago eliminado', h('eliminar', 'pagosSaldo', 'p2', x => x.valor === 5000 && x.email === JU) === 1, tx); t('la nota contable', h('sinnc', 'legalizaciones', l1, x => /NC-9/.test(x.txt)) === 1, tx);
  t('el gasto suelto y la legalización que se devolvió', h('eliminar', 'datos', JU + '|v1', x => /1 gasto: Taxi/.test(x.txt) && x.valor === 80000) === 1 && h('devuelto', 'legalizaciones', l1, x => /Taxi/.test(x.txt)) === 1, tx);
  t('el viaje con colaboradores, una sola línea, y su cruce', h('eliminar', 'datos', JU + '|v2', x => /^El viaje y 2 gastos/.test(x.txt)) === 1 && h('eliminar', 'pagosSaldo', 'p4') === 1, tx); t('la visita, su legalización y su pago', h('eliminar', 'datos', JU + '|v3') === 1 && h('eliminar', 'legalizaciones', l3) === 1 && h('eliminar', 'pagosSaldo', 'p3') === 1, tx); }
t('siempre guarda copia antes', await adm.evaluate(() => _sub.filter(n => /antes-de-eliminar\.zip/.test(n)).length) >= 6);

console.log('Lo que un colaborador legaliza aparte');
await ju.evaluate(async v => { S.viajes.push(v); await guardar(); }, V('v5', { colab: [LU], colabF: { [LU]: Date.now() }, gastos: [G('m1', '10', 9000, 'Peaje')] })); const k5 = JU + '__v5'; await espera(lu, k => !!CO.lista[k], k5);
await libre(async d => setDoc(doc(d, 'colab', k5, 'gastos', 'n1'), { por: LU, nombre: 'Lucia', mod: Date.now(), j: JSON.stringify(G('n1', '09', 22000, 'Hotel')), foto: false, fv: 0, x: false }));
t('el colaborador tiene su viaje propio', await lu.waitForFunction(() => S.viajes.some(v => v.id === 'cov5' && v.gastos.length === 1), null, { timeout: 25000 }).then(() => true).catch(() => false));
for (let i = 0; i < 40 && !(await lee('colab', k5, 'partes', LU)); i++) await lu.waitForTimeout(500); await espera(adm, e => CURSO.recs[e]['v:v5'], JU);
for (let i = 0; i < 40; i++) { let r; await libre(async d => { r = (await getDocs(collection(d, 'datos', LU, 'recs'))).docs.map(x => decodeURIComponent(x.id)); }); if (r.includes('v:cov5') && r.includes('g:n1')) break; await lu.waitForTimeout(400); }
await uno('viaje', JU + '|v5'); t('no se borra sin decirlo: sale la casilla con su nombre, sin marcar', await adm.evaluate(() => HIST.plan.aparte.length === 1 && HIST.plan.gastos.length === 1 && /id="hist-concolab" ><span/.test(vHistConfirm())), await adm.evaluate(() => vHistConfirm()));
await adm.evaluate(() => histPreparar(HIST.plan.items, true, HIST.origen, true)); t('con la casilla también se va lo suyo', await adm.evaluate(() => HIST.plan.gastos.length) === 2); r = await elim();
t('desaparece el viaje propio del colaborador', await espera(lu, () => !S.viajes.some(v => v.id === 'cov5')), r); await lu.waitForTimeout(6000); t('y no se vuelve a crear', await lu.evaluate(() => !S.viajes.some(v => v.id === 'cov5')) && !(await lee('colab', k5)));
t('sin errores en la página', !errs.length, errs.join(' | '));
console.log(`\n${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
