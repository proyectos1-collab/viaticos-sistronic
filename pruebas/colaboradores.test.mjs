// v114: colaboradores. Luis y Administración registran gastos en el viaje de Ana; todo llega al viaje de Ana,
// el servidor bloquea cuando Ana envía la legalización y quien colaboró no la puede aprobar. Correr con npm run todo.
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOT = process.env.OUT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };
const hoy = new Date().toISOString().slice(0, 10), ahora = Date.now();
const rec = (k, d, viaje) => ({ k, t: k.split(':')[0], mod: ahora, viaje, corte: '', j: JSON.stringify({ mod: ahora, d, f: {} }) });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [APR], perfiles: { [APR]: 'adm', [LUIS]: 'ing' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
  for (const [e, n] of [[ANA, 'Ana Prueba'], [LUIS, 'Luis Pérez'], [APR, 'Administración']]) await setDoc(doc(d, 'usuarios', e), { email: e, nombre: n, viajes: [], ultima: new Date().toISOString() });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8782);
const b = await chromium.launch(); const errs = [];
async function abrir(email) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8782/'); await p.waitForFunction(() => window.fbListo && fbListo(), null, { timeout: 30000 }).catch(() => {});
  return p;
}
const shot = (p, n) => SHOT ? p.screenshot({ path: path.join(SHOT, n + '.png'), fullPage: true }) : null;
const leer = async ruta => { let r; await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), ruta)); r = s.exists() ? s.data() : null; }); return r; };
const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';

// 1. Ana agrega a Luis y a Administración
const pa = await abrir(ANA);
const V7 = await pa.evaluate(async hoy => { if (!viaje()) { const n = nuevoViaje(); S.viajes.push(n); S.activo = n.id; } const v = viaje(); Object.assign(v, { cliente: 'Empacor', cot: '56-7', servicio: 'Migración drivers', ciudad: 'Cali', inicio: hoy, fin: hoy, anticipos: [{ id: 'an1', fecha: hoy, valor: 600000, destino: 'empleado', nota: '' }], trabajador: 'Ana Prueba', cedula: '123' });
  v.gastos.push({ id: 'ga1', fecha: hoy, concepto: 'Alojamiento', proveedor: 'Hotel Cali', valor: 540000, pagadoPor: 'Empleado', soporte: 'Sí', foto: false }); await guardar(); tab = 'viaje'; render(); return v.id; }, hoy);
for (const e of [LUIS, APR]) { await pa.fill('#co-correo', e); await pa.evaluate(() => colabAgregar()); }
await pa.waitForTimeout(6000);
const K = ANA + '__' + V7;
let cd = await leer('colab/' + K);
t('Ana publicó el viaje con sus 2 colaboradores', cd && cd.colab.join() === [LUIS, APR].join() && cd.vid === V7 && cd.resumen.length === 1, JSON.stringify(cd && cd.colab));
await pa.evaluate(() => document.querySelector('.co-card').scrollIntoView()); if (SHOT) await pa.screenshot({ path: path.join(SHOT, '1-ana-colaboradores.png') });

// 2. Luis ve el viaje y registra un gasto con foto
const pl = await abrir(LUIS);
await pl.waitForFunction(k => CO.lista[k], K, { timeout: 20000 }).catch(() => {});
t('Luis ve el viaje donde colabora', await pl.evaluate(k => !!CO.lista[k] && colabLista().length === 1, K));
await pl.evaluate(() => { tab = 'inicio'; render(); }); await shot(pl, '2-luis-inicio');
t('Luis no tiene viajes propios: se abre el de Ana (1.96)', await pl.evaluate(() => /Empacor/.test($('#trip-name').textContent) && /Usted colabora en este viaje de Ana Prueba/.test($('#main').innerText)));
await pl.evaluate(k => { tab = 'gastos'; abrirColab(k); }, K); await pl.waitForTimeout(400); await shot(pl, '3-luis-viaje');
t('ve el gasto de Ana (para no repetir)', await pl.evaluate(() => /Hotel Cali/.test($('#main').innerText)));
// 1.34: el viaje propio de Luis que está seleccionado ya se envió; igual debe poder registrar en el de Ana
await pl.evaluate(async () => { if (!viaje()) { const n = nuevoViaje({ cliente: 'Propio de Luis', servicio: 'S', ciudad: 'Cali' }); S.viajes.push(n); S.activo = n.id; await guardarYa(); } }); // 1.39: ya no hay viaje en blanco: se crea uno propio y se guarda
await pl.waitForTimeout(1500);
await pl.evaluate(() => { viaje().revision = { estado: 'enviado', fecha: new Date().toISOString() }; });
await pl.evaluate(k => { colabPreparar(k); abrirGasto(); }, K);
t('con su propio viaje enviado, el formulario del viaje de Ana sigue abierto', await pl.evaluate(() => !$('#g-valor').disabled && !/Legalización enviada/.test($('#sheet').innerText)));
// 1.69: si ya empezó a escribir en otro campo, el formulario no le devuelve el cursor al valor (lo que escribía se le sumaba al valor)
t('el cursor se queda en el campo que la persona tocó', await pl.evaluate(async k => { colabPreparar(k); abrirGasto(); $('#g-factura').focus(); await new Promise(r => setTimeout(r, 200)); return document.activeElement.id === 'g-factura'; }, K));
await pl.fill('#g-valor', '38000'); await pl.fill('#g-prov', 'Restaurante El Paso'); await pl.fill('#g-factura', 'FE-991');
await pl.evaluate(f => { fotoTmp = f; editando.concepto = 'Alimentación'; }, FOTO);
await shot(pl, '4-luis-gasto');
await pl.evaluate(() => guardarGasto()); await pl.waitForTimeout(1500);
await pl.evaluate(() => { delete viaje().revision; });
const gid = await pl.evaluate(k => Object.keys(CO.mias[k] || {})[0], K);
const ap = gid && await leer(`colab/${K}/gastos/${gid}`);
t('el gasto de Luis quedó en la base (con foto aparte)', ap && ap.por === LUIS && ap.foto && JSON.parse(ap.j).valor === 38000 && !!(await leer(`colab/${K}/fotos/${gid}`)), JSON.stringify(ap));
t('Luis no tiene el gasto en sus propios viajes', await pl.evaluate(id => !S.viajes.some(v => v.gastos.some(g => g.id === id)), gid));
await pl.waitForTimeout(500); await shot(pl, '5-luis-despues');

// 3. Ana lo recibe en su viaje
await pa.waitForFunction(id => { const v = viaje(); return v && v.gastos.some(g => g.id === id && g.foto); }, gid, { timeout: 20000 }).catch(() => {});
const ga = await pa.evaluate(id => { const g = viaje().gastos.find(x => x.id === id); return g && { por: g.por, valor: g.valor, foto: g.foto }; }, gid);
t('el gasto llegó al viaje de Ana, marcado "registró Luis", con foto', ga && ga.por === LUIS && ga.valor === 38000 && ga.foto, JSON.stringify(ga));
// 2.13: con anticipo todo va en la legalización de Ana, pero los dos ven cuánto registró cada persona (también quien va en $0)
const ini = async p => { await p.evaluate(() => { tab = 'inicio'; render(); }); return (await p.evaluate(() => $('#main').innerText)).replace(/\s+/g, ' '); };
let ct = await ini(pa); t('Ana ve el total por persona', /Costo total del proyecto/i.test(ct) && /Usted \$ ?540\.000 · luis[^$]*\$ ?38\.000/i.test(ct) && /578\.000/.test(ct), ct.slice(0, 500)); await shot(pa, '3b-ana-total');
await pl.waitForTimeout(1500); await pl.evaluate(k => colabVer(k), K); ct = await ini(pl); t('Luis ve el mismo total por persona', /Costo total del proyecto/i.test(ct) && /Usted \$ ?38\.000 · Ana Prueba \$ ?540\.000/.test(ct) && /578\.000/.test(ct), ct.slice(0, 500)); await shot(pl, '3c-luis-total');
t('el Excel y la ficha de Ana no cambian', await pa.evaluate(() => costoDe(viaje()) === null));
t('la foto quedó en el equipo de Ana', await pa.evaluate(async id => !!(await DB.get('foto:' + id)), gid));
await pa.evaluate(() => { tab = 'gastos'; render(); }); await shot(pa, '6-ana-gastos');
t('la lista de Ana dice quién lo registró', await pa.evaluate(() => /👥 luis/i.test(document.body.innerText)));

// 4. Luis lo corrige; Ana recibe el cambio
await pl.evaluate(([k, id]) => { colabPreparar(k); abrirGasto(id); }, [K, gid]);
await pl.fill('#g-valor', '42000'); await pl.evaluate(() => guardarGasto()); await pl.waitForTimeout(500);
await pa.waitForFunction(id => viaje().gastos.find(x => x.id === id)?.valor === 42000, gid, { timeout: 15000 }).catch(() => {});
t('la corrección de Luis llega a Ana', await pa.evaluate(id => viaje().gastos.find(x => x.id === id)?.valor === 42000, gid));

// 5. Ana envía la legalización: queda con la lista de colaboradores y el servidor bloquea a Luis
await pa.evaluate(V7 => fsPublicarLeg({ viajeId: V7, clase: 'viaje', enviado: new Date().toISOString(), trabajador: 'Ana Prueba', envios: 1, total: 582000, lineas: [{ d: 'Alojamiento', n: 1, f: '', t: 540000 }, { d: 'Alimentación', n: 1, f: 'FE-991', t: 42000 }] }, V7 + ':viaje', 'drive-v7'), V7);
const lg = await leer('legalizaciones/' + ANA + '__' + V7 + ':viaje');
t('la legalización lleva quién colaboró y cuánto', lg && lg.colab.includes(LUIS) && lg.colab.includes(APR) && lg.colabRes.some(x => x.e === LUIS && x.n === 1 && x.total === 42000), JSON.stringify(lg && lg.colabRes));
await pl.evaluate(([k, id]) => { colabPreparar(k); abrirGasto(id); }, [K, gid]);
await pl.fill('#g-valor', '99000'); await pl.evaluate(() => guardarGasto()); await pl.waitForTimeout(1500);
t('después de enviada, el servidor no deja a Luis cambiar su gasto', JSON.parse((await leer(`colab/${K}/gastos/${gid}`)).j).valor === 42000);
await pl.evaluate(() => cerrarSheet());

// 6. Administración colaboró: no puede aprobarla
const pr = await abrir(APR);
await pr.waitForFunction(() => ADM.fichas && ADM.fichas.some(f => f.fs), null, { timeout: 20000 }).catch(() => {});
await pr.evaluate(() => { ponerModoAdmin(true); ADM.vista = 'leg'; ADM.tipo = 'leg'; ADM.filtro = 'pendiente'; ADM.abierta = ADM.fichas.find(f => f.fs).id; render(); });
await pr.waitForTimeout(500); await shot(pr, '7-administracion-no-aprueba');
const txt = await pr.evaluate(() => document.body.innerText);
t('Administración ve los gastos de colaboradores en la ficha', /Gastos que registraron colaboradores/.test(txt) && /luis: 1 gasto/i.test(txt));
t('…y el aviso de que no puede aprobarla (sin botón Aprobar)', /Usted es colaborador/.test(txt) && !(await pr.evaluate(() => !!document.querySelector('[data-act="adm-aprobar"]'))));
await pr.evaluate(() => admDecidir('aprobado')); await pr.waitForTimeout(800);
t('…ni a la fuerza', (await leer('legalizaciones/' + ANA + '__' + V7 + ':viaje')).estado === 'pendiente');

// 7. v115: botón de Colaboradores en Inicio (se prueba en otro viaje abierto de Ana)
await pa.evaluate(async hoy => { const v = nuevoViaje({ cliente: 'Abbott', cot: '12-3', servicio: 'Mantenimiento', ciudad: 'Bogotá', inicio: hoy, fin: hoy, trabajador: 'Ana Prueba', colab: ['luis@sistronic.com.co'] }); S.viajes.push(v); S.activo = v.id; await guardar(); ponerModoAdmin(false); tab = 'inicio'; render(); }, hoy);
await pa.waitForTimeout(300); if (SHOT) await pa.screenshot({ path: path.join(SHOT, '8-ana-inicio-boton.png') });
t('Inicio tiene el botón Colaboradores con el número', await pa.evaluate(() => { const b = document.querySelector('[data-act="co-gestion"]'); return !!b && /1/.test(b.querySelector('.qa-n')?.textContent || ''); }));
await pa.click('[data-act="co-gestion"]'); await pa.waitForTimeout(400);
// 1.96: a los pocos segundos la app marca que cada uno legaliza lo suyo (1.95) y repinta la hoja: no puede borrar lo que se está escribiendo
await pa.waitForFunction(() => viaje().aparte, null, { timeout: 20000 }).catch(() => {}); await pa.fill('#sheet #co-correo', APR); await pa.evaluate(() => { delete viaje().aparte; colabRevisar(); }); await pa.waitForFunction(() => viaje().aparte && /cada persona legaliza/.test($('#sheet').innerText), null, { timeout: 20000 }).catch(() => {}); await pa.waitForTimeout(300);
t('la hoja se pone al día sin borrar el correo que Ana está escribiendo', await pa.evaluate(e => !!viaje().aparte && $('#co-correo').value === e && document.activeElement.id === 'co-correo', APR));
await pa.fill('#sheet #co-correo', APR); await pa.click('#sheet [data-act="co-agregar"]'); await pa.waitForTimeout(800);
if (SHOT) await pa.screenshot({ path: path.join(SHOT, '9-ana-colaboradores-desde-inicio.png') });
t('desde Inicio se agrega un colaborador y la hoja se actualiza', await pa.evaluate(e => viaje().colab.includes(e) && /administracion@/.test($('#sheet').innerText), APR));

// 8. 1.38: Luis sale del viaje de Abbott; el servidor solo le deja quitarse a sí mismo
const V8 = await pa.evaluate(() => viaje().id), K8 = ANA + '__' + V8;
await pl.waitForFunction(k => CO.lista[k], K8, { timeout: 20000 }).catch(() => {});
const dbL = env.authenticatedContext('u-luis', { email: LUIS, email_verified: true }).firestore();
let fallo = false; try { await assertFails(setDoc(doc(dbL, 'colab', K8), { colab: [LUIS] }, { merge: true })); } catch { fallo = true; }
t('Luis no puede quitar a otro colaborador', !fallo);
fallo = false; try { await assertFails(setDoc(doc(dbL, 'colab', K8), { colab: [], cliente: 'Otro' }, { merge: true })); } catch { fallo = true; }
t('…ni cambiar otros datos del viaje al salir', !fallo);
await pl.evaluate(k => { tab = 'inicio'; render(); abrirColab(k); }, K8); await pl.waitForTimeout(400);
await pl.click('#main [data-act="co-salir-ver"]'); await pl.waitForTimeout(300);
if (SHOT) await pl.screenshot({ path: path.join(SHOT, '10-luis-salir.png') });
await pl.click('#sheet [data-act="co-salir"]'); await pl.waitForTimeout(1500);
const cd8 = await leer('colab/' + K8);
t('Luis salió: ya no está en la lista del viaje en la base', cd8 && !cd8.colab.includes(LUIS) && cd8.colab.includes(APR), JSON.stringify(cd8 && cd8.colab));
t('…y ya no le aparece el viaje', await pl.evaluate(k => !CO.lista[k] && !$('#sheet').innerHTML && !coVista(), K8));
await pa.waitForFunction(e => !viaje().colab.includes(e), LUIS, { timeout: 15000 }).catch(() => {});
t('la app de Ana lo quitó de sus colaboradores', await pa.evaluate(e => !viaje().colab.includes(e), LUIS));
await pa.waitForTimeout(6000);
t('…y no lo vuelve a poner al publicar', !(await leer('colab/' + K8)).colab.includes(LUIS));
fallo = false; try { await assertFails(setDoc(doc(dbL, 'colab', K8), { colab: [APR, LUIS] }, { merge: true })); } catch { fallo = true; }
t('Luis no puede volver a agregarse solo', !fallo);
t('sigue viendo el viaje de Empacor', await pl.evaluate(k => !!CO.lista[k], K));
// Ana lo vuelve a agregar: queda
await pa.evaluate(() => cerrarSheet()); await pa.evaluate(() => { tab = 'viaje'; render(); });
await pa.fill('#co-correo', LUIS); await pa.evaluate(() => colabAgregar());
await pl.waitForFunction(k => CO.lista[k], K8, { timeout: 20000 }).catch(() => {});
await pa.waitForTimeout(2000);
t('si Ana lo vuelve a agregar, queda agregado', await pa.evaluate(e => viaje().colab.includes(e), LUIS) && await pl.evaluate(k => !!CO.lista[k], K8));

console.log('errores:', errs);
await b.close(); srv.close(); await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`);
process.exit(mal || errs.length ? 1 : 0);
