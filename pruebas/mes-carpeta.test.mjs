// 1.56: en Servicios diarios el mes de la carpeta y del Excel sale de la primera factura del viaje, no de la fecha de inicio.
// Correr: node mes-carpeta.test.mjs (no necesita Firebase). Caso Sebastián: inicio 26/10 por una factura de octubre que ya borró.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const ctx = await b.newContext({ serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.addInitScript(() => localStorage.setItem('g:email', 'sebastian@sistronic.com.co'));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8782/'); await p.waitForFunction(() => typeof carpetaProyecto === 'function', null, { timeout: 30000 });

const R = await p.evaluate(() => {
  const g = (fecha, valor = 1000) => ({ id: uid(), fecha, valor, concepto: 'Transporte' });
  const base = { tipo: 'servicios', servicio: SERV, trabajador: 'Sebastián Bueno', inicio: '2026-10-26', fin: '2026-12-03' };
  const conOct = nuevoViaje({ ...base, gastos: [g('2026-10-26'), g('2026-11-03')] });
  const sinOct = nuevoViaje({ ...base, gastos: [g('2026-11-13'), g('2026-11-03'), g('2026-12-02')] });
  const vacio = nuevoViaje({ ...base, gastos: [] });
  const malaFecha = nuevoViaje({ ...base, gastos: [g('2025-11-03'), g('2026-11-20')] });
  const proyecto = nuevoViaje({ cot: '12-3', cliente: 'Cliente', servicio: 'Montaje', inicio: '2026-10-26', fin: '2026-12-03', gastos: [g('2026-11-03')] });
  const f1 = firmaVivo(conOct); conOct.gastos.shift(); const f2 = firmaVivo(conOct);
  return { conOct: carpetaProyecto(nuevoViaje({ ...base, gastos: [g('2026-10-26'), g('2026-11-03')] })), sinOct: carpetaProyecto(sinOct), xlsx: nombreArchivoViaje(sinOct), vacio: carpetaProyecto(vacio), malaFecha: carpetaProyecto(malaFecha), proyecto: carpetaProyecto(proyecto), trasBorrar: carpetaProyecto(conOct), firmaCambia: f1 !== f2, anio: anioViaje(sinOct), ver: APP_VERSION };
});
t('con una factura de octubre la carpeta dice octubre', R.conOct === 'Servicios diarios - Sebastián Bueno - octubre 2026', R.conOct);
t('sin facturas de octubre la carpeta dice noviembre (la primera factura)', R.sinOct === 'Servicios diarios - Sebastián Bueno - noviembre 2026', R.sinOct);
t('el Excel también dice noviembre', R.xlsx === 'Servicios diarios Sebastián Bueno noviembre 2026', R.xlsx);
t('al borrar la factura de octubre el nombre pasa a noviembre', R.trasBorrar === 'Servicios diarios - Sebastián Bueno - noviembre 2026', R.trasBorrar);
t('y la firma cambia, así la carpeta de Drive se renombra en la próxima subida', R.firmaCambia);
t('sin facturas usa la fecha de inicio', R.vacio === 'Servicios diarios - Sebastián Bueno - octubre 2026', R.vacio);
t('una factura con fecha fuera del viaje no cuenta', R.malaFecha === 'Servicios diarios - Sebastián Bueno - noviembre 2026', R.malaFecha);
t('los proyectos (COT) no cambian', R.proyecto === 'COT 12-3 Cliente - Montaje', R.proyecto);
t('la carpeta del año sigue por la fecha de inicio', R.anio === '2026', R.anio);
t('versión 1.56 o posterior', parseFloat(R.ver) >= 1.56, R.ver);
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
