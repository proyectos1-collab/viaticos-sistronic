// 1.58: los Excel y PDF quedan en Drive como "solo lectura" y Drive no deja cambiarles el contenido ni el nombre mientras estén bloqueados.
// Correr: node bloqueo-drive.test.mjs (no necesita Firebase; Drive es simulado). Caso AGOFER: "Drive respondió 403 … content restriction".
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8783);
const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const ctx = await b.newContext({ serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.addInitScript(() => localStorage.setItem('g:email', 'edison@sistronic.com.co'));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8783/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && Array.isArray(S.viajes), null, { timeout: 30000 });

const R = await p.evaluate(async () => {
  if (typeof BLOQUEO_ESPERAS !== 'undefined') BLOQUEO_ESPERAS.splice(0, 9, 5, 5);
  const D = { f: {}, n: 0, fallaQuitar: 0, codigo: 0, otroEquipo: 0 }, F = 'application/vnd.google-apps.folder';
  const err = (s, m) => { throw Object.assign(new Error('Drive respondió ' + s + ': ' + m), s ? { status: s } : {}); };
  const RES = 'The update cannot be applied because it would violate a content restriction on this file.';
  const nuevo = (name, padre, mimeType) => { const id = 'id' + ++D.n; D.f[id] = { id, t: D.n, name, parents: [padre], mimeType, ownedByMe: true, trashed: false, ro: '', subidas: 0 }; return id; };
  GW.valido = () => true; GW.pedir = async () => 'x';
  GW.api = async (met, url, body) => {
    const u = new URL(url), id = (u.pathname.match(/\/files\/([^/]+)$/) || [])[1], sube = /upload/.test(u.pathname), f = D.f[id];
    if (met === 'GET' && id) { if (!f) err(404, 'no'); return { ...f, capabilities: { canAddChildren: true, canRemoveContentRestriction: D.codigo !== 403 }, contentRestrictions: f.ro ? [{ readOnly: true, reason: f.ro, restrictingUser: { displayName: 'Laura' } }] : [] }; }
    if (met === 'GET') { const q = u.searchParams.get('q'), pdfs = /mimeType = 'application\/pdf'/.test(q), nom = (q.match(/name = '([^']*)'/) || [])[1], pa = (q.match(/'([^']+)' in parents/) || [])[1]; return { files: Object.values(D.f).filter(x => !x.trashed && x.parents.includes(pa) && (!nom || x.name === nom) && (!pdfs || /\.pdf$/.test(x.name)) && !/appProperties/.test(q)).sort((a, b) => b.t - a.t) }; }
    const txt = typeof body === 'string' ? body : await body.text(), j = sube ? JSON.parse((txt.match(/\r\n\r\n(\{.*?\})\r\n--/) || [, '{}'])[1]) : JSON.parse(txt);
    if (met === 'POST') { const n = nuevo(j.name, j.parents[0], j.mimeType || 'x'); D.f[n].appProperties = j.appProperties; return { id: n, webViewLink: 'l' }; }
    if (j.contentRestrictions) {
      const ro = j.contentRestrictions[0];
      if (!ro.readOnly && D.fallaQuitar) { D.fallaQuitar--; if (D.codigo) err(D.codigo, 'no'); throw new TypeError('Failed to fetch'); }
      f.ro = ro.readOnly ? ro.reason : ''; if (!ro.readOnly && D.otroEquipo) { D.otroEquipo--; f.ro = 'otro equipo'; } return { id };
    }
    if (f.ro && (sube || j.name)) err(403, RES);
    if (j.appProperties) f.appProperties = { ...f.appProperties, ...j.appProperties }; if (sube) f.subidas++; if (j.name) f.name = j.name; if (j.trashed) f.trashed = true; return { id, webViewLink: 'l' };
  };
  central = () => ({}); zipCrcFix = async x => x;
  exportarExcel = async (_, v) => ({ blob: new Blob(['x']), nombre: nombreArchivoViaje(v) + '.xlsx' }); let armados = []; pdfFacturas = async vx => (armados.push(vx.cot), { bytes: new Uint8Array([1]), n: 1 });
  const raiz = nuevo('raiz', 'root', F); vivoRaiz = async () => raiz;
  const v = nuevoViaje({ cot: 'N/A', cliente: 'AGOFER', servicio: 'Revisión', inicio: '2026-12-14', fin: '2026-12-18', gastos: [{ id: uid(), fecha: '2026-12-16', valor: 50000, concepto: 'Almuerzo', foto: 'f1', fotoV: 1 }] });
  S.viajes.push(v);
  const probar = async fn => { try { await fn(); return ''; } catch (e) { return e.message; } };
  const o = {}, xl = () => D.f[v.driveVivo.xlsxId], pdf = () => D.f[v.driveVivo.pdfId];
  o.crear = await probar(() => vivoViaje(v)); o.ro0 = !!(xl().ro && pdf().ro);
  v.servicio = 'Revisión de máquina'; o.renombrar = await probar(() => vivoViaje(v)); o.nombre = pdf().name; o.ro1 = !!(xl().ro && pdf().ro);
  const caso = async (c, fn = () => vivoViaje(v)) => { Object.assign(D, { fallaQuitar: 0, codigo: 0, otroEquipo: 0 }, c); v.gastos[0].valor++; const n = xl().subidas, m = await probar(fn); const s = xl().subidas - n; Object.assign(D, { fallaQuitar: 0, codigo: 0, otroEquipo: 0 }); return { m, s, ro: !!xl().ro }; };
  o.unCorte = await caso({ fallaQuitar: 1 });
  o.otro = await caso({ otroEquipo: 1 });
  o.sinRed = await caso({ fallaQuitar: 99 });
  o.sinPermiso = await caso({ fallaQuitar: 99, codigo: 403 });
  o.siempreOtro = await caso({ otroEquipo: 99 });
  o.despues = await caso({});
  const sub = () => GW.subir(new Uint8Array([1]), xl().name, 'x', '', raiz, D.f[xl().parents[0]].name);
  o.enviar = await caso({ fallaQuitar: 1 }, sub); o.enviarMal = await caso({ fallaQuitar: 99 }, sub);
  // Caso AGOFER completo: dos PDF viejos (uno sin candado) y se cambia la COT
  const car = () => D.f[xl().parents[0]].id, facturas = () => Object.values(D.f).filter(f => !f.trashed && f.parents.includes(car()) && /Facturas/.test(f.name));
  const viejo = (nom, x = {}) => { const id = nuevo(nom, car(), 'x'); Object.assign(D.f[id], x); return id; };
  viejo('COT_Pdte AGOFER - Revisión de máquina - Facturas.pdf'); const ajeno = viejo('COT_X AGOFER - Facturas.pdf', { ownedByMe: false }), sol = viejo('Solicitud de viáticos SV-1 - AGOFER.pdf');
  const idAntes = v.driveVivo.pdfId; armados = [];
  v.gastos[0].valor++; await probar(() => vivoViaje(v)); o.sinFoto = facturas().length === 3; // a este equipo le falta la foto
  await DB.set('foto:' + v.gastos[0].id, 'data:,x'); armados = [];
  v.cot = 'HS-319 V1'; o.cot = await probar(() => vivoViaje(v));
  o.unico = facturas().filter(f => f.id !== ajeno).map(f => f.name); o.mismo = v.driveVivo.pdfId === idAntes; o.armados = armados.join(); o.quedan = !D.f[ajeno].trashed && !D.f[sol].trashed;
  // Se pierde el id (otro equipo): no se crea otro
  delete v.driveVivo.pdfId; v.gastos[0].valor++; o.perdido = await probar(() => vivoViaje(v)); o.perdidoMismo = v.driveVivo.pdfId === idAntes && facturas().length === 2;
  // La sincronización reemplaza la lista de viajes mientras sube
  v.gastos[0].valor++; const copia = JSON.parse(JSON.stringify(v)); delete copia.driveVivo; const sigue = vivoViaje(v); S.viajes[S.viajes.indexOf(v)] = copia; await sigue; o.copia = (copia.driveVivo || {}).pdfId === idAntes;
  S.viajes[S.viajes.indexOf(copia)] = v;
  // Otro viaje en la misma carpeta: sus PDF sin marca no se tocan
  const w = nuevoViaje({ cot: v.cot, cliente: v.cliente, servicio: v.servicio, inicio: v.inicio, fin: v.fin }); S.viajes.push(w); const deW = viejo('COT_HS-319_V1 AGOFER - Facturas (2).pdf');
  v.gastos[0].valor++; await probar(() => vivoViaje(v)); o.otroViaje = !D.f[deW].trashed;
  // Legalización que ya se envió: tampoco
  S.viajes.pop(); v.revision = { estado: 'devuelto' }; v.gastos[0].valor++; await probar(() => vivoViaje(v)); o.enviada = !D.f[deW].trashed;
  o.ver = APP_VERSION; return o;
});
const esp = (r, re) => re.test(r.m) && !/content restriction/i.test(r.m);
t('se crean el Excel y el PDF, y quedan de solo lectura', !R.crear && R.ro0, R.crear);
t('al cambiar el nombre del viaje el PDF se renombra aunque esté bloqueado (caso AGOFER)', !R.renombrar && /Revisión de máquina - Facturas\.pdf$/.test(R.nombre), R.renombrar);
t('y los dos vuelven a quedar de solo lectura', R.ro1);
t('si quitar el bloqueo falla una vez, reintenta y sube', !R.unCorte.m && R.unCorte.s === 1 && R.unCorte.ro, JSON.stringify(R.unCorte));
t('si otro equipo lo vuelve a bloquear en ese instante, reintenta y sube', !R.otro.m && R.otro.s === 1 && R.otro.ro, JSON.stringify(R.otro));
t('sin conexión al desbloquear: lo dice en español', esp(R.sinRed, /falló la conexión/) && R.sinRed.s === 0, JSON.stringify(R.sinRed));
t('sin permiso: dice quién lo bloqueó y qué hacer', esp(R.sinPermiso, /por Laura y su cuenta no tiene permiso/), JSON.stringify(R.sinPermiso));
t('bloqueado siempre por otro equipo: lo dice en español', esp(R.siempreOtro, /otro equipo/), JSON.stringify(R.siempreOtro));
t('cuando se arregla, el mismo viaje sube normal', !R.despues.m && R.despues.s === 1 && R.despues.ro, JSON.stringify(R.despues));
t('al enviar la legalización también reintenta', !R.enviar.m && R.enviar.s === 1 && R.enviar.ro, JSON.stringify(R.enviar));
t('y si no puede, también lo dice en español', esp(R.enviarMal, /falló la conexión/), JSON.stringify(R.enviarMal));
t('al cambiar la COT queda un solo PDF de facturas, con la COT nueva', !R.cot && R.unico.length === 1 && /^COT_HS-319_V1 AGOFER - Revisión de máquina - Facturas\.pdf$/.test(R.unico[0]), R.cot + JSON.stringify(R.unico));
t('si a este equipo le falta una foto, no borra los repetidos', R.sinFoto);
t('es el mismo archivo (mismo enlace) y se vuelve a armar por dentro', R.mismo && R.armados === 'HS-319 V1', R.armados);
t('no toca PDF de otra persona ni la solicitud', R.quedan);
t('si se pierde el id, usa el PDF que ya está', !R.perdido && R.perdidoMismo, R.perdido);
t('si la sincronización cambia la lista mientras sube, el id no se pierde', R.copia);
t('si otro viaje usa la carpeta, no toca sus PDF', R.otroViaje);
t('si la legalización ya se envió, no toca PDF sin marca', R.enviada);
t('sin errores en la página', !errs.length, errs.join(' | '));
await b.close(); srv.close();
console.log(`\n${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
