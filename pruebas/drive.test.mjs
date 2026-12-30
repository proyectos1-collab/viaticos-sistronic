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
  const a25 = D.add('2025', comun, { owner: 'pedro' }), t25 = D.add('Proyectos', a25, { owner: 'pedro' }), p25 = D.add('COT 2-2 Cliente B - Servicio', t25, { owner: 'pedro' }), deOtro = p25, xlOtro = D.add('de pedro.xlsx', deOtro, { mime: 'x', owner: 'pedro' });
  S.viajes = [{ id: 'v1', cot: '1-1', cliente: 'Cliente A', servicio: 'Montaje', inicio: '2026-11-20', gastos: [], anticipos: [], driveVivo: { raiz: mia, carpetaId: enCurso, xlsxId: xl } },
    { id: 'v2', cot: '2-2', cliente: 'Cliente B', servicio: 'Servicio', inicio: '2025-12-10', gastos: [], anticipos: [], revision: { estado: 'aprobado' }, driveVivo: { raiz: mia, carpetaId: aprob, xlsxId: xl2 } }];
  ponerCentral({ ...central(), driveComun: { id: comun, nombre: '02 Solicitudes y legalizaciones de viáticos' }, actualizado: new Date(Date.now() + 1000).toISOString() });
  window.guardar = async () => {}; // sin base en esta prueba
  const raiz = await vivoRaiz(S.viajes[0]), tipo = D.f[raiz], anio = D.f[tipo.parents[0]], hoy = String(new Date().getFullYear());
  const anios = Object.values(D.f).filter(f => f.parents[0] === comun && !f.trashed).map(f => f.name).sort();
  return { raizEs2026: tipo.name === 'Proyectos' && anio.name === '2026' && anio.parents[0] === comun, anios,
    enCurso: D.f[enCurso].parents[0] === raiz, aprobJunto: D.f[xl2].parents[0] === p25 && D.f[aprob].trashed, otroIntacto: D.f[xlOtro].parents[0] === deOtro && !D.f[deOtro].trashed,
    suelto: D.f[D.f[D.f[suelto].parents[0]].parents[0]].name === hoy && D.f[suelto].ro,
    sis: D.f[sis].parents[0] === mia, cop: D.f[cop].parents[0] === mia, ajena: D.f[ajena].parents[0] === mia,
    xlIgual: D.f[xl].parents[0] === enCurso, dv1: S.viajes[0].driveVivo.raiz === raiz && S.viajes[0].driveVivo.carpetaId === enCurso, dv2: S.viajes[1].driveVivo.raiz === t25 && S.viajes[1].driveVivo.carpetaId === deOtro,
    migc: { ...MIGC }, st: drvEstado(), ruta: vivoRuta(S.viajes[0]), dest: await destinoDrive(S.viajes[1]), otraVez: await vivoRaiz(S.viajes[0]) === raiz, t25 };
});
t('la carpeta del viaje va dentro de 2026 / Proyectos', R.raizEs2026, JSON.stringify(R));
t('el viaje en curso pasa con su carpeta completa (mismo id)', R.enCurso && R.xlIgual);
t('el aprobado de 2025 queda junto con la carpeta del mismo proyecto de otra persona', R.aprobJunto);
t('los archivos de la otra persona no se tocan', R.otroIntacto);
t('un archivo suelto de solo lectura pasa al año en curso y sigue de solo lectura', R.suelto);
t('"Sistema de la app" y las copias se quedan en su Drive', R.sis && R.cop);
t('lo que es de otra persona en su carpeta no se toca', R.ajena && R.migc.omitidos === 1, JSON.stringify(R.migc));
t('cada viaje queda apuntando a su carpeta nueva (no se vuelve a crear)', R.dv1 && R.dv2);
t('la ruta y el destino son la carpeta común / año / tipo', /^02 Solicitudes y legalizaciones de viáticos \/ 2026 \/ Proyectos \/ COT 1-1/.test(R.ruta) && R.dest[0].endsWith('/ 2025 / Proyectos') && R.dest[1] === R.t25 && R.otraVez, JSON.stringify([R.ruta, R.dest]));
t('no se repiten carpetas de año', new Set(R.anios).size === R.anios.length, JSON.stringify(R.anios));
t('el estado queda listo para el administrador', R.st && R.st.estado === 'omitidos' && R.st.carpetas === 3, JSON.stringify(R.st));

console.log('Cambio de nombre y de año en una carpeta compartida');
const R2 = await p.evaluate(async () => {
  const D = DRV, comun = central().driveComun.id, a26 = await GW.carpeta('Proyectos', await carpetaAnio({ inicio: '2026-01-01' }));
  // carpeta del proyecto con archivos de otra persona: al cambiar el nombre del viaje no se renombra, se mueven solo sus archivos
  const comp = D.add('COT 5-5 X - Y', a26, { owner: 'pedro' }), suyo = D.add('pedro.xlsx', comp, { mime: 'x', owner: 'pedro' }), mio = D.add('mio.xlsx', comp, { mime: 'x', ro: true });
  const v = { id: 'v5', cot: '5-5', cliente: 'X', servicio: 'Z', inicio: '2026-03-01', gastos: [], anticipos: [], driveVivo: { raiz: a26, carpetaId: comp, xlsxId: mio } };
  const nuevo = await vivoCarpeta(v, v.driveVivo, a26);
  // carpeta propia: al cambiar de año se mueve completa
  const mia = D.add('COT 6-6 A - B', a26), f6 = D.add('f6.xlsx', mia, { mime: 'x' });
  const v6 = { id: 'v6', cot: '6-6', cliente: 'A', servicio: 'B', inicio: '2027-02-01', gastos: [], anticipos: [], driveVivo: { raiz: a26, carpetaId: mia, xlsxId: f6 } };
  const r6 = await vivoRaiz(v6), n6 = await vivoCarpeta(v6, v6.driveVivo, r6);
  return { noRenombra: D.f[comp].name === 'COT 5-5 X - Y' && !D.f[comp].trashed, mioMovido: D.f[mio].parents[0] === nuevo && D.f[nuevo].name === 'COT 5-5 X - Z', suyoQueda: D.f[suyo].parents[0] === comp,
    anio: n6 === mia && D.f[D.f[D.f[mia].parents[0]].parents[0]].name === '2027' };
});
t('no renombra una carpeta con archivos de otra persona; solo mueve los suyos', R2.noRenombra && R2.mioMovido && R2.suyoQueda, JSON.stringify(R2));
t('si cambia el año del viaje, su carpeta pasa a la del año nuevo', R2.anio, JSON.stringify(R2));

console.log('1.85: lo que ya estaba suelto en el año pasa a la carpeta de su tipo');
const R5 = await p.evaluate(async () => {
  const D = DRV, comun = D.add('Comun 2', null, { owner: 'andres' }), a = D.add('2026', comun, { owner: 'andres' }), x = { mime: 'x' };
  ponerCentral({ ...central(), driveComun: { id: comun, nombre: 'Comun 2' }, actualizado: new Date(Date.now() + 5000).toISOString() });
  const vs = [{ id: 'p', cot: '7-7', cliente: 'P', servicio: 'Q' }, { id: 's', tipo: 'servicios', trabajador: 'Ana' }, { id: 'c', tipo: 'visita', cliente: 'V', motivo: 'M' }, { id: 'o', cot: '9-9', cliente: 'O', servicio: 'R', revision: { estado: 'aprobado' } }]
    .map(v => ({ inicio: '2026-05-04', gastos: [], anticipos: [], ...v }));
  const [vp, vs2, vc, vo] = vs, car = {};
  for (const v of [vp, vs2, vc]) { car[v.id] = D.add(carpetaProyecto(v), a); v.driveVivo = { raiz: a, carpetaId: car[v.id], xlsxId: D.add(v.id + '.xlsx', car[v.id], { ...x, ro: true }) }; }
  const dePedro = D.add('pedro.xlsx', car.p, { ...x, owner: 'pedro' }); // archivo de otra persona dentro de la carpeta propia: viaja con ella
  car.o = D.add(carpetaProyecto(vo), a, { owner: 'pedro' }); const mio = D.add('mio.xlsx', car.o, { ...x, ro: true }); vo.driveVivo = { raiz: a, carpetaId: car.o, xlsxId: mio };
  const borrado = D.add('COT 8-8 Viaje que ya no esta', a), aMano = D.add('Notas de Andres', a);
  S.viajes = vs;
  const lug = f => { let n = [], q = D.f[f].parents[0]; while (q && q !== comun) { n.unshift(D.f[q].name); q = D.f[q].parents[0]; } return n.join('/'); };
  await vivoRaiz(vp);
  const r = { p: lug(car.p), s: lug(car.s), c: lug(car.c), pedroViaja: D.f[dePedro].parents[0] === car.p, borrado: lug(borrado), aMano: lug(aMano), apunta: [vp, vs2, vc].every(v => v.driveVivo.carpetaId === car[v.id] && v.driveVivo.raiz === D.f[car[v.id]].parents[0]) };
  // La carpeta es de Pedro y él no ha abierto la versión nueva: Ana la sigue usando ahí, sin partir el proyecto
  const ro = await vivoRaiz(vo); r.espera = ro === a && await vivoCarpeta(vo, vo.driveVivo, ro) === car.o && D.f[mio].parents[0] === car.o;
  D.f[car.o].parents = [D.f[car.p].parents[0]]; // Pedro la abre y su app la mueve completa
  const ro2 = await vivoRaiz(vo); r.despues = D.f[ro2].name === 'Proyectos' && await vivoCarpeta(vo, vo.driveVivo, ro2) === car.o;
  r.tipos = Object.values(D.f).filter(f => f.parents[0] === a && ['Proyectos', 'Servicios diarios', 'Visitas comerciales'].includes(f.name)).length;
  // Quien solo tiene viajes aprobados (nada por subir) también los pasa
  const suelta = D.add('COT 4-4 Solo aprobada', a); S.viajes = [{ id: 'q', cot: '4-4', cliente: 'Solo', servicio: 'aprobada', inicio: '2026-05-04', gastos: [], anticipos: [], revision: { estado: 'aprobado' }, driveVivo: { raiz: a, carpetaId: suelta } }];
  localStorage.removeItem(migcKey()); window.Android = window.Android || {}; r.activo = vivoActivo(); await correrVivo(); r.soloAprob = lug(suelta);
  // Papelera: encuentra la carpeta de la visita dentro de su tipo
  S.viajes = vs.filter(v => v !== vc); papeleraAgregar({ ...vc, driveVivo: null }); await papeleraProcesar(); r.papelera = D.f[car.c].trashed;
  return r;
});
t('cada carpeta pasa a Proyectos, Servicios diarios o Visitas comerciales (mismo id)', R5.p === '2026/Proyectos' && R5.s === '2026/Servicios diarios' && R5.c === '2026/Visitas comerciales' && R5.apunta, JSON.stringify(R5));
t('los archivos de otra persona viajan con la carpeta', R5.pedroViaja);
t('una carpeta de la app sin viaje se separa por su nombre; lo creado a mano no se toca', R5.borrado === '2026/Proyectos' && R5.aMano === '2026', JSON.stringify(R5));
t('la carpeta de otra persona se usa donde está hasta que su dueño la mueva', R5.espera && R5.despues, JSON.stringify(R5));
t('quien solo tiene viajes aprobados también los pasa', R5.activo && R5.soloAprob === '2026/Proyectos', JSON.stringify(R5));
t('hay una sola carpeta de cada tipo', R5.tipos === 3, JSON.stringify(R5));
t('al eliminar una visita se encuentra su carpeta dentro del tipo', R5.papelera, JSON.stringify(R5));

console.log('1.93: nombre nuevo de las visitas, también en las ya enviadas');
// el código publicado va compacto: la función se toma de la fuente para quitarle los permisos
await p.evaluate(x => { window.limpFuente = x; }, fs.readFileSync(path.join(RAIZ, 'fuente/src/app.js'), 'utf8').match(/async function limpBuscar\(\) \{[\s\S]*?\n\}/)[0]);
const R6 = await p.evaluate(async () => {
  const D = DRV, F = 'application/vnd.google-apps.folder', x = { mime: 'x', ro: true }, comun = D.add('Comun 3', null, { owner: 'andres' }), a = D.add('2026', comun, { owner: 'andres' }), pr = D.add('Proyectos', a, { owner: 'andres' }), vi = D.add('Visitas comerciales', a, { owner: 'andres' });
  ponerCentral({ ...central(), driveComun: { id: comun, nombre: 'Comun 3' }, actualizado: new Date(Date.now() + 9000).toISOString() }); localStorage.setItem(migcKey(), 'x');
  const env = { revision: { estado: 'enviado' } }, apr = { revision: { estado: 'aprobado' } };
  const mk = (id, o) => ({ id, inicio: '2026-12-24', trabajador: 'HAMILTON Pérez', servicio: 'Visita comercial', gastos: [], anticipos: [], ...o });
  const poner = (v, padre, nombre, extra = {}) => { const c = D.add(nombre, padre, extra), xl = D.add(v.id + '.xlsx', c, x); v.driveVivo = { raiz: padre, carpetaId: c, xlsxId: xl }; return c; };
  const g = mk('g', { cliente: 'Genfar', ...env }), c1 = mk('c1', { cliente: 'Carvajal', inicio: '2026-12-02', ...env }), c2 = mk('c2', { cliente: 'Carvajal', inicio: '2026-12-09', ...apr });
  const n = mk('n', { tipo: 'visita', cliente: 'Colombina', visitas: [{ id: '1', cliente: 'Colombina', motivo: 'M', fecha: '2026-12-24' }], ...env }), s = mk('s', { cliente: 'Siemens', servicio: 'Mantenimiento', ...env });
  const k = mk('k', { cot: '414', cliente: 'Fanalca', servicio: 'Cambio de relevos', ...env }), o = mk('o', { cliente: 'Amcor', ...env }), e = mk('e', { cliente: 'Bavaria', ...env });
  const vieja = 'COT sin COT Carvajal - Visita comercial', cg = poner(g, pr, 'COT sin COT Genfar - Visita comercial'), notaAna = D.add('nota.pdf', cg, { mime: 'x', owner: 'ana' });
  const cc = poner(c1, pr, vieja); const xl2 = D.add('c2.xlsx', cc, x); c2.driveVivo = { raiz: pr, carpetaId: cc, xlsxId: xl2 };
  const cn = poner(n, vi, 'Visita comercial 2026-12-24 Colombina - M'), cs = poner(s, pr, 'COT sin COT Siemens - Mantenimiento'), ck = poner(k, pr, 'COT 414 Fanalca - Cambio de relevos');
  const co = poner(o, pr, 'COT sin COT Amcor - Visita comercial', { owner: 'pedro' }), ce = D.add('COT sin COT Bavaria - Visita comercial', pr), xe = D.add('e.xlsx', ce, x); // e: enviado sin carpeta anotada
  const mano = D.add('2026-12-24 Fotos - Andres', pr);
  S.viajes = [g, c1, c2, n, s, k, o, e]; await correrVivo();
  const lug = id => D.f[D.f[id].parents[0]].name + '/' + D.f[id].name, total = Object.values(D.f).length;
  const r = { g: lug(cg), nota: D.f[notaAna].parents[0] === cg, xg: D.f[g.driveVivo.xlsxId].parents[0] === cg && D.f[g.driveVivo.xlsxId].ro && D.f[g.driveVivo.xlsxId].name === 'g.xlsx', dg: g.driveVivo.carpetaId === cg && g.driveVivo.raiz === vi,
    c1: lug(D.f[c1.driveVivo.xlsxId].parents[0]), c2: lug(D.f[xl2].parents[0]), n: lug(cn), s: lug(cs), k: lug(ck), o: lug(co), e: lug(ce), xe: D.f[xe].parents[0] === ce, mano: lug(mano) };
  await correrVivo(); r.unaVez = Object.values(D.f).length === total && lug(cg) === r.g;
  // Limpieza: una visita con nombre nuevo cuyo viaje ya no existe se ofrece; la de un viaje vivo y lo creado a mano en Proyectos, no
  const huerf = D.add('2026-10-01 Vieja - Hamilton', vi); // limpBuscar sin los permisos ni la base central, que esta prueba no tiene
  await eval('(' + limpFuente.replace('if (!esAdminPrincipal()) return;', '').replace(/if \(!fbListo\(\)\)[^\n]*/, '').replace('await limpEsperarDatos();', '') + ')')();
  r.limp = LIMP.lista.map(f => f.id).filter(i => i === huerf || [cg, cn, cs, ck, co, ce, mano].includes(i)); r.limpOk = r.limp.length === 1 && r.limp[0] === huerf; r.limpEst = LIMP.estado + ' ' + LIMP.msg;
  return r;
});
const VC = 'Visitas comerciales/', J6 = JSON.stringify(R6);
t('una visita enviada que decía "COT sin COT" queda "fecha empresa - comercial" en Visitas comerciales', R6.g === VC + '2026-12-24 Genfar - Hamilton' && R6.dg, J6);
t('es la misma carpeta con los mismos archivos, también los de otras personas', R6.nota && R6.xg, J6);
t('dos visitas a la misma empresa quedan cada una con su carpeta', R6.c1 === VC + '2026-12-02 Carvajal - Hamilton' && R6.c2 === VC + '2026-12-09 Carvajal - Hamilton', J6);
t('las de la 1.84 y las enviadas sin carpeta anotada también cambian', R6.n === VC + '2026-12-24 Colombina - Hamilton' && R6.e === VC + '2026-12-24 Bavaria - Hamilton' && R6.xe, J6);
t('un proyecto sin cotización pierde el "COT sin COT" y uno con COT queda igual', R6.s === 'Proyectos/Siemens - Mantenimiento' && R6.k === 'Proyectos/COT 414 Fanalca - Cambio de relevos', J6);
t('la carpeta de otra persona no se toca desde esta cuenta', R6.o === 'Proyectos/COT sin COT Amcor - Visita comercial' && R6.mano === 'Proyectos/2026-12-24 Fotos - Andres', J6);
t('la segunda vez no cambia nada', R6.unaVez, J6);
t('la limpieza reconoce el nombre nuevo solo dentro de Visitas comerciales', R6.limpOk, J6);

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
