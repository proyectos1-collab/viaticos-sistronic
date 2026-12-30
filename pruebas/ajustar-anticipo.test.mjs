// 2.12: la líder administrativa baja un anticipo sin legalizar, con el motivo (caso Sebastián: con el anticipo de Siemens pagó una cuenta de cobro de un
// viaje de Edison). Queda la evidencia, la persona legaliza menos, y el costo se registra en el otro viaje como pagado por Sistronic.
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection, query, where, writeBatch, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const tr = async (nombre, p) => { try { await p; t(nombre, true); } catch (e) { t(nombre, false, e.message.slice(0, 200)); } };
const ADM = 'proyectos1@sistronic.com.co', LID = 'lider@sistronic.com.co', SEB = 'sebastian@sistronic.com.co', EDI = 'edison@sistronic.com.co', LUZ = 'luz@sistronic.com.co';
const iso = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const vr = (id, titulo, total, gastado, n, m = {}) => ({ id, titulo, cliente: titulo.split(' ')[0], cot: '', os: '', inicio: iso(n), fin: iso(0), centro: '', anticipos: [{ fecha: iso(n), valor: total, destino: 'empleado' }], empleado: total, tarjeta: 0, total, gastado, libre: total - gastado, legalizado: 0, pendiente: total, desde: iso(n), dias: n, enRevision: false, estado: 'sin enviar', ...m });
const siembra = f => env.withSecurityRulesDisabled(c => f(c.firestore()));
const lee = async r => { let x; await siembra(async d => { const s = await getDoc(doc(d, r)); x = s.exists() ? s.data() : null; }); return x; };
const todos = async col => { const l = []; await siembra(async d => (await getDocs(collection(d, col))).forEach(x => l.push({ ...x.data(), _id: x.id }))); return l; };
await siembra(async d => {
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [LID], perfiles: { [SEB]: 'ing', [EDI]: 'ing', [LUZ]: 'adm', [LID]: 'la' },
    perfilesDef: { la: { nombre: 'Líder administrativa', desc: '', pr: 3, p: Object.fromEntries('apS apL curso verS verL rep verA pag verP nc ant sync'.split(' ').map(k => [k, true])) } } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LID, LUZ], lectores: [LID, LUZ], pagadores: [LID, LUZ], ajustadores: [LID], contadores: [LID], soportes: [], admins: [], bloqueados: [], externos: [] });
  await setDoc(doc(d, 'usuarios', SEB), { email: SEB, nombre: 'Sebastián Prueba', viajes: [vr('vS', 'Siemens · COT 512-1', 2800000, 900000, 8), vr('vZ', 'Imec · COT 9', 400000, 400000, 30, { estado: 'enviada' })] });
  await setDoc(doc(d, 'usuarios', EDI), { email: EDI, nombre: 'Edison Prueba', viajes: [vr('vE', 'Bavaria · COT 640-2', 1500000, 120000, 5)] });
  await setDoc(doc(d, 'legalizaciones', SEB + '__vZ:viaje'), { email: SEB, viajeId: 'vZ', corteId: '', clase: 'unica', estado: 'pendiente', enviadoMs: 1, d: '{}' });
  await setDoc(doc(d, 'solicitudes', SEB + '__s1'), { email: SEB, nombre: 'Sebastián Prueba', estado: 'aprobado', paso: 2, num: 12, consecutivo: 'SV-0012', viajeCreado: 'vS', enviado: iso(9) + 'T14:00:00.000Z', decididoEn: iso(8) + 'T14:00:00.000Z', decididoPor: LID, total: 2800000, totalAprobado: 2800000,
    d: JSON.stringify({ ciudad: 'Yumbo', fecha: iso(9), responsable: 'Sebastián Prueba', cedula: '1', cliente: 'Siemens', cot: '512-1', os: '3201', servicio: 'Montaje', inicio: iso(8), fin: iso(0), lineas: [{ c: 'Alimentación', v: 280000, n: 10 }] }) });
});

console.log('Reglas');
const db = e => env.authenticatedContext('u-' + e, { email: e, email_verified: true }).firestore();
const nuevo = (m = {}) => ({ email: SEB, nombre: 'S', viaje: 'vS', viaje_txt: 'Siemens', antes: 2800000, valor: 100000, destino: 'empleado', motivo: 'Favor a otro viaje', demail: EDI, dnombre: 'E', dviaje: 'vE', dviaje_txt: 'Bavaria', reg: { gasto: '', valor: 0, viaje_txt: '', en: '' }, porNombre: '', anulado: null, ...m });
const crear = (quien, id, m = {}, l = {}) => { const d = db(quien), b = writeBatch(d), h = doc(collection(d, 'historial')), x = { por: quien, creado: serverTimestamp(), ...nuevo(m) };
  if (l) { b.set(h, { t: serverTimestamp(), por: quien, col: 'ajustes', id, acc: 'ajuste', email: x.email, ref: 'x', valor: x.valor, txt: '', mot: x.motivo, ...l }); x.hist = h.id; } b.set(doc(d, 'ajustes', id), x); return b.commit(); };
const anular = (quien, id, motivo = 'Valor errado') => { const d = db(quien), b = writeBatch(d), h = doc(collection(d, 'historial')); b.set(h, { t: serverTimestamp(), por: quien, col: 'ajustes', id, acc: 'anulado', email: SEB, ref: 'x', valor: 1, txt: '', mot: motivo }); b.set(doc(d, 'ajustes', id), { anulado: { por: quien, en: 'x', motivo }, hist: h.id }, { merge: true }); return b.commit(); };
await tr('la líder administrativa ajusta', assertSucceeds(crear(LID, 'r1')));
await tr('el administrador principal también', assertSucceeds(crear(ADM, 'r2')));
await tr('otro perfil no, aunque registre pagos', assertFails(crear(LUZ, 'r3')));
await tr('la persona no se ajusta su anticipo', assertFails(crear(SEB, 'r3')));
await tr('nadie ajusta lo suyo', assertFails(crear(LID, 'r3', { email: LID })));
await tr('sin motivo no se acepta', assertFails(crear(LID, 'r3', { motivo: '' })));
await tr('sin su línea en el historial no se acepta', assertFails(crear(LID, 'r3', {}, null)));
await tr('la línea debe llevar el mismo motivo', assertFails(crear(LID, 'r3', {}, { mot: 'otra cosa' })));
await tr('no se puede quitar más de lo que tiene el anticipo', assertFails(crear(LID, 'r3', { valor: 2900000 })));
await tr('con la legalización enviada no se puede', assertFails(crear(LID, 'r3', { viaje: 'vZ' })));
await tr('no se edita', assertFails(setDoc(doc(db(LID), 'ajustes/r1'), { valor: 5 }, { merge: true })));
await tr('no se borra, ni el administrador', assertFails(deleteDoc(doc(db(ADM), 'ajustes/r1'))));
await tr('la persona ve los suyos', assertSucceeds(getDocs(query(collection(db(SEB), 'ajustes'), where('email', '==', SEB)))));
await tr('quien registra el costo ve los que le tocan', assertSucceeds(getDocs(query(collection(db(EDI), 'ajustes'), where('demail', '==', EDI)))));
await tr('otra persona no los ve todos', assertFails(getDocs(collection(db(EDI), 'ajustes'))));
const reg = (q, r) => setDoc(doc(db(q), 'ajustes/r1'), { reg: r }, { merge: true });
await tr('quien registra el costo lo marca', assertSucceeds(reg(EDI, { gasto: 'g9', valor: 100000, viaje_txt: 'Bavaria', en: 'x' })));
await tr('la persona del anticipo no lo marca', assertFails(reg(SEB, { gasto: '', valor: 0, viaje_txt: '', en: 'x' })));
await tr('con el costo registrado no se anula', assertFails(anular(LID, 'r1')));
await tr('sin registrar sí se anula, con motivo', assertSucceeds(anular(LID, 'r2')));
await tr('un ajuste anulado no se vuelve a anular', assertFails(anular(LID, 'r2')));
await siembra(async d => { for (const x of ['r1', 'r2']) await deleteDoc(doc(d, 'ajustes', x)); for (const h of (await getDocs(collection(d, 'historial'))).docs) await deleteDoc(h.ref); });

const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
await new Promise(r => srv.once('listening', r));
const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), errs = [];
async function abrir(e, n) {
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block', hasTouch: true, locale: 'es-CO' }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ name: n, email: e })); }, [e, n]);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', x => errs.push(n + ': ' + x.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && FBX.recsListo, null, { timeout: 30000 }); return p;
}
const foto = async (p, n) => { if (!OUT) return; await p.evaluate(() => { document.querySelectorAll('#toast').forEach(e => e.hidden = true); document.querySelectorAll('#main .note').forEach(e => { if (/Failed to fetch/.test(e.textContent)) e.hidden = true; }); scrollTo(0, 0); }); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: n < '3' }); };
const sana = s => s.replace(/\s+/g, ' ');
const texto = async (p, s = '#main') => sana(await p.evaluate(q => (document.querySelector(q) || {}).innerText || '', s));
const espera = (p, f, a) => p.waitForFunction(f, a, { timeout: 9000 }).then(() => true).catch(() => false);
const V = (id, m) => ({ id, servicio: 'Tableros', ciudad: 'Yumbo', inicio: iso(8), fin: iso(0), cedula: '1', cortes: [], os: '3201', ...m });
const G = (id, concepto, sub, valor, proveedor, m = {}) => ({ id, fecha: iso(2), concepto, sub, valor, desc: sub, proveedor, factura: 'FE-' + id, soporte: 'Sí', pagadoPor: 'Empleado', ...m });
const pone = (p, v, n) => p.evaluate(async ([v, n]) => { S.viajes = [v]; S.perfil = { trabajador: n, cedula: '1', lugar: 'Yumbo' }; S.activo = v.id; tab = 'inicio'; await guardar(); render(); }, [v, n]);

console.log('La líder administrativa ajusta');
const pl = await abrir(LID, 'Líder Prueba');
t('el perfil Líder administrativa trae el permiso; Administración e Ingeniería no', await pl.evaluate(([l, z, s]) => permisosDe(l).aja && !permisosDe(z).aja && !permisosDe(s).aja, [LID, LUZ, SEB]));
await pl.evaluate(() => { const q = document.createElement('button'); q.dataset.act = 'ant-ir'; document.body.append(q); q.click(); q.remove(); });
await espera(pl, () => antPersonas().length >= 2); await pl.selectOption('#ant-per', SEB);
t('solo el anticipo sin enviar se puede ajustar', await pl.locator('[data-act="aj-abrir"]').count() === 1 && await pl.locator('[data-act="aj-abrir"][data-v="vS"]').count() === 1);
await pl.click('[data-act="aj-abrir"]'); await pl.fill('#aj-valor', '3000000');
t('avisa si se pasa de lo que hay sin legalizar', /solo se pueden descontar \$ 2\.800\.000/.test(await texto(pl, '#aj-prev')), await texto(pl, '#aj-prev'));
await pl.fill('#aj-valor', '600000'); await pl.click('[data-act="aj-guardar"]');
t('sin el motivo no guarda', !(await todos('ajustes')).length && await pl.locator('#aj-motivo').count() === 1);
await pl.fill('#aj-motivo', 'Con esta plata pagó, como favor, una cuenta de cobro del viaje de Edison'); await pl.click('[data-act="aj-guardar"]');
t('pide en qué viaje queda el costo', !(await todos('ajustes')).length);
t('en la lista de viajes no sale el que ya se envió', !/Imec/.test(await texto(pl, '#aj-dest')), await texto(pl, '#aj-dest'));
await pl.selectOption('#aj-dest', EDI + '|vE');
t('muestra cómo queda antes de guardar', /pasa de \$ 2\.800\.000 a \$ 2\.200\.000/.test(await texto(pl, '#aj-prev')) && /Edison Prueba le llega el aviso/.test(await texto(pl, '#aj-prev')), await texto(pl, '#aj-prev')); await foto(pl, '1');
await pl.click('[data-act="aj-guardar"]'); await espera(pl, () => ajVivos().length === 1 && !document.querySelector('#aj-valor'));
const [aj] = await todos('ajustes'), hs = await todos('historial');
t('queda guardado con valor, motivo y el otro viaje', aj && aj.valor === 600000 && aj.antes === 2800000 && aj.viaje === 'vS' && aj.demail === EDI && aj.dviaje === 'vE' && aj.por === LID && /favor/.test(aj.motivo), JSON.stringify(aj));
t('y su línea en el historial que nadie borra', hs.length === 1 && hs[0].acc === 'ajuste' && hs[0].mot === aj.motivo && hs[0].valor === 600000, JSON.stringify(hs));
t('Anticipos por persona baja de una vez, sin que la persona abra la app', await pl.evaluate(s => { const x = antPersonas().find(y => y.u.email === s); return x.t.pendiente === 2600000 && x.vs.find(v => v.id === 'vS').total === 2200000; }, SEB), JSON.stringify(await pl.evaluate(() => antPersonas().map(x => x.t))));
await pl.selectOption('#ant-per', ''); await pl.click('[data-act="ant-filtro"][data-f="aj"]');
const T2 = await texto(pl); t('la pestaña Ajustes muestra qué se hizo, por qué y qué falta', /Sebastián Prueba/.test(T2) && /pasó de \$ 2\.800\.000 a \$ 2\.200\.000/.test(T2) && /como favor/.test(T2) && /Falta que Edison Prueba lo registre/.test(T2) && /Ajustado por Líder Prueba/.test(T2), T2); await foto(pl, '2');

console.log('La persona del anticipo');
const ps = await abrir(SEB, 'Sebastián Prueba');
await pone(ps, V('vS', { cliente: 'Siemens', cot: '512-1', trabajador: 'Sebastián Prueba', anticipos: [{ id: 'a', fecha: iso(8), valor: 2800000, destino: 'empleado', nota: '' }], anticipo: 2800000, gastos: [G('1', 'Hospedaje', 'Hotel', 700000, 'Hotel Torre'), G('2', 'Alimentación', 'Almuerzo', 200000, 'La Brasa')] }), 'Sebastián Prueba');
await espera(ps, () => S.viajes[0].anticipo === 2200000);
t('su viaje queda con 2.200.000 y el saldo baja', await ps.evaluate(() => { const v = S.viajes[0], I = indicadores(v); return v.anticipo === 2200000 && I.saldo === 1300000 && v.anticipos.filter(a => a.aj).length === 1; }));
await ps.evaluate(() => { tab = 'inicio'; render(); }); const T3 = await texto(ps); t('ve la nota con el motivo en el viaje', /Administración ajustó este anticipo/.test(T3) && /como favor/.test(T3) && /Anticipo \$ 2\.200\.000/.test(T3), T3.slice(0, 600)); await foto(ps, '3');
t('guardar varias veces no lo repite', await ps.evaluate(async () => { await guardar(); await guardar(); return S.viajes[0].anticipos.length === 2 && S.viajes[0].anticipo === 2200000; }));
t('la ficha de la legalización lleva el ajuste y su motivo', await ps.evaluate(() => { const v = S.viajes[0], ta = totalesAnticipo(v), a = anticiposYMov(v).find(x => x.valor < 0); return ta.total === 2200000 && ta.empleado === 2200000 && a.valor === -600000 && /Ajuste de Administración: .*favor/.test(a.nota); }));
t('no lo puede quitar en los datos del viaje', await ps.evaluate(() => { const d = document.createElement('div'); d.innerHTML = vAnticipos(S.viajes[0]); return d.querySelectorAll('[data-act="ant-quitar"]').length === 1 && /Ajuste de Administración/.test(d.textContent); }));
t('el resumen que publica no se descuenta dos veces', await espera(pl, s => { const u = USR.lista.find(x => x.email === s), v = u && u.viajes.find(x => x.id === 'vS'); return v && v.anticipos.some(a => a.aj) && antPersonas().find(x => x.u.email === s).vs.find(x => x.id === 'vS').total === 2200000; }, SEB));
const cz = await ps.evaluate(id => { const v = { ...S.viajes[0], anticipo: 2200000, anticipos: S.viajes[0].anticipos.map(a => a.aj ? { ...a, tras: 'c1' } : a), cortes: [{ id: 'c1', desde: '2026-01-01', hasta: '2026-01-05' }], gastos: [{ id: 'q', valor: 500000, pagadoPor: 'Empleado', corte: 'c1' }] }, k = cadenaCortes(v); return [k.filas[0].anticipo, k.filas[0].saldo, k.saldoFinal]; });
t('con cortes ya hechos, baja lo que quedó después y no el corte', cz.join() === '2800000,2300000,1700000', cz.join());

console.log('Solicitud FO-AD-02');
const sol = await ps.evaluate(async () => { const x = Object.values(SOL.mias)[0], p = await solPDF(x), u = new Uint8Array(p instanceof Blob ? await p.arrayBuffer() : p); let s = ''; u.forEach(c => { s += String.fromCharCode(c); }); const z = await (await cargarScript('vendor/jszip.min.js', 'JSZip')).loadAsync(await solXLSX(x)); return { pdf: s, x: await z.file('xl/worksheets/sheet1.xml').async('string'), h: vSolDetalle(x, false) }; });
if (OUT) fs.writeFileSync(OUT + '/5.pdf', Buffer.from(sol.pdf, 'latin1'));
t('el PDF lleva la nota y conserva lo aprobado', /ANTICIPO AJUSTADO/.test(sol.pdf) && /2\.200\.000 por legalizar/.test(sol.pdf) && /como favor/.test(sol.pdf) && /TOTAL APROBADO/.test(sol.pdf) && /2\.800\.000/.test(sol.pdf));
t('el Excel y la pantalla también', /ANTICIPO AJUSTADO/.test(sol.x) && /como favor/.test(sol.x) && /<v>2800000<\/v>/.test(sol.x) && /Anticipo ajustado después de aprobado/.test(sol.h));

console.log('Quien registra el costo');
const pe = await abrir(EDI, 'Edison Prueba');
await pone(pe, V('vE', { cliente: 'Bavaria', cot: '640-2', trabajador: 'Edison Prueba', anticipos: [{ id: 'a', fecha: iso(5), valor: 1500000, destino: 'empleado', nota: '' }], anticipo: 1500000, gastos: [G('1', 'Transporte', 'Taxi', 120000, 'Taxi Yumbo'), G('7', 'Otros', '', 590000, 'Pedro Pérez', { factura: 'CC-7' })] }), 'Edison Prueba');
await espera(pe, () => !!document.querySelector('[data-act="aj-registrar"]')); t('le sale el aviso con el valor y el motivo', /Sebastián Prueba pagó \$ 600\.000/.test(await texto(pe)) && /como favor/.test(await texto(pe)), (await texto(pe)).slice(0, 500)); await foto(pe, '4');
await pe.click('[data-act="aj-registrar"]'); await pe.waitForSelector('#g-valor');
t('el gasto viene lleno y como pagado por Sistronic, sin poder cambiarlo', await pe.evaluate(() => editando.valor === 600000 && editando.pagadoPor === 'Sistronic' && !document.querySelector('[data-seg="pagadoPor"]')));
await pe.evaluate(() => { editando.concepto = 'Otros'; pintarGasto(); }); await pe.fill('#g-prov', 'Carlos Ruiz').catch(async () => { await pe.evaluate(() => { document.querySelector('#g-prov').value = 'Carlos Ruiz'; }); });
await pe.evaluate(() => { document.querySelector('#g-factura').value = 'CC-15'; return guardarGasto(); });
t('se guarda y no toca su anticipo ni su saldo', await pe.evaluate(() => { const v = S.viajes[0], g = v.gastos.find(x => x.aj), I = indicadores(v); return g && g.valor === 600000 && g.pagadoPor === 'Sistronic' && I.sistronic === 600000 && I.saldo === 1500000 - 120000 - 590000; }));
t('el aviso desaparece y la líder ve el costo registrado', await espera(pe, () => !ajPorRegistrar().length) && await espera(pl, () => /Costo registrado/.test(document.querySelector('#main').innerText)));
t('con el costo registrado no ofrece anular', await pl.locator('[data-act="aj-anular"]').count() === 0 && /primero Edison Prueba debe quitar ese gasto/.test(await texto(pl)));
await pe.evaluate(async () => { const v = S.viajes[0]; v.gastos = v.gastos.filter(x => !x.aj); await guardar(); render(); });
t('si lo quita, vuelve a quedar pendiente', await espera(pe, () => ajPorRegistrar().length === 1) && await espera(pl, () => /Falta que Edison Prueba lo registre/.test(document.querySelector('#main').innerText)));
await pe.evaluate(() => { tab = 'inicio'; render(); }); await pe.click('[data-act="aj-ya"]'); await pe.click('[data-act="aj-es"][data-g="7"]');
t('"Ya lo registré" pasa ese gasto a pagado por Sistronic', await espera(pe, () => { const g = S.viajes[0].gastos.find(x => x.id === '7'); return g.pagadoPor === 'Sistronic' && g.aj && indicadores(S.viajes[0]).saldo === 1380000; }));
t('y avisa a la líder si el valor no es igual', await espera(pl, () => /Se registró por \$\s590\.000/.test(document.querySelector('#main').innerText)), (await texto(pl)).slice(0, 700));

console.log('Anular');
await pe.evaluate(async () => { const g = S.viajes[0].gastos.find(x => x.id === '7'); delete g.aj; await guardar(); });
await espera(pl, () => !!document.querySelector('[data-act="aj-anular"]')); await pl.click('[data-act="aj-anular"]'); await pl.fill('#aj-anula', 'Valor errado'); await pl.click('[data-act="aj-anular-ok"]');
t('el anticipo vuelve a su valor', await espera(ps, () => S.viajes[0].anticipo === 2800000 && S.viajes[0].anticipos.length === 1));
t('el ajuste sigue en la lista con el motivo de la anulación', await espera(pl, () => /Anulado por .*Valor errado/.test(document.querySelector('#main').innerText.replace(/\s+/g, ' '))) && (await todos('ajustes')).length === 1 && (await todos('historial')).filter(x => x.col === 'ajustes').length === 2);
t('la solicitud queda sin la nota', await ps.evaluate(() => !ajDeSol(Object.values(SOL.mias)[0]).length));
t('sin errores en las páginas', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`); process.exit(mal ? 1 : 0);
