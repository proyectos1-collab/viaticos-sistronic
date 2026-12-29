// 1.99 (pedido de Andres): a nombre propio se usa la firma guardada, y un solo documento soporte justifica varios gastos ya registrados
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection, query, where, writeBatch, serverTimestamp } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const ADM = 'proyectos1@sistronic.com.co', ANA = 'administracion@sistronic.com.co', JU = 'juan@sistronic.com.co', LU = 'lucia@sistronic.com.co';
const libre = f => env.withSecurityRulesDisabled(async c => f(c.firestore())), hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), AN = hoy.slice(0, 4);
await libre(async d => {
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [ANA], perfiles: { [JU]: 'ing', [LU]: 'ing', [ANA]: 'adm' }, revLegDe: { adm: ANA, ing: ANA }, revLegTodos: { adm: [ANA], ing: [ANA], com: [ANA] } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [ANA], lectores: [ANA], pagadores: [], contadores: [ANA], soportes: [ANA], admins: [], bloqueados: [], externos: [] });
  await setDoc(doc(d, 'config/retenciones'), { anios: { [AN]: { uvt: 52374, acts: [{ id: 'servicios', n: 'Servicios generales', b: 2, no: 6, si: 4 }, { id: 'honorarios', n: 'Honorarios y comisiones', b: 0, no: 10, si: 11 }], ica: [], por: ANA, en: AN + '-01-01T00:00:00.000Z' } }, por: ANA });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8783);
const b = await chromium.launch(), errs = [];
async function abrir(correo, nombre) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block', deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ nombre: n, email: e })); }, [correo, nombre]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(correo + ': ' + e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('http://localhost:8783/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && DS.listo && DS.tablaLista, null, { timeout: 40000 }).catch(e => errs.push(correo + ' no abrió: ' + e.message)); await p.waitForTimeout(600); return p;
}
const foto = async (p, n, sel) => { if (!OUT) return; await p.waitForTimeout(3200); if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${n}.png` }); };
const txt = (p, s = '#main') => p.evaluate(s => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\u00a0/g, ' '), s);
const firmar = async p => { await p.evaluate(() => $('#ds-canvas').scrollIntoView({ block: 'center' })); const c = await p.locator('#ds-canvas').boundingBox(); await p.mouse.move(c.x + 50, c.y + 100); await p.mouse.down(); for (let i = 0; i < 40; i++) await p.mouse.move(c.x + 50 + i * 5, c.y + 90 + Math.sin(i / 3) * 34); await p.mouse.up(); };
const espera = (p, f, a) => p.waitForFunction(f, a, { timeout: 12000 }).then(() => true).catch(() => false);
const V = (id, mas = {}) => ({ id, cliente: 'Lafrancol', cot: '817-2', os: '3201', servicio: 'Tableros', ciudad: 'Yumbo', inicio: AN + '-01-01', fin: AN + '-12-31', trabajador: 'Juan Prueba', cedula: '16234567', anticipos: [], anticipo: 0, cortes: [], gastos: [], ...mas });

const G = (id, d, valor, desc, m = {}) => ({ id, fecha: AN + '-01-' + d, concepto: 'Transporte', sub: '', valor, desc, proveedor: '', factura: '', soporte: 'No', pagadoPor: 'Empleado', ...m });
const ju = await abrir(JU, 'Juan Prueba'), ana = await abrir(ANA, 'Ana Prueba');
await ju.evaluate(async v => { S.perfil = { trabajador: 'Juan Prueba', cedula: '16234567', lugar: 'Yumbo' };
  const c = lienzo(400, 120), k = c.getContext('2d'); k.lineWidth = 5; k.beginPath(); for (let i = 0; i < 360; i++) k.lineTo(20 + i, 60 + Math.sin(i / 25) * 40); k.stroke(); window._f = S.firma = c.toDataURL('image/png');
  S.viajes = [v]; S.activo = v.id; await guardar(); tab = 'gastos'; render(); }, V('vJ', { gastos: [G('g1', '05', 80000, 'Cargue de tableros', { proveedor: 'Don Luis' }), G('g2', '06', 61000, 'Descargue de tableros'), G('g3', '07', 30000, 'Mototaxi'), G('g4', '08', 50000, 'Con factura', { factura: 'FE-99', soporte: 'Sí' }), G('g5', '09', 0, 'Sin valor')] }));
const g = id => ju.evaluate(i => S.viajes[0].gastos.find(x => x.id === i), id), pad = p => p.evaluate(() => !$('#ds-firma-p').hidden), enlazado = (ids, n = true) => espera(ju, ([l, n]) => !DS.ocup && !dsApOn && l.every(i => !!S.viajes[0].gastos.find(x => x.id === i).ds === n), [ids, n]);
const datos = async (p, d) => { for (const k of ['doc', 'nombre', 'dir', 'tel', 'ciudad', 'concepto', 'pago']) if (d[k]) await p.fill('#ds-' + k, d[k]); if (d.act) await p.selectOption('#ds-act', d.act); if (d.decl) await p.click(`#ds-form [data-k="decl"][data-v="${d.decl}"]`); await p.waitForTimeout(60); };

console.log('Varios gastos, a mi nombre');
t('ofrece solo los que no tienen factura', /sin factura \(3\)/.test(await txt(ju))); await foto(ju, '1-boton-en-gastos'); await ju.click('[data-act="ds-varios"]');
t('salen los tres y sin marcar', await ju.locator('[data-dsg]').count() === 3 && await ju.locator('[data-dsg]:checked').count() === 0 && await ju.isHidden('#ds-pago'));
t('muestra la firma guardada y no pide firmar', !(await pad(ju)) && await ju.isVisible('#ds-firma-g img') && await ju.getAttribute('#ds-firma-g img', 'src') === await ju.evaluate(() => _f));
await datos(ju, { dir: 'Calle 5 # 10-20', tel: '3000000000', act: 'servicios', decl: 'No', concepto: 'x' }); await ju.fill('#ds-concepto', ''); await ju.click('#ds-enviar'); t('pide marcar los gastos o el concepto', /concepto|gastos/.test(await txt(ju, '#toast')) && !(await ju.evaluate(() => Object.keys(DS.docs).length)));
await ju.check('[data-dsg="g1"]'); await ju.check('[data-dsg="g2"]'); await ju.waitForTimeout(80);
t('suma lo pagado y saca el subtotal', /2 gastos por \$ 141\.000/.test(await txt(ju, '#ds-res')) && /Subtotal\s*\$ 150\.000/.test(await txt(ju, '#ds-res')), await txt(ju, '#ds-res'));
t('el concepto se llena con las descripciones', await ju.inputValue('#ds-concepto') === 'Cargue de tableros, Descargue de tableros'); await foto(ju, '2-escoger-gastos', '#ds-act'); await foto(ju, '3-firma-guardada', '#ds-enviar');
await ju.click('#ds-form [data-k="propio"][data-v=""]'); t('para otra persona sí pide firmar con el dedo', await pad(ju) && await ju.isHidden('#ds-firma-g') && (await ju.locator('#ds-canvas').boundingBox()).height > 100 && await ju.evaluate(() => $('#ds-canvas').width > 300)); await foto(ju, '4-otra-persona', '#ds-enviar');
await ju.click('#ds-form [data-k="propio"][data-v="1"]'); await datos(ju, { dir: 'Calle 5 # 10-20', tel: '3000000000', decl: 'No' }); t('al volver a su nombre usa otra vez la guardada', !(await pad(ju)));
await ju.click('#ds-enviar'); t('quedan los dos enlazados', await enlazado(['g1', 'g2']), await txt(ju, '#toast')); const D = await ju.evaluate(() => Object.values(DS.docs)[0]), ID = D._id;
t('el documento lleva los gastos, la suma y la firma guardada', D.gs.map(x => x.id + x.v).join() === 'g180000,g261000' && D.total === 141000 && D.sub === 150000 && D.firma === await ju.evaluate(() => _f) && D.os === '3201' && D.fecha === AN + '-01-06', JSON.stringify({ ...D, firma: '' }));
{ const a = await g('g1'), c = await g('g3'); t('cada gasto conserva su valor, fecha y descripción', a.valor === 80000 && a.fecha === AN + '-01-05' && a.desc === 'Cargue de tableros' && /^DS en trámite/.test(a.factura) && a.proveedor === 'Juan Prueba' && a.foto && !c.ds && !c.foto, JSON.stringify(a)); }
t('no los marca como facturas repetidas', await ju.evaluate(() => gruposDuplicados().length === 0));
t('en el PDF de facturas el documento sale una sola vez', await ju.evaluate(async () => { const v = S.viajes[0], { bytes, n } = await pdfFacturas(v, v.gastos); return n === 2 && (new TextDecoder('latin1').decode(bytes).match(/\/Type \/Page /g) || []).length === 2; }));
await ju.evaluate(() => abrirGasto(S.viajes[0].gastos[0].id)); t('el gasto dice que hay otro en el documento', /también justifica otro gasto/.test(await txt(ju, '.ds-g'))); await ju.click('[data-act="g-del"]'); await ju.click('[data-act="g-del-ok"]'); t('no se borra mientras esté con otros', /Primero quítelo/.test(await txt(ju, '#toast')) && await ju.evaluate(() => S.viajes[0].gastos.length === 5)); await ju.evaluate(() => cerrarSheet());

console.log('Administración');
await espera(ana, i => !!DS.docs[i], ID); await ana.evaluate(i => dsIr(i, true), ID); t('ve los gastos que justifica', /Los 2 gastos que justifica/.test(await txt(ana)) && /Cargue de tableros/.test(await txt(ana))); await foto(ana, '5-revisar', '.ds-firma');
await ana.click('[data-act="ds-modo"][data-v="corr"]'); t('lo pagado no se cambia: es la suma', await ana.isDisabled('#ds-c-pago') && await ana.isDisabled('#ds-c-sub')); await ana.selectOption('#ds-c-act', 'honorarios'); await ana.waitForTimeout(80); await ana.fill('#ds-c-mot', 'Son honorarios'); await ana.click('[data-act="ds-corregir"]');
t('vuelve al trabajador', await espera(ju, i => DS.docs[i].estado === 'firmar' && DS.docs[i].total === 141000, ID)); await ju.evaluate(i => dsIr(i, false), ID); await ju.click('[data-act="ds-firmar"]'); t('para firmar otra vez usa la guardada', !(await pad(ju))); await ju.click('#ds-enviar');
t('queda firmado con ella', await espera(ju, i => DS.docs[i].estado === 'pendiente' && DS.docs[i].firma === _f && DS.docs[i].act === 'honorarios', ID));

console.log('Cambiar los gastos');
await ju.click('[data-act="ds-editar"]'); t('al corregir salen los suyos marcados y los libres', await ju.locator('[data-dsg]').count() === 3 && await ju.locator('[data-dsg]:checked').count() === 2);
await ju.uncheck('[data-dsg="g1"]'); await ju.check('[data-dsg="g3"]'); await ju.click('#ds-enviar'); t('entra uno y sale otro', await enlazado(['g2', 'g3']) && await enlazado(['g1'], false));
{ const a = await g('g1'); t('el que salió queda como estaba', a.proveedor === 'Don Luis' && a.factura === '' && a.soporte === 'No' && !a.foto && !a.dsAntes && a.valor === 80000 && a.desc === 'Cargue de tableros' && !(await ju.evaluate(() => DB.get('foto:g1'))), JSON.stringify(a)); }
t('el documento quedó con la suma nueva', await ju.evaluate(i => DS.docs[i].total === 91000 && DS.docs[i].gs.length === 2, ID));
await espera(ana, i => DS.docs[i].total === 91000 && DS.docs[i].estado === 'pendiente', ID); await ana.evaluate(i => dsIr(i, true), ID); for (const c of await ana.locator('[data-dschk]').all()) await c.check(); await ana.click('#ds-aprobar'); await espera(ana, () => $('#ds-num') && !DS.ocup); await ana.fill('#ds-num', '501'); await ana.click('[data-act="ds-contab"]');
t('al contabilizar, los dos quedan soportados con el mismo DSN', await espera(ju, () => ['g2', 'g3'].every(i => { const g = S.viajes[0].gastos.find(x => x.id === i); return g.factura === 'DSN-501' && estado(g) === 'LEGALIZADO'; })));
await ana.click('[data-act="ds-pdf"]'); await ana.waitForSelector('.pdfv-pag', { timeout: 20000 }).catch(() => {}); if (OUT) fs.writeFileSync(OUT + '/varios.pdf', Buffer.from(await ana.evaluate(async () => Array.from(PDFV.bytes)))); await ana.evaluate(() => cerrarSheet());

console.log('Desde un gasto nuevo');
await ju.evaluate(async G => { S.viajes[0].gastos.push(...G); await guardar(); tab = 'gastos'; render(); abrirGasto(); }, [G('g6', '10', 20000, 'Lavado')]); await ju.click('[data-act="ds-crear"]'); await ju.click('#ds-form [data-k="propio"][data-v=""]');
await datos(ju, { doc: '31456789', nombre: 'Marta Díaz', dir: 'Cra 3 # 4-5', tel: '3111111111', ciudad: 'Yumbo', concepto: 'Aseo', act: 'honorarios', decl: 'No', pago: '10000' }); await ju.click('.ds-mas summary'); await ju.check('[data-dsg="g6"]'); await ju.check('[data-dsg="g1"]'); await ju.waitForTimeout(80);
t('suma el gasto nuevo con los otros', /3 gastos por \$ 110\.000/.test(await txt(ju, '#ds-res')) && /Valor de este gasto/.test(await txt(ju, '#ds-form')), await txt(ju, '#ds-res')); await foto(ju, '6-desde-un-gasto', '.ds-mas');
await ju.click('#ds-enviar'); t('de otra persona no se envía sin firma', /Falta la firma/.test(await txt(ju, '#toast'))); await firmar(ju); await ju.click('#ds-enviar');
t('los tres quedan enlazados', await enlazado(['g1', 'g6']) && await espera(ju, () => !editando && S.viajes[0].gastos.length === 7 && S.viajes[0].gastos.filter(x => x.nit === '31456789' && x.foto).length === 3)); t('el nuevo queda por su valor', await ju.evaluate(() => { const x = S.viajes[0].gastos[6]; return x.valor === 10000 && x.desc === 'Aseo' && !('_ds' in x); }));
const ID2 = await ju.evaluate(() => Object.values(DS.docs).find(x => x.nombre === 'Marta Díaz')._id); await ju.evaluate(i => dsIr(i, false), ID2); await ju.click('[data-act="ds-modo"][data-v="anular"]'); await ju.click('[data-act="ds-anular"]');
t('al anularlo no se borra ningún gasto y quedan libres', await enlazado(['g1', 'g6'], false) && await ju.evaluate(() => S.viajes[0].gastos.length === 7 && dsCands(S.viajes[0]).length === 3) && await espera(ana, i => DS.docs[i].estado === 'anulado', ID2));
t('en Mis documentos soporte está el botón y no la tabla', /Hacer un documento soporte/.test(await txt(ju)) && !/Tabla de retenciones/.test(await txt(ju)));
await ana.evaluate(() => dsIr('', false)); await ana.evaluate(() => { ponerModoAdmin(false); tab = 'soportes'; render(); }); t('Administración ve la tabla también en los suyos', /Tabla de retenciones/.test(await txt(ana)));

console.log('Sin firma guardada');
await ju.evaluate(async () => { S.firma = ''; await guardar(); tab = 'gastos'; render(); }); await ju.click('[data-act="ds-varios"]'); await ju.check('[data-dsg="g6"]'); t('la pide', await pad(ju)); await datos(ju, { act: 'servicios', decl: 'No' }); await ju.click('#ds-enviar'); t('y no deja enviar sin ella', /Falta la firma/.test(await txt(ju, '#toast'))); await ju.click('#ds-form .x'); t('se puede cerrar', await ju.evaluate(() => !DS.f && !$('#ds-form')));

console.log('Colaborador en el viaje de otro');
const lu = await abrir(LU, 'Lucía Prueba'), K = JU + '__vC';
await libre(async d => { await setDoc(doc(d, 'colab', K), { email: JU, nombre: 'Juan Prueba', vid: 'vC', cliente: 'Lafrancol', servicio: 'X', cot: '1-1', os: '3300', ciudad: 'Yumbo', inicio: AN + '-01-01', fin: AN + '-12-31', colab: [LU], agregado: {}, estado: 'abierto', separados: [], resumen: [], mod: 1 });
  await setDoc(doc(d, 'colab', K, 'gastos', 'c1'), { por: LU, nombre: 'Lucía Prueba', mod: 1, j: JSON.stringify(G('c1', '05', 40000, 'Bodega')), foto: false, fv: 0, x: false }); });
await espera(lu, k => !!CO.lista[k] && !!(CO.mias[k] || {}).c1, K); await lu.evaluate(k => { S.perfil = { trabajador: 'Lucía Prueba', cedula: '29111222', lugar: 'Yumbo' }; colabPreparar(k); abrirGasto(); }, K); await lu.click('[data-act="ds-crear"]');
await datos(lu, { dir: 'Calle 1', tel: '3333333333', concepto: 'Aseo del sitio', act: 'honorarios', decl: 'No', pago: '50000' }); await lu.click('.ds-mas summary'); await lu.check('[data-dsg="c1"]'); await firmar(lu); await lu.click('#ds-enviar');
t('enlaza los suyos en el viaje del responsable', await espera(lu, k => { const l = Object.values(CO.mias[k] || {}).filter(a => !a.x).map(a => ({ ...JSON.parse(a.j), foto: a.foto })); return l.length === 2 && l.every(g => /^DS en trámite/.test(g.factura) && g.foto) && l.map(g => g.valor).sort().join() === '40000,50000'; }, K), await lu.evaluate(k => JSON.stringify(CO.mias[k]), K));
await lu.evaluate(() => dsIr(Object.keys(DS.docs)[0], false)); await lu.click('[data-act="ds-modo"][data-v="anular"]'); await lu.click('[data-act="ds-anular"]'); t('y al anularlo los suelta', await espera(lu, k => Object.values(CO.mias[k]).every(a => !JSON.parse(a.j).ds && !a.foto), K));

t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
