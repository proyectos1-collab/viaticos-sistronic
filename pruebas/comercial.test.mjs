// 1.49: el perfil Comercial pide viáticos con pocos datos (cliente, motivo, contacto, ciudad y fechas); el anticipo es opcional.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOT = process.env.OUT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', CARLOS = 'carlos@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [LUIS, APR], liderPerfil: { com: LUIS, ing: LUIS }, liderDe: { [CARLOS]: LUIS, [ANA]: LUIS }, lideres: [LUIS], revisores: [APR],
    perfiles: { [LUIS]: 'lider', [APR]: 'adm', [CARLOS]: 'com' }, perfilesDef: { com: { nombre: 'Comercial', desc: 'Visitas a clientes', p: { via: true, sol: true, tq: true } } } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[CARLOS, 'Carlos Comercial'], [ANA, 'Ana Prueba'], [LUIS, 'Luis Líder'], [APR, 'Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(); const errs = [];
async function abrir(email, perfil) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8782/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => central().lideres && central().lideres.length, null, { timeout: 15000 }).catch(() => {});
  if (perfil) await p.evaluate(x => { S.perfil = Object.assign(S.perfil || {}, x); }, perfil);
  return p;
}
const FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const sol = async id => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'solicitudes', id))).data(); }); return r; };
const shot = (p, n) => SHOT ? p.screenshot({ path: path.join(SHOT, n), fullPage: true }) : null;
// 1. Carlos (Comercial) ve el formulario corto
const pc = await abrir(CARLOS, { trabajador: 'Carlos Comercial', cedula: '1234567' });
t('Carlos tiene el perfil Comercial', await pc.evaluate(() => esComercialId(miRol())));
await pc.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm(); render(); window.scrollTo(0, 0); });
t('formulario corto: sin COT, OS, centro de costo ni elegir viaje', await pc.evaluate(() => SOL.form.com && !document.querySelector('[data-sf="cot"]') && !document.querySelector('[data-sf="os"]') && !document.querySelector('[data-sf="viajeId"]') && !!document.querySelector('[data-vs="sol"][data-k="motivo"]') && !!document.querySelector('[data-vs="sol"][data-k="contacto"]')));
t('los conceptos están plegados', await pc.evaluate(() => !document.querySelector('details.sol-ant').open));
// 1.88: Gerencia y Líder comercial también usan la corta; Ingeniería sigue con la completa
const CORTAS = await pc.evaluate(() => { const c0 = central(), yo = correoActual(), n = (nombre, p) => ({ nombre, desc: '', p: { via: true, sol: true, ...p } }), r = {};
  for (const id of ['com', 'p_ge', 'p_lc', 'ing', 'lider', 'adm', 'admin']) { ponerCentral({ ...c0, perfiles: { ...c0.perfiles, [yo]: id }, perfilesDef: { ...c0.perfilesDef, p_ge: n('Gerencia'), p_lc: n('Líder comercial', { apS: true }) } }); r[id] = { rol: miRol(), nueva: !!solNuevoForm().com, vieja: !!solNuevoForm({ id: 'x', cot: '5-5', lineas: [] }).com }; }
  ponerCentral(c0); return r; });
t('la prueba sí cambia de perfil', Object.entries(CORTAS).every(([id, x]) => x.rol === id), JSON.stringify(CORTAS));
t('Gerencia y Líder comercial usan la solicitud corta; los demás, la completa', CORTAS.com.nueva && CORTAS.p_ge.nueva && CORTAS.p_lc.nueva && !CORTAS.ing.nueva && !CORTAS.lider.nueva && !CORTAS.adm.nueva && !CORTAS.admin.nueva, JSON.stringify(CORTAS));
t('una solicitud completa ya hecha se corrige completa (no pierde la COT)', !CORTAS.p_ge.vieja && !CORTAS.p_lc.vieja, JSON.stringify(CORTAS));
// llena los datos del ejemplo de Andres
for (const [k, v] of [['cliente', 'Colombina La Paila'], ['motivo', 'Visita Planta Blandos'], ['contacto', 'Leandro Muñoz'], ['ciudad', 'La Paila']]) await pc.fill(`[data-vs="sol"][data-k="${k}"]`, v);
for (const k of ['inicio', 'fin']) { await pc.fill(`[data-sf="${k}"]`, '2026-12-16'); await pc.dispatchEvent(`[data-sf="${k}"]`, 'change'); }
await shot(pc, '1-formulario-comercial.png');
t('con esos datos ya se puede enviar', await pc.evaluate(() => !solFalta(SOL.form).length && !document.querySelector('#sf-ok').disabled), await pc.evaluate(() => solFalta(SOL.form).join()));
await pc.click('details.sol-ant summary'); await pc.waitForTimeout(200);
await shot(pc, '2-con-anticipo-abierto.png');
await pc.click('details.sol-ant summary');
await pc.evaluate(() => solEnviar());
await pc.waitForFunction(() => Object.keys(SOL.mias).length && !SOL.enviando, null, { timeout: 15000 }).catch(() => {});
const idC = await pc.evaluate(() => Object.keys(SOL.mias)[0]);
let x = await sol(idC), d = x && JSON.parse(x.d);
t('al corregirla se abre otra vez la corta, con sus datos', await pc.evaluate(id => { const f = solFormDe(SOL.mias[id]); return f.com && f.visitas.length === 1 && f.visitas[0].motivo === 'Visita Planta Blandos'; }, idC));
t('enviada al líder (paso 1) por $0', x && x.paso === 1 && x.lider === LUIS && x.total === 0, JSON.stringify(x && { paso: x.paso, lider: x.lider, total: x.total }));
t('actividad = "Visita Planta Blandos - Leandro Muñoz"', d && d.servicio === 'Visita Planta Blandos - Leandro Muñoz' && d.contacto === 'Leandro Muñoz' && d.responsable === 'Carlos Comercial', d && d.servicio);
await pc.evaluate(() => { window.scrollTo(0, 0); SOL.abierta = ''; render(); }); await shot(pc, '3-lista-comercial.png');
// 2. Luis aprueba con Ajustar valores (pone el anticipo)
const pl = await abrir(LUIS); await pl.evaluate(f => { S.firma = f; }, FIRMA);
await pl.waitForFunction(id => SOL.todas[id], idC, { timeout: 15000 }).catch(() => {});
await pl.evaluate(id => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'sol'; SOL.admAbierta = id; render(); }, idC);
await pl.evaluate(() => window.scrollTo(0, 0)); await shot(pl, '4-lider-recibe.png');
await pl.click('[data-act="sol-ajustar"]'); await pl.waitForTimeout(200);
t('Ajustar valores trae conceptos para llenar aunque no pidió', await pl.evaluate(() => SOL.ajuste && SOL.ajuste.length >= 1));
await pl.evaluate(() => { SOL.ajuste[0].v = 80000; SOL.ajuste[0].n = 1; SOL.ajuste = SOL.ajuste.slice(0, 1); render(); });
await pl.evaluate(() => window.scrollTo(0, 0)); await shot(pl, '5-lider-ajusta.png');
await pl.evaluate(() => solDecidir('aprobado')); await pl.waitForTimeout(1500);
x = await sol(idC); t('pasa a Administración con total ajustado', x.estado === 'pendiente' && x.paso === 2 && x.totalAprobado === 80000, JSON.stringify({ e: x.estado, t: x.totalAprobado }));
const pr = await abrir(APR); await pr.evaluate(f => { S.firma = f; }, FIRMA);
await pr.waitForFunction(id => SOL.todas[id] && SOL.todas[id].paso === 2, idC, { timeout: 15000 }).catch(() => {});
await pr.evaluate(id => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'sol'; SOL.admAbierta = id; render(); }, idC);
await pr.evaluate(() => solDecidir('aprobado')); await pr.waitForTimeout(1500);
x = await sol(idC); t('aprobada', x.estado === 'aprobado');
await pc.waitForFunction(id => S.viajes.some(v => v.solicitud && v.solicitud.id === id), idC, { timeout: 15000 }).catch(() => {});
const vj = await pc.evaluate(id => { const v = S.viajes.find(v => v.solicitud && v.solicitud.id === id); return v && { cliente: v.cliente, servicio: v.servicio, ciudad: v.ciudad, inicio: v.inicio, fin: v.fin, tipo: v.tipo, visitas: v.visitas, ant: anticiposDe(v).map(a => a.valor) }; }, idC);
t('1.84: a Carlos se le creó la visita comercial con sus datos y el anticipo', vj && vj.cliente === 'Colombina La Paila' && vj.tipo === 'visita' && vj.visitas.length === 1 && vj.visitas[0].motivo === 'Visita Planta Blandos' && vj.visitas[0].contacto === 'Leandro Muñoz' && vj.visitas[0].fecha === '2026-12-16' && vj.inicio === '2026-12-16' && vj.servicio === 'Visita comercial: Visita Planta Blandos - Leandro Muñoz' && vj.ciudad === 'La Paila' && vj.ant.join() === '80000', JSON.stringify(vj));
await pc.evaluate(id => { tab = 'solicitudes'; SOL.abierta = id; render(); window.scrollTo(0, 0); }, idC); await shot(pc, '6-aprobada.png');
t('Comercial: COT y OS no son obligatorias en Nuevo viaje', await pc.evaluate(() => !camposObligatorios(false, true).includes('cot')));
// 3. Con dos empresas y sin anticipo: se aprueba en $0 y el viaje queda sin anticipo
await pc.evaluate(() => { SOL.abierta = ''; tab = 'solicitudes'; SOL.form = solNuevoForm({ cliente: 'Amcor', motivo: 'Reunión', ciudad: 'Cali', inicio: '2026-12-20', fin: '2026-12-21' }); render(); });
await pc.click('[data-act="vs-mas"]'); for (const [k, v] of [['cliente', 'Fanalca'], ['motivo', 'Entrega de propuesta y revisión del alcance de la línea de empaque'], ['contacto', 'Marta Ruiz'], ['ciudad', 'Yumbo']]) await pc.fill(`[data-vs="sol"][data-i="1"][data-k="${k}"]`, v);
await shot(pc, '7-dos-empresas.png');
await pc.evaluate(() => { return solEnviar(); });
await pc.waitForFunction(() => Object.keys(SOL.mias).length === 2 && !SOL.enviando, null, { timeout: 15000 }).catch(() => {});
const id2 = await pc.evaluate(a => Object.keys(SOL.mias).find(k => k !== a), idC);
await pl.waitForFunction(id => SOL.todas[id], id2, { timeout: 15000 }).catch(() => {});
await pl.evaluate(id => { SOL.admAbierta = id; return solDecidir('aprobado'); }, id2); await pl.waitForTimeout(1200);
await pr.waitForFunction(id => SOL.todas[id] && SOL.todas[id].paso === 2, id2, { timeout: 15000 }).catch(() => {});
await pr.evaluate(id => { SOL.admAbierta = id; return solDecidir('aprobado'); }, id2); await pr.waitForTimeout(1500);
await pc.waitForFunction(id => S.viajes.some(v => v.solicitud && v.solicitud.id === id), id2, { timeout: 15000 }).catch(() => {});
t('sin anticipo: viaje creado sin anticipo de $0', await pc.evaluate(id => { const v = S.viajes.find(v => v.solicitud && v.solicitud.id === id); return !!v && !anticiposDe(v).length; }, id2));
const dos = await pc.evaluate(async id => { const v = S.viajes.find(v => v.solicitud && v.solicitud.id === id), x = SOL.mias[id]; let s = ''; for (const c of await solPDF(x)) s += String.fromCharCode(c); let y = ''; for (const c of await solXLSX(x)) y += String.fromCharCode(c); return { c: v.cliente, n: v.visitas.map(x => x.cliente).join(), ciudad: v.ciudad, f: solFormDe(x).visitas.length, pdf: btoa(s), xls: btoa(y) }; }, id2);
t('1.84: la solicitud con dos empresas crea una sola visita con las dos', dos.c === 'Amcor, Fanalca' && dos.n === 'Amcor,Fanalca' && dos.ciudad === 'Cali, Yumbo' && dos.f === 2, JSON.stringify({ ...dos, pdf: 0, xls: 0 }));
if (SHOT) { fs.writeFileSync(path.join(SHOT, 'solicitud.pdf'), Buffer.from(dos.pdf, 'base64')); fs.writeFileSync(path.join(SHOT, 'solicitud.xlsx'), Buffer.from(dos.xls, 'base64')); }
// 4. Los demás perfiles siguen igual
const pa = await abrir(ANA, { trabajador: 'Ana Prueba', cedula: '9' });
await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm(); render(); });
t('Ingeniería sigue con el formulario completo', await pa.evaluate(() => !SOL.form.com && !!document.querySelector('[data-sf="cot"]') && !!document.querySelector('[data-sf="viajeId"]') && camposObligatorios(false, true).includes('cot')));
t('sin errores en la página', !errs.length, errs.join(' | '));
console.log(`\n${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
