// 1.71: la fecha de fin del viaje no se escribe: la pone la app el día del corte o del envío a revisión. Correr con el emulador (npm run todo).
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.OUT || '';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8798);
const b = await chromium.launch();
async function abrir(email, antes) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (antes) { await p.goto('http://localhost:8798/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); await p.evaluate(antes); await p.reload(); }
  else await p.goto('http://localhost:8798/');
  await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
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

console.log('El formulario');
await poner('v1');
await p.evaluate(() => abrirFormViaje('', viaje())); await foto('1-editar');
t('no pide la fecha de fin y dice quién la pone', await p.evaluate(() => !document.querySelector('[data-nv="fin"]') && /La fecha de fin la pone la app/.test($('#sheet').innerText)));
await p.evaluate(async x => { NV.inicio = x; await guardarFormViaje(); }, d(8));
t('mover el inicio no deja el viaje con error de fechas', await p.evaluate(() => viaje().fin >= viaje().inicio && !faltanDatos(viaje()).length), await fin());
await p.evaluate(() => { abrirFormViaje('proyecto'); }); await foto('2-nuevo');
t('un viaje nuevo tampoco la pide', await p.evaluate(() => !document.querySelector('[data-nv="fin"]')));

console.log('Mientras está en curso');
await poner('v2'); await gasto('a', d(4));
t('un gasto posterior no queda fuera del rango', await fin() === d(4), await fin());
await gasto('b', d(-20));
t('un gasto con una fecha futura equivocada no corre la fecha', await fin() === d(4), await fin());
t('al registrar un gasto propone la fecha de hoy', await p.evaluate(() => hoyEnRango(viaje()) === todayISO()));
await p.evaluate(async () => { viaje().gastos = viaje().gastos.filter(g => g.id !== 'b'); await guardar(); });

console.log('Enviar a revisión');
await p.evaluate(() => subirDrive('xlsx')); await p.waitForFunction(() => enviados.length === 1, null, { timeout: 30000 }).catch(() => {});
t('el Excel sale con la fecha del día del envío', await p.evaluate(() => enviados[0] && enviados[0][1] === todayISO()), JSON.stringify(await p.evaluate(() => enviados)));
await p.evaluate(() => onDriveOk('', '', 'x.xlsx', '', '')); await p.waitForTimeout(500);
t('queda enviada con esa fecha', await fin() === d(0) && await p.evaluate(() => viajeBloqueado(viaje())));
await p.evaluate(async x => { const v = viaje(); marcarRevision(v, 'devuelto'); v.fin = x; await guardar(); driveSubiendo = false; subirDrive('xlsx'); }, d(3)); await p.waitForFunction(() => enviados.length === 2, null, { timeout: 30000 }).catch(() => {});
t('si la devuelven, al reenviarla se conserva la fecha del primer envío', await fin() === d(3), await fin());
await p.evaluate(() => { onDriveOk('', '', 'x.xlsx', '', ''); }); await p.waitForTimeout(300);

console.log('Una solicitud con regreso planeado');
await poner('v3', { fin: d(-6) }); await gasto('c', d(2));
t('en curso conserva el regreso planeado', await fin() === d(-6));
await p.evaluate(() => { driveSubiendo = false; subirDrive('xlsx'); }); await p.waitForFunction(() => enviados.length === 3, null, { timeout: 30000 }).catch(() => {});
t('si se envía antes, queda el día del envío', await fin() === d(0), await fin());

console.log('Corte de mes');
await p.evaluate(() => { onDriveOk('', '', 'x.xlsx', '', ''); }); await poner('v4', { fin: d(-6) }); await gasto('e', d(9)); await gasto('f', d(1));
t('el corte propone hasta hoy (o fin de mes)', await p.evaluate(() => { const r = sugerirRango(viaje()), i = parseISO(r.desde), fm = toISO(new Date(i.getFullYear(), i.getMonth() + 1, 0)); return r.hasta === [fm, todayISO()].sort()[0]; }));
await p.evaluate(() => { driveSubiendo = false; tab = 'legal'; corteForm = { desde: viaje().inicio, hasta: '', adicional: 0 }; render(); });
await p.evaluate(x => { $('#ct-hasta').value = x; }, d(5)); await p.evaluate(() => crearCorte()); await p.waitForTimeout(1500);
t('después del corte la fecha de fin es la del corte, o la del último gasto que siga', await fin() === d(1) && await p.evaluate(x => viaje().cortes[0].hasta === x, d(5)), await fin());
await p.evaluate(async () => { const v = viaje(); v.gastos = v.gastos.filter(g => g.id !== 'f'); v.fin = '2099-01-01'; finAlCortar(v, v.cortes[0].hasta); await guardar(); });
t('sin gastos posteriores queda la fecha del corte', await fin() === d(5), await fin());
t('sin errores en la pantalla', !errs.length, errs.join(' | '));
await ctx.close(); await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
