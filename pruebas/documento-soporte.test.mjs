// 1.98 (pedido de Andres): documento soporte (DSN) para los gastos sin factura. Administración o el administrador cargan la tabla de retenciones del año;
// la persona llena el documento desde Registrar gasto y la app calcula las retenciones; Administración lo revisa con lista de chequeo, corrige el valor
// (vuelve a firmarse) y le pone el consecutivo: ahí el gasto cuenta como soportado. También prueba las reglas de la base central.
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection, query, where, writeBatch, serverTimestamp } from 'firebase/firestore';
import { setDoc as setDocH, writeBatch as writeBatchH, usarEnv } from './anotar.mjs'; // 2.04: con su línea del historial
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
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(), errs = [];
async function abrir(correo, nombre) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block', deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ nombre: n, email: e })); }, [correo, nombre]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(correo + ': ' + e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('http://localhost:8782/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && DS.listo && DS.tablaLista, null, { timeout: 40000 }).catch(e => errs.push(correo + ' no abrió: ' + e.message)); await p.waitForTimeout(600); return p;
}
const foto = async (p, n, sel) => { if (!OUT) return; await p.waitForTimeout(3200); if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${n}.png` }); };
const txt = (p, s = '#main') => p.evaluate(s => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\u00a0/g, ' '), s);
const firmar = async p => { await p.evaluate(() => $('#ds-canvas').scrollIntoView({ block: 'center' })); const c = await p.locator('#ds-canvas').boundingBox(); await p.mouse.move(c.x + 50, c.y + 100); await p.mouse.down(); for (let i = 0; i < 40; i++) await p.mouse.move(c.x + 50 + i * 5, c.y + 90 + Math.sin(i / 3) * 34); await p.mouse.up(); };
const espera = (p, f, a) => p.waitForFunction(f, a, { timeout: 12000 }).then(() => true).catch(() => false);
const V = (id, mas = {}) => ({ id, cliente: 'Lafrancol', cot: '817-2', os: '3201', servicio: 'Tableros', ciudad: 'Yumbo', inicio: AN + '-01-01', fin: AN + '-12-31', trabajador: 'Juan Prueba', cedula: '16234567', anticipos: [], anticipo: 0, cortes: [], gastos: [], ...mas });

console.log('Tabla de retenciones');
const ana = await abrir(ANA, 'Ana Prueba'), ju = await abrir(JU, 'Juan Prueba');
await ju.evaluate(async v => { S.perfil = { trabajador: 'Juan Prueba', cedula: '16234567', lugar: 'Yumbo' }; S.viajes = [v]; S.activo = v.id; await guardar(); tab = 'gastos'; render(); abrirGasto(); }, V('vJ'));
await ju.click('[data-act="ds-crear"]'); t('sin tabla no deja crear el documento', !(await ju.locator('#ds-form').count()) && /tabla de retenciones/.test(await txt(ju, '#toast')));
await ana.evaluate(() => { cerrarSheet(); dsIr('', true); }); t('a Administración le avisa que falta la tabla', /Falta cargar la tabla/.test(await txt(ana)));
await ana.click('#main [data-act="ds-tabla"]'); await foto(ana, '1-tabla');
t('la propuesta dice que hay que revisarla', /propuesta para empezar/.test(await txt(ana)) && await ana.inputValue('[data-dst="uvt"]') === (AN === '2026' ? '52374' : AN === '2027' ? '55673' : ''));
await ana.fill('[data-dst="uvt"]', '52.374'); await ana.click('[data-act="ds-t-mas"][data-l="ica"]'); await ana.click('[data-act="ds-t-guardar"]'); t('no guarda una fila de ICA sin municipio', /sin municipio/.test(await txt(ana)));
await ana.fill('[data-dst="ica.0.m"]', 'yumbo'); await ana.selectOption('[data-dst="ica.0.a"]', 'honorarios'); await ana.fill('[data-dst="ica.0.t"]', '9,66'); await ana.click('[data-act="ds-t-guardar"]');
t('Administración guarda la tabla del año', await espera(ana, () => /Guardada\. La app ya calcula/.test($('#main').innerText)) && await espera(ju, y => !!dsTablaDe(y), hoy), await txt(ana));
const C = await ju.evaluate(y => { const T = dsTablaDe(y), c = (...a) => { const r = dsCalc(T, ...a); return [r.rfv, r.icav, r.total].join(); }; return [c('servicios', 'No', 150000, 'Yumbo'), c('servicios', 'Sí', 150000, 'Yumbo'), c('servicios', 'No', 104999, 'Yumbo'), c('servicios', 'No', 105000, ''), c('honorarios', 'No', 100000, 'YUMBO '), c('honorarios', 'No', 100000, 'Cali'), c('compras', 'No', 500000, 'Yumbo'), c('compras', 'No', 524000, 'Yumbo')]; }, hoy);
t('calcula por actividad, base mínima, declarante e ICA del municipio', JSON.stringify(C) === JSON.stringify(['9000,0,141000', '6000,0,144000', '0,0,104999', '6300,0,98700', '10000,966,89034', '10000,0,90000', '0,0,500000', '18340,0,505660']), JSON.stringify(C));

const P = await ju.evaluate(y => { const T = dsTablaDe(y), c = (...a) => { const r = dsDesdePago(T, ...a); return [r.sub, r.total].join(); }; let mal = 0; for (const a of T.acts) for (const d of ['No', 'Sí']) for (const l of ['Yumbo', 'Cali']) for (let n = 1; n < 1200000; n += 1009) if (dsDesdePago(T, a.id, d, n, l).total !== n) mal++; return [mal, c('servicios', 'No', 141000, 'Yumbo'), c('servicios', 'Sí', 144000, 'Yumbo'), c('honorarios', 'No', 89034, 'Yumbo'), c('servicios', 'No', 60000, 'Yumbo'), c('servicios', 'No', 100000, 'Yumbo'), c('compras', 'No', 505660, 'Yumbo')]; }, hoy);
t('de lo pagado devuelve el subtotal exacto, con cualquier valor', JSON.stringify(P) === JSON.stringify([0, '150000,141000', '150000,144000', '100000,89034', '60000,60000', '100000,100000', '505660,505660']), JSON.stringify(P));

console.log('El trabajador lo llena');
await ju.evaluate(() => $('.ds-crear').scrollIntoView({ block: 'center' })); await foto(ju, '2-boton-en-registrar-gasto', '.ds-crear');
await ju.click('[data-act="ds-crear"]');
t('a su nombre se llena con su perfil', await ju.inputValue('#ds-nombre') === 'Juan Prueba' && await ju.inputValue('#ds-doc') === '16234567' && await ju.inputValue('#ds-ciudad') === 'Yumbo');
await ju.click('#ds-enviar'); t('pide lo que falta', /dirección/.test(await txt(ju, '#toast')) && !(await ju.evaluate(() => Object.keys(DS.docs).length)));
await ju.fill('#ds-dir', 'Calle 5 # 10-20'); await ju.fill('#ds-tel', '3000000000'); await ju.fill('#ds-concepto', 'Descargue de tableros'); await ju.selectOption('#ds-act', 'servicios'); await ju.click('[data-k="decl"][data-v="No"]'); await ju.fill('#ds-pago', '141000');
await ju.waitForTimeout(80); t('de lo pagado saca el subtotal y la retención', /Subtotal\s*\$ 150\.000/.test(await txt(ju, '#ds-res')) && /Retención en la fuente 6 %\s*- \$ 9\.000/.test(await txt(ju, '#ds-res')) && /Total pagado\s*\$ 141\.000/.test(await txt(ju, '#ds-res')), await txt(ju, '#ds-res'));
await ju.click('#ds-enviar'); t('sin firma no se envía', /Falta la firma/.test(await txt(ju, '#toast')));
await firmar(ju); if (OUT) { await ju.evaluate(() => { $('#ds-form').scrollTop = 0; }); await foto(ju, '3-formulario'); await foto(ju, '4-calculo-y-firma', '#ds-enviar'); }
await ju.click('#ds-enviar');
t('el gasto queda por lo que se paga, con el documento', await espera(ju, () => S.viajes[0].gastos.length === 1 && !DS.f && !editando) && await ju.evaluate(async () => { const g = S.viajes[0].gastos[0]; return g.valor === 141000 && !!g.ds && /^DS en trámite [A-Z]{4}$/.test(g.factura) && g.nit === '16234567' && estado(g) === 'PENDIENTE' && !('_ds' in g) && /^data:image\/jpeg/.test(await DB.get('foto:' + g.id)); }), JSON.stringify(await ju.evaluate(() => S.viajes[0].gastos)));
await ju.evaluate(() => { tab = 'gastos'; render(); abrirGasto(S.viajes[0].gastos[0].id); }); t('en el gasto no se cambia el valor', await ju.isDisabled('#g-valor') && await ju.isEnabled('#g-obs') && /POR APROBAR/i.test(await txt(ju, '.ds-g'))); await foto(ju, '5-gasto-con-documento');
await ju.fill('#g-obs', 'nota'); await ju.click('#g-form button[type="submit"]'); await ju.waitForTimeout(400); t('y al guardar otra cosa el documento sigue igual', await ju.evaluate(() => { const g = S.viajes[0].gastos[0]; return g.obs === 'nota' && g.valor === 141000 && !!g.ds; }));

console.log('Otra persona');
await ju.evaluate(() => { tab = 'gastos'; render(); abrirGasto(); }); await ju.click('[data-act="ds-crear"]'); t('la segunda vez ya trae dirección y teléfono', await ju.inputValue('#ds-dir') === 'Calle 5 # 10-20' && await ju.inputValue('#ds-tel') === '3000000000');
const llenar = async (p, d) => { for (const k of ['doc', 'nombre', 'dir', 'tel', 'ciudad', 'concepto', 'pago']) if (d[k]) await p.fill('#ds-' + k, d[k]); await p.selectOption('#ds-act', d.act); if (d.decl) await p.click(`#ds-form [data-k="decl"][data-v="${d.decl}"]`); await firmar(p); await p.click('#ds-enviar'); };
await ju.click('[data-k="propio"][data-v=""]'); t('los datos quedan en blanco', await ju.inputValue('#ds-nombre') === '');
await llenar(ju, { doc: '31456789', nombre: 'Marta Díaz', dir: 'Cra 3 # 4-5', tel: '3111111111', ciudad: 'Yumbo', concepto: 'Lavado de uniformes', act: 'servicios', decl: 'No', pago: '60000' }); await espera(ju, () => S.viajes[0].gastos.length === 2 && !DS.f && !editando);
await ju.evaluate(() => { tab = 'gastos'; render(); abrirGasto(); }); await ju.click('[data-act="ds-crear"]'); await ju.click('[data-k="propio"][data-v=""]'); await ju.fill('#ds-doc', '31456789');
t('la próxima vez se llena sola con la cédula', await ju.inputValue('#ds-nombre') === 'Marta Díaz' && await ju.inputValue('#ds-dir') === 'Cra 3 # 4-5'); await ju.click('#ds-form .x'); t('se puede volver al gasto', await ju.locator('#g-form').count() === 1); await ju.evaluate(() => cerrarSheet());

console.log('Administración revisa');
await espera(ana, () => Object.keys(DS.docs).length === 2); await ana.evaluate(() => dsIr('', true)); t('el tablero los muestra con sus conteos', /Por aprobar\s*2/i.test(await txt(ana)) && /Marta Díaz/.test(await txt(ana)) && /OS 3201/.test(await txt(ana)), await txt(ana));
const id = n => ana.evaluate(n => Object.values(DS.docs).find(x => x.nombre === n)._id, n), ID = await id('Juan Prueba'), ID2 = await id('Marta Díaz');
await ana.click(`[data-act="ds-ver"][data-id="${ID}"]`); t('Aprobar está apagado sin la lista de chequeo', await ana.isDisabled('#ds-aprobar')); await foto(ana, '6-revisar');
for (const c of await ana.locator('[data-dschk]').all()) await c.check(); t('con todo marcado se activa', await ana.isEnabled('#ds-aprobar')); await foto(ana, '7-lista-de-chequeo', '#ds-aprobar');
await ana.click('[data-act="ds-modo"][data-v="corr"]'); await ana.fill('#ds-c-sub', '200000'); await ana.waitForTimeout(80); t('al corregir el subtotal calcula lo pagado', await ana.inputValue('#ds-c-pago') === '188.000' && /\$ 188\.000/.test(await txt(ana, '#ds-c-res')), await txt(ana, '#ds-c-res'));
await ana.fill('#ds-c-pago', '141000'); await ana.selectOption('#ds-c-act', 'honorarios'); await ana.waitForTimeout(80); t('al cambiar la actividad lo pagado no cambia y el subtotal sí', await ana.inputValue('#ds-c-pago') === '141.000' && await ana.evaluate(() => { const c = dsCorrCalc(dsDe(DS.abierta)); return c.total === 141000 && c.sub > 156000 && $('#ds-c-sub').value === c.sub.toLocaleString('es-CO'); }), await txt(ana, '#ds-c-res'));
await ana.selectOption('#ds-c-act', 'servicios'); await ana.fill('#ds-c-sub', '200000'); await ana.waitForTimeout(80);
await ana.click('[data-act="ds-corregir"]'); t('el motivo es obligatorio', /motivo/.test(await txt(ana, '#toast'))); await ana.fill('#ds-c-mot', 'El acuerdo fue por 200.000'); await foto(ana, '8-corregir-subtotal', '#ds-c-mot'); await ana.click('[data-act="ds-corregir"]');
t('vuelve al trabajador para firmar', await espera(ju, i => DS.docs[i].estado === 'firmar', ID) && await ju.evaluate(i => DS.docs[i].corr.antes.sub === 150000 && DS.docs[i].corr.por.startsWith('administracion'), ID));
await ju.evaluate(i => dsIr(i, false), ID); await foto(ju, '9-firmar-otra-vez'); await ju.click('[data-act="ds-firmar"]'); await firmar(ju); await ju.click('#ds-enviar');
t('al firmar, el gasto toma el valor nuevo', await espera(ju, i => { const g = S.viajes[0].gastos.find(x => x.ds === i); return g.valor === 188000 && DS.docs[i].estado === 'pendiente'; }, ID));
await espera(ana, i => DS.docs[i].estado === 'pendiente', ID); await ana.waitForSelector('[data-dschk]'); for (const c of await ana.locator('[data-dschk]').all()) await c.check(); await ana.click('#ds-aprobar'); t('aprobado, falta DSN', await espera(ana, i => DS.docs[i].estado === 'aprobado' && $('#ds-num') && !DS.ocup, ID));
await ana.fill('#ds-num', '1001'); await ana.click('[data-act="ds-contab"]'); t('no recibe un número fuera del rango', /rango autorizado/.test(await txt(ana, '#toast')));
await ana.fill('#ds-num', '501'); await ana.click('[data-act="ds-contab"]'); t('queda Contabilizado', await espera(ana, () => /CONTABILIZADO/i.test($('#main .chip').innerText)));
t('y el gasto pasa a soportado con su DSN', await espera(ju, i => { const g = S.viajes[0].gastos.find(x => x.ds === i); return g.factura === 'DSN-501' && estado(g) === 'LEGALIZADO'; }, ID)); await foto(ana, '10-contabilizado');
await ana.click('[data-act="ds-pdf"]'); await ana.waitForSelector('.pdfv-pag', { timeout: 20000 }).catch(() => {}); t('el PDF se ve en la app', await ana.locator('.pdfv-pag').count() === 1); await foto(ana, '11-documento');
if (OUT) fs.writeFileSync(OUT + '/documento-soporte.pdf', Buffer.from(await ana.evaluate(async () => Array.from(PDFV.bytes)))); await ana.evaluate(() => cerrarSheet());
await ana.evaluate(i => dsIr(i, true), ID2); for (const c of await ana.locator('[data-dschk]').all()) await c.check(); await ana.click('#ds-aprobar'); await espera(ana, () => $('#ds-num') && !DS.ocup);
t('propone el número que sigue', await ana.getAttribute('#ds-num', 'placeholder') === 'Ej. 502'); await ana.fill('#ds-num', '501'); await ana.click('[data-act="ds-contab"]'); t('no repite un DSN', /ya lo tiene el documento de Juan Prueba/.test(await txt(ana, '#toast')));

console.log('Una legalización que ya se envió');
const xl = await ju.evaluate(async i => { const v = S.viajes[0], { blob } = await exportarExcel(true, vistaAbierta(v)); window._sop = datosFicha({ ctx: { viajeId: v.id, tipo: 'xlsx' } }).sinSop; v.revision = { estado: 'enviado', fecha: new Date().toISOString() }; await guardar(); return Array.from(new Uint8Array(await blob.arrayBuffer())); }, ID2);
t('sale en la lista de los que no tienen soporte', await ju.evaluate(i => _sop.length === 1 && _sop[0].ds === i, ID2));
await ana.fill('#ds-num', '502'); await ana.click('[data-act="ds-contab"]'); t('al contabilizarlo cuenta como soportado aunque el gasto esté bloqueado', await espera(ju, i => { const g = S.viajes[0].gastos.find(x => x.ds === i); return dsDe(i).num === 502 && /en trámite/.test(g.factura) && estado(g) === 'LEGALIZADO' && gFact(g) === 'DSN-502'; }, ID2));
await espera(ana, i => dsDe(i).num === 502, ID2);
const X = await ana.evaluate(async a => { await cargarScript('vendor/jszip.min.js', 'JSZip'); const z = await JSZip.loadAsync(new Uint8Array(a)), hizo = await sopCorregir(z), L = await lectorExcel(z), R = L(await z.file('xl/worksheets/sheet1.xml').async('string')); let resto = 0; for (const n of Object.keys(z.files)) if (/worksheets\/.*xml$/.test(n) && /en trámite/.test(await z.file(n).async('string'))) resto++; return { hizo, otra: await sopCorregir(z), resto, f: [14, 15].map(r => ['I', 'J', 'K'].map(c => R.val(c + r)).join('/')).sort(), tot: ['J10', 'L10'].map(c => Number(R.val(c))) }; }, xl);
t('su Excel de Drive queda con el DSN y los totales', X.hizo && !X.otra && !X.resto && JSON.stringify(X.f) === '["DSN-501/Sí/LEGALIZADO","DSN-502/Sí/LEGALIZADO"]' && X.tot.join() === '248000,0', JSON.stringify(X));
t('y quien revisa la legalización lo ve', /DSN-502/.test(await ana.evaluate(i => vFichaSinSop({ id: 'x', d: { sinSop: [{ prov: 'Marta', valor: 60000, num: 0, foto: 1, ds: i }] }, p: { estado: 'pendiente' } }), ID2)));
await ju.evaluate(async () => { S.viajes[0].revision = null; await guardar(); abrirGasto(S.viajes[0].gastos[0].id); }); await ju.click('[data-act="g-del"]'); await ju.click('[data-act="g-del-ok"]'); t('un gasto contabilizado no se elimina', await ju.evaluate(() => S.viajes[0].gastos.length === 2)); await ju.evaluate(() => cerrarSheet());

console.log('Devolver, borrar y Excel');
await ju.evaluate(() => { tab = 'gastos'; render(); abrirGasto(); }); await ju.click('[data-act="ds-crear"]'); await ju.click('[data-k="propio"][data-v=""]'); await llenar(ju, { doc: '94555666', nombre: 'Luis Gómez', dir: 'Cra 9 # 1-2', tel: '3222222222', ciudad: 'Cali', concepto: 'Transporte de equipos', act: 'carga', decl: 'No', pago: '108900' });
await espera(ana, () => Object.keys(DS.docs).length === 3); const ID3 = await id('Luis Gómez'); await ana.evaluate(i => dsIr(i, true), ID3); await ana.click('[data-act="ds-modo"][data-v="dev"]'); await ana.fill('#ds-nota', 'La cédula no coincide'); await ana.click('[data-act="ds-devolver"]');
t('al devolver le llega el motivo', await espera(ju, i => DS.docs[i].estado === 'devuelto' && DS.docs[i].nota === 'La cédula no coincide', ID3)); await ju.evaluate(i => dsIr(i, false), ID3); await ju.click('[data-act="ds-editar"]'); await ju.fill('#ds-doc', '94555667'); await firmar(ju); await ju.click('#ds-enviar');
t('lo corrige y vuelve a quedar por aprobar', await espera(ana, i => DS.docs[i].estado === 'pendiente' && DS.docs[i].doc === '94555667', ID3) && await espera(ju, i => S.viajes[0].gastos.find(g => g.ds === i).nit === '94555667', ID3));
await ana.evaluate(() => dsIr('', true)); await foto(ana, '12-tablero'); await ana.fill('#ds-q', 'dsn 502'); t('busca por DSN', await ana.locator('[data-act="ds-ver"]').count() === 1 && /Marta/.test(await txt(ana, '#ds-lista'))); await ana.fill('#ds-q', 'os 3201'); t('y por OS', await ana.locator('[data-act="ds-ver"]').count() === 3); await ana.fill('#ds-q', '');
await ana.evaluate(() => { window._xl = null; entregarArchivo = async (b, n) => { window._xl = [n, Array.from(new Uint8Array(await b.arrayBuffer()))]; }; }); await ana.click('[data-act="ds-excel"]'); await espera(ana, () => window._xl);
t('descarga el Excel', await ana.evaluate(() => { const w = XLSX.read(new Uint8Array(_xl[1]), { type: 'array' }), a = XLSX.utils.sheet_to_json(w.Sheets['Documentos soporte']); return a.length === 3 && a.some(x => x.DSN === 'DSN-501' && x.Total === 188000 && x.Estado === 'Contabilizado'); }));
await ju.evaluate(() => dsIr('', false)); t('el trabajador ve los suyos', await ju.locator('[data-act="ds-ver"]').count() === 3); await foto(ju, '13-tablero-del-trabajador');
await ju.evaluate(i => { tab = 'gastos'; render(); abrirGasto(S.viajes[0].gastos.find(g => g.ds === i).id); }, ID3); await ju.click('[data-act="g-del"]'); await ju.click('[data-act="g-del-ok"]'); t('al borrar el gasto se anula el documento', await espera(ana, i => DS.docs[i].estado === 'anulado', ID3));

console.log('Lectura de la tabla con IA');
const L = await ana.evaluate(async y => { IA.key = 'x'; IA.propia = true; const f0 = window.fetch; window.fetch = async (u, o) => /generativelanguage/.test(String(u && u.url || u)) ? new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ anio: Number(y) + 1, uvt: 55673, actividades: [{ id: 'servicios', nombre: 'Servicios', base_uvt: 2, no_declara: 6, declara: 4 }, { id: '', nombre: 'Vigilancia y aseo', base_uvt: 2, no_declara: 2, declara: 2 }] }) }] } }] }), { status: 200 }) : f0(u, o);
  dsTabAbrir(String(Number(y) + 1)); const antes = DS.tab.acts.length; await dsLeerPDF(new File([new Uint8Array([37, 80, 68, 70])], 't.pdf', { type: 'application/pdf' })); window.fetch = f0; return { antes, msg: DS.tab.msg, uvt: DS.tab.uvt, n: DS.tab.acts.map(a => a.id + a.no), srv: dsAnios() }; }, AN);
t('lee el PDF, llena los valores y no guarda sola', L.antes === 8 && L.uvt === 55673 && L.n.join() === 'servicios6,vigilanciayaseo2' && /Compare cada valor/.test(L.msg) && L.srv.join() === AN, JSON.stringify(L));

console.log('Colaborador en el viaje de otro');
const lu = await abrir(LU, 'Lucía Prueba');
await libre(async d => { await setDoc(doc(d, 'colab', JU + '__vC'), { email: JU, nombre: 'Juan Prueba', vid: 'vC', cliente: 'Lafrancol', servicio: 'X', cot: '1-1', os: '3300', ciudad: 'Yumbo', inicio: AN + '-01-01', fin: AN + '-12-31', colab: [LU], agregado: {}, estado: 'abierto', separados: [], resumen: [], mod: 1 }); });
await espera(lu, k => !!CO.lista[k], JU + '__vC'); await lu.evaluate(k => { S.perfil = { trabajador: 'Lucía Prueba', cedula: '29111222', lugar: 'Yumbo' }; colabPreparar(k); abrirGasto(); }, JU + '__vC'); await lu.click('[data-act="ds-crear"]');
await llenar(lu, { dir: 'Calle 1', tel: '3333333333', concepto: 'Aseo del sitio', act: 'servicios', decl: 'No', pago: '188000' });
t('queda en el viaje del responsable', await espera(lu, k => Object.values(CO.mias[k] || {}).some(a => /DS en trámite/.test(a.j) && JSON.parse(a.j).valor === 188000), JU + '__vC')); const ID4 = await lu.evaluate(() => Object.keys(DS.docs)[0]);
t('y el responsable ve ese documento', await espera(ju, i => !!DS.docs[i] && DS.docs[i].quien === 'Lucía Prueba', ID4), await ju.evaluate(i => JSON.stringify([i, Object.keys(DS.docs), DS.error]), ID4));

console.log('Reglas'); usarEnv(env);
const db = e => env.authenticatedContext('u-' + e, { email: e, email_verified: true }).firestore(), D1 = db(JU), DA = db(ANA), DP = db(ADM), DL = db(LU), ref = (d, i) => doc(d, 'docsoporte', i), F = 'data:image/png;base64,' + 'A'.repeat(200);
const base = (e, m = {}) => ({ email: e, dueno: e, estado: 'pendiente', num: 0, sub: 100000, rfv: 0, icav: 0, total: 100000, firma: F, enviadoSrv: serverTimestamp(), nombre: 'X', ...m }), ap = { estado: 'aprobado', nota: '', chk: ['a', 'b', 'c', 'd'], decididoPor: ANA };
const si = async (n, p) => t(n, await assertSucceeds(p).then(() => true).catch(e => { console.log(e.message); return false; })), no = async (n, p) => t(n, await assertFails(p).then(() => true).catch(() => false));
await si('la persona crea el suyo', setDocH(ref(D1, JU + '__r1'), base(JU))); await no('no a nombre de otro', setDocH(ref(D1, LU + '__r2'), base(LU))); await no('no ya aprobado', setDocH(ref(D1, JU + '__r3'), base(JU, { estado: 'aprobado' }))); await no('ni con un total que no cuadra', setDocH(ref(D1, JU + '__r3'), base(JU, { total: 150000 }))); await no('ni sin firma', setDocH(ref(D1, JU + '__r3'), base(JU, { firma: '' })));
await no('otro trabajador no lo lee', getDoc(ref(DL, JU + '__r1'))); await no('ni lee la lista completa', getDocs(collection(DL, 'docsoporte'))); await si('pero sí los suyos', getDocs(query(collection(DL, 'docsoporte'), where('email', '==', LU))));
await no('la persona no se aprueba', setDocH(ref(D1, JU + '__r1'), { ...ap, decididoPor: JU }, { merge: true })); await no('ni otro trabajador', setDocH(ref(DL, JU + '__r1'), { ...ap, decididoPor: LU }, { merge: true })); await no('sin la lista completa no se aprueba', setDocH(ref(DA, JU + '__r1'), { ...ap, chk: ['a'] }, { merge: true })); await no('al aprobar no se cambia el valor', setDocH(ref(DA, JU + '__r1'), { ...ap, sub: 5, total: 5 }, { merge: true }));
await si('Administración aprueba', setDocH(ref(DA, JU + '__r1'), ap, { merge: true })); await no('la persona ya no cambia el valor', setDocH(ref(D1, JU + '__r1'), base(JU, { sub: 9, total: 9 }), { merge: true }));
const cont = (d, e, i, n, m = {}) => { const w = writeBatchH(d); w.set(ref(d, i), { estado: 'contabilizado', num: n, contPor: e, ...m }, { merge: true }); w.set(doc(d, 'dsn', String(n)), { doc: i, por: e }); return w.commit(); };
await no('no se contabiliza sin apartar el número', setDocH(ref(DA, JU + '__r1'), { estado: 'contabilizado', num: 700, contPor: ANA }, { merge: true })); await no('ni con un número usado', cont(DA, ANA, JU + '__r1', 501)); await no('la persona no pone el DSN', cont(D1, JU, JU + '__r1', 700)); await si('Administración sí', cont(DA, ANA, JU + '__r1', 700));
{ const w = writeBatchH(DA); w.set(ref(DA, JU + '__r1'), { num: 701, contPor: ANA }, { merge: true }); w.set(doc(DA, 'dsn/701'), { doc: JU + '__r1', por: ANA }); w.delete(doc(DA, 'dsn/700')); await si('puede corregir el número', w.commit()); } await no('un contabilizado no se anula', setDocH(ref(D1, JU + '__r1'), { estado: 'anulado' }, { merge: true }));
await setDocH(ref(DA, ANA + '__a1'), base(ANA)); await no('Administración no aprueba el suyo', setDocH(ref(DA, ANA + '__a1'), ap, { merge: true })); await si('lo aprueba el administrador', setDocH(ref(DP, ANA + '__a1'), { ...ap, decididoPor: ADM }, { merge: true }));
const tb = e => ({ anios: { 2099: { uvt: 1, acts: [] } }, por: e }); await no('un trabajador no cambia la tabla', setDocH(doc(D1, 'config/retenciones'), tb(JU), { merge: true })); await si('Administración sí', setDocH(doc(DA, 'config/retenciones'), tb(ANA), { merge: true })); await si('y el administrador también', setDocH(doc(DP, 'config/retenciones'), tb(ADM), { merge: true })); await si('todos la leen', getDoc(doc(D1, 'config/retenciones')));
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
