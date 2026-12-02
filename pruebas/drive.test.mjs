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

console.log('Migración a la carpeta común');
const R = await p.evaluate(async () => {
  const D = DRV, F = 'application/vnd.google-apps.folder';
  const mia = D.add('Viáticos Sistronic', 'root');
  const sis = D.add('Sistema de la app (no borrar)', mia), cop = D.add('Copias de seguridad', mia);
  const enCurso = D.add('COT 1-1 Cliente A - Montaje', mia), xl = D.add('COT_1-1 Cliente A - Montaje.xlsx', enCurso, { mime: 'x', ro: true });
  const aprob = D.add('COT 2-2 Cliente B - Servicio', mia), xl2 = D.add('COT_2-2 Cliente B.xlsx', aprob, { mime: 'x', ro: true });
  const suelto = D.add('viejo.xlsx', mia, { mime: 'x', ro: true });
  const ajena = D.add('Carpeta de otro', mia, { owner: 'otro' });
  const comun = D.add('02 Solicitudes y legalizaciones de viáticos', null, { owner: 'andres' });
  // Un viaje en curso con Drive en vivo y otro aprobado
  S.viajes = [{ id: 'v1', cot: '1-1', cliente: 'Cliente A', servicio: 'Montaje', gastos: [], anticipos: [], driveVivo: { raiz: mia, carpetaId: enCurso, xlsxId: xl } },
    { id: 'v2', cot: '2-2', cliente: 'Cliente B', servicio: 'Servicio', gastos: [], anticipos: [], revision: { estado: 'aprobado' }, driveVivo: { raiz: mia, carpetaId: aprob, xlsxId: xl2 } }];
  ponerCentral({ ...central(), driveComun: { id: comun, nombre: '02 Solicitudes y legalizaciones de viáticos' }, actualizado: new Date(Date.now() + 1000).toISOString() });
  window.guardar = async () => {}; // sin base en esta prueba
  const raiz = await vivoRaiz();
  const per = D.f[raiz];
  return { raizEsPersona: per.parents[0] === comun, propsPersona: per.appProperties.viaticosPersona,
    enCurso: D.f[enCurso].parents[0] === raiz, aprob: D.f[aprob].parents[0] === raiz, suelto: D.f[suelto].parents[0] === raiz, sueltoRO: D.f[suelto].ro,
    sis: D.f[sis].parents[0] === mia, cop: D.f[cop].parents[0] === mia, ajena: D.f[ajena].parents[0] === mia,
    xlIgual: D.f[xl].parents[0] === enCurso, dv: S.viajes.map(v => v.driveVivo.raiz === raiz && D.f[v.driveVivo.carpetaId].parents[0] === raiz),
    migc: { ...MIGC }, st: drvEstado(), ruta: vivoRuta(S.viajes[0]), dest: await destinoDrive(), otraVez: await vivoRaiz() === raiz,
    nPersonas: Object.values(D.f).filter(f => f.parents[0] === comun).length };
});
t('se crea la subcarpeta de la persona dentro de la carpeta común', R.raizEsPersona && R.propsPersona === YO, JSON.stringify(R));
t('el viaje en curso pasa con su carpeta completa (mismo id)', R.enCurso && R.xlIgual);
t('el viaje aprobado también pasa', R.aprob);
t('un archivo suelto de solo lectura pasa y sigue de solo lectura', R.suelto && R.sueltoRO);
t('"Sistema de la app" y las copias se quedan en su Drive', R.sis && R.cop);
t('lo que es de otra persona no se toca', R.ajena && R.migc.omitidos === 1, JSON.stringify(R.migc));
t('cada viaje queda apuntando a la carpeta nueva (no se vuelve a crear)', R.dv.every(Boolean), JSON.stringify(R.dv));
t('la ruta y el destino de subida son la carpeta común / persona', /^02 Solicitudes y legalizaciones de viáticos \/ /.test(R.ruta) && R.dest[1] && R.otraVez, JSON.stringify([R.ruta, R.dest]));
t('una sola subcarpeta por persona', R.nPersonas === 1, R.nPersonas);
t('el estado queda listo para el administrador', R.st && R.st.estado === 'omitidos' && R.st.carpetas === 3, JSON.stringify(R.st));

console.log('Choque de nombres (otro equipo ya creó la carpeta del proyecto)');
const R2 = await p.evaluate(async () => {
  const D = DRV, comun = central().driveComun.id, per = await carpetaPersona(), mia = Object.values(D.f).find(f => f.name === 'Viáticos Sistronic').id;
  const nueva = D.add('COT 3-3 Cliente C - X', per), vieja = D.add('COT 3-3 Cliente C - X', mia), xl = D.add('c.xlsx', vieja, { mime: 'x', ro: true });
  S.viajes.push({ id: 'v3', cot: '3-3', cliente: 'Cliente C', servicio: 'X', gastos: [], anticipos: [], driveVivo: { raiz: mia, carpetaId: vieja, xlsxId: xl } });
  localStorage.removeItem(migcKey()); await migrarComun();
  return { xl: D.f[xl].parents[0] === nueva, viejaPapelera: D.f[vieja].trashed, dv: S.viajes[2].driveVivo.carpetaId === nueva };
});
t('los archivos pasan a la carpeta que ya existía y la vieja vacía va a la papelera', R2.xl && R2.viejaPapelera, JSON.stringify(R2));
t('el viaje queda apuntando a la carpeta que ya existía', R2.dv);

console.log('Sin permiso de Editor');
const R3 = await p.evaluate(async () => {
  const D = DRV, comun = central().driveComun.id; D.lectura[comun] = true;
  // otra cuenta (sin subcarpeta todavía) en este equipo
  localStorage.removeItem(migcKey()); personaProm = null; for (const k of Object.keys(localStorage)) if (k.startsWith('g:drive:persona:')) localStorage.removeItem(k);
  for (const f of Object.values(D.f)) if (f.parents[0] === comun) f.trashed = true;
  let r; try { r = await vivoRaiz(); } catch (e) { return { error: e.message }; }
  return { r, propia: D.f[r] && D.f[r].name === 'Viáticos Sistronic', st: drvEstado() };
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
