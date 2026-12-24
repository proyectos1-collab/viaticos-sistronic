// 1.74: una factura con el año equivocado o con fecha futura no se deja guardar ni enviar (caso Jaime: la IA leyó 2024 por 2026). Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8796);
const b = await chromium.launch();
async function abrir(email, antes) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8796/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8796/');
  await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return { p, errs, ctx };
}
const d = n => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const { p, errs, ctx } = await abrir('ana@sistronic.com.co');
const foto = async n => { if (OUT) { await p.evaluate(() => { $('#toast').hidden = true; }); await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const poner = (id, mas = {}) => p.evaluate(async ([id, ini, mas]) => { try { cerrarSheet(); } catch {} const v = nuevoViaje({ id, cliente: 'Cliente de ejemplo', cot: '1-2', os: '4512', servicio: 'Montaje', ciudad: 'Cali', trabajador: 'Ana Prueba', cedula: '1', inicio: ini, fin: ini, anticipos: [], cortes: [], ...mas }); S.viajes = [v]; S.activo = id; await guardar(); render(); }, [id, d(10), mas]);
const gasto = (id, fecha) => p.evaluate(async ([id, fecha]) => { viaje().gastos.push({ id, fecha, concepto: 'Alimentación', sub: 'Almuerzo', proveedor: 'X' + id, desc: '', valor: 10000, pagadoPor: 'Empleado', factura: id, soporte: 'Sí', obs: '', foto: false }); await guardar(); }, [id, fecha]);
const fin = () => p.evaluate(() => viaje().fin);
// La subida a Drive simulada: solo se revisa lo que se iba a enviar
await p.evaluate(() => { window.enviados = []; Android.uploadDrive = (b, nombre) => { enviados.push([nombre, viaje().fin]); }; Android.uploadDrive2 = Android.uploadDrive; subirFacturasPDF = async () => {}; destinoDrive = async () => ['x', '']; Android.web = false; publicarFicha = () => {}; });

const anio = Number(d(0).slice(0, 4)), malo = (anio - 2) + d(20).slice(4), bueno = d(20);
const aviso = () => p.evaluate(() => { const x = $('#g-fecha-mala'); return x ? x.innerText : ''; });
const nuevo = f => p.evaluate(f => { try { cerrarSheet(); } catch {} abrirGasto(); editando.valor = 15000; editando.proveedor = 'Restaurante Prueba'; editando.factura = '182'; editando.concepto = Object.keys(S.listas)[0]; editando.fecha = f; pintarGasto(); }, f);
const guarda = async () => { await p.evaluate(() => guardarGasto()); await p.waitForTimeout(500); return p.evaluate(() => viaje().gastos.map(g => g.fecha).join()); };

console.log('Al registrar'); await poner('v1');
await nuevo(malo);
t('avisa que el año está mal', /Revise la fecha/.test(await aviso()) && (await aviso()).includes(`Estamos en ${anio}`) && (await aviso()).includes(String(anio - 2)), await aviso());
t('no deja guardar', await guarda() === '', await guarda()); await p.evaluate(() => document.querySelector('#g-fecha').scrollIntoView({ block: 'center' })); await foto('1-alarma');
await p.click('[data-act="g-fecha-ok"]');
t('un toque la cambia al año correcto y quita la alarma', await p.evaluate(() => $('#g-fecha').value) === bueno && !await aviso(), await p.evaluate(() => $('#g-fecha').value));
t('y ya deja guardar', await guarda() === bueno);
await nuevo(d(-3)); t('una fecha futura tampoco pasa', /todavía no ha llegado/.test(await aviso()) && await guarda() === bueno, await aviso());
await p.fill('#g-fecha', (anio + 1) + d(0).slice(4)); await p.dispatchEvent('#g-fecha', 'change'); t('la alarma sale al escribir la fecha', /todavía no ha llegado/.test(await aviso()));
await p.fill('#g-fecha', d(1)); await p.dispatchEvent('#g-fecha', 'change'); t('y se quita al corregirla', !await aviso());

console.log('Lo que lee la IA');
t('lo leído como hace dos años llega con la alarma', await p.evaluate(m => { const r = normalizarIA({ proveedor: 'X', valor: 1000, fecha: m, fecha_impresa: m.split('-').reverse().join('/') }); return r.fecha === m && !!avisoFechaHTML(r.fecha, viaje()); }, malo));

console.log('Lo que sí se acepta');
const mala = (f, ini) => p.evaluate(([f, ini]) => fechaMala(f, { inicio: ini }), [f, ini]);
t('hoy, y hasta 90 días atrás aunque sea del año pasado', !await mala(d(0), d(0)) && !await mala(d(85), d(0)));
t('una compra poco antes de un viaje viejo', !await mala(d(780), d(760)) && await mala(d(780), d(30)) === 'año');
t('29 de febrero no propone un día que no existe', await p.evaluate(() => fechaSugerida('2020-02-29', {})) .then(x => !x || /-02-29$/.test(x)));

console.log('Lo que ya estaba registrado'); await poner('v2'); await gasto('a', d(2)); await gasto('b', malo);
await p.evaluate(() => { try { cerrarSheet(); } catch {} tab = 'legal'; render(); }); t('Legalizar lo muestra', await p.evaluate(() => /1 factura tiene la fecha equivocada/.test(($('.fechas-malas') || {}).innerText || ''))); await foto('2-legalizar');
await p.evaluate(() => { tab = 'gastos'; render(); }); t('la lista de gastos lo marca', await p.evaluate(() => /Revise la fecha/.test(document.querySelector('[data-edit="b"]').innerText)));
await p.evaluate(() => subirDrive('xlsx')); await p.waitForTimeout(1200);
t('no se envía y abre ese gasto', await p.evaluate(() => enviados.length === 0 && !driveSubiendo && editando && editando.id === 'b' && !viajeBloqueado(viaje())));
await p.click('[data-act="g-fecha-ok"]'); await guarda(); await p.evaluate(() => { try { cerrarSheet(); } catch {} subirDrive('xlsx'); }); await p.waitForFunction(() => enviados.length === 1, null, { timeout: 30000 }).catch(() => {});
t('corregida, sí se envía', await p.evaluate(() => enviados.length === 1));
t('sin errores', !errs.length, errs.join(' | '));
await ctx.close(); await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
