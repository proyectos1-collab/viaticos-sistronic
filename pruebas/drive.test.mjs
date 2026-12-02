// v112: carpeta común de Drive. Correr: node drive.test.mjs (no necesita Firebase; Drive es simulado en memoria)
// Revisa que todo lo que la persona tenía en su carpeta de viáticos (en curso y aprobado) pase a su subcarpeta de la carpeta común
// con los mismos ids, que "Sistema de la app" y las copias se queden en su Drive, y que sin permiso de Editor siga subiendo a su Drive.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const t = (nombre, cond, det = '') => { if (cond) { ok++; console.log('  ✔', nombre); } else { mal++; console.log('  ✖', nombre, det); } };
const YO = 'ana@sistronic.com.co';
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8781);
const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => r.abort());
await ctx.addInitScript(e => { localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, YO);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8781/'); await p.waitForFunction(() => typeof S !== 'undefined' && S && Array.isArray(S.viajes), null, { timeout: 30000 });

// Drive simulado: archivos {id,name,mimeType,parents,owner,trashed,appProperties,ro}
await p.evaluate(() => {
  const F = 'application/vnd.google-apps.folder', D = window.DRV = { n: 0, f: {}, lectura: {} };
  D.add = (name, parent, o = {}) => { const id = 'id' + String(++D.n).padStart(12, '0'); D.f[id] = { id, name, mimeType: o.mime || F, parents: parent ? [parent] : [], owner: o.owner || 'yo', trashed: false, appProperties: o.props || {}, ro: !!o.ro, created: D.n }; return id; };
  const cumple = (f, q) => {
    const conds = []; let rest = q.replace(/appProperties has \{ key='([^']+)' and value='((?:\\'|[^'])*)' \}/g, (_, k, v) => { conds.push(x => (x.appProperties || {})[k] === v.replace(/\\'/g, "'")); return 'TRUE'; });
    for (const c of rest.split(' and ').map(s => s.trim())) {
      let m;
      if (c === 'TRUE') continue;
      if ((m = c.match(/^'([^']+)' in parents$/))) { const id = m[1] === 'root' ? 'root' : m[1]; conds.push(x => x.parents.includes(id)); }
      else if (c === 'trashed = false') conds.push(x => !x.trashed);
      else if ((m = c.match(/^name = '((?:\\'|[^'])*)'$/))) conds.push(x => x.name === m[1].replace(/\\'/g, "'"));
      else if ((m = c.match(/^name contains '((?:\\'|[^'])*)'$/))) conds.push(x => x.name.includes(m[1]));
      else if ((m = c.match(/^mimeType = '([^']+)'$/))) conds.push(x => x.mimeType === m[1]);
      else if (c === "'me' in owners") conds.push(x => x.owner === 'yo');
      else if (c === 'sharedWithMe') conds.push(x => x.owner !== 'yo');
      else throw new Error('consulta no simulada: ' + c);
    }
    return conds.every(fn => fn(f));
  };
  const vista = f => ({ id: f.id, name: f.name, mimeType: f.mimeType, parents: f.parents, trashed: f.trashed, ownedByMe: f.owner === 'yo', capabilities: { canAddChildren: !D.lectura[f.id] }, modifiedTime: new Date(0).toISOString() });
  GW.valido = () => true;
  GW.api = async (met, url, body) => {
    const u = new URL(url), m = u.pathname.match(/\/files\/([^/]+)$/), qs = u.searchParams;
    const err = (s, msg) => { const e = new Error(msg); e.status = s; throw e; };
    if (/upload/.test(u.pathname)) { if (m) return { id: m[1] }; const id = D.add('subido', null, { mime: 'x' }); return { id }; }
    if (met === 'GET' && m) { const f = D.f[m[1]]; if (!f) err(404, 'no'); return vista(f); }
    if (met === 'GET') { const q = qs.get('q') || ''; let l = Object.values(D.f).filter(f => cumple(f, q)); if (qs.get('orderBy') === 'createdTime') l.sort((a, b) => a.created - b.created); return { files: l.map(vista) }; }
    if (met === 'POST') { const j = JSON.parse(body); const par = j.parents[0]; if (D.lectura[par]) err(403, 'sin permiso'); const id = D.add(j.name, par, { mime: j.mimeType, props: j.appProperties }); return { id }; }
    if (met === 'PATCH' && m) {
      const f = D.f[m[1]]; if (!f) err(404, 'no'); const j = body && typeof body === 'string' ? JSON.parse(body) : {};
      if (j.contentRestrictions) { f.ro = !!j.contentRestrictions[0].readOnly; return { id: f.id }; }
      if (qs.get('addParents')) { if (f.owner !== 'yo') err(403, 'no es dueño'); if (f.ro && f.mimeType !== F) err(403, 'solo lectura'); if (D.lectura[qs.get('addParents')]) err(403, 'sin permiso'); f.parents = f.parents.filter(x => x !== qs.get('removeParents')).concat(qs.get('addParents')); }
      if ('trashed' in j) f.trashed = j.trashed; if (j.name) f.name = j.name;
      return { id: f.id };
    }
    err(400, 'no simulado ' + met + ' ' + url);
  };
});

console.log('Migración a la carpeta común (una carpeta por año con los viajes de todos)');
const R = await p.evaluate(async () => {
  const D = DRV, F = 'application/vnd.google-apps.folder';
  const mia = D.add('Viáticos Sistronic', 'root');
  const sis = D.add('Sistema de la app (no borrar)', mia), cop = D.add('Copias de seguridad', mia);
  const enCurso = D.add('COT 1-1 Cliente A - Montaje', mia), xl = D.add('COT_1-1 Cliente A - Montaje.xlsx', enCurso, { mime: 'x', ro: true });
  const aprob = D.add('COT 2-2 Cliente B - Servicio', mia), xl2 = D.add('COT_2-2 Cliente B.xlsx', aprob, { mime: 'x', ro: true });
  const suelto = D.add('viejo.xlsx', mia, { mime: 'x', ro: true });
  const ajena = D.add('Carpeta de otro', mia, { owner: 'otro' });
  const comun = D.add('02 Solicitudes y legalizaciones de viáticos', null, { owner: 'andres' });
  // Otra persona ya tiene el mismo proyecto que el viaje aprobado en la carpeta 2025
  const a25 = D.add('2025', comun, { owner: 'pedro' }), deOtro = D.add('COT 2-2 Cliente B - Servicio', a25, { owner: 'pedro' }), xlOtro = D.add('de pedro.xlsx', deOtro, { mime: 'x', owner: 'pedro' });
  S.viajes = [{ id: 'v1', cot: '1-1', cliente: 'Cliente A', servicio: 'Montaje', inicio: '2026-11-20', gastos: [], anticipos: [], driveVivo: { raiz: mia, carpetaId: enCurso, xlsxId: xl } },
    { id: 'v2', cot: '2-2', cliente: 'Cliente B', servicio: 'Servicio', inicio: '2025-12-10', gastos: [], anticipos: [], revision: { estado: 'aprobado' }, driveVivo: { raiz: mia, carpetaId: aprob, xlsxId: xl2 } }];
  ponerCentral({ ...central(), driveComun: { id: comun, nombre: '02 Solicitudes y legalizaciones de viáticos' }, actualizado: new Date(Date.now() + 1000).toISOString() });
  window.guardar = async () => {}; // sin base en esta prueba
  const raiz = await vivoRaiz(S.viajes[0]), anio = D.f[raiz], hoy = String(new Date().getFullYear());
  const anios = Object.values(D.f).filter(f => f.parents[0] === comun && !f.trashed).map(f => f.name).sort();
  return { raizEs2026: anio.name === '2026' && anio.parents[0] === comun, anios,
    enCurso: D.f[enCurso].parents[0] === raiz, aprobJunto: D.f[xl2].parents[0] === deOtro && D.f[aprob].trashed, otroIntacto: D.f[xlOtro].parents[0] === deOtro && !D.f[deOtro].trashed,
    suelto: D.f[D.f[suelto].parents[0]].name === hoy && D.f[suelto].ro,
    sis: D.f[sis].parents[0] === mia, cop: D.f[cop].parents[0] === mia, ajena: D.f[ajena].parents[0] === mia,
    xlIgual: D.f[xl].parents[0] === enCurso, dv1: S.viajes[0].driveVivo.raiz === raiz && S.viajes[0].driveVivo.carpetaId === enCurso, dv2: S.viajes[1].driveVivo.raiz === a25 && S.viajes[1].driveVivo.carpetaId === deOtro,
    migc: { ...MIGC }, st: drvEstado(), ruta: vivoRuta(S.viajes[0]), dest: await destinoDrive(S.viajes[1]), otraVez: await vivoRaiz(S.viajes[0]) === raiz, a25 };
});
t('la carpeta del viaje va dentro de la carpeta del año (2026)', R.raizEs2026, JSON.stringify(R));
t('el viaje en curso pasa con su carpeta completa (mismo id)', R.enCurso && R.xlIgual);
t('el aprobado de 2025 queda junto con la carpeta del mismo proyecto de otra persona', R.aprobJunto);
t('los archivos de la otra persona no se tocan', R.otroIntacto);
t('un archivo suelto de solo lectura pasa al año en curso y sigue de solo lectura', R.suelto);
t('"Sistema de la app" y las copias se quedan en su Drive', R.sis && R.cop);
t('lo que es de otra persona en su carpeta no se toca', R.ajena && R.migc.omitidos === 1, JSON.stringify(R.migc));
t('cada viaje queda apuntando a su carpeta nueva (no se vuelve a crear)', R.dv1 && R.dv2);
t('la ruta y el destino son la carpeta común / año', /^02 Solicitudes y legalizaciones de viáticos \/ 2026 \/ COT 1-1/.test(R.ruta) && R.dest[0].endsWith('/ 2025') && R.dest[1] === R.a25 && R.otraVez, JSON.stringify([R.ruta, R.dest]));
t('no se repiten carpetas de año', new Set(R.anios).size === R.anios.length, JSON.stringify(R.anios));
t('el estado queda listo para el administrador', R.st && R.st.estado === 'omitidos' && R.st.carpetas === 3, JSON.stringify(R.st));

console.log('Cambio de nombre y de año en una carpeta compartida');
const R2 = await p.evaluate(async () => {
  const D = DRV, comun = central().driveComun.id, a26 = await carpetaAnio({ inicio: '2026-01-01' });
  // carpeta del proyecto con archivos de otra persona: al cambiar el nombre del viaje no se renombra, se mueven solo sus archivos
  const comp = D.add('COT 5-5 X - Y', a26, { owner: 'pedro' }), suyo = D.add('pedro.xlsx', comp, { mime: 'x', owner: 'pedro' }), mio = D.add('mio.xlsx', comp, { mime: 'x', ro: true });
  const v = { id: 'v5', cot: '5-5', cliente: 'X', servicio: 'Z', inicio: '2026-03-01', gastos: [], anticipos: [], driveVivo: { raiz: a26, carpetaId: comp, xlsxId: mio } };
  const nuevo = await vivoCarpeta(v, v.driveVivo, a26);
  // carpeta propia: al cambiar de año se mueve completa
  const mia = D.add('COT 6-6 A - B', a26), f6 = D.add('f6.xlsx', mia, { mime: 'x' });
  const v6 = { id: 'v6', cot: '6-6', cliente: 'A', servicio: 'B', inicio: '2027-02-01', gastos: [], anticipos: [], driveVivo: { raiz: a26, carpetaId: mia, xlsxId: f6 } };
  const r6 = await vivoRaiz(v6), n6 = await vivoCarpeta(v6, v6.driveVivo, r6);
  return { noRenombra: D.f[comp].name === 'COT 5-5 X - Y' && !D.f[comp].trashed, mioMovido: D.f[mio].parents[0] === nuevo && D.f[nuevo].name === 'COT 5-5 X - Z', suyoQueda: D.f[suyo].parents[0] === comp,
    anio: n6 === mia && D.f[D.f[mia].parents[0]].name === '2027' };
});
t('no renombra una carpeta con archivos de otra persona; solo mueve los suyos', R2.noRenombra && R2.mioMovido && R2.suyoQueda, JSON.stringify(R2));
t('si cambia el año del viaje, su carpeta pasa a la del año nuevo', R2.anio, JSON.stringify(R2));

console.log('Sin permiso de Editor');
const R3 = await p.evaluate(async () => {
  const D = DRV, comun = central().driveComun.id; D.lectura[comun] = true; comunOk = '';
  localStorage.removeItem(migcKey());
  for (const k of Object.keys(localStorage)) if (k.startsWith('g:folder:' + comun)) localStorage.removeItem(k);
  let r; try { r = await vivoRaiz({ inicio: '2028-01-01' }); } catch (e) { return { error: e.message }; }
  return { propia: D.f[r] && D.f[r].name === 'Viáticos Sistronic', st: drvEstado() };
});
t('sin permiso sigue subiendo a su propio Drive', R3.propia, JSON.stringify(R3));
t('y el administrador lo ve como "sin permiso de Editor"', R3.st && R3.st.estado === 'sinpermiso', JSON.stringify(R3.st));

console.log('Configuración');
const R4 = await p.evaluate(() => ({ id: idCarpetaDe('https://drive.google.com/drive/folders/1zFbEufqRI6J_ntyOdP8e5mAHWrhRNMfF?usp=drive_link'), id2: idCarpetaDe('https://drive.google.com/open?id=1zFbEufqRI6J_ntyOdP8e5mAHWrhRNMfF'), malo: idCarpetaDe('hola'),
  limpio: limpiarCentral({ driveComun: { id: '<script>', nombre: 'x' } }).driveComun }));
t('lee el id del enlace de la carpeta', R4.id === '1zFbEufqRI6J_ntyOdP8e5mAHWrhRNMfF' && R4.id2 === R4.id && !R4.malo, JSON.stringify(R4));
t('no acepta un id raro en la configuración central', R4.limpio === undefined);
t('sin errores en la página', !errs.length, errs.join(' | '));

console.log(`\n${ok} bien, ${mal} mal`);
await b.close(); srv.close(); process.exit(mal ? 1 : 0);
