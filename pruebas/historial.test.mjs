// 2.04 (pedido de Andres): historial de movimientos que nadie puede cambiar ni borrar. Las reglas se prueban en reglas.test.mjs; aquí, la app
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const REGLAS = fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8').replace('function exige() { return false; }', 'function exige() { return true; }'); // como quedan al final
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: REGLAS, host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, String(d).slice(0, 900)); } };
const libre = f => env.withSecurityRulesDisabled(async c => f(c.firestore())), lee = async r => { let x; await libre(async d => { x = (await getDoc(doc(d, r))).data(); }); return x; };
const leg = (vid, cli, m = {}) => ({ email: ANA, nombre: 'Ana Prueba', driveId: 'dr-' + vid, fichaId: vid + ':viaje', viajeId: vid, clase: 'viaje', estado: 'pendiente', ruta: 'ing', enviado: '2026-12-10T15:00:00.000Z', enviadoMs: 1, envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', aprob: null,
  d: JSON.stringify({ email: ANA, trabajador: 'Ana Prueba', viajeId: vid, cliente: cli, cot: '5-' + vid, tipoLeg: 'Legalización de viaje', inicio: '2026-12-01', fin: '2026-12-05', ciudad: 'Bogotá', nGastos: 2, nFotos: 2, total: 850000, anticipo: 600000, saldo: -250000, anticipos: [{ valor: 600000, destino: 'empleado', fecha: '2026-11-30' }] }), ...m });
const L = v => `${ANA}__${v}:viaje`, FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
await libre(async d => {
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2026-01-01T00:00:00.000Z', aprobadores: [LUIS, APR], liderPerfil: { ing: LUIS, lider: APR }, liderBase: LUIS, liderDe: { [ANA]: LUIS, [LUIS]: APR }, lideres: [LUIS, APR], revisores: [APR], revLeg: { adm: APR, ing: LUIS }, revLegDe: { adm: APR, ing: LUIS }, perfiles: { [ANA]: 'ing', [LUIS]: 'lider', [APR]: 'adm' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, APR], bloqueados: [], externos: [], contadores: [APR], pagadores: [APR], soportes: [APR], lectores: [APR], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Líder'], [APR, 'Diana Administración'], [ADM, 'Andres Prueba']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
  await setDoc(doc(d, 'legalizaciones', L('vA')), leg('vA', 'Abbott')); await setDoc(doc(d, 'legalizaciones', L('vB')), leg('vB', 'Amcor'));
  await setDoc(doc(d, 'docsoporte', ANA + '__d1'), { email: ANA, quien: 'Ana Prueba', dueno: ANA, k: '', gid: 'g1', gs: [{ id: 'g1', v: 80000, f: '2026-12-02', d: 'Cargue' }], viaje: 'vA', cod: 'ABCD', propio: true, nombre: 'José Ruiz', doc: '16234567', dir: 'Calle 5', tel: '300', ciudad: 'Yumbo', concepto: 'Cargue', act: 'servicios', actNom: 'Servicios', decl: false, anio: '2026', base: 0, rf: 0, rfv: 0, icat: '', icam: 0, icav: 0, sub: 80000, total: 80000, firma: FIRMA, estado: 'pendiente', num: 0, enviado: '2026-12-10T15:00:00.000Z' });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8788);
const b = await chromium.launch(), errs = [];
async function abrir(email, nombre, ancho = 420) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ name: n, nombre: n, email: e })); }, [email, nombre]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8788/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && central().liderPerfil, null, { timeout: 40000 }).catch(e => errs.push(email + ' no abrió: ' + e.message));
  await p.evaluate(f => { S.firma = f; window._sub = []; GW.valido = () => true; GW.mail = async () => ({}); GW.subir = async (x, n) => { _sub.push(n); return {}; }; GW.api = async () => ({ appProperties: { enviado: '2026-12-10T15:00:00.000Z' } }); window.admCargar = async () => {}; }, FIRMA);
  return p;
}
const hasta = async (f, ms = 12000) => { const h = Date.now() + ms; let r; while (!(r = await f()) && Date.now() < h) await new Promise(z => setTimeout(z, 150)); return r; };
const lineas = async () => { let l = []; await libre(async d => (await getDocs(collection(d, 'historial'))).forEach(x => l.push({ ...x.data(), _id: x.id }))); return l.sort((a, b) => a.t.toMillis() - b.t.toMillis()); };
const nueva = async (acc, col) => hasta(async () => (await lineas()).filter(x => x.acc === acc && (!col || x.col === col)).pop()), foto = async (p, n, full = true) => { if (OUT) { await p.waitForTimeout(3500); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); } };
const [pd, pl, pp, pa] = await Promise.all([[ADM, 'Andres Prueba'], [LUIS, 'Luis Líder'], [APR, 'Diana Administración'], [ANA, 'Ana Prueba']].map(x => abrir(...x)));

console.log('Solicitudes');
await pa.waitForFunction(() => central().liderDe); await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Cali', responsable: 'Ana Prueba', cliente: 'Lafrancol', servicio: 'Visita', cot: '1', os: '2', lineas: [{ c: 'Alimentación', v: 50000, n: 2 }] }); return solEnviar(); });
const sid = await pa.evaluate(() => (Object.values(SOL.mias)[0] || {})._id), sol = (p, est, nota) => p.waitForFunction(i => SOL.todas[i] && solMeToca(SOL.todas[i]), sid, { timeout: 12000 }).then(() => p.evaluate(([i, e, n]) => { ADM.tipo = 'sol'; SOL.admAbierta = i; return solDecidir(e, n); }, [sid, est, nota]));
await sol(pl, 'aprobado', ''); { const x = await nueva('aprobado1'), d = await lee('solicitudes/' + sid); t('el paso 1 deja su línea', x && x.por === LUIS && x.id === sid && x.email === ANA && x.valor === 100000 && /Lafrancol/.test(x.ref) && d.hist === x._id, JSON.stringify(x)); }
await sol(pp, 'aprobado', ''); { const x = await nueva('aprobado', 'solicitudes'); t('la revisión final también', x && x.por === APR && (await lee('solicitudes/' + sid)).estado === 'aprobado', JSON.stringify(x)); }

console.log('Legalizaciones');
const abreLeg = (p, id) => p.waitForFunction(i => ADM.fichas.some(f => f.fs === i), id, { timeout: 12000 }).then(() => p.evaluate(i => { const f = ADM.fichas.find(x => x.fs === i); f.p.enviado = '2026-12-10T15:00:00.000Z'; ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'leg'; ADM.abierta = f.id; render(); }, id));
await abreLeg(pl, L('vB')); await pl.evaluate(() => admDecidir('devuelto', 'Falta la factura del hotel'));
{ const x = await nueva('devuelto'); t('devolver deja el motivo y el dueño', x && x.id === L('vB') && x.por === LUIS && x.email === ANA && x.nombre === 'Ana Prueba' && x.mot === 'Falta la factura del hotel' && x.valor === 850000, JSON.stringify(x)); }
await abreLeg(pl, L('vA')); await pl.evaluate(() => admDecidir('aprobado', ''));
{ const x = await nueva('aprobado', 'legalizaciones'), d = await lee('legalizaciones/' + L('vA')); t('revisar deja la línea con el consecutivo', x && /LG-0001 · /.test(x.ref) && d.cons === 'LG-0001' && d.estado === 'aprobado', JSON.stringify(x));
  t('revisar deja una sola línea', (await lineas()).filter(y => y.id === L('vA')).length === 1); }
await pp.waitForFunction(i => { const f = ADM.fichas.find(x => x.fs === i); return f && f.p.estado === 'aprobado'; }, L('vA'), { timeout: 9000 }).catch(() => {}); await abreLeg(pp, L('vA')); await pp.waitForSelector('#nc-num', { timeout: 9000 }).catch(async () => console.log(await pp.evaluate(() => JSON.stringify([miRol(), esConta(), ADM.fichas.map(f => [f.fs, f.p.estado, f.ruta])]) + document.querySelector('#main').innerText.slice(0, 2500)))); await pp.fill('#nc-num', '4471'); await pp.evaluate(() => ncGuardar());
{ const x = await nueva('nc'); t('la nota contable queda con su número', x && x.por === APR && /4471/.test(x.txt), JSON.stringify(x)); }

console.log('Pagos');
const pagar = async v => { await pp.waitForFunction(i => pagLista().some(y => y.f.fs === i && y.debe), L('vA'), { timeout: 12000 }).catch(() => {}); await pp.evaluate(i => { cerrarMenu(); ponerModoAdmin(false); PAGV.f = (pagLista().find(y => y.f.fs === i) || {}).espera ? 'esp' : 'pend'; PAGV.abierta = ''; cfgAbierta = true; abrirAdmin('pagos'); }, L('vA')); await pp.waitForSelector(`[data-act="pag-abrir"][data-id="${L('vA')}"]`, { timeout: 12000 }); await pp.click(`[data-act="pag-abrir"][data-id="${L('vA')}"]`); await pp.fill('#pag-valor', String(v)); await pp.fill('#pag-obs', 'Bancolombia'); await pp.click('[data-act="pag-guardar"]'); };
await pagar(100000); const pg = await nueva('pago'); t('el pago queda con valor, medio y observación', pg && pg.valor === 100000 && /Transferencia/.test(pg.txt) && pg.mot === 'Bancolombia' && pg.email === ANA && (await lee('pagosSaldo/' + pg.id)).hist === pg._id, JSON.stringify(pg));
await pp.waitForFunction(i => PAGOS[i], pg.id); await pp.evaluate(i => { const x = document.createElement('input'); x.id = 'pag-motivo'; x.value = 'Se pagó dos veces'; document.body.append(x); return pagAnular(i, null).finally(() => x.remove()); }, pg.id);
{ const x = await nueva('anulado'); t('anular queda aparte, con el motivo, y no toca la línea del pago', x && x.id === pg.id && x._id !== pg._id && x.mot === 'Se pagó dos veces' && (await lee('historial/' + pg._id)).acc === 'pago', JSON.stringify(x)); }

console.log('Documentos soporte y usuarios');
await pp.waitForFunction(i => DS.docs[i], ANA + '__d1', { timeout: 12000 }); await pp.evaluate(i => dsCambiar({ ...DS.docs[i], _id: i }, { estado: 'aprobado', nota: '', chk: DS_CHK.map(c => c[0]), ...dsFirma() }, 'ok'), ANA + '__d1');
{ const x = await nueva('aprobado', 'docsoporte'); t('aprobar un documento soporte', x && x.valor === 80000 && /José Ruiz/.test(x.ref), JSON.stringify(x)); }
await pd.waitForFunction(() => USR.lista.length >= 4 || (usrCargar && usrCargar(), false), null, { timeout: 15000 }).catch(() => {});
const nCambio = async () => (await lineas()).filter(x => x.acc === 'cambio' && x.id === 'empresa').length, n0 = await nCambio();
await pd.evaluate(e => guardarCentralFB({ perfiles: { ...central().perfiles, [e]: 'cont' } }), ANA);
{ const x = (await lineas()).filter(y => y.acc === 'cambio' && y.id === 'empresa').pop(); t('cambiar el perfil dice de cuál a cuál', x && x.por === ADM && /: de Ingeniería a Contabilidad/.test(x.txt), JSON.stringify(x)); t('y queda una sola línea del cambio', await nCambio() === n0 + 1); }
{ const x = await hasta(async () => (await lineas()).find(y => y.id === 'acceso' && /ana@sistronic\.com\.co\): ahora: .*nota contable/.test(y.txt))); t('y lo que eso le permite en la base central', !!x, JSON.stringify((await lineas()).filter(y => y.id === 'acceso'))); }
await pd.evaluate(() => guardarCentralFB({})); t('guardar sin cambiar nada no deja línea', await nCambio() === n0 + 1);
await pd.evaluate(e => guardarCentralFB({ perfiles: { ...central().perfiles, [e]: 'ing' } }), ANA);

console.log('Eliminar');
await abreLeg(pd, L('vB')); await pd.click('[data-act="hist-uno"]'); await pd.waitForSelector('#hist-ok-btn', { timeout: 20000 });
await pd.fill('#hist-txt', 'ELIMINAR'); t('sin el motivo no deja eliminar', await pd.isDisabled('#hist-ok-btn')); await pd.fill('#hist-mot', 'Se envió por error'); t('con motivo y ELIMINAR sí', !(await pd.isDisabled('#hist-ok-btn'))); await foto(pd, '1-eliminar-con-motivo');
await pd.click('#hist-ok-btn'); await pd.waitForFunction(() => HIST.estado === 'hecho' || HIST.estado === 'error', null, { timeout: 20000 });
{ const x = await nueva('eliminar', 'legalizaciones'), l = await lineas(); t('eliminar no anota un cambio de perfiles que no hubo', !l.some(y => /al día las listas/.test(y.txt))); t('se elimina el registro', !(await lee('legalizaciones/' + L('vB'))), await pd.evaluate(() => HIST.msg));
  t('la línea conserva qué era, de quién, valor, quién y motivo', x && x.id === L('vB') && x.por === ADM && x.nombre === 'Ana Prueba' && x.valor === 850000 && /Amcor/.test(x.ref) && x.mot === 'Se envió por error', JSON.stringify(x));
  t('y siguen las líneas anteriores de ese registro', l.some(y => y.id === L('vB') && y.acc === 'devuelto')); }

console.log('Pantalla');
await pd.evaluate(() => { ponerModoAdmin(false); ADM.abierta = ''; tab = 'inicio'; render(); abrirMenu(); }); await pd.waitForTimeout(400); await pd.click('#drawer [data-act="hm-ir"]');
await pd.waitForSelector('.hm-i', { timeout: 15000 }).catch(() => {}); const N = (await lineas()).length, T = () => pd.evaluate(() => $('#main').innerText.replace(/\u00a0/g, ' ')), tx = await T();
t('salen todos los movimientos', await pd.locator('.hm-i').count() === N && new RegExp(N + ' movimientos').test(tx), N + ' / ' + tx);
t('con quién, qué, valor y motivo', /Devolvió una legalización/.test(tx) && /Luis Líder/.test(tx) && /850\.000/.test(tx) && /Motivo: Se envió por error/.test(tx) && /Hoy/i.test(tx), tx);
await foto(pd, '2-historial'); await pd.selectOption('#hm-tipo', 'eli'); t('filtra por lo eliminado', await pd.locator('.hm-i').count() === 1 && /Eliminó una legalización/.test(await T()), await T());
await pd.selectOption('#hm-tipo', ''); await pd.selectOption('#hm-per', LUIS); t('filtra por persona', await pd.locator('.hm-i').count() === (await lineas()).filter(x => x.por === LUIS || x.email === LUIS).length, await T()); await foto(pd, '3-filtro-persona');
await pd.selectOption('#hm-per', ''); const X = await pd.evaluate(async () => { let r; const ant = entregarArchivo; entregarArchivo = async (bl, n) => { r = [n, new Uint8Array(await bl.arrayBuffer())]; }; await hmExcel(); entregarArchivo = ant; const w = (await cargarXLSX()).read(r[1], { type: 'array' }); return { n: r[0], f: XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]], { header: 1 }) }; }).catch(e => ({ e: e.message }));
t('el Excel trae todos los movimientos', X.f && X.f.length === N + 1 && /^Historial de movimientos - \d{4}-\d\d\.xlsx$/.test(X.n) && X.f.some(f => f.includes('Se envió por error')), JSON.stringify(X).slice(0, 700));
await pd.evaluate(() => { HM.mes = '2025-01'; return hmCargar(); }); t('en un mes sin movimientos lo dice', /No hay movimientos en este mes/.test(await T()));
if (OUT) { const pc = await abrir(ADM, 'Andres Prueba', 1280); await pc.evaluate(() => { cfgAbierta = true; abrirAdmin('historial'); }); await pc.waitForSelector('.hm-i'); await foto(pc, '4-computador', false); }

console.log('Quién lo ve');
for (const [p, n] of [[pp, 'Administración'], [pl, 'un líder'], [pa, 'un trabajador']]) { await p.evaluate(() => { ponerModoAdmin(false); abrirMenu(); }); const r = await p.evaluate(async () => { const m = !!document.querySelector('[data-act="hm-ir"]'); try { await FBX.M.getDocsFromServer(FBX.M.collection(FBX.db, 'historial')); return [m, true]; } catch { return [m, false]; } }); t(n + ' no lo ve ni lo puede leer', !r[0] && !r[1], r.join()); }

console.log('Mientras Firebase tiene las reglas de antes');
const poner = r => fetch('http://127.0.0.1:8085/emulator/v1/projects/viaticos-sistronic-4507d:securityRules', { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'r', content: r }] } }) }).then(x => x.ok);
const viejas = REGLAS.replace('match /historial/{h}', 'match /historialNo/{h}').replace(/function anotado\(col, id\) \{.*\}/, 'function anotado(col, id) { return true; }');
t('reglas de antes puestas', viejas !== REGLAS && await poner(viejas)); await pp.waitForTimeout(500); { const n = (await lineas()).length; await pagar(50000); let k = 0; await hasta(async () => { await libre(async d => { k = (await getDocs(collection(d, 'pagosSaldo'))).size; }); return k === 2; });
  t('el pago se guarda igual, sin línea', k === 2 && (await lineas()).length === n, k); }
await pd.evaluate(() => hmCargar(true)); t('y la pantalla avisa que faltan las reglas', /faltan en Firebase las reglas nuevas/.test(await T()), await T());
await poner(REGLAS);
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
