// 1.42: "Gastos por día" del Excel (hoja Resumen) solo con los días en que hubo gastos, y arreglo de los Excel que ya están en Drive.
// Correr: node por-dia.test.mjs (no necesita Firebase ni Google). Con OUT=carpeta guarda los Excel de ejemplo.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') || f.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.addInitScript(e => { localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); }, 'ana@sistronic.com.co');
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8782/'); await p.waitForFunction(() => typeof exportarExcel === 'function' && typeof S !== 'undefined' && S, null, { timeout: 30000 });

const R = await p.evaluate(async () => {
  // Viaje de 10 días (2 al 11 de noviembre) con gastos solo el 2, 5, 6 y 10, más uno fuera de las fechas (el 15)
  const g = (id, fecha, valor) => ({ id, fecha, valor, pagadoPor: 'Empleado', soporte: 'Sí', concepto: 'Alimentación', sub: 'Almuerzo', proveedor: 'Restaurante ' + id });
  const v = { id: 'pd', cliente: 'Cliente Ejemplo', cot: '1-234', trabajador: 'Ana Prueba', cedula: '123', ciudad: 'Cali', lugar: 'Cali', inicio: '2026-11-02', fin: '2026-11-11', anticipo: 500000, anticipos: [],
    gastos: [g('a', '2026-11-02', 35000), g('b', '2026-11-02', 15000), g('c', '2026-11-05', 120000), g('d', '2026-11-06', 42000), g('e', '2026-11-10', 80000), g('f', '2026-11-15', 9000)] };
  const JSZip = await cargarScript('vendor/jszip.min.js', 'JSZip'), X = await cargarXLSX();
  const leer = async bytes => { const wb = X.read(bytes, { type: 'array' }), h = wb.Sheets['Resumen'] || wb.Sheets[wb.SheetNames[1]], c = r => h[r] ? h[r].v : '';
    return { filas: Array.from({ length: 31 }, (_, i) => [c('K' + (5 + i)), c('L' + (5 + i)), c('M' + (5 + i))]).filter(x => x[0] !== '' && x[0] != null), tot: c('L36'), n: c('M36'), fuera: c('L37'), mayor: c('M38'), nota: c('K39') }; };
  const nuevo = new Uint8Array(await (await exportarExcel(true, v)).blob.arrayBuffer());
  const out = { nuevo: await leer(nuevo) };
  // Excel "viejo": la misma tabla con todos los días del viaje (los días sin gastos en 0)
  const zv = await JSZip.loadAsync(nuevo), h = hojaXML(await zv.file('xl/worksheets/sheet2.xml').async('string'));
  const tot = 292000; for (let i = 0; i < 10; i++) { const d = new Date(2026, 10, 2 + i), iso = toISO(d), t = v.gastos.filter(x => x.fecha === iso).reduce((a, x) => a + x.valor, 0), n = v.gastos.filter(x => x.fecha === iso).length; h.set('K' + (5 + i), serial(iso)); h.set('L' + (5 + i), t); h.set('M' + (5 + i), n); h.set('N' + (5 + i), t / tot); }
  h.set('K39', 'La tabla diaria cubre desde la fecha de inicio hasta la fecha de fin (máx. 31 días).');
  zv.file('xl/worksheets/sheet2.xml', h.xml());
  const viejo = await zv.generateAsync({ type: 'uint8array' }); out.viejo = await leer(viejo);
  const s4 = await zv.file('xl/worksheets/sheet4.xml').async('string'), s1 = await zv.file('xl/worksheets/sheet1.xml').async('string');
  out.cambio = await porDiaCompactar(zv);
  const arreglado = await zv.generateAsync({ type: 'uint8array' }); out.arreglado = await leer(arreglado);
  out.otrasIguales = s4 === await zv.file('xl/worksheets/sheet4.xml').async('string') && s1 === await zv.file('xl/worksheets/sheet1.xml').async('string');
  out.segunda = await porDiaCompactar(zv);
  out.nuevoSinCambio = await porDiaCompactar(await JSZip.loadAsync(nuevo));
  // un libro sin la tabla (Resumen de cortes u otro Excel) no se toca
  const otro = new JSZip(); otro.file('xl/worksheets/sheet2.xml', '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>'); out.otro = await porDiaCompactar(otro);
  // 1.43: viaje largo (5 de agosto a 3 de diciembre) con gastos el 2 de diciembre: la tabla vieja (31 días desde el inicio) quedaba vacía
  const vl = { ...v, id: 'pdl', inicio: '2026-08-05', fin: '2026-12-03', gastos: [g('l1', '2026-12-02', 14000), g('l2', '2026-12-02', 16000), g('l3', '2026-12-02', 62500)] };
  const largo = new Uint8Array(await (await exportarExcel(true, vl)).blob.arrayBuffer()); out.largo = await leer(largo);
  const zl = await JSZip.loadAsync(largo), hl = hojaXML(await zl.file('xl/worksheets/sheet2.xml').async('string'));
  for (let i = 0; i < 31; i++) ['K', 'L', 'M', 'N'].forEach(c => hl.set(c + (5 + i), '')); hl.set('L36', 0); hl.set('M36', 0); hl.set('L37', 92500); hl.set('M38', 0); hl.set('L38', '');
  zl.file('xl/worksheets/sheet2.xml', hl.xml()); out.largoVacio = await leer(await zl.generateAsync({ type: 'uint8array' }));
  out.largoCambio = await porDiaCompactar(zl); out.largoArreglado = await leer(await zl.generateAsync({ type: 'uint8array' }));
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  out.b64 = { nuevo: b64(nuevo), viejo: b64(viejo), arreglado: b64(arreglado) };
  return out;
});
const fechas = x => x.filas.map(f => f[0]).join(',');
const S = d => Math.round((Date.UTC(2026, 10, d) - Date.UTC(1899, 11, 30)) / 864e5);
console.log('Excel nuevo');
t('solo los 4 días con gastos (2, 5, 6 y 10 de noviembre)', fechas(R.nuevo) === [S(2), S(5), S(6), S(10)].join(','), fechas(R.nuevo));
t('totales del día bien (50.000, 120.000, 42.000, 80.000)', R.nuevo.filas.map(f => f[1]).join(',') === '50000,120000,42000,80000', JSON.stringify(R.nuevo.filas));
t('total 292.000 en 5 gastos', R.nuevo.tot === 292000 && R.nuevo.n === 5, JSON.stringify(R.nuevo));
t('el gasto del 15 queda en "Fuera del rango" (9.000)', R.nuevo.fuera === 9000, R.nuevo.fuera);
t('día de mayor gasto 120.000', R.nuevo.mayor === 120000, R.nuevo.mayor);
t('la nota explica que solo van los días con gastos', /solo los días/.test(R.nuevo.nota), R.nuevo.nota);
console.log('Excel que ya está en Drive');
t('el viejo traía los 10 días', R.viejo.filas.length === 10, R.viejo.filas.length);
t('se arregla: quedan solo los 4 días con gastos', R.cambio === true && fechas(R.arreglado) === fechas(R.nuevo), fechas(R.arreglado));
t('mismos totales y "fuera del rango" que antes', R.arreglado.tot === 292000 && R.arreglado.n === 5 && R.arreglado.fuera === 9000, JSON.stringify(R.arreglado));
t('no cambia la legalización FO-AD-03 ni el detalle de gastos', R.otrasIguales);
t('pasarlo dos veces no cambia nada', R.segunda === false);
t('un Excel ya nuevo no se vuelve a subir', R.nuevoSinCambio === false);
t('un Excel sin esa tabla no se toca', R.otro === false);
console.log('Viaje de más de 31 días');
t('Excel nuevo: sale el 2 de diciembre con 92.500 en 3 gastos', fechas(R.largo) === String(S(32)) && R.largo.filas[0][1] === 92500 && R.largo.filas[0][2] === 3 && R.largo.fuera === 0, JSON.stringify(R.largo));
t('el Excel de Drive que quedó vacío se arregla desde los gastos', R.largoVacio.filas.length === 0 && R.largoCambio === true && fechas(R.largoArreglado) === String(S(32)) && R.largoArreglado.tot === 92500 && R.largoArreglado.fuera === 0, JSON.stringify(R.largoArreglado));
t('sin errores en la página', !errs.length, errs.join(' | '));
if (OUT) for (const [k, x] of Object.entries(R.b64)) fs.writeFileSync(path.join(OUT, `por-dia-${k}.xlsx`), Buffer.from(x, 'base64'));
await b.close(); srv.close();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
