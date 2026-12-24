// 1.70: cuentas de cobro desde el correo. Gmail y Gemini simulados: PDF, foto, Word, ZIP, varias en un correo, repetidas; se pregunta quién la pagó. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { createRequire } from 'module';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const JSZip = createRequire(import.meta.url)(path.join(RAIZ, 'vendor/jszip.min.js'));
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8797);
const b = await chromium.launch();

// Adjuntos de verdad: un PDF, una foto, un Word y un ZIP
const hoja = await b.newPage({ viewport: { width: 700, height: 500 } });
await hoja.setContent('<h1>CUENTA DE COBRO N° 014</h1><p>SISTRONIC debe a PERSONA DE EJEMPLO UNO, C.C. 1.111.111.111</p><p>La suma de $380.000 por transporte de equipos Cali – Yumbo</p>' + '<p>texto de relleno</p>'.repeat(8));
const pdf = (await hoja.pdf()).toString('base64'), foto = (await hoja.screenshot({ type: 'png' })).toString('base64'); await hoja.close();
const w = new JSZip(); w.file('word/document.xml', '<w:document><w:p><w:t>CUENTA DE COBRO de PERSONA DE EJEMPLO CUATRO</w:t></w:p></w:document>'); const docx = await w.generateAsync({ type: 'base64' });
const z = new JSZip(); z.file('soportes/cuenta.pdf', Buffer.from(pdf, 'base64')); const zip = await z.generateAsync({ type: 'base64' });
const url64 = s => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const cta = (nombre, documento, valor, f, mas = {}) => ({ adjunto: 1, cobra_nombre: nombre, documento_tipo: 'CC', documento, numero: '001', fecha_impresa: f.split('-').reverse().join('/'), fecha: f, valor, descripcion: 'Transporte de equipos', concepto: 'Transporte', subconcepto: '', orden_servicio: '', ...mas });
const uno = cta('Persona de Ejemplo Uno', '1.111.111.111', 380000, d(6), { numero: '014', descripcion: 'Transporte de equipos Cali – Yumbo' });
const CORREOS = {
  m1: { asunto: 'Cuenta de cobro transporte', adj: [['cuenta.pdf', 'application/pdf', pdf]], ia: [uno] },
  m2: { asunto: 'Fotos de las cuentas', adj: [['a.png', 'image/png', foto], ['b.png', 'image/png', foto]], ia: [cta('Persona de Ejemplo Dos', '2222222222', 270000, d(8), { descripcion: 'Hospedaje 3 noches' }), cta('Persona de Ejemplo Tres', '3333333333', 90000, d(9), { adjunto: 2, numero: '', descripcion: 'Alquiler de escalera' })] },
  m3: { asunto: 'RV: Cuenta de cobro transporte', adj: [['todo.zip', 'application/zip', zip]], ia: [uno] }, // la misma, reenviada
  m4: { asunto: 'Cuenta de cobro en Word', adj: [['cuenta.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx]], ia: [cta('Persona de Ejemplo Cuatro', '4444444444', 50000, d(5))] },
  m5: { asunto: 'Su extracto', adj: [['extracto.pdf', 'application/pdf', pdf]], ia: [] },
  m6: { asunto: 'Nuestra cuenta de cobro al cliente', adj: [['c.pdf', 'application/pdf', pdf]], ia: [cta('SISTEMAS ELECTRONICOS S.A.S.', '890321256', 999000, d(5))] },
  m7: { asunto: 'Gracias por la cuenta de cobro', adj: [], ia: [] }
};
let leidas = [], consultas = [], falla = 0;
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.route(/^https:\/\/gmail\.googleapis\.com\//, r => {
    const u = new URL(r.request().url()), J = o => r.fulfill({ json: o, headers: { 'access-control-allow-origin': '*' } }), m = u.pathname.match(/messages\/([^/]+)(?:\/attachments\/(.+))?/);
    if (!m) { consultas.push(u.searchParams.get('q')); return J({ messages: Object.keys(CORREOS).map(id => ({ id })) }); }
    const c = CORREOS[m[1]]; if (m[2]) return J({ data: url64(c.adj[Number(m[2])][2]) });
    J({ id: m[1], threadId: 'h' + m[1], internalDate: String(Date.now() - 5 * 864e5), payload: { mimeType: 'multipart/mixed', headers: [{ name: 'Subject', value: c.asunto }, { name: 'From', value: 'ejemplo@correo.test' }], parts: [{ mimeType: 'text/plain', body: { data: url64(Buffer.from('Adjunto cuenta de cobro. id=' + m[1]).toString('base64')) } }, ...c.adj.map(([filename, mimeType, data], i) => ({ filename, mimeType, body: { attachmentId: String(i), size: data.length } })), { filename: 'logo.png', mimeType: 'image/png', body: { attachmentId: '99', size: 900 } }] } });
  });
  await ctx.route(/^https:\/\/generativelanguage\.googleapis\.com\//, r => {
    const parts = JSON.parse(r.request().postData()).contents[0].parts, id = parts.map(x => x.text || '').join('').match(/id=(m\d)/)[1]; leidas.push([id, parts]);
    if (falla) { return r.fulfill({ status: 400, json: { error: { message: 'x' } }, headers: { 'access-control-allow-origin': '*' } }); }
    r.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify({ cuentas: CORREOS[id].ia }) }] } }] }, headers: { 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive https://www.googleapis.com/auth/gmail.readonly'); localStorage.setItem('tq:on:' + e, '1'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8797/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500);
  await p.evaluate(([ini, fin, ini2, fin2]) => { try { cerrarSheet(); } catch {} IA.key = 'clave';
    const v = (id, cliente, inicio, f, rev) => ({ id, cliente, cot: '1-' + id, os: '4512', servicio: 'Montaje', ciudad: 'Cali', inicio, fin: f, trabajador: 'Ana Prueba', cedula: '1', anticipos: [{ id: 'a' + id, valor: 500000, fecha: inicio }], gastos: [], ...(rev ? { revision: { estado: rev } } : {}) });
    S.viajes = [v('v1', 'Cliente de ejemplo A', ini, fin), v('v2', 'Cliente de ejemplo B', ini2, fin2), v('v3', 'Cliente enviado', ini, fin, 'enviado')]; S.actual = 'v1'; }, [d(9), d(3), d(40), d(35)]);
  return { p, errs, ctx };
}
const clic = (p, sel) => p.evaluate(s => { const x = document.querySelector(s); if (!x) throw new Error('no está ' + s); x.click(); }, sel);
const ir = p => p.evaluate(() => { const x = document.createElement('button'); x.dataset.act = 'cc-ir'; document.body.appendChild(x); x.click(); x.remove(); });
const buscar = async p => { await clic(p, '[data-act="cc-buscar"]'); await p.waitForTimeout(300); await p.waitForFunction(() => !CC.corriendo, null, { timeout: 40000 }); await p.waitForTimeout(400); };
const foto1 = async (p, n) => { if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; }); await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const texto = p => p.evaluate(() => $('#main').innerText);

console.log('Ana busca');
const { p, errs, ctx } = await abrir('ana@sistronic.com.co');
await ir(p); await buscar(p);
let r = await p.evaluate(() => ({ pend: ccPendientes().map(x => [x.g.proveedor, x.g.valor, x.g.pagadoPor, x.adjTipo]), tq: tqTodos().length, diag: CC.diag }));
t('encuentra las 4 cuentas de cobro (PDF, dos fotos del mismo correo y Word)', r.pend.length === 4, JSON.stringify(r));
t('la búsqueda es de los últimos 3 meses, con adjunto', /newer_than:92d/.test(consultas[0]) && /has:attachment/.test(consultas[0]) && /cuenta de cobro/.test(consultas[0]));
t('la reenviada en ZIP no se repite', r.diag.find(x => /^RV/.test(x.asunto)).r === 'Ya estaba registrada', JSON.stringify(r.diag));
t('no registra la que Sistronic le cobra a un cliente ni el extracto', !r.pend.some(x => /SISTEMAS/.test(x[0])) && r.diag.filter(x => x.r === 'No trae una cuenta de cobro').length === 2);
t('el correo sin adjunto no gasta Gemini', !leidas.some(x => x[0] === 'm7'));
t('a Gemini le llegan las dos fotos, y no el logo', leidas.find(x => x[0] === 'm2')[1].filter(x => x.inline_data).length === 2);
t('el texto del Word le llega a Gemini', leidas.find(x => x[0] === 'm4')[1].some(x => /EJEMPLO CUATRO/.test(x.text || '')));
t('no salen como tiquetes aéreos', r.tq === 0);
t('todavía no están como gasto de ningún viaje', await p.evaluate(() => S.viajes.every(v => !v.gastos.length)));
t('la pantalla las muestra por asignar', /POR ASIGNAR \(4\)/i.test(await texto(p)), (await texto(p)).slice(0, 300));
await foto1(p, '1-lista');

console.log('Asignar');
const idDe = n => p.evaluate(x => ccTodos().find(y => y.g.proveedor === x).id, n);
const i1 = await idDe('Persona de Ejemplo Uno');
await clic(p, `[data-act="cc-asignar"][data-id="${i1}"]`);
t('pregunta quién la pagó, sin escoger por la persona', await p.evaluate(() => /Quién la pagó/.test($('#sheet').innerText) && !document.querySelector('[data-act="cc-pago"][aria-pressed="true"]')));
t('sugiere el viaje de esas fechas y no ofrece el ya enviado', await p.evaluate(() => { const l = [...document.querySelectorAll('[data-act="cc-a-viaje"]')]; return l.length === 2 && l[0].dataset.v === 'v1' && /SUGERIDO/.test(l[0].innerText); }));
await clic(p, '[data-act="cc-a-viaje"][data-v="v1"]'); await p.waitForTimeout(200);
t('sin decir quién la pagó no se asigna', await p.evaluate(() => !S.viajes[0].gastos.length && !!$('#sheet').innerHTML));
await clic(p, '[data-act="cc-pago"][data-v="Empleado"]'); await foto1(p, '2-asignar');
await clic(p, '[data-act="cc-a-viaje"][data-v="v1"]'); await p.waitForTimeout(800);
r = await p.evaluate(async () => { const g = S.viajes.find(v => v.id === 'v1').gastos[0]; return { g, foto: ((await DB.get('foto:' + g.id)) || '').slice(0, 15), est: estado(g), emp: empleadoTotal(S.viajes[0].gastos), prov: Object.values(provs()).find(x => x.nit === '1111111111') }; });
t('queda como gasto del empleado con sus datos', r.g.pagadoPor === 'Empleado' && r.g.valor === 380000 && r.g.nit === '1111111111' && r.g.factura === '014' && r.g.tipoDoc === 'Cuenta de cobro' && r.g.fecha === d(6), JSON.stringify(r.g));
t('cuenta en lo gastado por el empleado', r.emp === 380000, r.emp);
t('el PDF queda como foto del soporte y el gasto legalizado', r.g.foto && /^data:image/.test(r.foto) && r.est === 'LEGALIZADO', r.est);
t('el proveedor queda como persona con cédula', r.prov && r.prov.tipoId === '13' && r.prov.tipo === 'Es persona', JSON.stringify(r.prov));
const i2 = await idDe('Persona de Ejemplo Dos');
await clic(p, `[data-act="cc-asignar"][data-id="${i2}"]`); await clic(p, '[data-act="cc-pago"][data-v="Sistronic"]'); await clic(p, '[data-act="cc-a-viaje"][data-v="v1"]'); await p.waitForTimeout(800);
r = await p.evaluate(() => ({ g: S.viajes[0].gastos[1], emp: empleadoTotal(S.viajes[0].gastos) }));
t('la pagada por Sistronic no se descuenta del empleado', r.g.pagadoPor === 'Sistronic' && r.emp === 380000, JSON.stringify(r));
await clic(p, `[data-act="cc-asignar"][data-id="${await idDe('Persona de Ejemplo Cuatro')}"]`); await clic(p, '[data-act="cc-pago"][data-v="Empleado"]'); await clic(p, '[data-act="cc-a-viaje"][data-v="v1"]'); await p.waitForTimeout(800);
t('la de Word queda sin soporte, pendiente de foto', await p.evaluate(() => { const g = S.viajes[0].gastos[2]; return !g.foto && g.soporte === 'No' && estado(g) !== 'LEGALIZADO' && /Falta la foto/.test($('#toast').textContent); }));
await ir(p); await p.waitForTimeout(200);
t('las asignadas salen con candado', /YA ASIGNADAS \(3\)/i.test(await texto(p)) && /pagada por Sistronic/.test(await texto(p)), await texto(p));
await foto1(p, '3-asignadas');
if (OUT) { await p.evaluate(() => { tab = 'gastos'; render(); }); await foto1(p, '4-gastos'); await p.evaluate(() => abrirMenu()); await foto1(p, '5-menu'); await p.evaluate(() => { try { cerrarMenu(); } catch { document.querySelector('.drawer-back,[data-act="menu-cerrar"]')?.click(); } }); await ir(p); }

console.log('Buscar otra vez, borrar y registrar a mano');
let n0 = leidas.length; await buscar(p);
t('buscar otra vez no vuelve a gastar Gemini', leidas.length === n0, leidas.length - n0);
await p.evaluate(async () => { S.viajes[0].gastos = S.viajes[0].gastos.filter(g => g.nit !== '1111111111'); await guardar(); }); await ir(p); await p.waitForTimeout(600);
t('si se borra el gasto, vuelve a Por asignar', await p.evaluate(() => ccPendientes().some(x => x.g.nit === '1111111111')));
await p.evaluate(async f => { S.viajes[1].gastos.push({ id: 'mano', fecha: f, concepto: 'Transporte', sub: '', proveedor: 'Persona Uno', nit: '1111111111', desc: 'a mano', valor: 380000, pagadoPor: 'Empleado', factura: '14', soporte: 'Sí', obs: '', foto: false }); await guardar(); }, d(6));
await ir(p); await clic(p, `[data-act="cc-asignar"][data-id="${i1}"]`); await p.waitForTimeout(300);
t('si ya la registraron a mano, no deja asignarla otra vez', await p.evaluate(() => !$('#sheet').innerHTML && S.viajes[0].gastos.length === 2 && ccTodos().find(x => x.g.nit === '1111111111').estado === 'asignado'));
const i3 = await idDe('Persona de Ejemplo Tres');
await ir(p); await clic(p, `[data-act="tq-descartar"][data-id="${i3}"]`); await p.waitForTimeout(400);
t('"No es de trabajo" la descarta y se puede recuperar', await p.evaluate(() => !ccPendientes().length) && /Descartada/.test(await texto(p)));
await clic(p, `[data-act="tq-recuperar"][data-id="${i3}"]`); await p.waitForTimeout(400);
t('se recupera', await p.evaluate(() => ccPendientes().length === 1));
await p.evaluate(() => { tab = 'inicio'; render(); }); t('el Inicio avisa que hay una por asignar', /1 cuenta de cobro por asignar/.test(await texto(p)));
t('dos cuentas de cobro "001" de la misma persona con distinto valor no son la misma', await p.evaluate(() => { const g = v => ({ tipoDoc: 'Cuenta de cobro', nit: '9', factura: '001', fecha: '2026-12-0' + v, valor: v }); return !esDuplicado(g(1), g(2)) && esDuplicado(g(1), g(1)) === 'numero'; }));
await p.evaluate(() => { S.viajes = []; tab = 'cuentas'; render(); }); t('sin viajes la pantalla no falla', /cuentas de cobro/i.test(await texto(p)), (await texto(p)).slice(0, 200));
await p.waitForTimeout(500);
t('sin errores en la pantalla', !errs.length, errs.join(' | ')); await ctx.close();

console.log('Luis recibe la misma por reenvío');
{
  const { p, errs, ctx } = await abrir('luis@sistronic.com.co');
  falla = 1; await ir(p); await buscar(p);
  t('si Gemini falla, el correo queda para volver a leerlo', await p.evaluate(() => !ccTodos().length && CC.diag.some(x => /^Error/.test(x.r))));
  falla = 0; await buscar(p);
  r = await p.evaluate(() => ccTodos().map(x => [x.g.nit, x.estado, x.otro && x.otro.email]));
  t('la que Ana ya asignó sale bloqueada para Luis', r.some(x => x[0] === '2222222222' && x[1] === 'otraCuenta' && x[2] === 'ana@sistronic.com.co'), JSON.stringify(r));
  t('la que Ana no ha asignado sigue disponible', r.some(x => x[0] === '3333333333' && x[1] === 'pendiente'));
  t('sin errores en la pantalla', !errs.length, errs.join(' | ')); await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
