// 2.16: Indicadores de Gerencia. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8798);
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', GG = 'gerencia@sistronic.com.co', NOM = { [ANA]: 'Ana Prueba', [LUIS]: 'Luis Prueba', [GG]: 'Gerencia Prueba', [ADM]: 'Administrador Prueba' };
const co = new Date(Date.now() - 5 * 3600e3), mes = n => new Date(Date.UTC(co.getUTCFullYear(), co.getUTCMonth() + n, 1)).toISOString().slice(0, 7), dia = (n, d) => `${mes(n)}-${String(d).padStart(2, '0')}`, ahora = Date.now(), hoyD = co.getUTCDate();
const rec = (k, d, viaje, mod) => ({ k, t: k[0], mod, viaje, corte: '', j: JSON.stringify({ mod, d, f: {} }) });
const G = (fecha, concepto, valor, mas = {}) => ({ fecha, concepto, valor, pagadoPor: 'Empleado', proveedor: 'Proveedor de prueba', factura: 'F' + valor, soporte: 'Sí', ...mas });
const sol = (cons, v) => ({ id: cons, consecutivo: cons, lineas: [{ c: 'Alimentación', v, n: 1 }] });
const viejo = n => ({ revision: { estado: 'aprobado' }, inicio: dia(n, 5), fin: dia(n, 9) });
const V = [
  [ANA, 'v1', { cliente: 'Laboratorios Sur', cot: '1-1', os: '3201', servicio: 'Mantenimiento', inicio: dia(0, 1), fin: dia(0, 1), solicitud: sol('SV-0001', 1000000) }, [G(dia(0, 1), 'Hospedaje', 600000), G(dia(0, 1), 'Alimentación', 100000), G(dia(0, 1), 'Transporte', 300000, { pagadoPor: 'Sistronic', sub: 'Tiquete aéreo' })]],
  [LUIS, 'v2', { cliente: 'LABORATORIOS SUR', cot: '1-1', os: '3202', servicio: 'Tableros', inicio: dia(0, 1), fin: dia(0, 1), solicitud: sol('SV-0002', 200000) }, [G(dia(0, 1), 'Alimentación', 250000, { factura: '', soporte: 'No' })]],
  [LUIS, 'v3', { cliente: 'Papeles Andinos', cot: '2-1', os: '3188', servicio: 'Visita', inicio: dia(-1, 1), fin: dia(-1, 28), revision: { estado: 'aprobado' } }, [G(dia(-1, 1), 'Transporte', 1000000), G(dia(-1, 28), 'Transporte', 1000000)]],
  [ANA, 'v4', { cliente: 'Ingenio Central', cot: '4-4', os: '3100', servicio: 'Montaje', ...viejo(-4) }, [G(dia(-4, 6), 'Hospedaje', 800000)]],
  [ANA, 'v5', { cliente: 'Ingenio Central', cot: '4-5', os: '3101', servicio: 'Montaje', ...viejo(-9) }, [G(dia(-9, 6), 'Hospedaje', 70000)]]];
const vr = (id, titulo, tot, dias) => ({ id, titulo, cliente: titulo, cot: '1-1', inicio: dia(0, 1), fin: dia(0, 1), centro: '', anticipos: [{ fecha: dia(0, 1), valor: tot, destino: 'empleado' }], empleado: tot, tarjeta: 0, total: tot, gastado: 0, legalizado: 0, pendiente: tot, desde: dia(-1, 1), dias, enRevision: false, estado: 'sin enviar' });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'usuarios', ANA), { email: ANA, nombre: NOM[ANA], viajes: [vr('v1', 'Laboratorios Sur · COT 1-1', 1000000, 20)] });
  await setDoc(doc(d, 'usuarios', LUIS), { email: LUIS, nombre: NOM[LUIS], viajes: [vr('v2', 'Laboratorios Sur · COT 1-1', 200000, 1)] });
  await setDoc(doc(d, 'config', 'empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [], perfiles: { [GG]: 'p_ger', [ANA]: 'ing' }, perfilesDef: { p_ger: { nombre: 'Gerencia', desc: '', p: { via: true, sol: true, tvc: true }, pr: 3 } } });
  await setDoc(doc(d, 'config', 'acceso'), { aprobadores: [], bloqueados: [], externos: [], contadores: [], lectores: [GG], admins: [] });
  await setDoc(doc(d, 'legalizaciones', LUIS + '__vX'), { email: LUIS, nombre: NOM[LUIS], driveId: 'drvX', fichaId: 'vX:viaje', viajeId: 'vX', corteId: '', clase: 'unica', estado: 'pendiente', enviado: dia(0, 1) + 'T15:00:00.000Z', enviadoMs: ahora, envios: 1, nota: '', firmado: '', ruta: 'adm', d: JSON.stringify({ app: 'viaticos-sistronic', viajeId: 'vX', corteId: '', clase: 'unica', tipoLeg: 'Legalización de viáticos', trabajador: NOM[LUIS], cedula: '1', email: LUIS, cliente: 'Papeles Andinos', cot: '9-9', os: '1', ciudad: 'Cali', inicio: dia(0, 1), fin: dia(0, 1), nGastos: 1, total: 435000, anticipo: 0, saldo: -435000, anticipos: [], archivos: [], lineas: [] }) });
  for (const [e, id, v, gs] of V) { const mod = v.revision && v.fin < dia(-2, 1) ? Date.parse(v.fin) : ahora;
    await setDoc(doc(d, 'datos', e, 'recs', 'v%3A' + id), rec('v:' + id, { id, ciudad: 'Cali', trabajador: NOM[e], anticipos: [], ...v }, id, mod));
    for (const [i, g] of gs.entries()) await setDoc(doc(d, 'datos', e, 'recs', `g%3A${id}_${i}`), rec(`g:${id}_${i}`, { id: `${id}_${i}`, _viaje: id, ...g }, id, mod));
  }
});
const b = await chromium.launch();
async function abrir(email, vp = { width: 400, height: 860 }, tema = 'light') {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: tema });
  await ctx.route(/^https:\/\//, r => r.abort());
  await ctx.addInitScript(([e, n]) => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('g:perfil', JSON.stringify({ nombre: n, email: e })); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, [email, NOM[email]]);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8798/'); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
  return { p, errs, ctx };
}
const entrar = async p => { await p.evaluate(() => { try { cerrarSheet(); } catch {} if (!esPC()) abrirMenu(); }); await p.click('#drawer [data-act="panel-ir"][data-v="ger"]'); await p.waitForFunction(() => cursoTodos().length >= 3 && cursoTodos().every(x => x.v.gastos.length) && !GER.leyendo && GER.de && !gerFaltan().length && antPersonas().length, null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(700); };
const ks = p => p.evaluate(() => [...document.querySelectorAll('.ge-k')].map(x => x.innerText.replace(/\s+/g, ' ').trim()));
const barras = (p, i) => p.evaluate(i => [...document.querySelectorAll('.ge-2 .card')][i].querySelectorAll('.ge-pv').length ? [...[...document.querySelectorAll('.ge-2 .card')][i].querySelectorAll('.ge-pv')].map(x => x.innerText.replace(/\s+/g, ' ').trim()).join('|') : '', i);
const foto = async (p, n, full = true) => { if (OUT) { await p.evaluate(() => { window.scrollTo(0, 0); $('#toast').hidden = true; document.querySelectorAll('#main .note').forEach(e => { if (/Failed to fetch/.test(e.textContent)) e.hidden = true; }); }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: full }); } };
console.log('Indicadores de Gerencia');
{
  const { p, errs, ctx } = await abrir(GG); let r; await entrar(p); r = await ks(p);
  t('costo del mes: persona más Sistronic', r[0].includes('$ 1,25 M') && await p.evaluate(() => gerDatos().costo) === 1250000, r[0]);
  const previo = hoyD >= 28 ? 2000000 : 1000000; t('lo compara con los mismos días del mes anterior', await p.evaluate(() => gerDatos().previo) === previo && r[0].includes(previo === 2000000 ? '▼ 38 %' : '▲ 25 %') && /frente a (los mismos días de )?[a-z]+$/.test(r[0]), r[0]);
  t('gastado de lo aprobado: solo lo que pagó la persona', r[1].includes('79 %') && r[1].includes('2 viajes'), r[1]);
  t('anticipos sin legalizar y atrasados', r[2].includes('$ 1,2 M') && r[2].includes('$ 1 M atrasados'), r[2]);
  t('costo por persona y día', r[3].includes('625.000') && r[3].includes('2 días'), r[3]);
  t('une el mismo cliente escrito distinto', (r = await barras(p, 1)).split('|').length === 1 && /^laboratorios sur/i.test(r), r);
  t('por concepto, de mayor a menor', (r = await barras(p, 2)).split('|').map(x => x.split(' $')[0]).join() === 'Hospedaje,Alimentación,Tiquetes aéreos', r);
  t('la gráfica trae 6 meses, con lo viejo ya aprobado', (r = await p.evaluate(() => gerDatos().porMes.map(x => x.t).join())) === '0,800000,0,0,2000000,1250000', r);
  t('lo de hace más de 6 meses no se lee', await p.evaluate(() => Object.keys(GER.viejos).length) === 1);
  t('avisos: atrasados, pasados, por revisar y sin soporte', (r = await p.evaluate(() => [...document.querySelectorAll('#main .rs-av b')].map(x => x.textContent).join('|'))) === '1 persona con anticipos atrasados|1 viaje gastó más de lo aprobado|1 legalización espera revisión|1 gasto del mes sin soporte', r);
  t('no se sale de la pantalla', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await foto(p, 'cel-claro');
  await p.click('.ge-k[data-v="mes"]'); t('tocar el costo abre los viajes del mes', (r = await p.evaluate(() => [...document.querySelectorAll('.ge-v .a')].map(x => x.textContent.replace(/\D/g, '')).join())) === '1000000,250000', r);
  await p.click('.ge-v .item'); t('y el viaje, sus gastos', await p.locator('.ge-v table tr').count() === 4); await foto(p, 'cel-detalle');
  t('el detalle no se sale de la pantalla', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ge-v')].every(x => x.getBoundingClientRect().right <= innerWidth - 15)));
  await p.goBack(); await p.waitForTimeout(400); t('el botón atrás vuelve al tablero', await p.locator('.ge-ks').count() === 1);
  for (const [v, esp] of [['tarde', 'Ana Prueba'], ['pasados', '125 %'], ['rev', 'Papeles Andinos'], ['sop', 'Luis Prueba'], ['apr', '70 %'], ['ant', 'Luis Prueba']]) { await p.click(`[data-act="ger-det"][data-v="${v}"]`); r = await p.evaluate(() => document.querySelector('#main').innerText); t('detalle ' + v, r.includes(esp), r.slice(0, 200)); await p.click('[data-act="ger-volver"]'); }
  await p.locator('.ge-cols button').nth(4).click(); r = await ks(p); t('tocar un mes lo muestra completo', r[0].includes('$ 2 M') && r[0].includes('Sin gastos en'), r[0]);
  t('un mes sin viajes con solicitud lo dice', r[1].includes('Sin datos'), r[1]);
  r = await p.evaluate(async () => { let n = 0; const o = FBX.M.getDocsFromServer; try { FBX.M = { ...FBX.M, getDocsFromServer: (...a) => { n++; return o(...a); } }; } catch {} GER.mes = ''; GER.viejos = {}; GER.de = ''; await gerLeerViejos(); return n; });
  t('los meses viejos no se vuelven a leer: quedan en el equipo', r === 0, r);
  t('sin errores', !errs.length, errs.join(' | ')); await ctx.close();
}
{
  const { p, errs, ctx } = await abrir(ADM, { width: 1360, height: 850 }); let r; await entrar(p); t('el administrador también la ve, en cuatro columnas', (await ks(p)).length === 4 && await p.evaluate(() => new Set([...document.querySelectorAll('.ge-k')].map(x => x.offsetTop)).size === 1)); await foto(p, 'pc-claro');
  await p.evaluate(() => { ADM.vista = 'rep'; REP.por = 'cliente'; REP._ini = 1; REP.mes = todayISO().slice(0, 7); render(); }); t('da el mismo costo que Reportes', (r = await p.evaluate(() => sum(repGrupos(repFilas()), o => o.emp + o.sis + o.ret))) === 1250000, r);
  t('el permiso se puede quitar a Gerencia', await p.evaluate(() => { const c = JSON.parse(JSON.stringify(central())); c.perfilesDef.p_ger.pr = 5; const g = limpiarCentral(c).perfilesDef.p_ger; return g.pr === 5 && !g.p.ger; }));
  t('sin errores (administrador)', !errs.length, errs.join(' | ')); await ctx.close();
}
{ const { p, ctx } = await abrir(ADM, { width: 400, height: 860 }, 'dark'); await entrar(p); await foto(p, 'cel-oscuro'); await ctx.close(); }
{ const { p, ctx } = await abrir(ANA); t('Ingeniería no la ve', await p.evaluate(() => { try { cerrarSheet(); } catch {} abrirMenu(); return !puede('ger') && !document.querySelector('#drawer [data-v="ger"]'); })); await ctx.close(); }
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
