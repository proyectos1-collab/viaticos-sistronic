// 1.67 (caso Fanalca, LG-0009 y LG-0012): el saldo a favor de un corte no pasa como anticipo negativo al corte siguiente.
// Las que ya están revisadas se leen corregidas y su Excel de Drive se corrige al abrirlas, sin tocar firma ni consecutivo.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc } from 'firebase/firestore';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '', VIEJO = process.env.VIEJO || ''; // VIEJO: Excel sacado con la 1.66, para comparar
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = p === '/viejo.html' ? process.env.INDEX_VIEJO : path.join(RAIZ, p); if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(8782, r));
const JA = 'jaime@sistronic.com.co', ANA = 'administracion@sistronic.com.co', AD = 'proyectos1@sistronic.com.co', D = '2026-12-22';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const leg = (k, num, d) => ({ email: JA, nombre: 'Jaime Prueba', driveId: 'drv-' + k, fichaId: 'vF:' + k, viajeId: 'vF', corteId: k, clase: 'parcial', estado: 'aprobado', enviado: D + 'T15:00:00.000Z', enviadoMs: Date.now(), envios: 1, nota: '', decididoPor: ANA, decididoEn: D + 'T16:00:00.000Z', firmado: 'si', ruta: 'adm', num, cons: 'LG-00' + String(num).padStart(2, '0'), aprob: { firma: PNG, nombre: 'Ana', rev: 1 },
  d: JSON.stringify({ app: 'viaticos-sistronic', viajeId: 'vF', corteId: k, clase: 'parcial', trabajador: 'Jaime Prueba', email: JA, cliente: 'Fanalca', cot: '414', servicio: 'Cambio de relevos', ciudad: 'Yumbo', inicio: D, fin: D, anticipos: [], archivos: [{ id: 'xl-' + k, nombre: k + '.xlsx', link: 'https://x' }], nFotos: 1, ...d }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'legalizaciones', JA + '__k1'), leg('k1', 9, { tipoLeg: 'Legalización parcial (Corte 1 - diciembre 2026)', nGastos: 1, total: 32640, anticipo: 0, saldo: -32640, lineas: [{ d: 'Peajes', n: 1, t: 32640, f: 'P1' }] }));
  await setDoc(doc(d, 'legalizaciones', JA + '__k2'), leg('k2', 12, { tipoLeg: 'Legalización parcial (Corte 2 - diciembre 2026)', nGastos: 2, total: 73500, anticipo: -32640, saldo: -106140, lineas: [{ d: 'Almuerzo', n: 2, t: 73500, f: '2 facturas' }] })); });
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 420, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
let excel = null, bajadas = 0; const errs = [];
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => /files\/xl-k2\?alt=media/.test(r.request().url()) && excel ? (bajadas++, r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: excel })) : r.abort());
await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, AD);
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
const listo = async u => { await p.goto('http://localhost:8782/' + u); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo() && ADM.fichas.length >= 2, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500); };
// El viaje de Jaime con sus dos cortes revisados, y el Excel del corte 2
const armar = () => p.evaluate(async ([D, PNG]) => {
  const g = (id, valor, corte, sub) => ({ id, fecha: D, concepto: 'Alimentación', sub, proveedor: 'P ' + id, valor, pagadoPor: 'Empleado', factura: 'F-' + id, soporte: 'Sí', corte });
  const rev = cons => ({ estado: 'aprobado', fecha: D + 'T16:00:00.000Z', por: 'administracion@sistronic.com.co', rev: true, firmaAprob: PNG, aprobNombre: 'Ana', cons, nota: '' });
  const v = { id: 'vF', cliente: 'Fanalca', cot: '414', os: '1', servicio: 'Cambio de relevos', ciudad: 'Yumbo', inicio: D, fin: D, trabajador: 'Jaime Prueba', cedula: '1', anticipos: [], anticipo: 0,
    cortes: [{ id: 'k1', n: 1, desde: D, hasta: D, revision: rev('LG-0009') }, { id: 'k2', n: 2, desde: D, hasta: D, revision: rev('LG-0012') }], gastos: [g('a', 32640, 'k1', 'Desayuno'), g('b', 40000, 'k2', 'Almuerzo'), g('c', 33500, 'k2', 'Cena')] };
  S.viajes = [v]; S.activo = 'vF'; recalcAnticipos();
  const { blob } = await exportarExcel(true, vistaCorte(v, v.cortes[1])), sin = { ...v, cortes: [...v.cortes], anticipos: [{ id: 'q', valor: 100000, destino: 'empleado', fecha: D }], anticipo: 100000 };
  return { xl: Array.from(new Uint8Array(await blob.arrayBuffer())), cad: cadenaCortes(v).filas.map(x => [x.anticipo, x.gastado, x.saldo]), con: cadenaCortes(sin).filas.map(x => [x.anticipo, x.gastado, x.saldo]), abierta: vistaAbierta(v).anticipo, tot: filasResumenCortes(v).total[8] };
}, [D, PNG]);
if (process.env.INDEX_VIEJO) { await listo('viejo.html'); fs.writeFileSync(VIEJO, Buffer.from((await armar()).xl)); }

await listo('');
const A = await armar();
console.log('Cuentas de los cortes');
t('cada corte lleva solo lo suyo: 0/32.640 y 0/73.500', JSON.stringify(A.cad) === '[[0,32640,-32640],[0,73500,-73500]]', JSON.stringify(A.cad));
t('si sobra anticipo, sí pasa al corte siguiente', JSON.stringify(A.con) === '[[100000,32640,67360],[67360,73500,-6140]]', JSON.stringify(A.con));
t('lo que falta por legalizar no arranca con deuda y el total del proyecto no cambia', A.abierta === 0 && A.tot === -106140, JSON.stringify([A.abierta, A.tot]));

console.log('Las dos que ya están revisadas');
// Excel como lo dejaba la 1.66: el bueno con las casillas de la deuda
excel = VIEJO && fs.existsSync(VIEJO) ? fs.readFileSync(VIEJO) : Buffer.from(await p.evaluate(async a => { const z = await JSZip.loadAsync(new Uint8Array(a)); for (const [n, cs] of [[1, [['I4', -32640], ['B10', -32640], ['F10', -106140]]], [2, [['C13', -32640], ['C14', -106140]]], [4, [['F17', -32640]]]]) { const f = `xl/worksheets/sheet${n}.xml`, h = hojaXML(await z.file(f).async('string')); cs.forEach(([r, x]) => h.set(r, x)); z.file(f, h.xml()); } return Array.from(await z.generateAsync({ type: 'uint8array' })); }, A.xl));
const R = await p.evaluate(async () => {
  window.SUB = []; GW.valido = () => true; GW.pedir = async () => 'falso';
  GW.api = async (m, u, b) => { const id = (u.match(/files\/([^?]+)/) || [])[1]; if (m === 'PATCH' && /upload/.test(u)) SUB.push([id, Array.from(new Uint8Array(await b.arrayBuffer()))]); return { id, capabilities: { canRemoveContentRestriction: true }, contentRestrictions: [{ readOnly: true, reason: 'x' }] }; };
  cerrarSheet(); cfgAbierta = true; abrirAdmin('legal'); const f = ADM.fichas.find(x => x.cons === 'LG-0012'); ADM.abierta = f.id; $('#main').innerHTML = vFichaDetalle(f);
  const uno = ADM.fichas.find(x => x.cons === 'LG-0009');
  return { d: [f.d.anticipo, f.d.total, f.d.saldo], d1: [uno.d.anticipo, uno.d.total, uno.d.saldo], est: [f.p.estado, f.cons, f.p.decididoEn], txt: $('#main').innerText.replace(/\u00a0/g, ' '), pag: Object.fromEntries(pagLista().map(x => [x.f.cons, x.favor])) };
});
if (OUT) await p.screenshot({ path: OUT + '/1-corte2.png' });
t('LG-0012: anticipo $0, legalizado $73.500, a favor $73.500', JSON.stringify(R.d) === '[0,73500,-73500]' && !/-\$ 32\.640|106\.140/.test(R.txt) && /73\.500/.test(R.txt), R.txt.slice(0, 700));
t('dice que lo del corte anterior va con esa legalización', /corte anterior quedó con \$ 32\.640/.test(R.txt), R.txt.slice(0, 1500));
t('LG-0009 queda igual: $32.640 a favor', JSON.stringify(R.d1) === '[0,32640,-32640]');
t('siguen revisadas, con su consecutivo', R.est[0] === 'aprobado' && R.est[1] === 'LG-0012' && R.est[2] === D + 'T16:00:00.000Z', JSON.stringify(R.est));
t('por pagar: $32.640 y $73.500, sin repetir', R.pag['LG-0009'] === 32640 && R.pag['LG-0012'] === 73500, JSON.stringify(R.pag));
await p.waitForFunction(() => SUB.length > 0, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
const X = await p.evaluate(async bueno => {
  const leer = async a => { const z = await JSZip.loadAsync(new Uint8Array(a)), o = {}; for (const n of Object.keys(z.files).sort()) if (!z.files[n].dir) { if (/worksheets\/sheet\w+\.xml$/.test(n)) { const doc = new DOMParser().parseFromString(await z.file(n).async('string'), 'application/xml'); o[n] = [...doc.getElementsByTagName('c')].filter(c => c.textContent !== '').map(c => c.getAttribute('r') + '=' + c.textContent + '/' + (c.getAttribute('s') || '')).join('|') + (/<sheetProtection/.test(await z.file(n).async('string')) ? 'P' : ''); } else o[n] = (await z.file(n).async('uint8array')).length; } return o; };
  if (!SUB.length) return { n: 0 };
  const a = await leer(SUB[0][1]), c = await leer(bueno), dif = [...new Set([...Object.keys(a), ...Object.keys(c)])].filter(k => a[k] !== c[k]);
  return { n: SUB.length, id: SUB[0][0], dif, lg: /LG-0012/.test(a['xl/worksheets/sheet4.xml']), det: dif.map(k => { const y = new Set(String(c[k]).split('|')); return k + ': ' + String(a[k]).split('|').filter(q => !y.has(q)).slice(0, 5).join(' ; '); }) };
}, A.xl);
t('se corrigió una sola vez el Excel de la LG-0012', X.n === 1 && X.id === 'xl-k2', JSON.stringify(X));
t('quedó idéntico al correcto en todas sus hojas, con firma, LG y protección', X.n && !X.dif.length && X.lg, JSON.stringify(X));
excel = Buffer.from(await p.evaluate(() => SUB[0] ? SUB[0][1] : []));
const otra = await p.evaluate(async () => { const n = SUB.length; FICHAS_DRIVE.clear(); CONS_ARREGLADOS.clear(); delete CORTE_XL[ADM.fichas.find(x => x.cons === 'LG-0012').id]; vFichaDetalle(ADM.fichas.find(x => x.cons === 'LG-0012')); await new Promise(r => setTimeout(r, 2500)); return SUB.length - n; });
t('si se vuelve a abrir, ya no hay nada que cambiar', otra === 0 && bajadas >= 2, String([otra, bajadas]));
// 1.69: se ve en pantalla si quedó, y si no, por qué
const ver = () => p.evaluate(() => $('#corte-xl').innerText.replace(/\s+/g, ' '));
const abrirF = v => p.evaluate(async v => { const f = ADM.fichas.find(x => x.cons === 'LG-0012'); GW.valido = () => v; delete CORTE_XL[f.id]; FICHAS_DRIVE.clear(); ADM.abierta = f.id; $('#main').innerHTML = vFichaDetalle(f); await new Promise(r => setTimeout(r, 300)); }, v);
await abrirF(true); await p.waitForFunction(() => /ya está corregido/.test($('#corte-xl').innerText), null, { timeout: 8000 }).catch(() => {});
t('1.69: dice que el Excel ya está corregido', /ya está corregido/.test(await ver()), await ver());
await abrirF(false); t('1.69: sin permiso de Google no lo intenta solo y ofrece el botón', /Toque el botón/.test(await ver()) && await p.locator('[data-act="corte-xl"]').count() === 1, await ver());
const guardado = excel; excel = null; await p.evaluate(() => { GW.valido = () => true; });
await p.evaluate(() => $('[data-act="corte-xl"]').click()); await p.waitForFunction(() => /No se pudo/.test($('#corte-xl').innerText), null, { timeout: 8000 }).catch(() => {});
t('1.69: si falla dice el motivo y deja reintentar', /No se pudo corregir el Excel de Drive: .+Corregir el Excel/.test(await ver()), await ver());
if (OUT) { await p.evaluate(() => $('#corte-xl').scrollIntoView({ block: 'center' })); await p.screenshot({ path: OUT + '/2-aviso.png' }); }
excel = guardado; await p.evaluate(() => $('[data-act="corte-xl"]').click()); await p.waitForFunction(() => /ya está corregido/.test($('#corte-xl').innerText), null, { timeout: 8000 }).catch(() => {});
t('1.69: al reintentar queda corregido', /ya está corregido/.test(await ver()), await ver());
const cola = await p.evaluate(async () => { const l = []; await Promise.all([1, 2].map(i => editarExcelDrive('xl-k2', async () => { l.push('a' + i); await new Promise(r => setTimeout(r, 100)); l.push('b' + i); return false; }, true))); return l.join(); });
t('dos cambios al mismo Excel van uno detrás del otro', cola === 'a1,b1,a2,b2', cola);
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
