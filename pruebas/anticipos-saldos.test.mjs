// 1.45/1.57: Anticipos por persona usa las legalizaciones revisadas aunque la persona no haya abierto la app; el saldo a favor ya no se cruza solo: Administración lo cruza a mano. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8781);
const b = await chromium.launch();
async function abrir(email, antes) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8781/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8781/');
  await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
const JA = 'jaime@sistronic.com.co', ANA = 'ana@sistronic.com.co', PE = 'pedro@sistronic.com.co', hoy = new Date().toISOString().slice(0, 10);
const vj = (id, titulo, total, est, rev) => ({ id, titulo, cliente: 'Bime', cot: titulo, inicio: '2026-11-17', fin: '2026-11-26', centro: '', anticipos: [{ fecha: '2026-11-17', valor: total, destino: 'empleado' }], empleado: total, tarjeta: 0, total, gastado: 0, legalizado: 0, pendiente: total, desde: '2026-11-17', dias: 23, enRevision: rev, estado: est });
const leg = (e, nombre, viajeId, total, anticipo, cons) => ({ email: e, nombre, driveId: 'drv-' + viajeId, fichaId: viajeId + ':viaje', viajeId, corteId: '', clase: 'unica', estado: 'aprobado', enviado: hoy + 'T10:00:00.000Z', enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: 'administracion@sistronic.com.co', decididoEn: hoy + 'T12:00:00.000Z', firmado: '', ruta: 'adm', num: 5, cons,
  d: JSON.stringify({ app: 'viaticos-sistronic', viajeId, corteId: '', clase: 'unica', tipoLeg: 'Legalización de viáticos', trabajador: nombre, email: e, cliente: 'Bime', cot: { vA: '110426HS-18', vC: '9-1', vD: '5-5' }[viajeId], inicio: '2026-11-17', fin: '2026-11-26', total, anticipo, saldo: anticipo - total, anticipos: [] }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  // Jaime todavía no abre la app: su resumen dice que la legalización sigue enviada (en revisión)
  await setDoc(doc(d, 'usuarios', JA), { email: JA, nombre: 'Jaime Andres Vivas Mosquera', viajes: [vj('vA', 'Bime · COT 110426HS-18', 400000, 'enviada', true), { ...vj('vB', 'Bime · COT 120126HS-202 V1', 500000, 'sin enviar', false), inicio: hoy, fin: hoy, desde: hoy, dias: 0 }] });
  await setDoc(doc(d, 'usuarios', ANA), { email: ANA, nombre: 'Ana Prueba', viajes: [{ ...vj('vC', 'Imec · COT 9-1', 100000, 'aprobada', false), legalizado: 100000, pendiente: 0, dias: 0 }] });
  await setDoc(doc(d, 'legalizaciones', JA + '__vA'), leg(JA, 'Jaime Andres Vivas Mosquera', 'vA', 718002, 400000, 'LG-0005'));
  await setDoc(doc(d, 'legalizaciones', ANA + '__vC'), leg(ANA, 'Ana Prueba', 'vC', 163000, 100000, 'LG-0003'));
  // Pedro: $100.000 a favor y solo $30.000 sin legalizar en otro viaje → Administración cruza $30.000 y se le pagan $70.000
  await setDoc(doc(d, 'usuarios', PE), { email: PE, nombre: 'Pedro Prueba', viajes: [{ ...vj('vD', 'Abbott · COT 5-5', 200000, 'aprobada', false), legalizado: 200000, pendiente: 0, dias: 0 }, { ...vj('vE', 'Abbott · COT 6-6', 30000, 'sin enviar', false), desde: hoy, dias: 0 }] });
  await setDoc(doc(d, 'legalizaciones', PE + '__vD'), leg(PE, 'Pedro Prueba', 'vD', 300000, 200000, 'LG-0006'));
});
console.log('1.57: el saldo a favor ya no se cruza solo; Administración lo cruza a mano con un anticipo sin legalizar');
const cruzar = async (p, e, viaje, valor) => {
  await p.evaluate(([e, viaje]) => { const x = pagLista().find(y => y.e === e); PAGV.f = x.espera ? 'esp' : 'pend'; PAGV.abierta = x.f.fs; PAGV.cruAbierto = x.f.fs; PAGV.cruV = viaje; render(); }, [e, viaje]); await p.waitForTimeout(300);
  const hay = await p.evaluate(() => !!$('#cru-viaje'));
  if (valor != null) await p.fill('#cru-valor', String(valor));
  const n = await p.evaluate(() => Object.keys(PAGOS).length);
  await p.click('[data-act="cru-guardar"]');
  await p.waitForFunction(n => Object.keys(PAGOS).length > n, n, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(400);
  return hay;
};
{
  const { p, errs, ctx } = await abrir('proyectos1@sistronic.com.co');
  await p.waitForFunction(() => USR.lista.length >= 3 && ADM.fichas.length >= 3, null, { timeout: 20000 }).catch(() => {});
  await p.evaluate(() => { cerrarSheet(); cfgAbierta = true; abrirAdmin('anticipos'); }); await p.waitForTimeout(500);
  let ja = await p.evaluate(e => { const x = antPersonas().find(y => y.u.email === e); return x && { leg: x.t.legalizado, pend: x.t.pendiente, cru: x.t.cruzado, vA: x.vs.find(v => v.id === 'vA'), vB: x.vs.find(v => v.id === 'vB') }; }, JA);
  t('el viaje revisado de Jaime cuenta como legalizado', ja && ja.vA.legalizado === 400000 && ja.vA.pendiente === 0 && ja.vA.estado === 'revisada', JSON.stringify(ja && ja.vA));
  t('el anticipo nuevo de $500.000 NO se cruza solo (caso Sebastián)', ja && !ja.vB.cruzado && ja.vB.pendiente === 500000 && !ja.cru, JSON.stringify(ja && ja.vB));
  // 1.68: se ve lo que de verdad legalizó, no lo que cabía en el anticipo
  const verAnt = async () => { await p.evaluate(e => { cfgAbierta = true; ANTV.per = e; abrirAdmin('anticipos'); }, JA); await p.waitForTimeout(300); return p.evaluate(() => $('#main').innerText.replace(/\u00a0/g, ' ')); };
  let tx = await verAnt();
  t('1.68: la LG-0005 muestra Legalizado $718.002 y $318.002 a favor', /HS-18[\s\S]*Entregado \$ 400\.000\s+Legalizado \$ 718\.002\s+Sin legalizar \$ 0\s+A favor de la persona \$ 318\.002/.test(tx), tx);
  t('1.68: el total de Jaime también (entregado $900.000, legalizado $718.002, sin legalizar $500.000)', /Entregado \$ 900\.000 · Legalizado \$ 718\.002/.test(tx) && /tienen? hoy\)\s+\$ 500\.000/i.test(tx), tx);
  if (OUT) await p.screenshot({ path: OUT + '/1-anticipos-jaime.png', fullPage: true });
  await p.evaluate(() => { ANTV.per = ''; cfgAbierta = true; abrirAdmin('pagos'); }); await p.waitForTimeout(500);
  let pg = await p.evaluate(() => Object.fromEntries(pagLista().map(x => [x.e.split('@')[0], [x.debe, x.cruzado, x.espera]])));
  t('sin cruzar: Jaime tiene $318.002 a favor (en espera)', JSON.stringify(pg.jaime) === '[318002,0,500000]', JSON.stringify(pg));
  t('sin cruzar: Pedro tiene $100.000 a favor (en espera)', JSON.stringify(pg.pedro) === '[100000,0,30000]', JSON.stringify(pg));
  await p.evaluate(e => { const x = pagLista().find(y => y.e === e); PAGV.f = 'esp'; PAGV.abierta = x.f.fs; render(); }, JA); await p.waitForTimeout(300);
  const form = await p.evaluate(() => ({ hay: !!$('.cru-form'), ops: [...document.querySelectorAll('#cru-viaje option')].map(o => o.textContent) }));
  t('al abrir el saldo de Jaime sale "Cruzar con un anticipo sin legalizar" con su viaje de Bime', form.hay && form.ops.length === 1 && /120126HS-202/.test(form.ops[0]) && /500\.000/.test(form.ops[0]), JSON.stringify(form));
  if (OUT) { await p.evaluate(() => { document.querySelector('.cru-form').open = true; $('#toast').hidden = true; }); await p.locator('.pag-it', { has: p.locator('.cru-form') }).screenshot({ path: OUT + '/2-cruzar-a-mano.png' }); }
  // Más de lo que tiene sin legalizar: no deja
  await cruzar(p, PE, 'vE', 50000);
  pg = await p.evaluate(() => Object.fromEntries(pagLista().map(x => [x.e.split('@')[0], [x.debe, x.cruzado, x.espera]])));
  t('no deja cruzar más de lo que el anticipo tiene sin legalizar', JSON.stringify(pg.pedro) === '[100000,0,30000]', JSON.stringify(pg));
  await cruzar(p, JA, 'vB', null); await cruzar(p, PE, 'vE', null);
  pg = await p.evaluate(() => Object.fromEntries(pagLista().map(x => [x.e.split('@')[0], [x.debe, x.cruzado, x.espera]])));
  t('Jaime: cruzados a mano los $318.002, no queda nada por pagar', JSON.stringify(pg.jaime) === '[0,318002,0]', JSON.stringify(pg));
  t('Pedro: se cruzan $30.000 y se le pagan $70.000', JSON.stringify(pg.pedro) === '[70000,30000,0]', JSON.stringify(pg));
  t('Ana sigue igual ($63.000 por pagar)', JSON.stringify(pg.ana) === '[63000,0,0]', JSON.stringify(pg));
  ja = await p.evaluate(e => { const x = antPersonas().find(y => y.u.email === e); return x && { leg: x.t.legalizado, pend: x.t.pendiente, cru: x.t.cruzado, vB: x.vs.find(v => v.id === 'vB') }; }, JA);
  t('en Anticipos por persona a Jaime le quedan $181.998 sin legalizar', ja && ja.vB.cruzado === 318002 && ja.pend === 181998 && ja.leg === 718002, JSON.stringify(ja));
  tx = await verAnt(); t('1.68: lo cruzado sale aparte de lo legalizado', /202 V1[\s\S]*Entregado \$ 500\.000\s+Legalizado \$ 0\s+🔁 \$ 318\.002 cruzado/.test(tx) && /Sin legalizar \$ 181\.998/.test(tx), tx);
  { const s = await p.evaluate(e => { const f = ADM.fichas.find(x => x.d.viajeId === 'vA'), n = { ...f, id: 'z', fs: 'z', d: { ...f.d, viajeId: 'vZ', total: 81500, anticipo: 500000, saldo: 418500 }, p: { ...f.p, viajeId: 'vZ' } }; ADM.fichas.push(n); const r = antReal(e, { id: 'vZ', total: 500000, legalizado: 500000 }); ADM.fichas.pop(); return r; }, JA);
    t('1.68: revisada con plata de sobra: legalizado $81.500 y le sobró $418.500', JSON.stringify(s) === '{"legReal":81500,"aFavor":0,"sobro":418500}', JSON.stringify(s)); }
  await p.evaluate(() => { ANTV.per = ''; cfgAbierta = true; abrirAdmin('pagos'); }); await p.waitForTimeout(300);
  const guardado = await p.evaluate(() => Object.values(PAGOS).filter(x => x.medio === 'Cruce con anticipo').map(x => [x.email.split('@')[0], x.viaje, x.valor]));
  t('el cruce queda en la base central con el viaje', JSON.stringify(guardado.sort()) === JSON.stringify([['jaime', 'vB', 318002], ['pedro', 'vE', 30000]]), JSON.stringify(guardado));
  await p.evaluate(() => { PAGV.f = 'pend'; PAGV.abierta = ''; render(); }); await p.waitForTimeout(300);
  { const tx = await p.evaluate(() => $('#main').innerText); t('el total por pagar es $133.000', /133\.000/.test(tx)); t('Pagado este mes no cuenta lo cruzado', /Pagado este mes\s*\$\s?0/.test(tx), tx.slice(0, 400)); }
  await p.evaluate(() => { PAGV.f = 'pag'; render(); }); await p.waitForTimeout(300);
  t('Jaime sale en Pagadas como cruzado', await p.evaluate(() => /Jaime/.test($('#main').innerText) && /318\.002 cruzado con anticipos \(Bime · COT 120126HS-202 V1\)/.test($('#main').innerText)), await p.evaluate(() => $('#main').innerText.slice(0, 900)));
  if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; window.scrollTo(0, 0); }); await p.screenshot({ path: OUT + '/3-cruzadas.png', fullPage: true }); }
  // Anular el cruce lo devuelve a lo que se debe
  const idJ = await p.evaluate(() => Object.values(PAGOS).find(x => x.medio === 'Cruce con anticipo' && x.email.startsWith('jaime'))._id);
  await p.evaluate(id => { const x = pagLista().find(y => y.e.startsWith('jaime')); PAGV.abierta = x.f.fs; PAGV.anulando = id; render(); }, idJ); await p.waitForTimeout(300);
  await p.fill('#pag-motivo', 'Prueba'); await p.click('[data-act="pag-anular-ok"]');
  await p.waitForFunction(id => PAGOS[id] && PAGOS[id].anulado, idJ, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300);
  pg = await p.evaluate(() => Object.fromEntries(pagLista().map(x => [x.e.split('@')[0], [x.debe, x.cruzado, x.espera]])));
  t('al anular el cruce, Jaime vuelve a tener $318.002 a favor', JSON.stringify(pg.jaime) === '[318002,0,500000]', JSON.stringify(pg));
  t('sin errores en la página', !errs.length, errs.join(' | '));
  await ctx.close();
}
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
