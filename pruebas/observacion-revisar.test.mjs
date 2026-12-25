// 1.89 (pedido de Andres): al marcar Revisado, Administración puede dejar una observación opcional. Le llega al trabajador (app, aviso y correo)
// y queda en el Excel debajo de las firmas; la nota contable va debajo. Al devolver, el motivo sigue siendo obligatorio.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const ADM = 'proyectos1@sistronic.com.co', APR = 'administracion@sistronic.com.co', LUIS = 'luis@sistronic.com.co';
const OBS = 'El taxi del 12/12 se aceptó sin factura por esta vez; para la próxima pida el recibo.\nRecuerde que las facturas del hotel deben salir a nombre de Sistronic con el NIT 890.321.256, si no, contabilidad no las puede legalizar.';
const FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const enviado = '2026-12-10T15:00:00.000Z';
const leg = vid => ({ email: LUIS, nombre: 'Luis Pérez', driveId: 'dr-' + vid, fichaId: vid + ':viaje', viajeId: vid, clase: 'viaje', estado: 'pendiente', ruta: 'adm', enviado, enviadoMs: 1, envios: 1, nota: '', decididoPor: '', decididoEn: '', firmado: '', aprob: null,
  d: JSON.stringify({ email: LUIS, trabajador: 'Luis Pérez', viajeId: vid, cliente: 'Cliente ' + vid, cot: '5-1', tipoLeg: 'Legalización de viaje', inicio: '2026-12-01', fin: '2026-12-05', ciudad: 'Bogotá', nGastos: 2, nFotos: 2, total: 900000, anticipo: 800000, saldo: -100000, cuentas: 2, anticipos: [{ valor: 800000, destino: 'empleado', fecha: '2026-11-30' }], archivos: [{ id: 'xl-' + vid, nombre: 'Legalización ' + vid + '.xlsx', link: 'https://drive.google.com/x' }] }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR], perfiles: { [LUIS]: 'ing', [APR]: 'adm' }, revLegDe: { adm: APR, ing: APR }, revLegTodos: { adm: [APR], ing: [APR], com: [APR] } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], lectores: [APR], pagadores: [], contadores: [APR], admins: [], bloqueados: [], externos: [] });
  for (const [e, n] of [[LUIS, 'Luis Pérez'], [APR, 'Ana Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
  for (const v of ['v1', 'v2', 'v3']) await setDoc(doc(d, 'legalizaciones', LUIS + '__' + v + ':viaje'), leg(v));
});
const leer = async v => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'legalizaciones/' + LUIS + '__' + v + ':viaje'))).data(); }); return r; };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(), errs = [];
const excel = {}, props = {}, correos = [], PLANT = fs.readFileSync(path.join(RAIZ, 'vendor/plantilla.xlsx'));
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => {
    const q = r.request(), u = q.url(), m = q.method(), id = (u.match(/files\/((?:xl|dr)-v\d)/) || [])[1];
    if (!id) return r.abort();
    if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: H });
    if (m === 'GET' && /alt=media/.test(u) && id.startsWith('xl')) return r.fulfill({ status: 200, headers: H, body: excel[id] || PLANT });
    if (m === 'GET') return r.fulfill({ status: 200, headers: H, json: { appProperties: { enviado }, contentRestrictions: [] } });
    if (/upload/.test(u) && id.startsWith('xl')) excel[id] = q.postDataBuffer();
    else if (!/upload/.test(u) && id.startsWith('dr')) props[id] = JSON.parse(q.postData()).appProperties;
    return r.fulfill({ status: 200, headers: H, json: { id } });
  });
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8782/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(1500); return p;
}
const texto = p => p.evaluate(() => document.querySelector('#main').innerText);
const a = await abrir(APR);
await a.waitForFunction(() => ADM.fichas.length === 3, null, { timeout: 15000 }).catch(() => {});
await a.exposeFunction('anotarCorreo', (para, asunto, html) => correos.push({ para, asunto, html }));
const ver = v => a.evaluate(v => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'leg'; ADM.abierta = 'dr-' + v; ADM.devolviendo = false; render(); }, v);
const espera = async (v, est) => { for (let i = 0; i < 60; i++) { const x = await leer(v); if (x.estado === est && await a.evaluate(() => !ADM.decidiendo)) return x; await a.waitForTimeout(250); } return leer(v); };
await a.evaluate(() => { GW.mail = async (para, asunto, html) => { await anotarCorreo(para, asunto, html); }; });

console.log('Con observación');
await ver('v1');
t('hay un cuadro de observación opcional antes de Revisado', /Observación \(opcional\)/i.test(await texto(a)));
await a.fill('#adm-obs', OBS); await a.evaluate(() => render());
t('si la pantalla se actualiza no se borra lo escrito ni se quita el cursor', await a.inputValue('#adm-obs') === OBS && await a.evaluate(() => document.activeElement.id === 'adm-obs'));
if (OUT) { await a.evaluate(() => document.querySelector('#obs-card').scrollIntoView({ block: 'center' })); await a.screenshot({ path: OUT + '/1-al-revisar.png' }); }
await a.click('[data-act="adm-aprobar"]'); await a.waitForTimeout(400);
t('si le falta la firma, la pide y no pierde la observación', await a.evaluate(() => !!document.querySelector('#adm-firma')) && await a.inputValue('#adm-obs') === OBS);
await a.evaluate(f => { S.firma = f; }, FIRMA); await a.click('[data-act="adm-aprobar"]');
let x = await espera('v1', 'aprobado');
t('las reglas de Firebase la dejan guardar completa, con su consecutivo', x.estado === 'aprobado' && x.nota === OBS && x.cons === 'LG-0001', JSON.stringify([x.estado, x.nota, x.cons]));
t('en Drive va cortada a lo que cabe en la propiedad', props['dr-v1'] && OBS.startsWith(props['dr-v1'].nota) && Buffer.byteLength('nota' + props['dr-v1'].nota) <= 124, JSON.stringify(props));
t('el correo al trabajador la trae', correos.length === 1 && /Observación de quien revisó/.test(correos[0].html) && /pida el recibo\.<br>Recuerde/.test(correos[0].html), JSON.stringify(correos));
await ver('v1'); t('sale en el recorrido, para Contabilidad', /Observación: El taxi del 12\/12/.test(await texto(a)));
const hoja = id => a.evaluate(async b64 => { const Z = await cargarScript('vendor/jszip.min.js', 'JSZip'), z = await Z.loadAsync(b64, { base64: true }), d = new DOMParser().parseFromString(await z.file('xl/worksheets/sheet4.xml').async('string'), 'application/xml'), c = r => (d.querySelector(`c[r="${r}"]`) || {}).textContent; return { mal: !!d.querySelector('parsererror'), f44: c('F44'), b45: c('B45'), b46: c('B46'), b47: c('B47'), ht: Number(d.querySelector('row[r="45"]').getAttribute('ht')), une: !!d.querySelector('mergeCell[ref="B45:I45"]'), area: (await z.file('xl/workbook.xml').async('string')).match(/Print_Area" localSheetId="3">[^<]*/)[0].slice(-5) }; }, excel[id].toString('base64'));
let h = excel['xl-v1'] && await hoja('xl-v1');
t('queda en el Excel debajo de las firmas, completa y dentro de lo que se imprime', h && !h.mal && /^Revisó: /.test(h.f44) && h.b45 === 'Observación de quien revisó: ' + OBS && h.une && h.ht >= 45 && h.area === '$I$45', JSON.stringify(h));
await a.fill('#nc-num', 'NC-77'); await a.fill('#nc-obs', 'Se descontó en nómina'); await a.click('[data-act="nc-guardar"]');
await a.waitForFunction(() => !ADM.ncGuardando && /NC-77/.test(document.querySelector('#main').innerText), null, { timeout: 15000 }).catch(() => {});
h = await hoja('xl-v1');
t('la nota contable queda debajo, sin tapar la observación', h.b45.endsWith(OBS) && /^NOTA CONTABLE: NC-77/.test(h.b46) && /Se descontó en nómina/.test(h.b47) && h.area === '$I$47', JSON.stringify(h));
if (OUT) fs.writeFileSync(OUT + '/v1.xlsx', excel['xl-v1']);

console.log('Sin observación');
await ver('v2'); t('la observación de otra legalización no se pasa a esta', await a.inputValue('#adm-obs') === '');
await a.click('[data-act="adm-aprobar"]'); x = await espera('v2', 'aprobado'); h = await hoja('xl-v2');
t('se revisa igual que antes, sin nada en el Excel ni en el correo', x.estado === 'aprobado' && x.nota === '' && x.cons === 'LG-0002' && !h.b45 && h.area === '$I$44' && correos.length === 2 && !/Observación/.test(correos[1].html), JSON.stringify([x.nota, x.cons, h]));

console.log('Al devolver');
await ver('v3'); await a.click('[data-act="adm-devolver"]'); await a.click('[data-act="adm-devolver-ok"]'); await a.waitForTimeout(600);
t('el motivo sigue siendo obligatorio', (await leer('v3')).estado === 'pendiente');
await a.click('[data-act="adm-cancelar"]'); await a.fill('#adm-obs', 'Falta la factura del hotel'); await a.click('[data-act="adm-devolver"]');
t('lo que ya había escrito pasa al motivo', await a.inputValue('#adm-nota') === 'Falta la factura del hotel');
await a.click('[data-act="adm-devolver-ok"]'); x = await espera('v3', 'devuelto');
t('queda devuelta con el motivo', x.estado === 'devuelto' && x.nota === 'Falta la factura del hotel');

console.log('El trabajador');
const l = await abrir(LUIS);
await l.evaluate(async () => { for (const id of ['v1']) { const v = nuevoViaje({ cliente: 'Cliente ' + id, servicio: 'Mantenimiento', ciudad: 'Bogotá', inicio: '2026-12-01', fin: '2026-12-05', trabajador: 'Luis Pérez' }); v.id = id; v.gastos.push({ id: 'g1', fecha: '2026-12-02', concepto: 'Alojamiento', proveedor: 'Hotel', valor: 900000, pagadoPor: 'Empleado', soporte: 'Sí', foto: false }); v.revision = { estado: 'enviado', nota: '', fecha: '2026-12-10T15:00:00.000Z' }; S.viajes.push(v); S.activo = id; } await guardarYa(); });
const app = nota => l.evaluate(async ([x, nota]) => { await aplicarDecisiones([{ p: { viajeId: x.viajeId, corteId: '', clase: 'viaje', estado: x.estado, nota: nota ?? x.nota, decididoPor: x.decididoPor, decididoEn: x.decididoEn }, ap: { ...x.aprob, rev: 1, cons: x.cons } }]); return viaje().revision.nota; }, [x1, nota]);
const x1 = await leer('v1');
t('la app del trabajador la recibe completa', await app() === OBS);
t('la copia cortada de Drive no la recorta', await app(props['dr-v1'].nota) === OBS);
t('la ve en el estado de revisión y en el formato', await l.evaluate(() => /Observación de quien revisó:/.test(vRevision(viaje())) && /Observación de quien revisó:/.test(foHTML(viaje()).html)));
t('y en el aviso de la campana', await l.evaluate(x => { let r = []; const f = window.notiRevisar; window.notiRevisar = (k, y) => { r = y; }; notiMisLegs([x]); window.notiRevisar = f; return /Observación: El taxi/.test(r[0].cuerpo); }, x1));
if (OUT) { await l.evaluate(() => { const m = document.createElement('div'); m.id = 'wk'; m.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#eef2f7;padding:16px'; m.innerHTML = vRevision(viaje()); document.body.append(m); }); await l.locator('#wk .rev-card').screenshot({ path: OUT + '/2-trabajador.png' }); await l.evaluate(() => document.querySelector('#wk').remove()); }
const b64 = await l.evaluate(async () => { const n = Object.keys(window).length; const r = await exportarExcel(true); return await new Promise(o => { const f = new FileReader(); f.onload = () => o(f.result.split(',')[1]); f.readAsDataURL(r.blob); }); }).catch(e => { console.log(e.message.slice(0, 200)); return ''; });
if (b64) { excel.local = Buffer.from(b64, 'base64'); h = await hoja('local'); if (OUT) fs.writeFileSync(OUT + '/local.xlsx', excel.local); }
t('el Excel que descarga el trabajador también la trae', b64 && !h.mal && h.b45.endsWith(OBS) && h.une, JSON.stringify(h));
t('sin errores', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`${ok} pruebas bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
