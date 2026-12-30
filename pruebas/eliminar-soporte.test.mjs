// 2.01 (pedido de Andres): el administrador principal elimina documentos soporte, desde el documento y desde Limpiar historial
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
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8787);
const b = await chromium.launch(), errs = [];
async function abrir(correo, nombre) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block', deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true }); await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); localStorage.setItem('g:perfil', JSON.stringify({ nombre: n, email: e })); }, [correo, nombre]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(correo + ': ' + e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('http://localhost:8787/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && DS.listo && DS.tablaLista, null, { timeout: 40000 }).catch(e => errs.push(correo + ' no abrió: ' + e.message)); await p.waitForTimeout(600); return p;
}
const foto = async (p, n, sel) => { if (!OUT) return; await p.waitForTimeout(3200); if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${n}.png` }); };
const txt = (p, s = '#main') => p.evaluate(s => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\u00a0/g, ' '), s);
const firmar = async p => { await p.evaluate(() => $('#ds-canvas').scrollIntoView({ block: 'center' })); const c = await p.locator('#ds-canvas').boundingBox(); await p.mouse.move(c.x + 50, c.y + 100); await p.mouse.down(); for (let i = 0; i < 40; i++) await p.mouse.move(c.x + 50 + i * 5, c.y + 90 + Math.sin(i / 3) * 34); await p.mouse.up(); };
const espera = (p, f, a) => p.waitForFunction(f, a, { timeout: 9000 }).then(() => true).catch(() => false);
const V = (id, mas = {}) => ({ id, cliente: 'Lafrancol', cot: '817-2', os: '3201', servicio: 'Tableros', ciudad: 'Yumbo', inicio: AN + '-01-01', fin: AN + '-12-31', trabajador: 'Juan Prueba', cedula: '16234567', anticipos: [], anticipo: 0, cortes: [], gastos: [], ...mas });

const G = (id, d, valor, desc, m = {}) => ({ id, fecha: AN + '-01-' + d, concepto: 'Transporte', sub: '', valor, desc, proveedor: '', factura: '', soporte: 'No', pagadoPor: 'Empleado', ...m });
const REGLAS = fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), NUEVA = /(match \/dsn\/[\s\S]*?)      allow delete: if esAdmin\(\);\n/;
const ponerReglas = r => fetch('http://127.0.0.1:8085/emulator/v1/projects/viaticos-sistronic-4507d:securityRules', { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'r', content: r }] } }) }).then(r => r.ok);
const ju = await abrir(JU, 'Juan Prueba');
await ju.evaluate(async v => { S.perfil = { trabajador: 'Juan Prueba', cedula: '16234567', lugar: 'Yumbo' };
  const c = lienzo(400, 120), k = c.getContext('2d'); k.lineWidth = 5; k.beginPath(); for (let i = 0; i < 360; i++) k.lineTo(20 + i, 60 + Math.sin(i / 25) * 40); k.stroke(); window._f = S.firma = c.toDataURL('image/png');
  S.viajes = [v]; S.activo = v.id; await guardar(); tab = 'gastos'; render(); }, V('vJ', { gastos: [G('g1', '05', 80000, 'Cargue de tableros', { proveedor: 'Don Luis' }), G('g2', '06', 61000, 'Descargue de tableros'), G('g3', '07', 30000, 'Mototaxi'), G('g4', '08', 50000, 'Con factura', { factura: 'FE-99', soporte: 'Sí' }), G('g5', '09', 0, 'Sin valor')] }));
// Documentos como los guarda la app: uno sin número, dos con número y uno que solo cubre gastos de otro viaje
const FIR = await ju.evaluate(() => _f), D = (id, gs, m = {}) => ({ email: JU, quien: 'Juan Prueba', dueno: JU, k: '', gid: gs[0].id, gs, viaje: 'vJ', cod: 'ABCD', propio: true, nombre: 'Juan Prueba', doc: '16234567', dir: 'Calle 5', tel: '300', ciudad: 'Yumbo', concepto: 'Cargue', act: 'servicios', actNom: 'Servicios generales', decl: false, anio: AN, base: 104748, rf: 6, rfv: 0, icat: '', icam: 0, icav: 0, sub: gs.reduce((s, x) => s + x.v, 0), total: gs.reduce((s, x) => s + x.v, 0), os: '3201', cliente: 'Lafrancol', fecha: AN + '-01-06', firma: FIR, estado: 'pendiente', num: 0, pref: '', nota: '', enviado: new Date().toISOString(), ...m });
const it = (id, v) => ({ id, v, f: AN + '-01-05', d: 'Cargue' }), con = n => ({ estado: 'contabilizado', num: n, pref: 'DSN', contPor: ANA, contNom: 'Ana', contEn: new Date().toISOString() }), I = n => JU + '__' + n;
await libre(async d => { for (const [n, x] of Object.entries({ d1: D('d1', [it('g1', 80000), it('g2', 61000)], con(501)), d2: D('d2', [it('g3', 30000)]), d3: D('d3', [it('g6', 20000)], con(502)), d4: D('d4', [it('h1', 45000)], { ...con(503), viaje: 'vB' }) })) { await setDoc(doc(d, 'docsoporte', I(n)), x); if (x.num) await setDoc(doc(d, 'dsn', String(x.num)), { doc: I(n), por: ANA }); } });
await ju.evaluate(async ([a, b]) => { S.viajes[0].gastos.push(a); S.viajes.push(b); await guardar(); dsAplicar(); }, [G('g6', '10', 20000, 'Lavado'), V('vB', { cliente: 'Otro viaje', cot: '9-9', gastos: [G('h1', '11', 45000, 'Aseo')] })]);
const gs = p => p.evaluate(() => Object.fromEntries(S.viajes.flatMap(v => v.gastos).map(g => [g.id, g]))), hay = async (c, n) => { let r; await libre(async d => { r = (await getDoc(doc(d, c, n))).exists(); }); return r; };
t('los gastos quedan con su documento soporte', await espera(ju, () => { const l = S.viajes.flatMap(v => v.gastos); return ['g1', 'g2', 'g6', 'h1'].every(i => /^DSN-50/.test(l.find(g => g.id === i).factura)) && !!l.find(g => g.id === 'g3').ds; }), JSON.stringify(await gs(ju)).slice(0, 600));

console.log('Quién puede');
const ana = await abrir(ANA, 'Ana Prueba'); await ana.evaluate(i => dsIr(i, true), I('d1')); t('Administración no ve el botón de eliminar', !(await ana.locator('[data-act="hist-uno"]').count()));
await ju.evaluate(i => dsIr(i, false), I('d2')); t('el trabajador tampoco', !(await ju.locator('[data-act="hist-uno"]').count()));
const fdb = (c, e) => env.authenticatedContext(e, { email: e, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore(), par = (e, n, k) => { const d = fdb(0, e), b = writeBatch(d); b.delete(doc(d, 'docsoporte', I(n))); b.delete(doc(d, 'dsn', k)); return b.commit(); };
await assertFails(par(ANA, 'd1', '501')); await assertFails(par(JU, 'd1', '501')); t('las reglas no se lo permiten a nadie más', true);

console.log('Desde el documento, sin las reglas nuevas');
const adm = await abrir(ADM, 'Andres Prueba'); await adm.evaluate(() => { GW.valido = () => true; window._sub = []; GW.subir = async (b, n) => { _sub.push(n); return {}; }; window.guardarCentral = async () => {}; });
const elim = async () => { await adm.waitForSelector('#hist-ok-btn', { timeout: 20000 }); t('pide escribir ELIMINAR', await adm.isDisabled('#hist-ok-btn')); await adm.fill('#hist-mot', 'Registro de prueba'); await adm.fill('#hist-txt', 'ELIMINAR'); await adm.click('#hist-ok-btn'); return espera(adm, () => HIST.hecho || HIST.estado === 'error'); };
await ponerReglas(REGLAS.replace(NUEVA, '$1')); await adm.evaluate(i => dsIr(i, true), I('d1')); await foto(adm, '1-boton', '.hist-zona'); await adm.click('[data-act="hist-uno"]'); await adm.waitForSelector('#hist-ok-btn');
{ const x = await txt(adm, '#hist-conf'); t('explica qué se elimina y qué no', /El número DSN-501 queda libre/.test(x) && /quedan sin soporte/.test(x) && /DIAN/.test(x) && !/gastos? de/.test(x.split('No se')[0].replace(/documento/g, '')), x); } await foto(adm, '2-confirmar', '#hist-conf');
await elim(); t('sin las reglas nuevas avisa y no borra nada', /reglas nuevas \(v201\)/.test(await txt(adm)) && await hay('docsoporte', I('d1')) && await hay('dsn', '501'), await txt(adm)); await adm.click('[data-act="hist-cancelar"]');
await adm.evaluate(i => dsIr(i, true), I('d2')); await adm.click('[data-act="hist-uno"]'); await elim(); t('uno sin número sí se puede eliminar', !(await hay('docsoporte', I('d2'))), await adm.evaluate(() => HIST.msg));

console.log('Con las reglas nuevas');
await ponerReglas(REGLAS); await adm.waitForTimeout(500); await adm.evaluate(i => dsIr(i, true), I('d1')); await adm.click('[data-act="hist-uno"]'); await elim();
t('se elimina con su número', !(await hay('docsoporte', I('d1'))) && !(await hay('dsn', '501')), await adm.evaluate(() => HIST.msg)); t('guarda la copia en Drive antes', await adm.evaluate(() => _sub.some(n => /antes-de-eliminar/.test(n)))); t('vuelve a la lista sin ese documento', await adm.evaluate(i => !DS.abierta && !DS.docs[i], I('d1')) && !/DSN-501/.test(await txt(adm)));
t('a la persona le quedan los gastos sin soporte', await espera(ju, () => ['g1', 'g2', 'g3'].every(i => { const g = S.viajes[0].gastos.find(x => x.id === i); return g && !g.ds && !g.dsR && !g.foto && !g.factura; })), JSON.stringify(await gs(ju)).slice(0, 700));
{ const x = await gs(ju); t('conservan su valor y sus datos', x.g1.valor === 80000 && x.g1.desc === 'Cargue de tableros' && x.g2.valor === 61000 && x.g1.proveedor === 'Don Luis' && x.g1.soporte === 'No', JSON.stringify(x.g1)); t('los otros documentos siguen igual', x.g6.factura === 'DSN-502' && x.h1.factura === 'DSN-503'); }
t('esos gastos se pueden justificar otra vez', await ju.evaluate(() => S.viajes[0].gastos.filter(dsLibre).map(g => g.id).join()) === 'g1,g2,g3');

console.log('Desde Limpiar historial');
await adm.evaluate(() => { ponerModoAdmin(true); ADM.vista = 'config'; tab = 'config'; ponerModoAdmin(false); tab = 'config'; HIST.tipo = 'leg'; render(); }); await adm.waitForSelector('[data-act="hist-tipo"][data-v="ds"]', { state: 'attached' }); await adm.evaluate(() => document.querySelector('[data-act="hist-tipo"][data-v="ds"]').click());
t('salen los documentos soporte', await adm.evaluate(() => histLista().length) === 2); await adm.evaluate(() => { document.querySelector('[data-act="hist-tipo"]').closest('details')?.setAttribute('open', ''); }); await foto(adm, '3-limpiar-historial', '[data-act="hist-tipo"]');
await adm.evaluate(() => { HIST.sel = { [histLista().find(x => /502/.test(x.t)).id]: true }; render(); document.querySelector('[data-act="hist-revisar"]').click(); }); await elim(); t('elimina solo el escogido', !(await hay('docsoporte', I('d3'))) && !(await hay('dsn', '502')) && await hay('dsn', '503'), await adm.evaluate(() => HIST.msg));

console.log('Al eliminar el viaje');
await espera(ju, () => !S.viajes[0].gastos.find(g => g.id === 'g6').ds); 
await libre(async d => { const R = (id, o) => ({ k: id, t: id[0], mod: Date.now(), viaje: 'vB', corte: '', srv: serverTimestamp(), j: JSON.stringify({ mod: Date.now(), d: o, f: {} }) }); const { gastos, ...v } = V('vB', { cliente: 'Otro viaje', cot: '9-9' }); await setDoc(doc(d, 'datos', JU, 'recs', 'v%3AvB'), R('v:vB', v)); await setDoc(doc(d, 'datos', JU, 'recs', 'g%3Ah1'), R('g:h1', { ...G('h1', '11', 45000, 'Aseo'), _viaje: 'vB', ds: I('d4'), factura: 'DSN-503' })); });
t('el plan incluye su documento soporte', await adm.evaluate(async e => { HIST.plan = null; HIST.estado = ''; await histPreparar([{ tipo: 'viaje', e, viajeId: 'vB', titulo: 'Otro viaje' }], true, 'cfg'); return HIST.plan && HIST.plan.ds.size === 1 && HIST.plan.gastos.length === 1; }, JU), await adm.evaluate(() => HIST.msg + JSON.stringify(HIST.plan && { ds: [...HIST.plan.ds], g: HIST.plan.gastos })));
await adm.evaluate(async () => { HIST.txt = 'ELIMINAR'; HIST.mot = 'Registro de prueba'; await histEjecutar(); }); t('se va con el viaje', !(await hay('docsoporte', I('d4'))) && !(await hay('dsn', '503')), await adm.evaluate(() => HIST.msg));
t('sin errores en la página', !errs.length, errs.join(' | '));
console.log(`\n${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
