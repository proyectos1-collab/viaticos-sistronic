// 2.00 (pedido de Andres): al proyecto se le carga el subtotal del documento soporte; a la persona se le reconoce lo que pagó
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
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8786);
const b = await chromium.launch(), errs = [];
async function abrir(correo, nombre) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block', deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ nombre: n, email: e })); }, [correo, nombre]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(correo + ': ' + e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('http://localhost:8786/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && DS.listo && DS.tablaLista, null, { timeout: 40000 }).catch(e => errs.push(correo + ' no abrió: ' + e.message)); await p.waitForTimeout(600); return p;
}
const foto = async (p, n, sel) => { if (!OUT) return; await p.waitForTimeout(3200); if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${n}.png` }); };
const txt = (p, s = '#main') => p.evaluate(s => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\u00a0/g, ' '), s);
const firmar = async p => { await p.evaluate(() => $('#ds-canvas').scrollIntoView({ block: 'center' })); const c = await p.locator('#ds-canvas').boundingBox(); await p.mouse.move(c.x + 50, c.y + 100); await p.mouse.down(); for (let i = 0; i < 40; i++) await p.mouse.move(c.x + 50 + i * 5, c.y + 90 + Math.sin(i / 3) * 34); await p.mouse.up(); };
const espera = (p, f, a) => p.waitForFunction(f, a, { timeout: 12000 }).then(() => true).catch(() => false);
const V = (id, mas = {}) => ({ id, cliente: 'Lafrancol', cot: '817-2', os: '3201', servicio: 'Tableros', ciudad: 'Yumbo', inicio: AN + '-01-01', fin: AN + '-12-31', trabajador: 'Juan Prueba', cedula: '16234567', anticipos: [], anticipo: 0, cortes: [], gastos: [], ...mas });


const G = (id, d, valor, desc, m = {}) => ({ id, fecha: AN + '-01-' + d, concepto: 'Transporte', sub: 'Taxi', valor, desc, proveedor: 'X', factura: '', soporte: 'No', pagadoPor: 'Empleado', ...m });
const DSG = (id, d, valor, desc, doc, m = {}) => G(id, d, valor, desc, { ds: doc, factura: 'DSN-529', nit: '16234567', proveedor: 'Juan Prueba', soporte: 'Sí', foto: true, ...m });
const DOC = (id, gs, sub, mas = {}) => ({ email: JU, dueno: JU, k: '', quien: 'Juan Prueba', nombre: 'Juan Prueba', doc: '16234567', dv: '1', dir: 'Calle 5', tel: '300', ciudad: 'Yumbo', concepto: 'Prueba', act: 'servicios', actNom: 'Servicios generales', decl: 'No', anio: AN, fecha: AN + '-01-06', sub, rf: 6, rfv: sub - gs.reduce((a, x) => a + x[1], 0), icat: 0, icav: 0, total: gs.reduce((a, x) => a + x[1], 0), firma: '', estado: 'contabilizado', num: 529, pref: 'DSN', cod: 'ABCD', gid: gs[0][0], gs: gs.map(([i, v]) => ({ id: i, v, f: AN + '-01-05', d: 'Taxi' })), viaje: 'vJ', viajeTxt: 'V', os: '3261', cot: '', enviado: AN + '-01-06T00:00:00.000Z', creado: AN + '-01-06T00:00:00.000Z', ...mas });
const D1 = JU + '__d1', D2 = JU + '__d2';
await libre(async d => { await setDoc(doc(d, 'docsoporte', D1), DOC('d1', [['g1', 180000], ['g2', 52000]], 246809)); await setDoc(doc(d, 'docsoporte', D2), DOC('d2', [['h1', 141000]], 150000, { num: 530, viaje: 'vE', os: '3300' })); });
// Los gastos están como los dejó la 1.99: sin el campo nuevo. El segundo viaje ya se envió (bloqueado)
const VS = [
  V('vJ', { os: '3261', anticipos: [{ id: 'a1', fecha: AN + '-01-01', valor: 500000, destino: 'empleado', nota: '' }], anticipo: 500000, gastos: [DSG('g1', '05', 180000, 'Taxi uno', D1), DSG('g2', '05', 52000, 'Taxi dos', D1), G('g3', '04', 74000, 'Almuerzo', { concepto: 'Alimentación', sub: 'Almuerzo', factura: '7999', soporte: 'Sí' })] }),
  V('vE', { os: '3300', revision: { estado: 'enviado', fecha: AN + '-01-10T00:00:00.000Z' }, gastos: [DSG('h1', '06', 141000, 'Cargue', D2, { factura: 'DSN-530' })] })];
const rec = (k, d, viaje, mod = Date.now()) => ({ k, t: k[0], mod, viaje, corte: '', j: JSON.stringify({ mod, d, f: {} }) });
await libre(async d => { await setDoc(doc(d, 'usuarios', JU), { email: JU, nombre: 'Juan Prueba', viajes: [] });
  for (const { gastos, ...v } of VS) { await setDoc(doc(d, 'datos', JU, 'recs', encodeURIComponent('v:' + v.id)), rec('v:' + v.id, v, v.id)); for (const g of gastos) await setDoc(doc(d, 'datos', JU, 'recs', encodeURIComponent('g:' + g.id)), rec('g:' + g.id, { ...g, _viaje: v.id }, v.id)); } });
const ju = await abrir(JU, 'Juan Prueba'), ana = await abrir(ANA, 'Ana Prueba');
await espera(ju, () => fsDatosListos()); await ju.evaluate(async vs => { S.viajes = vs; S.perfil = { trabajador: 'Juan Prueba', cedula: '16234567', lugar: 'Yumbo' }; S.activo = 'vJ'; await guardar(); tab = 'gastos'; render(); }, VS);

console.log('Quien registró');
t('el costo toma el subtotal en cada gasto y suma exacto', await ju.evaluate(() => { const l = S.viajes[0].gastos; return retTotal(l) === 14809 && costoG(l[0]) + costoG(l[1]) === 246809 && costoG(l[2]) === 74000; }));
t('lo pagado, el saldo y el FO-AD-03 no cambian', await ju.evaluate(() => { const v = S.viajes[0], I = indicadores(v), L = legalizacion(v); return I.gastado === 306000 && I.saldo === 194000 && L.total === 306000 && L.diferencia === 194000 && v.gastos[0].valor === 180000; }));
await ju.evaluate(() => dsAplicarYa()); t('los gastos de antes quedan con la retención guardada, sin tocar la foto', await espera(ju, () => S.viajes[0].gastos[0].dsR + S.viajes[0].gastos[1].dsR === 14809 && !(S.viajes[0].gastos[0].fotoV > 1)));
t('el enviado no se toca pero su costo también es el subtotal', await ju.evaluate(() => { const g = S.viajes[1].gastos[0]; return !('dsR' in g) && costoG(g) === 150000 && costoDe(S.viajes[1]).total === 150000; }));
let x = await txt(ju); t('Gastos: costo por gasto y del proyecto', x.includes('Costo del proyecto: $ 191.490') && x.includes('Costo del proyecto: $ 55.319'), x); t('y el total del proyecto', x.includes('$ 320.809') && x.includes('$ 14.809') && /costo total del proyecto/i.test(x) && !/De los colaboradores/i.test(x), x); await foto(ju, '1-gastos', '.g-colab');
await ju.evaluate(() => { tab = 'inicio'; render(); }); x = await txt(ju); t('Inicio: saldo por lo pagado y costo aparte', x.includes('$ 194.000') && x.includes('$ 306.000') && x.includes('$ 320.809'), x); await foto(ju, '2-inicio', '.sal-lista');
await ju.evaluate(() => { tab = 'resumen'; render(); }); t('Resumen', (await txt(ju)).includes('$ 320.809')); await ju.evaluate(() => { tab = 'legal'; render(); }); t('Legalizar', (await txt(ju)).includes('$ 320.809'));
t('la ficha que recibe Administración lleva el costo', await ju.evaluate(() => { const d = datosFicha({ ctx: { viajeId: 'vJ' } }); return d.costo.total === 320809 && d.total === 306000 && d.saldo === 194000; }));
t('el Excel lleva el costo y conserva lo pagado', await ju.evaluate(async () => { const { blob } = await exportarExcel(true, viaje()), z = await JSZip.loadAsync(await blob.arrayBuffer()), L = await lectorExcel(z), a = L(await z.file('xl/worksheets/sheet1.xml').async('string')), r = L(await z.file('xl/worksheets/sheet2.xml').async('string')), f = L(await z.file('xl/worksheets/sheet4.xml').async('string'));
  const tot = r.filas.find(k => /^B\d+$/.test(k) && r.val(k) === 'TOTAL' && +k.slice(1) > 36); return [String(a.val('G15')), String(a.val('M15')), tot && String(r.val('C' + tot.slice(1))), String(a.val('F10')), String(f.val('B19')).slice(0, 60)].join('|'); }).then(s => { console.log('   ', s); return /180000|52000/.test(s) && /Costo del proyecto/.test(s) && /\|320809\|194000\|/.test(s); }).catch(e => { console.log(e.message); return false; }));

console.log('Con un colaborador que legaliza aparte');
t('la tabla suma el costo de cada uno', await ju.evaluate(() => { const v = S.viajes[0], p = v.partes; v.partes = [{ e: 'lucia@sistronic.com.co', nombre: 'Lucía', n: 2, emp: 131662, sis: 0, estado: 'abierto', cons: '' }]; const c = costoDe(v), h = vCosto(c, 'x'), g = vGastosColab(v); v.partes = p; return c.total === 452471 && c.filas[0].emp === 320809 && /Incluye/.test(h) && /De los colaboradores/.test(g); }));
t('lo que el colaborador publica es su costo, con los campos de las reglas', await ju.evaluate(() => { const t = totalesParte(S.viajes[0].gastos); return t.emp === 320809 && Object.keys(t).join() === 'n,emp,sis'; }));

console.log('Administración');
await ana.evaluate(() => { ponerModoAdmin(true); cursoIniciar(); }); await espera(ana, () => cursoTodos().length === 2 && cursoTodos().every(x => x.v.gastos.length)); await ana.evaluate(() => { ADM.vista = 'os'; OSV.mes = ''; render(); });
x = await txt(ana); t('Gastos por OS: costo total con el subtotal', x.includes('$ 470.809') && x.includes('$ 447.000') && x.includes('$ 23.809'), x); await foto(ana, '3-os');
await ana.evaluate(() => { OSV.abierta = '3261'; render(); }); x = await txt(ana); t('en el detalle de la OS también', x.includes('$ 320.809') && x.includes('$ 306.000') && x.includes('Costo del proyecto: $ 191.490'), x); await foto(ana, '4-os-detalle');
await ana.evaluate(() => { OSV.abierta = ''; ADM.vista = 'rep'; REP._ini = 1; REP.mes = ''; REP.por = 'proyecto'; render(); }); x = await txt(ana); t('Reportes', x.includes('$ 470.809') && x.includes('$ 447.000'), x); await foto(ana, '5-reportes', '.tbl-wrap');
const XL = await ana.evaluate(async () => { const XLSX = await cargarXLSX(); let b; const o = entregarArchivo; entregarArchivo = async f => { b = f; }; await repExcel(); entregarArchivo = o; const w = XLSX.read(await b.arrayBuffer(), { type: 'array' }); return w.SheetNames.map(n => XLSX.utils.sheet_to_json(w.Sheets[n], { header: 1 })); }).catch(e => { console.log(e.message); return [[], []]; });
t('el Excel trae el costo de cada gasto y el total', XL[0][0]?.[19] === 'Costo del proyecto' && XL[0].slice(1).reduce((a, r) => a + r[19], 0) === 470809 && XL[0].slice(1).reduce((a, r) => a + r[15], 0) === 447000 && XL[1].at(-1).join() === 'Total,4,447000,0,23809,470809', JSON.stringify(XL[1]));
await ana.evaluate(() => { ADM.vista = 'curso'; CURSO.fE = 'todas'; CURSO.abierto = 'juan@sistronic.com.co|vJ'; render(); }); t('En curso, el detalle del proyecto', (await txt(ana)).includes('$ 320.809'), await txt(ana));

console.log('Cambios en el documento');
t('la app de OS recibe el costo', await ju.evaluate(() => { const o = resumenesOS()['3261']; return o.total === 320809 && o.emp === 306000 && o.ret === 14809; }));
t('sin retención el costo es lo pagado', await ju.evaluate(() => dsRetDe({ id: 'z' }, { sub: 5, total: 5, estado: 'pendiente' }) === 0 && dsRetG({ valor: 9, dsR: 5 }) === 0 && dsRetG({ id: 'q', ds: 'no-esta', valor: 9, dsR: 5 }) === 5));
await libre(d => setDoc(doc(d, 'docsoporte', D1), { estado: 'anulado' }, { merge: true })); t('al anularlo, el costo vuelve a lo pagado', await espera(ju, () => { const g = S.viajes[0].gastos[0]; return !g.ds && !('dsR' in g) && costoG(g) === 180000 && costoDe(S.viajes[0]) === null; }));

t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
