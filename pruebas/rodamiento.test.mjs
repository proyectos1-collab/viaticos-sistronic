// 1.81: rodamiento de comerciales desde el mapa. Google Maps es simulado: aquí se prueba lo de la app (km dentro y fuera de Cali, cuentas, legalización y Excel).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import fs from 'fs'; import path from 'path'; import http from 'http'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || ''; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const ADM = 'proyectos1@sistronic.com.co', HAM = 'hamilton@sistronic.com.co', ANA = 'ana@sistronic.com.co';
const KEY = 'AIzaPruebaPruebaPruebaPrueba123';
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [], perfiles: { [HAM]: 'com', [ANA]: 'ing' }, perfilesDef: { com: { nombre: 'Comercial', desc: '', p: { via: true, sol: true } } }, bloqueados: [],
    rod: { gas: 16300, key: KEY, base: { n: 'Sistronic', pid: 'pid_sistronic' }, veh: { [HAM]: { v: 'Motor 2000 cc', rc: 30, rf: 120, d: 850 } } } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  await setDoc(doc(d, 'config/avisos'), { directorio: [{ e: HAM, n: 'Hamilton Prueba' }, { e: ANA, n: 'Ana Prueba' }] });
  for (const [e, n] of [[ADM, 'Edison Prueba'], [HAM, 'Hamilton Prueba'], [ANA, 'Ana Prueba']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webmanifest': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8811);
// Google Maps simulado: pocos lugares y rutas en línea recta con un 20 % más de distancia; dibuja lo que la app le manda
const GOOGLE = `(() => { const P = { pid_sistronic: [3.5075, -76.5125], pid_genfar: [3.4480, -76.5130], pid_palmira: [3.5300, -76.3000], pid_jamundi: [3.2600, -76.5400] }, N = { pid_genfar: ['Genfar', 'Cali'], pid_palmira: ['Cliente Palmira', 'Palmira, Valle del Cauca'], pid_jamundi: ['Cliente Jamundí', 'Jamundí, Valle del Cauca'] };
  const X = window.GX = { rutas: [], busq: 0, dibujos: [] }; class Map { constructor(el) { X.mapa = this; this.el = el; el.innerHTML = '<div style="background:#e8ece4;width:100%;height:100%"></div>'; this.ev = {}; } addListener(k, f) { this.ev[k] = f; } fitBounds() { pinta(); } }
  const pinta = () => { const m = X.mapa, T = X.dibujos.filter(d => d.o.map === m), L = T.flatMap(d => d.o.path || (d.o.position ? [d.o.position] : [])); if (!m || !L.length) return; const xs = L.map(p => p.lng), ys = L.map(p => p.lat), w = m.el.clientWidth, h = m.el.clientHeight, k = Math.min(w / (Math.max(...xs) - Math.min(...xs) + .03), h / (Math.max(...ys) - Math.min(...ys) + .03)), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2, q = p => ((p.lng - cx) * k + w / 2).toFixed(1) + ',' + ((cy - p.lat) * k + h / 2).toFixed(1);
    m.el.innerHTML = '<svg width="' + w + '" height="' + h + '" style="background:#eef0ea">' + T.map(d => d.o.paths ? '<polygon points="' + d.o.paths.map(q).join(' ') + '" fill="#257de0" fill-opacity=".12" stroke="#1b5fae"/>' : d.o.path ? '<polyline points="' + d.o.path.map(q).join(' ') + '" fill="none" stroke="' + d.o.strokeColor + '" stroke-width="5"/>' : '<g transform="translate(' + q(d.o.position) + ')"><circle r="11" fill="#d93025"/><text y="4" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">' + d.o.label.text + '</text></g>').join('') + '</svg>'; };
  class Capa { constructor(o) { this.o = o; X.dibujos.push(this); } setMap(m) { if (!m) X.dibujos = X.dibujos.filter(x => x !== this); } }
  class Polyline extends Capa {} class Marker extends Capa {} class Polygon extends Capa {}
  class Place { constructor(o) { this.id = o.id; } fetchFields() { return Promise.resolve({}); } } class AutocompleteSessionToken {}
  const tx = s => ({ toString: () => s });
  const AutocompleteSuggestion = { fetchAutocompleteSuggestions: async q => { X.busq++; return { suggestions: Object.entries(N).filter(([, n]) => n.join(' ').toLowerCase().includes(q.input.toLowerCase())).map(([id, n]) => ({ placePrediction: { placeId: id, text: tx(n.join(', ')), mainText: tx(n[0]), secondaryText: tx(n[1]), toPlace: () => new Place({ id }) } })) }; } };
  const ll = w => { const x = w.location || w; return x.id ? P[x.id] : [x.lat, x.lng]; };
  const Route = { computeRoutes: async q => { X.rutas.push(q); if (X.falla) throw new Error('REQUEST_DENIED: Routes API has not been used'); const p = [q.origin, ...q.intermediates, q.destination].map(ll), path = []; let m = 0;
    p.slice(1).forEach((b, i) => { const a = p[i]; for (let k = 0; k <= 50; k++) path.push({ lat: a[0] + (b[0] - a[0]) * k / 50, lng: a[1] + (b[1] - a[1]) * k / 50 }); m += Math.hypot((b[0] - a[0]) * 111195, (b[1] - a[1]) * 111195 * Math.cos(3.45 * Math.PI / 180)); });
    return { routes: [{ path, distanceMeters: Math.round(m * 1.2), viewport: {}, legs: p.slice(1).map((b, i) => ({ startLocation: { lat: p[i][0], lng: p[i][1] }, endLocation: { lat: b[0], lng: b[1] } })) }] }; } };
  window.google = { maps: { importLibrary: async () => ({ Map, Polyline, Marker, Polygon, Place, AutocompleteSessionToken, AutocompleteSuggestion, Route }) } }; window.rodMapaListo(); })();`;
const b = await chromium.launch(); const errs = [];
async function abrir(email, ancho = 420) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.request().url().startsWith('https://maps.googleapis.com/maps/api/js') ? r.fulfill({ contentType: 'text/javascript', body: GOOGLE }) : r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message)); await p.goto('http://localhost:8811/');
  await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForFunction(() => rodCfg().gas > 0, null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(1500);
  return p;
}
const shot = async (p, n, full) => { if (OUT) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, n), fullPage: !!full }); } };
const viajeDe = (p, x = {}) => p.evaluate(async x => { S.perfil = { ...(S.perfil || {}), trabajador: 'Hamilton Prueba', cedula: '1234567' }; const v = { ...nuevoViajeRod(), ...x }; S.viajes.push(v); S.activo = v.id; await guardar(); render(); function nuevoViajeRod() { return { id: uid(), cliente: 'Genfar', cot: '', os: '', servicio: 'Visitas', ciudad: 'Cali', trabajador: 'Hamilton Prueba', cedula: '1234567', inicio: todayISO(), fin: todayISO(), gastos: [], anticipos: [], efectivo: '' }; } return v.id; }, x);

const p = await abrir(HAM);
console.log('Cuentas');
const c10 = await p.evaluate(() => { const r = { gas: 16300, rc: 30, rf: 120, d: 850, peajes: 0 }; return [rodCuentas({ ...r, dentro: 10, fuera: 0 }), rodCuentas({ ...r, dentro: 0, fuera: 10 })]; });
t('10 km en Cali = $13.933, como la hoja de Andres', c10[0].gc === 5433 && c10[0].des === 8500 && c10[0].total === 13933, JSON.stringify(c10[0]));
t('10 km fuera = $9.858, como la hoja de Andres', c10[1].gf === 1358 && c10[1].total === 9858, JSON.stringify(c10[1]));
const L = await p.evaluate(() => ({ centro: rodDentro(-76.532, 3.4516), menga: rodDentro(-76.5125, 3.5075), uao: rodDentro(-76.52278, 3.35389), pance: rodDentro(-76.5365, 3.3457), unicentro: rodDentro(-76.5385, 3.3735), jamundi: rodDentro(-76.54, 3.26), palmira: rodDentro(-76.30, 3.53) }));
t('el centro y Unicentro son Cali; el norte (Sistronic), la Autónoma, Pance, Jamundí y Palmira son fuera', L.centro && L.unicentro && !L.menga && !L.uao && !L.pance && !L.jamundi && !L.palmira, JSON.stringify(L));
const K = await p.evaluate(() => { const a = [-76.5125, 3.5075], b = [-76.513, 3.448], x = rodPartir([a, b]), y = rodPartir([a, b, a]); return { x: [x.den, x.fue, x.tramos.length], tot: rodMetros(a, b), y: [y.den, y.fue] }; });
t('parte un tramo largo justo donde cruza el límite, y la vuelta suma lo mismo', K.x[0] > 0 && K.x[1] > 0 && K.x[2] === 2 && Math.abs(K.x[0] + K.x[1] - K.tot) < 1 && Math.abs(K.y[0] - 2 * K.x[0]) < 1, JSON.stringify(K));

console.log('Registrar');
t('el comercial ve Rodamiento en el menú', await p.evaluate(() => { abrirMenu(); const r = !!document.querySelector('#drawer [data-act="rod-ir"]'); return r; }));
await p.click('#drawer [data-act="rod-ir"]'); await p.waitForTimeout(300);
await viajeDe(p); await p.click('[data-act="rod-nuevo"]');
await p.waitForFunction(() => window.GX && GX.mapa, null, { timeout: 10000 });
t('la salida habitual sale puesta', await p.inputValue('[data-rod-pt="0"]') === 'Sistronic');
t('sin destino no se puede guardar', await p.isDisabled('#rod-ok'));
await p.fill('[data-rod-pt="1"]', 'palmira'); await p.waitForSelector('[data-rod-lugar]'); await shot(p, '1-buscar.png');
await p.click('[data-rod-lugar]'); await p.waitForFunction(() => ROD.f.dentro != null && !ROD.calc);
let f = await p.evaluate(() => ({ d: ROD.f.dentro, f: ROD.f.fuera, r: GX.rutas.at(-1), colores: [...new Set(GX.dibujos.map(x => x.o.strokeColor).filter(Boolean))].length }));
t('ida y vuelta: la ruta vuelve a la salida y usa la tarifa básica de Google', f.r.origin.id === 'pid_sistronic' && f.r.destination.id === 'pid_sistronic' && f.r.intermediates.length === 1 && f.r.routingPreference === 'TRAFFIC_UNAWARE');
const soloFuera = f;
await p.click('[data-act="rod-parada"]'); await p.fill('[data-rod-pt="1"]', 'genfar'); await p.waitForSelector('[data-rod-lugar]'); await p.click('[data-rod-lugar]'); await p.waitForFunction(() => ROD.f.pts.every(Boolean) && ROD.f.dentro != null && !ROD.calc);
f = await p.evaluate(() => ({ d: ROD.f.dentro, f: ROD.f.fuera, n: ROD.f.pts.map(x => x.n), m: GX.rutas.length }));
t('la parada queda antes del destino y pasar por Cali suma km de ciudad', f.n.join() === 'Sistronic,Genfar,Cliente Palmira' && f.d > soloFuera.d && f.f > 0, JSON.stringify(f));
await p.fill('#rod-peajes', '14000'); await p.waitForTimeout(100); await shot(p, '2-ruta.png');
await p.evaluate(() => { document.querySelector('.rod-hoja').scrollTop = 1e5; }); await shot(p, '3-valores.png');
await p.fill('#rod-cliente', 'Cliente Palmira'); await p.click('#rod-ok'); await p.waitForFunction(() => !ROD.f);
let g = await p.evaluate(() => viaje().gastos[0]);
const esp = Math.round(g.rod.dentro / 30 * 16300) + Math.round(g.rod.fuera / 120 * 16300) + Math.round(Math.round((g.rod.dentro + g.rod.fuera) * 10) / 10 * 850) + 14000;
t('queda como gasto de Transporte pagado por el empleado, con el valor de las fórmulas', g.valor === esp && g.concepto === 'Transporte' && g.pagadoPor === 'Empleado' && g.soporte === 'Excepción', JSON.stringify(g));
t('no se guardan coordenadas de Google, solo el nombre y su identificador', g.rod.pts.every(x => x.pid && x.lat === undefined));
t('el detalle va en el Excel y a quien aprueba', await p.evaluate(() => /km en Cali y .* km fuera \(Sistronic → Genfar → Cliente Palmira → Sistronic\)/.test(txtExtraGasto(viaje().gastos[0]))));
t('enlace para ver la ruta en Google Maps', await p.evaluate(() => rodEnlace(viaje().gastos[0].rod).startsWith('https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=Sistronic&origin_place_id=pid_sistronic')));
// el mismo recorrido el mismo día pide confirmar; el punto tocado en el mapa sirve
await p.click('[data-act="rod-nuevo"]'); await p.waitForFunction(() => ROD.mapa);
await p.evaluate(() => GX.mapa.ev.click({ latLng: { lat: () => 3.4516, lng: () => -76.532 } })); await p.waitForFunction(() => ROD.f.dentro != null && !ROD.calc);
t('tocar el mapa pone el destino', await p.inputValue('[data-rod-pt="1"]') === 'Punto en el mapa');
await p.fill('#rod-cliente', ''); await p.click('#rod-ok'); t('pide el cliente', /cliente/.test(await p.textContent('#rod-msg')));
await p.fill('#rod-cliente', 'Genfar'); await p.fill('#rod-fecha', '2031-01-01'); await p.click('#rod-ok'); t('no deja una fecha futura', /todavía no ha llegado/.test(await p.textContent('#rod-msg')));
await p.evaluate(() => { document.querySelector('#rod-fecha').value = todayISO(); }); await p.click('#rod-ok'); await p.waitForFunction(() => !ROD.f);
await p.click('[data-act="rod-nuevo"]'); await p.waitForFunction(() => ROD.mapa); await p.evaluate(() => GX.mapa.ev.click({ latLng: { lat: () => 3.4516, lng: () => -76.532 } })); await p.waitForFunction(() => ROD.f.dentro != null && !ROD.calc);
await p.click('#rod-ok'); t('avisa si repite el mismo recorrido el mismo día', /Ya registró/.test(await p.textContent('#rod-msg')) && await p.evaluate(() => viaje().gastos.length === 2));
await p.evaluate(() => { GX.falla = true; }); await p.click('[data-act="rod-iv"]'); await p.waitForFunction(() => ROD.err); t('si Google falla lo explica y no deja guardar', /Routes API/.test(await p.textContent('#rod-km')) && await p.isDisabled('#rod-ok')); await p.evaluate(() => { GX.falla = false; });
await p.click('.rod-hoja [data-close]'); await p.waitForTimeout(200); await shot(p, '4-mes.png');
t('la pantalla suma el mes', await p.evaluate(() => document.querySelector('.mini-kpis').textContent.includes(fmtCOP(viaje().gastos.reduce((a, x) => a + x.valor, 0)))));
const X = await p.evaluate(async () => { const XLSX = await cargarXLSX(), w = XLSX.read(rodLibro(XLSX, rodTodos(), '2026-12'), { type: 'array' }); return XLSX.utils.sheet_to_json(w.Sheets.Rodamiento, { header: 1 }); });
t('Excel con las columnas de la hoja y totales', X[3].slice(0, 9).join('|') === 'Fecha|Vendedor|Cliente / Destino|Kilometraje ciudad|Kilometraje por fuera|Peajes|Cálculo gasolina|Cálculo desgaste|Total reembolso' && X.at(-1)[8] === X[4][8] + X[5][8] && X[4][8] === X[4][5] + X[4][6] + X[4][7], JSON.stringify(X));
// corregir: abre el mapa con lo guardado y conserva la tarifa vieja
await p.evaluate(() => { CENTRAL.rod.gas = 20000; }); await p.click('.item[data-act="rod-editar"] >> nth=0'); await p.waitForFunction(() => ROD.mapa && ROD.f.dentro != null && !ROD.calc);
t('al corregir un recorrido conserva el precio de la gasolina con que se registró', await p.evaluate(() => ROD.f.tar.gas === 16300)); await p.click('.rod-hoja [data-close]');
await p.evaluate(() => { viaje().revision = { estado: 'enviado', enviado: new Date().toISOString() }; }); const bl = await p.evaluate(() => bloqueado(viaje().gastos[0]));
if (bl) { await p.evaluate(() => abrirGasto(viaje().gastos[0].id)); t('enviado: solo se consulta', await p.evaluate(() => !ROD.f && /Ver en Google Maps/.test(document.querySelector('#sheet').textContent))); await shot(p, '5-enviado.png'); } else t('enviado: solo se consulta', false, 'no quedó bloqueado');

console.log('Ingeniería y configuración');
const [pa, ad] = await Promise.all([abrir(ANA), abrir(ADM)]);
t('Ingeniería no ve Rodamiento', await pa.evaluate(() => { abrirMenu(); return !document.querySelector('#drawer [data-act="rod-ir"]') && !puedeRod(); }));
await ad.evaluate(() => { window.guardarCentral = guardarCentral = async x => guardarCentralFB(x); modoAdmin = false; tab = 'config'; cfgAbierta = true; render(); });
await ad.waitForFunction(() => /Hamilton Prueba/.test(document.querySelector('#main').textContent), null, { timeout: 8000 }).catch(async () => { await ad.evaluate(() => render()); });
t('el administrador ve el vehículo de cada comercial', /Hamilton Prueba/.test(await ad.textContent('#main')) && /30 km\/galón en Cali · 120 fuera/.test(await ad.textContent('#main')));
await ad.click('[data-act="rod-veh-ed"]'); await ad.fill('[data-rv="v"]', 'Motor 1600 cc'); await ad.fill('[data-rv="rc"]', '38,5'); await ad.locator('.rod-ed').scrollIntoViewIfNeeded(); await shot(ad, '6-configuracion.png');
await ad.click('[data-act="rod-veh-ok"]'); await ad.waitForFunction(() => admEstado && admEstado.estado !== 'guardando');
await ad.fill('#rod-gas', '16500'); await ad.click('[data-act="rod-cfg-guardar"]'); await ad.waitForTimeout(1500);
let E; await env.withSecurityRulesDisabled(async c => { E = (await getDoc(doc(c.firestore(), 'config/empresa'))).data(); });
t('se guarda en la base central sin perder lo demás', E.rod.gas === 16500 && E.rod.key === KEY && E.rod.base.pid === 'pid_sistronic' && E.rod.veh[HAM].rc === 38.5 && E.rod.veh[HAM].v === 'Motor 1600 cc' && E.perfiles[ANA] === 'ing', JSON.stringify(E.rod));
t('sin errores en la página', !errs.length, errs.join(' | '));
console.log(`\n${ok} bien, ${mal} mal`); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
