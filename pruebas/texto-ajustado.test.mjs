// 1.54: en la hoja Control de Gastos el texto que no cabe baja de línea y la fila crece; los Excel que ya están en Drive se arreglan igual.
// Correr: node texto-ajustado.test.mjs (no necesita Firebase ni Google). Con OUT=carpeta guarda los Excel de ejemplo.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') || f.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8783);
const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.addInitScript(e => { localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); }, 'ana@sistronic.com.co');
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8783/'); await p.waitForFunction(() => typeof exportarExcel === 'function' && typeof S !== 'undefined' && S, null, { timeout: 30000 });

const LARGA = 'OS 3225 y USE (Lafrancol y USE) · Item 1 cargado a la USE. El resto se carga a la OS de Lafrancol porque así lo pidió el cliente en la visita';
const R = await p.evaluate(async LARGA => {
  const g = (id, fecha, valor, x = {}) => ({ id, fecha, valor, pagadoPor: 'Empleado', soporte: 'Sí', concepto: 'Alimentación', sub: 'Almuerzo', proveedor: 'Restaurante ' + id, ...x });
  const v = { id: 'aj', cliente: 'Cliente Ejemplo', cot: '1-234', trabajador: 'Ana Prueba', cedula: '123', ciudad: 'Cali', lugar: 'Cali', inicio: '2026-11-02', fin: '2026-11-11', anticipo: 500000, anticipos: [],
    gastos: [g('a', '2026-11-02', 31900, { obs: 'Garantía' }), g('b', '2026-11-03', 216143, { obs: LARGA, desc: 'Almuerzo de trabajo con el equipo del cliente y el supervisor de mantenimiento' })] };
  const JSZip = await cargarScript('vendor/jszip.min.js', 'JSZip');
  const mirar = async bytes => { const z = await JSZip.loadAsync(bytes), x = await z.file('xl/worksheets/sheet1.xml').async('string'), st = await z.file('xl/styles.xml').async('string');
    const xfs = st.match(/<cellXfs count="(\d+)">([\s\S]*?)<\/cellXfs>/), lista = xfs[2].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g);
    const fila = n => { const m = x.match(new RegExp(`<row [^>]*r="${n}"[^>]*>`)); return m ? m[0] : ''; };
    const estilo = ref => { const m = x.match(new RegExp(`<c r="${ref}"[^>]*? s="(\\d+)"`)); return m ? lista[+m[1]] : ''; };
    return { f14: fila(14), f15: fila(15), f16: fila(16), m15: estilo('M15'), f15e: estilo('F15'), g15: estilo('G15'), cuenta: +xfs[1] === lista.length, s4: await z.file('xl/worksheets/sheet4.xml').async('string'), prot: /<sheetProtection/.test(x) }; };
  const nuevoU = new Uint8Array(await (await exportarExcel(true, v)).blob.arrayBuffer());
  const out = { nuevo: await mirar(nuevoU) };
  // Excel "viejo" (antes de la 1.54): se arma sin el ajuste
  const orig = ajustarTextoGastos; ajustarTextoGastos = async () => false;
  const viejoU = new Uint8Array(await (await exportarExcel(true, v)).blob.arrayBuffer()); ajustarTextoGastos = orig;
  out.viejo = await mirar(viejoU);
  const zv = await JSZip.loadAsync(viejoU); out.cambio = await excelDriveArreglar(zv);
  const arregladoU = await zv.generateAsync({ type: 'uint8array' }); out.arreglado = await mirar(arregladoU);
  out.segunda = await excelDriveArreglar(zv);
  out.nuevoSinCambio = await excelDriveArreglar(await JSZip.loadAsync(nuevoU));
  const otro = new JSZip(); otro.file('xl/worksheets/sheet1.xml', '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>'); otro.file('xl/styles.xml', '<styleSheet><cellXfs count="1"><xf/></cellXfs></styleSheet>'); out.otro = await ajustarTextoGastos(otro);
  out.lineas = [lineasTexto('corto', 38.14), lineasTexto(LARGA, 38.14), lineasTexto('a\nb', 38.14), lineasTexto('x'.repeat(80), 20)];
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  out.b64 = { nuevo: b64(nuevoU), viejo: b64(viejoU), arreglado: b64(arregladoU) };
  return out;
}, LARGA);
const alto = f => +((f.match(/ ht="([\d.]+)"/) || [])[1] || 0);
console.log('Cálculo de líneas');
t('texto corto: 1 línea; largo en Observaciones: 4; con salto: 2; palabra de 80 en ancho 20: 5', R.lineas.join(',') === '1,4,2,5', R.lineas.join(','));
console.log('Excel nuevo');
t('Observaciones (M) ajusta el texto y queda centrado en la fila', /wrapText="1"/.test(R.nuevo.m15) && /vertical="center"/.test(R.nuevo.m15), R.nuevo.m15);
t('Descripción (F) también ajusta, y el valor (G) conserva su formato de pesos', /wrapText="1"/.test(R.nuevo.f15e) && /numFmtId="164"/.test(R.nuevo.g15), R.nuevo.g15);
t('la fila con el texto largo crece (4 líneas = 60)', alto(R.nuevo.f15) === 60 && /customHeight="1"/.test(R.nuevo.f15), R.nuevo.f15);
t('las filas con texto corto quedan del alto normal', !alto(R.nuevo.f14) && !alto(R.nuevo.f16), R.nuevo.f14 + R.nuevo.f16);
t('el conteo de estilos cuadra y la hoja sigue protegida', R.nuevo.cuenta && R.nuevo.prot);
console.log('Excel que ya está en Drive');
t('el viejo no ajustaba el texto', !/wrapText/.test(R.viejo.m15) && !alto(R.viejo.f15), R.viejo.m15);
t('se arregla igual que el nuevo', R.cambio === true && alto(R.arreglado.f15) === 60 && /wrapText="1"/.test(R.arreglado.m15) && R.arreglado.cuenta, R.arreglado.f15);
t('no cambia la legalización FO-AD-03', R.arreglado.s4 === R.viejo.s4);
t('pasarlo dos veces no cambia nada', R.segunda === false);
t('un Excel ya nuevo no se vuelve a subir', R.nuevoSinCambio === false);
t('un Excel que no es de legalización no se toca', R.otro === false);
t('sin errores en la página', !errs.length, errs.join(' | '));
if (OUT) for (const [k, x] of Object.entries(R.b64)) fs.writeFileSync(path.join(OUT, `texto-ajustado-${k}.xlsx`), Buffer.from(x, 'base64'));
await b.close(); srv.close();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
