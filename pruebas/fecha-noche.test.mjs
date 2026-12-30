// 2.10: las fechas salen con el día de Colombia aunque ya sea de noche (la hora se guarda en UTC). Correr con npm run todo.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PUERTO = 8849, OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co', ADM = 'proyectos1@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [LUIS, APR], areas: { ing: { nombre: 'Ingeniería', lider: LUIS } }, areaDe: { [ANA]: 'ing' }, liderDe: { [ANA]: LUIS }, lideres: [LUIS], revisores: [APR], perfiles: { [LUIS]: 'lider', [APR]: 'adm' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Líder'], [APR, 'Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PUERTO);
const b = await chromium.launch(), errs = [];
async function abrir(email, timezoneId) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2, timezoneId });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  const listo = () => p.waitForFunction(() => window.fbListo && fbListo() && central().lideres && central().lideres.length, null, { timeout: 30000 }).catch(() => {});
  await p.goto(`http://localhost:${PUERTO}/`); await listo(); p.recargar = async () => { await p.reload(); await listo(); };
  return p;
}
const sol = async id => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'solicitudes', id))).data(); }); return r; };

console.log('En Colombia, a distintas horas');
const co = await abrir(ANA, 'America/Bogota');
const F = s => co.evaluate(x => fechaCorta(x), s);
t('6:59 PM: el mismo día', await F('2026-12-30T23:59:00.000Z') === '30/12/2026');
t('7:00 PM: sigue siendo el mismo día', await F('2026-12-31T00:00:00.000Z') === '30/12/2026', await F('2026-12-31T00:00:00.000Z'));
t('11:59 PM del 31 de diciembre: no pasa al año siguiente', await F('2027-01-01T04:59:00.000Z') === '31/12/2026', await F('2027-01-01T04:59:00.000Z'));
t('12:00 de la noche: ya es el otro día', await F('2027-01-01T05:00:00.000Z') === '01/01/2027');
t('la fecha de una factura (sin hora) no cambia', await F('2026-12-31') === '31/12/2026' && await F('') === '' && await co.evaluate(() => fechaCorta(null) === ''));

console.log('Anticipos que ya quedaron con el día siguiente');
await co.evaluate(async () => {
  const v = (id, mas = {}, fecha = '2027-01-01') => nuevoViaje({ id, cliente: 'Cliente ' + id, cot: '1-2', os: '4512', servicio: 'Montaje', ciudad: 'Cali', trabajador: 'Ana Prueba', cedula: '1', inicio: '2026-12-20', fin: '2026-12-20', cortes: [], anticipos: [{ id: 'a' + id, fecha, valor: 100000, destino: 'empleado', nota: '', sol: 's' + id }], solicitud: { id: 's' + id, consecutivo: 'SV-0001', lineas: [], total: 100000, aprobada: '2027-01-01T01:30:00.000Z', por: 'x' }, ...mas });
  S.viajes = [v('n1'), v('n2', { revision: { estado: 'enviado', nota: '', fecha: '2027-01-01T02:00:00.000Z' } }), v('n3', {}, '2026-12-15')]; S.activo = 'n1'; await guardar(); await new Promise(r => setTimeout(r, 1500));
});
await co.recargar();
const fa = id => co.evaluate(i => (S.viajes.find(v => v.id === i) || { anticipos: [{}] }).anticipos[0].fecha, id);
t('en un viaje sin enviar se corrige al abrir', await fa('n1') === '2026-12-31', await fa('n1'));
t('en uno ya enviado no se toca', await fa('n2') === '2027-01-01', await fa('n2'));
t('si la persona cambió la fecha, se respeta', await fa('n3') === '2026-12-15', await fa('n3'));
await co.evaluate(async () => { S.viajes = []; S.activo = ''; await guardar(); await new Promise(r => setTimeout(r, 1500)); }); await co.context().close();

// Una zona donde AHORA el día es distinto al de UTC: así se prueba de verdad, a cualquier hora que corra
const ZONA = new Date().getUTCHours() < 11 ? 'Etc/GMT+12' : 'Pacific/Kiritimati';
console.log('Solicitud completa cuando el día de aquí no es el de UTC (' + ZONA + ')');
const pa = await abrir(ANA, ZONA), hoy = await pa.evaluate(() => todayISO()), hoyTxt = await pa.evaluate(() => fmtFecha(todayISO()));
t('la zona de prueba sí tiene otro día', hoy !== new Date().toISOString().slice(0, 10));
await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Bogotá', responsable: 'Ana Prueba', cliente: 'Abbott', servicio: 'Mantenimiento', cot: '2231', os: '3201', lineas: [{ c: 'Alimentación', v: 60000, n: 5 }] }); return solEnviar(); });
await pa.waitForFunction(() => Object.keys(SOL.mias).length && !SOL.enviando, null, { timeout: 15000 }).catch(() => {});
const id = await pa.evaluate(() => Object.keys(SOL.mias)[0]);
const decidir = async email => {
  const p = await abrir(email, ZONA); await p.waitForFunction(i => SOL.todas[i], id, { timeout: 15000 }).catch(() => {});
  await p.evaluate(i => { S.firma = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'sol'; SOL.admAbierta = i; render(); }, id);
  await p.evaluate(() => solDecidir('aprobado')); await p.waitForTimeout(1500); return p;
};
await (await decidir(LUIS)).context().close(); const pr = await decidir(APR);
const x = await sol(id); t('quedó aprobada', x.estado === 'aprobado', x.estado);
await pa.waitForFunction(i => S.viajes.some(v => v.solicitud && v.solicitud.id === i), id, { timeout: 15000 }).catch(() => {});
t('las firmas del FO-AD-02 llevan el día de aquí', await pa.evaluate(([i, h]) => { const f = solFirmas(SOL.mias[i]); return solFirmaTxt(f.rev.nombre, f.rev.fecha).endsWith(h) && solFirmaTxt(f.apr.nombre, f.apr.fecha).endsWith(h); }, [id, hoyTxt]));
t('el anticipo del viaje queda con el día de aquí', await pa.evaluate(i => S.viajes.find(v => v.solicitud && v.solicitud.id === i).anticipos[0].fecha, id) === hoy);
await pr.evaluate(() => { HIST.tipo = 'sol'; HIST.per = ''; });
t('Limpiar historial: el filtro "Hasta" usa el día de aquí', await pr.evaluate(h => { HIST.hasta = h; const a = histLista(); HIST.hasta = '2020-01-01'; const n = histLista().length; HIST.hasta = ''; return a.length === 1 && a[0].sub.includes(fmtFecha(h)) && n === 0; }, hoy));
if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pa.evaluate(i => { tab = 'solicitudes'; SOL.abierta = i; render(); }, id); await pa.waitForTimeout(400); await pa.screenshot({ path: OUT + '/solicitud.png' }); }
t('sin errores en la pantalla', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
