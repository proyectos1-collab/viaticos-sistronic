// 1.59: avisos con la app cerrada: el servicio de Apps Script (con Google simulado), el registro del equipo, la llamada desde la app y el aviso de sw.js. Correr con npm run todo.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import vm from 'vm'; import crypto from 'crypto';
import { fileURLToPath } from 'url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOT = process.env.OUT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', LUIS = 'luis@sistronic.com.co', APR = 'administracion@sistronic.com.co', EXT = 'externo@gmail.com';
let ok = 0, mal = 0; const t = (n, c, d = '') => { if (c) { ok++; console.log('  ✔', n); } else { mal++; console.log('  ✖', n, d); } };

/* ---------- 1. El servicio, con Firebase y FCM simulados ---------- */
console.log('Servicio de Apps Script');
const BD = new Map(), envios = [], props = {}, cache = {}; let fcm = () => 200; const claves = [];
let cupoMal = false; const aV = v => v == null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(aV) } } : { mapValue: { fields: aF(v) } };
const aF = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, aV(v)]));
const resp = (c, o = {}) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(o) });
const BASE = 'https://firestore.googleapis.com/v1/projects/viaticos-sistronic-4507d/databases/(default)/documents';
const g = { console, JSON, Date,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
  ScriptApp: { getOAuthToken: () => 'permiso', getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) },
  ContentService: { MimeType: { JSON: 1 }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
  Utilities: { formatDate: (d, z, f) => f === 'Z' ? new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: 'longOffset' }).format(d).split('GMT')[1].replace(':', '') : d.toLocaleDateString('en-CA', { timeZone: z }), sleep() {}, DigestAlgorithm: {}, Charset: {}, computeDigest: (a, s) => [...new Int8Array(crypto.createHash('sha256').update(s).digest())] },
  UrlFetchApp: { fetch(url, o) {
    const b = o.payload ? JSON.parse(o.payload) : null;
    if (url.includes('accounts:lookup')) { claves.push(new URL(url).searchParams.get('key')); if (b.idToken === 'x') return resp(400, { error: { message: claves.at(-1) === 'mala' ? 'API key not valid' : 'INVALID_ID_TOKEN' } }); const m = /^correo:(\S+?)\.*$/.exec(b.idToken); return m ? resp(200, { users: [{ email: m[1], emailVerified: true }] }) : resp(400); }
    if (url.includes('fcm.googleapis.com')) { const c = b.validate_only ? 400 : fcm(b.message.token); if (c === 200) envios.push(b.message); return resp(c); }
    if (url.endsWith(':runQuery')) { const q = b.structuredQuery, f = q.where.fieldFilter, v = 'integerValue' in f.value ? Number(f.value.integerValue) : f.value.stringValue;
      return resp(200, [...BD].filter(([k, x]) => k.startsWith((decodeURIComponent(url.slice(BASE.length, -9)) + '/' + q.from[0].collectionId + '/').slice(1)) && typeof x[f.field.fieldPath] === typeof v && (f.op === 'EQUAL' ? x[f.field.fieldPath] === v : f.op === 'LESS_THAN' ? x[f.field.fieldPath] < v : x[f.field.fieldPath] >= v)).map(([k, x]) => ({ document: { name: 'x/' + k, fields: aF(x) } }))); }
    const u = new URL(url), r = decodeURIComponent(url.slice(BASE.length + 1).split('?')[0]);
    if (r === 'equipos') return resp(200, { documents: [...BD.keys()].filter(k => k.startsWith('equipos/')).map(k => ({ name: 'x/' + k })) });
    if (r === 'uso') return resp(200, { documents: [...BD].filter(([k]) => k.startsWith('uso/')).map(([k, x]) => ({ name: 'x/' + k, fields: aF(x), updateTime: 'z' })) });
    if (o.method === 'get') return BD.has(r) ? resp(200, { fields: aF(BD.get(r)) }) : resp(404);
    if (o.method === 'delete') { BD.delete(r); return resp(200); }
    if (o.method === 'post') { const k = r + '/' + u.searchParams.get('documentId'); if (BD.has(k)) return resp(409); BD.set(k, { f: Number(b.fields.f.integerValue) }); return resp(200); }
    if (o.method === 'patch' && r === 'config/cupo') { if (cupoMal) return resp(429); BD.set(r, Object.fromEntries(Object.entries(b.fields).map(([k, v]) => [k, 'integerValue' in v ? Number(v.integerValue) : v.stringValue]))); return resp(200); }
    if (o.method === 'patch') { delete BD.get(r)[u.searchParams.get('updateMask.fieldPaths').replace(/`/g, '')]; return resp(200); }
  } } };
vm.createContext(g); vm.runInContext(fs.readFileSync(path.join(RAIZ, 'servicio-avisos/Codigo.gs'), 'utf8'), g);
const ses = e => ('correo:' + e).padEnd(120, '.'), llama = (e, q) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ t: ses(e), ...q }) } }).s);
const ahora = Date.now(), iso = d => new Date(ahora + d).toISOString();
BD.set('config/empresa', { liderDe: { [ANA]: LUIS }, revisores: [APR], revLegDe: { adm: APR, ing: LUIS } });
BD.set('config/acceso', { aprobadores: [LUIS, APR], contadores: [APR], bloqueados: ['malo@sistronic.com.co'], externos: [] });
for (const e of [ANA, LUIS, APR, ADM]) BD.set('equipos/' + e, { pc: { tok: 'pc-' + e }, cel: { tok: 'cel-' + e } });
g.instalar(); props.INICIO = String(ahora - 3600e3); g.comprobar();
t('sesión falsa: no hace nada', JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ t: 'x'.repeat(150), c: 'solicitudes', id: 'a' }) } }).s).ok === false);
t('cuenta bloqueada: no hace nada', llama('malo@sistronic.com.co', { c: 'solicitudes', id: 'a' }).ok === false);
t('correo externo sin autorizar: no hace nada', llama(EXT, { c: 'solicitudes', id: 'a' }).ok === false);
t('no deja leer otras colecciones', llama(ANA, { c: 'config', id: 'acceso' }).ok === false);
const S1 = ANA + '__s1', sol = { email: ANA, nombre: 'Ana Prueba', estado: 'pendiente', paso: 1, lider: LUIS, enviadoMs: ahora, enviado: iso(0), consecutivo: 'SV-0007', total: 1190000, d: JSON.stringify({ cliente: 'Abbott', cot: '2231', ciudad: 'Cali' }) };
const tomar = () => envios.splice(0).map(m => m.token).sort().join();
BD.set('solicitudes/' + S1, sol); llama(ANA, { c: 'solicitudes', id: S1 });
t('solicitud nueva: a los dos equipos del líder y del administrador', envios.length === 4 && envios.every(m => /luis|proyectos1/.test(m.token) && m.data.id === 'S' + S1 && /SV-0007/.test(m.data.titulo)), JSON.stringify(envios));
t('el aviso no muestra valores en pesos', !/1190000|1\.190|\$/.test(JSON.stringify(envios))); envios.length = 0;
llama(ANA, { c: 'solicitudes', id: S1 }); g.repasar(); t('no se repite', !envios.length);
Object.assign(sol, { paso: 2, aprob1: { por: LUIS, nombre: 'Luis Líder', fecha: iso(1000) }, decididoEn: iso(1000), decididoPor: LUIS }); llama(LUIS, { c: 'solicitudes', id: S1 });
t('paso 2: a Administración y a quien pidió', tomar() === [`cel-${APR}`, `cel-${ANA}`, `pc-${APR}`, `pc-${ANA}`].sort().join());
Object.assign(sol, { estado: 'aprobado', decididoEn: iso(2000) }); g.repasar();
t('si la app no alcanzó a llamar, el repaso lo envía', tomar() === `cel-${ANA},pc-${ANA}`);
{ // 1.79: varias personas por perfil y por ruta: les llega a todas
  const antes = BD.get('config/empresa'), DOS = [LUIS, APR].sort(), eq2 = l => l.flatMap(e => ['cel-' + e, 'pc-' + e]).sort().join();
  BD.set('config/empresa', { ...antes, aprobDe: { [ANA]: [LUIS, APR] }, aprobBase: [LUIS], revLegTodos: { adm: [APR], ing: [LUIS, APR] } });
  const S9 = ANA + '__s9'; BD.set('solicitudes/' + S9, { ...sol, estado: 'pendiente', paso: 1, aprob1: null, decididoEn: '', decididoPor: '', lider: LUIS }); llama(ANA, { c: 'solicitudes', id: S9 });
  t('1.79: la solicitud les llega a todas las personas del perfil (y al administrador)', tomar() === eq2([...DOS, ADM]));
  const L9 = ANA + '__v9:final'; BD.set('legalizaciones/' + L9, { email: ANA, nombre: 'Ana Prueba', estado: 'pendiente', ruta: 'ing', enviadoMs: ahora, colab: [], d: '{}' }); llama(ANA, { c: 'legalizaciones', id: L9 });
  t('1.79: la legalización les llega a todas las de su ruta', tomar() === eq2(DOS));
  BD.delete('solicitudes/' + S9); BD.delete('legalizaciones/' + L9); BD.set('config/empresa', antes);
}
const L1 = ANA + '__v1:final', leg = { email: ANA, nombre: 'Ana Prueba', estado: 'pendiente', ruta: 'ing', enviadoMs: ahora, colab: [], d: JSON.stringify({ cliente: 'Abbott', cot: '1' }) };
BD.set('legalizaciones/' + L1, leg); llama(ANA, { c: 'legalizaciones', id: L1 });
t('legalización: solo a quien le toca según la ruta', tomar() === `cel-${LUIS},pc-${LUIS}`);
Object.assign(leg, { estado: 'aprobado', decididoEn: iso(3000), cons: 'LG-0009' }); llama(LUIS, { c: 'legalizaciones', id: L1 });
{ const p = envios.map(m => m.data.id.slice(0, 2)); t('revisada: a quien la envió y a nota contable', p.filter(x => x === 'ML').length === 2 && p.filter(x => x[0] === 'N').length === 4, p.join()); envios.length = 0; }
Object.assign(leg, { estado: 'devuelto', decididoEn: iso(4000), nota: 'Falta el recibo' }); fcm = () => 500; g.repasar();
t('si Google falla queda pendiente', !envios.length); fcm = k => k.startsWith('cel') ? 404 : 200; g.repasar();
t('y sale en el siguiente repaso, con el motivo', envios.length === 1 && /Falta el recibo/.test(envios[0].data.cuerpo), JSON.stringify(envios)); envios.length = 0;
t('el equipo que ya no recibe se quita', !BD.get('equipos/' + ANA).cel && !!BD.get('equipos/' + ANA).pc); fcm = () => 200;
BD.set('colab/' + ANA + '__v1', { email: ANA, nombre: 'Ana Prueba', cliente: 'Abbott', colab: [LUIS], agregado: { [LUIS]: ahora }, mod: ahora }); llama(ANA, { c: 'colab', id: ANA + '__v1' });
t('colaborador agregado', envios.length === 2 && envios.every(m => /luis/.test(m.token))); envios.length = 0;
BD.set('solicitudes/vieja', { ...sol, estado: 'devuelto', decididoEn: iso(-7200e3) }); llama(ANA, { c: 'solicitudes', id: 'vieja' }); t('no avisa de lo anterior a la instalación', !envios.length);
t('aviso de prueba: solo a los equipos de quien lo pide', llama(LUIS, { c: 'prueba' }).enviados === 2 && envios.every(m => /luis/.test(m.token)));
t('las pruebas seguidas se frenan', llama(LUIS, { c: 'prueba' }).ok === false);

// 1.65: recordatorio de lo que está sin aprobar
{ for (const k of [...BD.keys()]) if (/^(solicitudes|legalizaciones|colab)\//.test(k)) BD.delete(k);
  for (const e of [ANA, LUIS, APR, ADM]) BD.set('equipos/' + e, { pc: { tok: 'pc-' + e } });
  const co = s => Date.parse(s + ':00-05:00'), cx = () => g.contexto(BD.get('config/acceso')), rec = s => { envios.length = 0; g.recordar(co(s), cx()); return Object.fromEntries(envios.splice(0).map(m => [m.token.slice(3), m.data])); };
  const sl = (id, f, x = {}) => BD.set('solicitudes/' + ANA + '__' + id, { email: ANA, nombre: 'Ana', estado: 'pendiente', paso: 1, lider: LUIS, enviadoMs: co(f), d: '{}', ...x });
  sl('a', '2027-01-15T09:00'); sl('b', '2027-01-18T09:00'); sl('nueva', '2027-01-19T07:00'); sl('dec', '2027-01-15T09:00', { estado: 'aprobado', decididoEn: '2027-01-15T15:00:00.000Z' });
  sl('rev', '2027-01-10T09:00', { paso: 2, aprob1: { por: LUIS, fecha: new Date(co('2027-01-14T09:00')).toISOString() } });
  BD.set('legalizaciones/' + ANA + '__v:final', { email: ANA, estado: 'pendiente', ruta: 'ing', enviadoMs: co('2027-01-14T10:00'), d: '{}' });
  let r = rec('2027-01-19T07:50'); t('recordatorio: antes de las 8 no sale', !Object.keys(r).length);
  r = rec('2027-01-19T10:00'); t('recordatorio: pasado el turno no sale', !Object.keys(r).length);
  r = rec('2027-01-19T08:03');
  t('recordatorio: un solo aviso con la cuenta y lo más antiguo', r[LUIS] && r[LUIS].titulo === '⏰ Tiene 2 aprobaciones pendientes' && r[LUIS].cuerpo === '1 solicitud y 1 legalización · La más antigua lleva 4 días' && r[LUIS].id === 'Rsol', JSON.stringify(r));
  t('recordatorio: la revisión final se le recuerda a Administración', r[APR] && r[APR].titulo === '⏰ Tiene 1 aprobación pendiente' && r[APR].cuerpo === '1 solicitud · Lleva 4 días', JSON.stringify(r));
  t('recordatorio: a nadie más', Object.keys(r).length === 2);
  t('recordatorio: no se repite en el mismo turno', !Object.keys(rec('2027-01-19T08:13')).length);
  t('recordatorio: sale otra vez a las 2 PM', !!rec('2027-01-19T14:05')[LUIS] && props.RECORDADO === '2027-01-19 14');
  fcm = k => k.includes('luis') ? 500 : 200; r = rec('2027-01-20T08:01'); fcm = () => 200; const r2 = rec('2027-01-20T08:11');
  t('recordatorio: si falla uno, solo a ese se le reintenta', !r[LUIS] && r[APR] && r2[LUIS] && !r2[APR], JSON.stringify([r, r2]));
  t('recordatorio: ni sábado ni domingo', !Object.keys(rec('2027-01-23T08:01')).length && !Object.keys(rec('2027-01-24T08:01')).length);
  const hab = f => g.diaHabil(new Date(f + 'T08:00:00Z')), fest = '2026-01-01 2026-01-12 2026-03-23 2026-04-02 2026-04-03 2026-05-01 2026-05-18 2026-06-08 2026-06-15 2026-06-29 2026-07-20 2026-08-07 2026-08-17 2026-10-12 2026-11-02 2026-11-16 2026-12-08 2026-12-25'.split(' ');
  const no = []; for (let d = Date.UTC(2026, 0, 1); d < Date.UTC(2027, 0, 1); d += 864e5) { const x = new Date(d); if (x.getUTCDay() % 6 && !hab(x.toISOString().slice(0, 10))) no.push(x.toISOString().slice(0, 10)); }
  t('recordatorio: los 18 festivos de Colombia de 2026', no.join() === fest.join(), no.join());
  // cierre de mes: 3 últimos días hábiles, 4 veces al día, toda legalización sin revisar
  const LG = 'legalizaciones/' + ANA + '__v:final', hoyL = f => Object.assign(BD.get(LG), { enviadoMs: co(f) });
  const cie = f => g.enCierre(new Date(f + 'T08:00:00Z'));
  t('cierre: 29, 30 y 31 de diciembre de 2026', !cie('2026-12-28') && cie('2026-12-29') === 'El mes cierra el 31 de diciembre' && cie('2026-12-30') === 'El mes cierra mañana' && cie('2026-12-31') === 'El mes cierra hoy');
  t('cierre: si el mes termina en domingo cuentan los días hábiles', !cie('2027-01-26') && cie('2027-01-27') === 'El mes cierra el 31 de enero' && !!cie('2027-01-29'));
  t('fuera del cierre no sale a las 11 AM ni a las 4 PM', !Object.keys(rec('2027-01-26T11:05')).length && !Object.keys(rec('2027-01-26T16:05')).length);
  hoyL('2027-01-28T10:30'); r = rec('2027-01-28T11:05');
  t('cierre 11 AM: solo legalizaciones, aunque haya llegado hoy', Object.keys(r).join() === LUIS && r[LUIS].titulo === '⏰ Tiene 1 legalización sin revisar' && r[LUIS].cuerpo === 'El mes cierra el 31 de enero' && r[LUIS].id === 'Rleg', JSON.stringify(r));
  t('cierre: no se repite en el mismo turno', !Object.keys(rec('2027-01-28T11:15')).length);
  r = rec('2027-01-28T14:05'); t('cierre 2 PM: un solo aviso con solicitudes y legalizaciones', /^⏰ Tiene \d+ aprobaciones pendientes$/.test(r[LUIS]?.titulo) && /^El mes cierra el 31 de enero · \d+ solicitud(es)? y 1 legalización · La más antigua lleva/.test(r[LUIS].cuerpo), JSON.stringify(r));
  t('cierre 4 PM: insiste', !!rec('2027-01-28T16:05')[LUIS]); hoyL('2027-01-26T09:00'); r = rec('2027-01-29T08:05');
  BD.get(LG).estado = 'aprobado'; t('cierre: al revisarla deja de avisar', !!r[LUIS] && !Object.keys(rec('2027-01-29T11:05')).length);
  BD.clear(); BD.set('config/empresa', { liderDe: {} }); BD.set('config/acceso', {}); BD.set('equipos/' + ADM, { pc: { tok: 'pc-' + ADM } }); sl('sin', '2027-01-14T09:00', { lider: ANA });
  t('recordatorio: si no hay quién apruebe, le llega al administrador', !!rec('2027-01-21T08:01')[ADM]); }

// 2.11: clave propia y cupo de Firebase
{ const APP = claves[0]; props.CLAVE_WEB = 'propia'; llama(ANA, { c: 'config', id: 'x' }); t('clave: usa la suya si está la propiedad CLAVE_WEB', claves.at(-1) === 'propia' && /^AIza/.test(APP));
  let e = ''; props.CLAVE_WEB = 'mala'; try { g.comprobar(); } catch (x) { e = String(x); } t('clave: "comprobar" dice si no sirve', /CLAVE_WEB no sirve/.test(e), e);
  delete props.CLAVE_WEB; llama(ANA, { c: 'config', id: 'x' }); t('clave: sin la propiedad sigue con la de la app', claves.at(-1) === APP); t('dice qué versión está publicada', llama(ANA, { c: 'config', id: 'x' }).v === g.VERSION);
  BD.clear(); BD.set('config/acceso', {}); BD.set('config/empresa', {}); for (const x of [ADM, ANA]) BD.set('equipos/' + x, { pc: { tok: 'pc-' + x } });
  const co = s => Date.parse(s + ':00-05:00'); envios.length = 0; g.guardarConsumo(0); for (const k of Object.keys(props)) if (/^CUPO/.test(k)) delete props[k];
  const uso = (d, n, w) => { BD.set('uso/' + ANA, { on: 'x', cel: { d, n: n - 1000, w }, viejo: { d: '2027-01-02', n: 99999 } }); BD.set('uso/' + ADM, { pc: { d, n: 1000 } }); };
  uso('2027-01-19', 19500, 10); g.medir(co('2027-01-19T18:00')); uso('2027-01-20', 14000, 1200); g.medir(co('2027-01-20T10:40')); const c = BD.get('config/cupo');
  t('cupo: suma los equipos de todos y lo del servicio, y deja el día más alto', c.d === '2027-01-20' && c.lect >= 14000 && c.lect < 14010 && c.esc >= 1200 && c.esc < 1205 && c.max >= 19500 && c.max < 19510 && c.maxF === '2027-01-19', JSON.stringify(c));
  t('cupo: el día empieza a las 3 AM de Colombia', g.diaCupo(co('2027-01-20T02:59')) === '2027-01-19' && g.diaCupo(co('2027-01-20T03:00')) === '2027-01-20');
  t('cupo: al 28 % no avisa', !envios.length);
  uso('2027-01-20', 36000, 1); g.medir(co('2027-01-20T10:50')); t('cupo: se suma cada media hora, no en cada repaso', BD.get('config/cupo').lect < 15000 && !envios.length);
  g.medir(co('2027-01-20T12:00')); t('cupo: al 70 % le avisa solo al administrador', envios.length === 1 && envios[0].token === 'pc-' + ADM && envios[0].data.titulo === '⚠ Cupo de Firebase al 72 %' && /^Hoy van cerca de 36\.0\d\d de 50\.000 lecturas\. Vuelve a cero a las 3 AM\.$/.test(envios[0].data.cuerpo), JSON.stringify(envios));
  g.medir(co('2027-01-20T12:30')); t('cupo: no repite', envios.length === 1);
  cupoMal = true; uso('2027-01-20', 45200, 1); g.medir(co('2027-01-20T13:00')); cupoMal = false; t('cupo: al 90 % avisa otra vez, aunque ya no deje guardar', envios.length === 2 && /^⛔ .* 90 %/.test(envios[1].data.titulo));
  uso('2027-01-20', 47000, 1); g.medir(co('2027-01-20T14:00')); t('cupo: máximo uno de cada uno al día', envios.length === 2);
  uso('2027-07-20', 1100, 15000); g.medir(co('2027-07-20T12:00')); t('cupo: también avisa por guardados, y en verano vuelve a cero a las 2 AM', envios.length === 3 && /^Hoy van cerca de 15\.0\d\d de 20\.000 guardados\. Vuelve a cero a las 2 AM\.$/.test(envios[2].data.cuerpo), JSON.stringify(envios[2]));
  g.guardarConsumo(0); g.contar('post', BASE + ':runQuery', '[{"document": {}},{"document": {}}]'); g.contar('get', BASE + '/config/x', '{"updateTime": 1}'); g.contar('delete', BASE + '/x/y', ''); const s = g.guardarConsumo(co('2027-07-21T12:00')); t('cupo: cuenta lo que gasta el servicio', s.n === 3 && s.w === 1, JSON.stringify(s));
  envios.length = 0; }

// 1.78: facturas del mes anterior sin enviar
{ BD.clear(); BD.set('config/acceso', { bloqueados: ['malo@sistronic.com.co'] }); for (const e of [ANA, LUIS, APR, 'malo@sistronic.com.co']) BD.set('equipos/' + e, { pc: { tok: 'pc-' + e } });
  const co = s => Date.parse(s + ':00-05:00'), rec = s => { envios.length = 0; g.recordarVencer(co(s), g.contexto(BD.get('config/acceso'))); return Object.fromEntries(envios.splice(0).map(m => [m.token.slice(3), m.data])); };
  const gs = (e, id, fecha, x = {}, j = {}) => BD.set(`datos/${e}/recs/g%3A${id}`, { t: 'g', viaje: 'v1', mod: co('2026-12-20T10:00'), j: JSON.stringify({ mod: 1, d: { id, _viaje: 'v1', fecha, valor: 1000, ...x }, ...j }) });
  gs(ANA, 'a', '2026-12-03'); gs(ANA, 'b', '2026-12-31'); gs(ANA, 'c', '2027-01-01'); gs(ANA, 'd', '2026-11-30'); gs(ANA, 'borrado', '2026-12-10', {}, { x: 1 }); gs(ANA, 'sinvalor', '2026-12-10', { valor: '' });
  gs(ANA, 'enviado', '2026-12-10', { _viaje: 'v2' }); BD.set('legalizaciones/' + ANA + '__v2:viaje', { email: ANA, viajeId: 'v2', clase: 'unica', d: '{}' });
  gs(ANA, 'corte', '2026-12-10', { corte: 'k1' }); BD.set('legalizaciones/' + ANA + '__v1:k1', { email: ANA, viajeId: 'v1', corteId: 'k1', clase: 'parcial', d: JSON.stringify({ env1: { corte: '2026-12-28' } }) });
  gs(LUIS, 'l', '2026-12-10', { _viaje: 'v3' }); BD.set('legalizaciones/' + LUIS + '__v3:viaje', { email: LUIS, viajeId: 'v3', clase: 'unica', d: '{}' }); gs('malo@sistronic.com.co', 'm', '2026-12-10');
  t('por vencer: ni antes de las 8 ni los demás días', !Object.keys(rec('2027-01-01T07:50')).length && !Object.keys(rec('2027-01-03T08:05')).length && !Object.keys(rec('2027-01-09T08:05')).length);
  let r = rec('2027-01-01T08:05');
  t('por vencer: solo a quien tiene facturas del mes anterior sin enviar', Object.keys(r).join() === ANA && r[ANA].titulo === '⏳ 2 facturas de diciembre vencen el 8 de enero' && /^Quedan 7 días/.test(r[ANA].cuerpo) && r[ANA].id === 'Rven', JSON.stringify(r));
  t('por vencer: una vez al día', !Object.keys(rec('2027-01-01T08:15')).length);
  fcm = () => 500; r = rec('2027-01-07T08:05'); fcm = () => 200; const r2 = rec('2027-01-07T08:15');
  t('por vencer: si falla se reintenta', !r[ANA] && /^Queda 1 día/.test((r2[ANA] || {}).cuerpo || ''), JSON.stringify([r, r2]));
  r = rec('2027-01-08T08:05'); t('por vencer: el último día dice hoy', /vencen hoy$/.test((r[ANA] || {}).titulo || ''), JSON.stringify(r)); }

/* ---------- 2. La app ---------- */
console.log('La app');
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(path.join(RAIZ, 'firebase/reglas-firestore.txt'), 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const URL_S = 'https://script.google.com/macros/s/AKfycbPRUEBAprueba1234567890/exec', VAPID = 'B' + 'a'.repeat(86);
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, actualizado: '2030-01-01T00:00:00.000Z', aprobadores: [LUIS, APR], areas: { ing: { nombre: 'Ingeniería', lider: LUIS } }, areaDe: { [ANA]: 'ing' }, liderDe: { [ANA]: LUIS }, lideres: [LUIS], revisores: [APR], perfiles: { [LUIS]: 'lider', [APR]: 'adm' } });
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [LUIS, APR], bloqueados: [], externos: [], contadores: [], lectores: [], admins: [] });
});
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : /m?js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8794);
const b = await chromium.launch(), errs = [], llamadas = [];
async function abrir(email, q = '', sw = 'block') {
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: sw, deviceScaleFactor: 2, permissions: ['notifications'] });
  await ctx.route(/^https:\/\/[^/]*(googleapis|google\.com|gstatic)/, r => { if (r.request().url() === URL_S) { llamadas.push({ de: email, ...r.request().postDataJSON() }); return r.fulfill({ json: { ok: true, enviados: 1 }, headers: { 'Access-Control-Allow-Origin': '*' } }); } return r.abort(); });
  await ctx.addInitScript(e => { window.FB_EMU = true; localStorage.setItem('g:email', e); localStorage.setItem('g:tok', JSON.stringify(['falso', Date.now() + 3600e3])); localStorage.setItem('g:scope', 'drive'); localStorage.setItem('ia:posponer:' + e, String(Date.now() + 864e5)); }, email);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(email + ': ' + e.message));
  await p.goto('http://localhost:8794/' + q); await p.waitForFunction(() => typeof fbListo === 'function' && fbListo(), null, { timeout: 30000 });
  await p.evaluate(() => { Object.defineProperty(Notification, 'permission', { get: () => 'granted' }); GW.valido = () => true; GW.mail = async () => ({}); window.BORRADOS = 0;
    pushMensajeria = async () => { PUSH.M = { getToken: async (m, o) => 'tok-' + o.vapidKey.length, deleteToken: async () => { BORRADOS++; } }; return {}; };
    if (!navigator.serviceWorker || !navigator.serviceWorker.controller) Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve({}), getRegistration: async () => null }, configurable: true }); });
  return p;
}
const leeEq = async e => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDoc(doc(c.firestore(), 'equipos', e))).data(); }); return r; };
const hasta = (p, f, a) => p.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false);

const pm = await abrir(ADM);
await pm.evaluate(() => { tab = 'config'; render(); });
t('el administrador ve la sección', await pm.evaluate(() => !!document.querySelector('#push-cfg')));
await pm.fill('#push-url', 'https://malo.com/exec'); await pm.fill('#push-vapid', VAPID); await pm.click('[data-act="push-guardar"]');
t('no acepta un enlace que no sea de Apps Script', await pm.evaluate(() => !PUSH.cfg));
await pm.fill('#push-url', URL_S); await pm.evaluate(() => render());
t('lo escrito se conserva si la pantalla se vuelve a pintar', await pm.inputValue('#push-url') === URL_S && await pm.inputValue('#push-vapid') === VAPID);
await pm.click('[data-act="push-guardar"]');
t('al guardar, su equipo queda registrado', await hasta(pm, () => PUSH.estado === 'ok') && Object.values(await leeEq(ADM) || {}).some(x => x.tok === 'tok-87'), await pm.evaluate(() => JSON.stringify({ e: PUSH.estado, m: PUSH.msg, c: PUSH.cfg, p: notiPermiso(), t: $('#toast').textContent })));
if (SHOT) { await pm.evaluate(() => { document.activeElement?.blur(); render(); }); await pm.locator('#push-cfg').screenshot({ path: path.join(SHOT, '1-configuracion.png') }); await pm.locator('[data-act="push-probar"]').locator('xpath=ancestor::div[contains(@class,"card")]').screenshot({ path: path.join(SHOT, '2-notificaciones.png') }); }
await pm.click('[data-act="push-probar"]'); t('botón de prueba', await hasta(pm, () => /✔/.test(PUSH.prueba)) && llamadas.some(x => x.c === 'prueba'));

const pa = await abrir(ANA); await hasta(pa, () => !!PUSH.cfg);
await pa.evaluate(() => { tab = 'config'; render(); return pushConectar(); });
t('en la prueba, las demás cuentas no se registran ni ven nada nuevo', !(await leeEq(ANA)) && await pa.evaluate(() => !document.querySelector('#push-cfg') && !/app cerrada/.test(document.body.innerText)));
await pa.evaluate(() => { tab = 'solicitudes'; SOL.form = solNuevoForm({ ciudad: 'Cali', responsable: 'Ana Prueba', cliente: 'Abbott', servicio: 'Mantenimiento', cot: '2231', os: '3201', lineas: [{ c: 'Alimentación', v: 60000, n: 5 }] }); return solEnviar(); });
const id = await pa.evaluate(() => Object.keys(SOL.mias)[0]); await pa.waitForTimeout(800);
t('al enviar una solicitud la app llama al servicio', llamadas.some(x => x.de === ANA && x.c === 'solicitudes' && x.id === id && x.t));

await pm.evaluate(() => { tab = 'config'; render(); }); await pm.click('[data-act="push-todos"]');
t('1.63: al activarlo para todos, las demás cuentas quedan registradas solas', await hasta(pa, () => PUSH.estado === 'ok') && Object.values(await leeEq(ANA) || {}).some(x => x.tok === 'tok-87'));
if (SHOT) { await pm.evaluate(() => { document.activeElement?.blur(); render(); }); await pm.locator('#push-cfg').screenshot({ path: path.join(SHOT, '3-para-todos.png') }); }

const pt = await abrir(ADM, '?noti=' + encodeURIComponent('S' + id));
t('tocar el aviso con la app cerrada abre esa solicitud', await hasta(pt, x => modoAdmin && ADM.tipo === 'sol' && SOL.admAbierta === x, id));
await pt.evaluate(() => { ADM.tipo = 'sol'; ponerModoAdmin(false); tab = 'config'; notiAbrirPush('Rleg'); });
t('1.65: tocar el recordatorio abre Aprobaciones', await pt.evaluate(() => modoAdmin && tab === 'inicio' && ADM.tipo === 'leg' && ADM.filtro === 'pendiente'));
await pt.evaluate(() => fbSalir()); t('al cerrar sesión el equipo deja de recibir', await hasta(pt, () => BORRADOS > 0 && !localStorage.getItem('push:cuenta')));

/* ---------- 3. sw.js muestra el aviso ---------- */
// el Chromium recortado que usa Playwright por defecto no muestra notificaciones: aquí se usa el completo
const b2 = await chromium.launch({ channel: 'chromium' }), ctx = await b2.newContext({ permissions: ['notifications'] }), pw = await ctx.newPage(), cdp = await ctx.newCDPSession(pw);
await cdp.send('ServiceWorker.enable'); const regs = []; cdp.on('ServiceWorker.workerRegistrationUpdated', e => regs.push(...e.registrations));
await pw.goto('http://localhost:8794/vendor/jsqr.min.js');
t('la librería de avisos carga en el navegador', await pw.evaluate(async () => (await import('/vendor/firebase-avisos.mjs')).isSupported()));
await pw.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; });
await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://localhost:8794', registrationId: regs[0].registrationId, data: JSON.stringify({ data: { titulo: 'Hola', cuerpo: 'Prueba', id: 'S1' } }) });
const nt = await pw.evaluate(async () => { const r = await navigator.serviceWorker.ready; for (let i = 0; i < 30; i++) { const l = await r.getNotifications(); if (l.length) return { t: l[0].title, b: l[0].body, d: l[0].data, g: l[0].tag }; await new Promise(z => setTimeout(z, 200)); } });
t('sw.js muestra el aviso que llega', nt && nt.t === 'Hola' && nt.b === 'Prueba' && nt.d.noti === 'S1' && nt.g === 'viaticos-S1', JSON.stringify(nt));
t('sin errores en la app', !errs.length, errs.join(' | '));
console.log(`\n${ok} bien, ${mal} mal`); await b2.close(); await b.close(); srv.close(); await env.cleanup(); process.exit(mal ? 1 : 0);
