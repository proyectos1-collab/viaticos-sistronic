/* Avisos con la app cerrada — Viáticos Sistronic (30/12/2026)
   Servicio de Google Apps Script en la cuenta proyectos1@. No tiene costo ni necesita el plan Blaze.
   - La app le dice "mire este documento" cuando alguien envía, aprueba o devuelve algo (doPost).
   - El servicio lee el documento en Firebase, decide a quién le toca y envía la notificación con Firebase Cloud Messaging.
     El texto y los destinatarios salen siempre de la base central, nunca de lo que manda la app.
   - Cada 10 minutos (repasar) busca avisos que no se alcanzaron a enviar.
   - De lunes a viernes, sin festivos, a las 8 AM y a las 2 PM les recuerda a los líderes lo que tienen sin aprobar (recordar).
     En los 3 últimos días hábiles del mes, las legalizaciones sin revisar se recuerdan 4 veces: 8 AM, 11 AM, 2 PM y 4 PM.
   - Los días 1, 5, 7 y 8 de cada mes, a las 8 AM, le recuerda a cada persona las facturas del mes anterior que no ha enviado (recordarVencer).
   - En cada repaso anota en config/cupo cuánto va del cupo gratis de Firebase (aproximado) y avisa al administrador al 70 % y al 90 % (medir).
   Este archivo es público (está en GitHub): aquí no va ninguna clave.
   Primer uso: ejecutar "instalar" y luego "comprobar". */
var PROYECTO = 'viaticos-sistronic-4507d';
var VERSION = '2026-12-30b';
// Clave propia del servicio (propiedad CLAVE_WEB del proyecto, nunca en este archivo): la de la app solo sirve desde la página de la app.
// Mientras no exista la propiedad se usa la de la app, que es pública.
var CLAVE_APP = 'AIzaSyDyl56uuwx37S6S40b1Httj5Jk-jHdlaWM';
function claveWeb() { return String(PropertiesService.getScriptProperties().getProperty('CLAVE_WEB') || '').trim() || CLAVE_APP; }
var ADMIN = 'proyectos1@sistronic.com.co';
var REVISOR_BASE = 'administracion@sistronic.com.co';
var DOCS = 'projects/' + PROYECTO + '/databases/(default)/documents';
var FS = 'https://firestore.googleapis.com/v1/';
var DIA = 864e5;

/* ---------- Se ejecutan a mano ---------- */
function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('repasar').timeBased().everyMinutes(10).create();
  var P = PropertiesService.getScriptProperties();
  if (!P.getProperty('INICIO')) P.setProperty('INICIO', String(Date.now())); // de lo anterior no se avisa
  console.log('✔ Listo: el repaso queda cada 10 minutos. Ahora ejecute "comprobar".');
}
function comprobar() {
  leer('config/empresa'); console.log('✔ Lee la base central.');
  // validate_only revisa el permiso de envío sin mandar nada; con un equipo inventado Google responde "INVALID_ARGUMENT" si el permiso está bien
  var r = enviarFCM('equipo-de-prueba', { titulo: 'x', cuerpo: 'x', id: 'x' }, true);
  if (r.codigo === 400 || r.codigo === 404 || r.codigo === 200) console.log('✔ Tiene permiso para enviar notificaciones. Todo listo.');
  else throw new Error('No tiene permiso para enviar notificaciones (' + r.codigo + '): ' + r.texto.slice(0, 500));
  // Con una sesión inventada, una clave que sirve responde "INVALID_ID_TOKEN"
  var k = UrlFetchApp.fetch(urlSesion(), { method: 'post', contentType: 'application/json', payload: '{"idToken":"x"}', muteHttpExceptions: true }), propia = claveWeb() !== CLAVE_APP;
  if (!/INVALID_ID_TOKEN/.test(k.getContentText())) throw new Error('La clave ' + (propia ? 'de la propiedad CLAVE_WEB' : 'de la app') + ' no sirve para el servicio: ' + k.getContentText().slice(0, 300));
  console.log(propia ? '✔ Usa su propia clave.' : '⚠ Todavía usa la clave de la app: falta la propiedad CLAVE_WEB. No limite la clave de la app hasta agregarla.');
  try { var c = medir(Date.now(), true); console.log('✔ Consumo aproximado de hoy: ' + c.lect + ' lecturas y ' + c.esc + ' guardados.'); }
  catch (e) { console.warn('⚠ Los avisos funcionan, pero no se pudo calcular el consumo de Firebase: ' + e); }
}
function urlSesion() { return 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + claveWeb(); }

/* ---------- Llamada desde la app ---------- */
function doPost(e) {
  var r;
  try { r = atender(JSON.parse(e.postData.contents)); } catch (err) { console.error(err); r = { ok: false, error: 'No se pudo procesar' }; }
  r.v = VERSION; // para saber si la implementación publicada es la última
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}
function atender(q) {
  var correo = correoDe(q.t); if (!correo) return { ok: false, error: 'Sesión no válida' };
  var acc = leer('config/acceso') || {};
  if (!permitido(correo, acc)) return { ok: false, error: 'Sin acceso' };
  if (q.c === 'prueba') {
    var ca = CacheService.getScriptCache(), k = 'prueba:' + correo;
    if (ca.get(k)) return { ok: false, error: 'Espere un minuto antes de otra prueba' };
    ca.put(k, '1', 60);
    Utilities.sleep(15000); // da tiempo de cerrar la app
    var n = enviarA(correo, { titulo: '🔔 Aviso de prueba', cuerpo: 'Las notificaciones le llegan con la app cerrada.', id: 'prueba' });
    return { ok: n > 0, enviados: n, error: n ? '' : 'No hay equipos registrados o no se pudo enviar' };
  }
  if (['solicitudes', 'legalizaciones', 'colab'].indexOf(q.c) < 0 || typeof q.id !== 'string' || !q.id || q.id.length > 300 || /[\/\n]/.test(q.id)) return { ok: false, error: 'Petición no válida' };
  var x = leer(q.c + '/' + q.id);
  return { ok: true, enviados: x ? procesar(q.c, q.id, x, contexto(acc)) : 0 };
}
// Comprueba con Firebase la sesión de quien llama
function correoDe(token) {
  if (typeof token !== 'string' || token.length < 100 || token.length > 5000) return '';
  var r = UrlFetchApp.fetch(urlSesion(), { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: token }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return '';
  var u = (JSON.parse(r.getContentText()).users || [])[0];
  return u && u.emailVerified && !u.disabled ? String(u.email || '').toLowerCase() : '';
}
function permitido(correo, acc) {
  if ((acc.bloqueados || []).indexOf(correo) >= 0) return false;
  return /@sistronic\.com\.co$/.test(correo) || (acc.externos || []).indexOf(correo) >= 0;
}

/* ---------- Repaso cada 10 minutos ---------- */
function repasar() {
  var P = PropertiesService.getScriptProperties(), ahora = Date.now();
  var desde = Math.max(Number(P.getProperty('INICIO')) || ahora, (Number(P.getProperty('REPASO')) || ahora) - 20 * 60000, ahora - 2 * DIA);
  var cx = contexto(leer('config/acceso') || {}), iso = new Date(desde).toISOString(), fallo = false;
  [['solicitudes', 'enviadoMs', desde], ['solicitudes', 'decididoEn', iso], ['legalizaciones', 'enviadoMs', desde], ['legalizaciones', 'decididoEn', iso], ['colab', 'mod', desde]].forEach(function (b) {
    buscar(b[0], b[1], b[2]).forEach(function (d) { try { procesar(b[0], d.id, d.x, cx); } catch (e) { fallo = true; console.error(b[0] + ' ' + d.id + ': ' + e); } });
  });
  if (!fallo) P.setProperty('REPASO', String(ahora)); // si algo falló, el próximo repaso vuelve a mirar desde el mismo punto
  try { recordar(ahora, cx); } catch (e) { console.error('recordatorio: ' + e); } // se intenta otra vez en el próximo repaso
  try { recordarVencer(ahora, cx); } catch (e) { console.error('facturas por vencer: ' + e); }
  try { medir(ahora); } catch (e) { console.error('cupo de Firebase: ' + e); }
  if (ahora - (Number(P.getProperty('LIMPIEZA')) || 0) > DIA) { limpiar(); P.setProperty('LIMPIEZA', String(ahora)); }
}
// Las constancias de avisos enviados se borran a los 30 días
function limpiar() {
  buscar('avisosEnviados', 'f', Date.now() - 30 * DIA, 'LESS_THAN', 200).forEach(function (d) { api('delete', FS + DOCS + '/avisosEnviados/' + encodeURIComponent(d.id)); });
}

/* ---------- Cupo gratis de Firebase ----------
   Google solo entrega la cifra exacta a proyectos con facturación, así que se suma lo que cuenta cada equipo (uso/{correo}, lo publica la app
   cada 5 minutos) y lo que gasta este servicio. Es aproximada. El día del cupo empieza a la medianoche de California. */
var CUPO = { lect: 50000, esc: 20000 }, NIVELES = [90, 70], ZONA_CUPO = 'America/Los_Angeles', CADA_CUPO = 25 * 60000;
function diaCupo(t) { return Utilities.formatDate(new Date(t), ZONA_CUPO, 'yyyy-MM-dd'); }
function inicioCupo(t) { return Date.parse(diaCupo(t) + 'T00:00:00' + Utilities.formatDate(new Date(t), ZONA_CUPO, 'Z').replace(/(\d\d)$/, ':$1')); }
var CONS = { n: 0, w: 0 }; // lo que va gastando esta ejecución
function contar(metodo, url, texto) {
  if (url.indexOf(FS + DOCS) !== 0) return;
  if (/:runQuery$/.test(url)) CONS.n += Math.max(1, (texto.match(/"document": *\{/g) || []).length);
  else if (metodo === 'get') CONS.n += Math.max(1, (texto.match(/"updateTime"/g) || []).length);
  else CONS.w++;
}
function guardarConsumo(ahora) {
  var P = PropertiesService.getScriptProperties(), d = diaCupo(ahora), c = JSON.parse(P.getProperty('CUPO_SERV') || 'null');
  if (!c || c.d !== d) c = { d: d, n: 0, w: 0 };
  c.n += CONS.n; c.w += CONS.w; CONS = { n: 0, w: 0 }; P.setProperty('CUPO_SERV', JSON.stringify(c)); return c;
}
function medir(ahora, ya) {
  var P = PropertiesService.getScriptProperties(), d = diaCupo(ahora), c = { d: d, lect: 0, esc: 0, act: ahora };
  if (!ya && ahora - (Number(P.getProperty('CUPO_T')) || 0) < CADA_CUPO) { guardarConsumo(ahora); return null; }
  (JSON.parse(api('get', FS + DOCS + '/uso?pageSize=300').texto).documents || []).forEach(function (x) {
    var o = campos(x.fields); Object.keys(o).forEach(function (k) { var v = o[k]; if (v && v.d === d) { c.lect += Number(v.n) || 0; c.esc += Number(v.w) || 0; } });
  });
  var s = guardarConsumo(ahora); c.lect += s.n; c.esc += s.w;
  // El día más alto de los últimos 30, sin contar hoy
  var dias = JSON.parse(P.getProperty('CUPO_DIAS') || '{}'), corte = diaCupo(ahora - 31 * DIA); dias[d] = Math.max(dias[d] || 0, c.lect); c.max = 0; c.maxF = '';
  Object.keys(dias).forEach(function (k) { if (k < corte) delete dias[k]; else if (k !== d && dias[k] > c.max) { c.max = dias[k]; c.maxF = k; } });
  P.setProperty('CUPO_DIAS', JSON.stringify(dias));
  var f = {}; Object.keys(c).forEach(function (k) { f[k] = typeof c[k] === 'number' ? { integerValue: String(Math.round(c[k])) } : { stringValue: c[k] }; });
  try { api('patch', FS + DOCS + '/config/cupo', { fields: f }); } catch (e) { console.error('config/cupo: ' + e); } // el aviso sale aunque no se pueda guardar
  P.setProperty('CUPO_T', String(ahora));
  avisarCupo(c, ahora);
  return c;
}
function avisarCupo(c, ahora) {
  var P = PropertiesService.getScriptProperties(), pl = c.lect / CUPO.lect * 100, pe = c.esc / CUPO.esc * 100, pct = Math.max(pl, pe), ya = String(P.getProperty('CUPO_AVISO') || '').split(' ');
  var nivel = NIVELES.filter(function (n) { return pct >= n; })[0]; if (!nivel || (ya[0] === c.d && Number(ya[1]) >= nivel)) return 0;
  var hora = new Date(inicioCupo(ahora) - 5 * 36e5).getUTCHours(), esc = pe > pl;
  var n = enviarA(ADMIN, { id: 'Rcupo', titulo: (nivel === 90 ? '⛔' : '⚠') + ' Cupo de Firebase al ' + Math.floor(pct) + ' %',
    cuerpo: 'Hoy van cerca de ' + miles(esc ? c.esc : c.lect) + ' de ' + miles(esc ? CUPO.esc : CUPO.lect) + (esc ? ' guardados' : ' lecturas') + '. Vuelve a cero a las ' + hora + ' AM.' });
  if (n) P.setProperty('CUPO_AVISO', c.d + ' ' + nivel); // si no salió, se intenta en el próximo repaso
  return n;
}
function miles(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.'); }

/* ---------- Recordatorio de lo que está sin aprobar: 8 AM y 2 PM ---------- */
// Cierre de mes: en los 3 últimos días hábiles, a las 8 AM, 11 AM, 2 PM y 4 PM van todas las legalizaciones sin revisar, aunque hayan llegado hoy
var HORAS_RECORDATORIO = [8, 14], HORAS_CIERRE = [8, 11, 14, 16], DIAS_CIERRE = 3;
function recordar(ahora, cx) {
  var b = new Date(ahora - 5 * 36e5), hora = b.getUTCHours(); // hora de Colombia
  if (!diaHabil(b)) return 0;
  var cierre = enCierre(b), turno = (cierre ? HORAS_CIERRE : HORAS_RECORDATORIO).filter(function (h) { return hora === h || hora === h + 1; })[0]; // hasta dos horas después, por si un repaso falla
  if (turno === undefined) return 0;
  var clave = b.toISOString().slice(0, 10) + ' ' + turno, P = PropertiesService.getScriptProperties();
  if (P.getProperty('RECORDADO') === clave) return 0;
  var por = {}, n = 0, fallo = false;
  (HORAS_RECORDATORIO.indexOf(turno) < 0 ? ['legalizaciones'] : ['solicitudes', 'legalizaciones']).forEach(function (c) {
    buscar(c, 'estado', 'pendiente', 'EQUAL', 1000).forEach(function (d) {
      eventos(c, d.id, d.x, cx).forEach(function (v) {
        if (!v.toca || !v.t || (ahora - v.t < DIA && !(cierre && c === 'legalizaciones'))) return; // solo lo que lleva más de un día esperando (en el cierre, toda legalización)
        v.toca.forEach(function (e) { var r = por[e] = por[e] || { solicitudes: 0, legalizaciones: 0, t: v.t }; r[c]++; r.t = Math.min(r.t, v.t); });
      });
    });
  });
  Object.keys(por).forEach(function (correo) {
    var k = '';
    try {
      var eq = equipos(correo), r = por[correo], s = r.solicitudes, l = r.legalizaciones, dias = Math.floor((ahora - r.t) / DIA); if (!eq.length) return;
      k = huella('R|' + clave + '|' + correo); if (!apartar(k)) return;
      var m = enviarA(correo, { id: s ? 'Rsol' : 'Rleg', titulo: '⏰ Tiene ' + (cierre && !s ? cuenta(l, 'legalización sin revisar', 'legalizaciones sin revisar') : cuenta(s + l, 'aprobación pendiente', 'aprobaciones pendientes')),
        cuerpo: [cierre && l ? cierre : '', cierre && !s ? '' : [s ? cuenta(s, 'solicitud', 'solicitudes') : '', l ? cuenta(l, 'legalización', 'legalizaciones') : ''].filter(Boolean).join(' y '), dias ? (s + l > 1 ? 'La más antigua lleva ' : 'Lleva ') + cuenta(dias, 'día', 'días') : ''].filter(Boolean).join(' · ') }, eq);
      n += m; if (!m && equipos(correo).length) throw new Error('no se pudo enviar');
    } catch (e) { fallo = true; if (k) soltar(k); console.error('recordatorio ' + correo + ': ' + e); }
  });
  if (!fallo) P.setProperty('RECORDADO', clave);
  return n;
}
// Si hoy es uno de los últimos días hábiles del mes, dice cuándo cierra; si no, ''
function enCierre(b) {
  var a = b.getUTCFullYear(), m = b.getUTCMonth(), hoy = b.getUTCDate(), fin = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(), n = 0;
  for (var d = hoy; d <= fin; d++) if (diaHabil(new Date(Date.UTC(a, m, d)))) n++;
  if (n > DIAS_CIERRE) return '';
  return 'El mes cierra ' + (hoy === fin ? 'hoy' : hoy === fin - 1 ? 'mañana' : 'el ' + fin + ' de ' + MESES[m]);
}
/* ---------- Facturas por vencer: días 1, 5, 7 y 8 a las 8 AM ----------
   Una factura se recibe en su mes y hasta 8 días calendario después (igual que en la app). Son días calendario: también sale en fin de semana y festivo. */
var DIAS_VENCER = [1, 5, 7, 8], DIAS_GABELA = 8;
var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function recordarVencer(ahora, cx) {
  var b = new Date(ahora - 5 * 36e5), hora = b.getUTCHours(), dia = b.getUTCDate(); // hora de Colombia
  if (DIAS_VENCER.indexOf(dia) < 0 || (hora !== 8 && hora !== 9)) return 0;
  var clave = b.toISOString().slice(0, 10), P = PropertiesService.getScriptProperties(); if (P.getProperty('VENCER') === clave) return 0;
  var ini = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() - 1, 1)), mes = ini.toISOString().slice(0, 7), faltan = DIAS_GABELA - dia, n = 0, fallo = false;
  conEquipos().forEach(function (correo) {
    if (!permitido(correo, cx.acc)) return;
    var k = '';
    try {
      var f = sinEnviar(correo, mes, ini.getTime()), eq = f ? equipos(correo) : []; if (!eq.length) return;
      k = huella('V|' + clave + '|' + correo); if (!apartar(k)) return;
      var m = enviarA(correo, { id: 'Rven', titulo: '⏳ ' + cuenta(f, 'factura', 'facturas') + ' de ' + MESES[ini.getUTCMonth()] + (f === 1 ? ' vence ' : ' vencen ') + (faltan ? 'el ' + DIAS_GABELA + ' de ' + MESES[b.getUTCMonth()] : 'hoy'),
        cuerpo: (faltan ? (faltan === 1 ? 'Queda 1 día' : 'Quedan ' + faltan + ' días') + ' para enviarlas a revisión' : 'Envíelas hoy a revisión') + '. Después ya no se pueden recibir.' }, eq);
      n += m; if (!m && equipos(correo).length) throw new Error('no se pudo enviar');
    } catch (e) { fallo = true; if (k) soltar(k); console.error('facturas por vencer ' + correo + ': ' + e); }
  });
  if (!fallo) P.setProperty('VENCER', clave);
  return n;
}
// Facturas de ese mes que la persona no ha enviado. Solo se leen los registros tocados desde que empezó ese mes, para cuidar el cupo gratis
function sinEnviar(correo, mes, desde) {
  var gs = [];
  buscar('recs', 'mod', desde, '', 2000, '/datos/' + encodeURIComponent(correo)).forEach(function (d) {
    if (d.x.t !== 'g') return; var g = null; try { var r = JSON.parse(d.x.j); g = r.x ? null : r.d; } catch (e) {}
    if (g && String(g.fecha || '').slice(0, 7) === mes && g.valor !== '' && g.valor != null) gs.push({ id: g.id, viaje: g._viaje || d.x.viaje, corte: g.corte || '' });
  });
  if (!gs.length) return 0;
  var ls = buscar('legalizaciones', 'email', correo, 'EQUAL', 500).map(function (l) { var d = {}; try { d = JSON.parse(l.x.d); } catch (e) {} return { viaje: l.x.viajeId, corte: l.x.corteId || '', clase: l.x.clase, env1: d.env1 }; });
  return gs.filter(function (g) { return !ls.some(function (l) { return l.viaje === g.viaje && (l.env1 ? !!l.env1[g.id] : l.corte ? l.corte === g.corte : l.clase === 'final' || !g.corte); }); }).length;
}
function conEquipos() {
  return (JSON.parse(api('get', FS + DOCS + '/equipos?pageSize=300&mask.fieldPaths=x').texto).documents || []).map(function (d) { return decodeURIComponent(d.name.split('/').pop()).toLowerCase(); });
}
function cuenta(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
// Lunes a viernes sin festivos de Colombia (incluye los que la ley pasa al lunes y los que dependen de Pascua)
function diaHabil(b) {
  var s = b.getUTCDay(); if (s === 0 || s === 6) return false;
  var a = b.getUTCFullYear(), hoy = Date.UTC(a, b.getUTCMonth(), b.getUTCDate());
  if ([[1, 1], [5, 1], [7, 20], [8, 7], [12, 8], [12, 25]].some(function (f) { return Date.UTC(a, f[0] - 1, f[1]) === hoy; })) return false;
  if ([[1, 6], [3, 19], [6, 29], [8, 15], [10, 12], [11, 1], [11, 11]].some(function (f) { var d = Date.UTC(a, f[0] - 1, f[1]); return d + (8 - new Date(d).getUTCDay()) % 7 * DIA === hoy; })) return false;
  var g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
  var i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j;
  var mes = 3 + Math.floor((l + 40) / 44), pascua = Date.UTC(a, mes - 1, l + 28 - 31 * Math.floor(mes / 4));
  return ![-3, -2, 43, 64, 71].some(function (n) { return pascua + n * DIA === hoy; });
}

/* ---------- Qué aviso sale y a quién (igual que la campana de la app) ---------- */
function contexto(acc) { return { acc: acc, emp: leer('config/empresa') || {}, inicio: Number(PropertiesService.getScriptProperties().getProperty('INICIO')) || 0 }; }
function eventos(c, id, x, cx) {
  var emp = cx.emp, acc = cx.acc, ev = [], d = {};
  try { d = JSON.parse(x.d || '{}'); } catch (e) {}
  var quien = String(x.nombre || String(x.email || '').split('@')[0]), cons = '';
  // toca: a quién se le recuerda si no decide (al administrador solo si le corresponde a él)
  function poner(pre, key, t, para, titulo, cuerpo, toca) { ev.push({ toca: toca, id: pre + id, key: key, t: Number(t) || Date.parse(t) || 0, para: para, titulo: titulo, cuerpo: cuerpo.filter(Boolean).join(' · ') }); }
  if (c === 'solicitudes') {
    cons = x.consecutivo ? ' ' + x.consecutivo : '';
    var tit = [d.cliente, d.cot ? 'COT ' + d.cot : '', d.ciudad], paso2 = Number(x.paso) === 2, a1 = x.aprob1;
    if (x.estado === 'pendiente' && !paso2) {
      var m = emp.liderDe || {}, lid = typeof x.lider === 'string' ? x.lider : x.email in m ? m[x.email] : emp.liderBase || '';
      // 1.79: varias personas por perfil: les avisa a todas
      var lids = emp.aprobDe ? (x.email in emp.aprobDe ? emp.aprobDe[x.email] : emp.aprobBase || []) : [lid];
      poner('S', 'p' + x.enviadoMs, x.enviadoMs, lids.concat(ADMIN), '📝 ' + quien + ' envió una solicitud de viáticos' + cons, tit, lids);
    } else if (x.estado === 'pendiente') {
      var rev = (emp.revisores || [REVISOR_BASE]).filter(function (e) { return !(a1 && a1.por === e); });
      poner('S', 'p' + x.enviadoMs + (a1 ? 'r' : ''), a1 ? a1.fecha : x.enviadoMs, rev, a1 ? '📝 Solicitud' + cons + ' de ' + quien + ' lista para su revisión' : '📝 ' + quien + ' envió una solicitud de viáticos' + cons, tit, rev);
      if (a1) poner('MS', 'p2' + a1.fecha, a1.fecha, [x.email], '👍 ' + (String(a1.nombre || '').split(' ')[0] || 'Su líder') + ' aprobó su solicitud' + cons, ['Pasó a revisión de Administración']);
    } else if (/^(aprobado|devuelto)$/.test(x.estado) && x.decididoEn) {
      poner('MS', x.estado + x.decididoEn, x.decididoEn, [x.email], x.estado === 'aprobado' ? '✔ Le aprobaron la solicitud de viáticos' + cons : '↩ Le devolvieron la solicitud' + cons, x.estado === 'devuelto' && x.nota ? ['Motivo: ' + x.nota] : tit);
    }
  } else if (c === 'legalizaciones') {
    cons = x.cons ? ' ' + x.cons : '';
    var lt = d.servicios ? '🧰 Servicios diarios' : [d.cliente || 'Sin cliente', d.cot ? 'COT ' + d.cot : ''].filter(Boolean).join(' · '), colab = x.colab || [];
    if (x.estado === 'pendiente') {
      var rl = emp.revLegDe || { adm: REVISOR_BASE, ing: REVISOR_BASE }, rt = (emp.revLegTodos || {})[x.ruta] || [rl[x.ruta]], para = x.ruta ? rt : (acc.aprobadores || []).concat(ADMIN);
      poner('L', 'p' + x.enviadoMs, x.enviadoMs, para.filter(function (e) { return colab.indexOf(e) < 0; }), '✅ ' + quien + ' envió una legalización', [lt, 'Toque para revisarla y aprobarla'], (x.ruta ? rt : acc.aprobadores || []).filter(function (e) { return colab.indexOf(e) < 0; }));
    } else if (/^(aprobado|devuelto)$/.test(x.estado) && x.decididoEn) {
      poner('ML', x.estado + x.decididoEn, x.decididoEn, [x.email], x.estado === 'devuelto' ? '↩ Le devolvieron la legalización' : x.ruta ? '✔ Revisaron su legalización' + cons : '✔ Le aprobaron la legalización', [lt, x.estado === 'devuelto' && x.nota ? 'Motivo: ' + x.nota : '']);
      if (x.estado === 'aprobado' && x.ruta && !(x.nc && x.nc.num)) poner('N', 'r' + x.decididoEn, x.decididoEn, (acc.contadores || []).concat(ADMIN), '🧾 Legalización' + cons + ' de ' + quien + ' lista para nota contable', [lt, 'Toque para poner la nota contable']);
    }
  } else if (c === 'colab') {
    var ct = ([x.cliente, x.cot ? 'COT ' + x.cot : ''].filter(Boolean).join(' · ') || 'un viaje') + (x.servicio ? ' - ' + x.servicio : '');
    (x.colab || []).forEach(function (e) { var f = (x.agregado || {})[e]; if (f) poner('CO', String(f), f, [e], '👥 ' + quien + ' lo agregó como colaborador', ['Ya puede registrar gastos en ' + ct]); });
  }
  ev.forEach(function (v) { // nadie recibe avisos de lo suyo (salvo las respuestas) ni quien está bloqueado
    var suyo = /^M/.test(v.id.slice(0, v.id.length - id.length));
    function validos(p) { return p.map(function (e) { return String(e || '').toLowerCase(); }).filter(function (e, i, l) { return e && l.indexOf(e) === i && (suyo || e !== x.email) && permitido(e, acc); }); }
    v.para = validos(v.para);
    if (v.toca) { v.toca = validos(v.toca); if (!v.toca.length) v.toca = validos([ADMIN]); } // sin aprobador válido: que no quede olvidada
  });
  return ev;
}
function procesar(c, id, x, cx) {
  var n = 0, ahora = Date.now();
  eventos(c, id, x, cx).forEach(function (v) {
    if (v.t < cx.inicio || v.t < ahora - 2 * DIA) return;
    v.para.forEach(function (correo) {
      var eq = equipos(correo); if (!eq.length) return;
      var k = huella(v.id + '|' + v.key + '|' + correo);
      if (!apartar(k)) return; // ya se envió (o lo está enviando otra ejecución)
      var r = 0; try { r = enviarA(correo, v, eq); } catch (e) { soltar(k); throw e; }
      if (r) n += r; else if (equipos(correo).length) { soltar(k); throw new Error('no se pudo enviar'); } // el repaso lo intenta otra vez
    });
  });
  return n;
}
function apartar(k) {
  var r = api('post', FS + DOCS + '/avisosEnviados?documentId=' + k, { fields: { f: { integerValue: String(Date.now()) } } }, [409]);
  return r.codigo !== 409;
}
function soltar(k) { api('delete', FS + DOCS + '/avisosEnviados/' + k); }
function huella(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }

/* ---------- Envío ---------- */
// equipos/{correo} = { idEquipo: { tok, eq, f } }: lo escribe la app de esa persona en cada celular o PC donde activa los avisos
function equipos(correo) {
  var o = leer('equipos/' + correo) || {}, l = [];
  Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k].tok === 'string' && o[k].tok) l.push({ k: k, tok: o[k].tok }); });
  return l.slice(0, 20);
}
function enviarA(correo, v, eq) {
  var n = 0;
  (eq || equipos(correo)).forEach(function (q) {
    var r = enviarFCM(q.tok, v);
    if (r.codigo === 200) n++;
    else if (r.codigo === 404) quitarEquipo(correo, q.k); // ese equipo ya no recibe (cerró sesión o quitó el permiso)
    else console.warn('Envío a ' + correo + ' (' + r.codigo + '): ' + r.texto.slice(0, 300));
  });
  return n;
}
function enviarFCM(tok, v, soloRevisar) {
  var m = { message: { token: tok, data: { titulo: String(v.titulo).slice(0, 150), cuerpo: String(v.cuerpo || '').slice(0, 300), id: String(v.id) }, webpush: { headers: { Urgency: 'high', TTL: '172800' } } } };
  if (soloRevisar) m.validate_only = true;
  return api('post', 'https://fcm.googleapis.com/v1/projects/' + PROYECTO + '/messages:send', m, 'todos');
}
function quitarEquipo(correo, k) {
  if (!/^[A-Za-z0-9]{1,20}$/.test(k)) return;
  api('patch', FS + DOCS + '/equipos/' + encodeURIComponent(correo) + '?updateMask.fieldPaths=' + encodeURIComponent('`' + k + '`'), { fields: {} });
}

/* ---------- Firebase ---------- */
function api(metodo, url, cuerpo, acepta) {
  var o = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + llave() } };
  if (!PropertiesService.getScriptProperties().getProperty('CLAVE_SERVICIO')) o.headers['x-goog-user-project'] = PROYECTO;
  if (cuerpo) { o.contentType = 'application/json'; o.payload = JSON.stringify(cuerpo); }
  var r = UrlFetchApp.fetch(url, o), c = r.getResponseCode(), t = r.getContentText(); contar(metodo, url, t);
  if (c >= 300 && acepta !== 'todos' && (acepta || []).indexOf(c) < 0) throw new Error('Google respondió ' + c + ': ' + t.slice(0, 300));
  return { codigo: c, texto: t };
}
// Normalmente usa el permiso de proyectos1@. Si Google no lo acepta para enviar, se guarda una clave de servicio en
// Configuración del proyecto › Propiedades de la secuencia de comandos, con el nombre CLAVE_SERVICIO (nunca en este archivo).
function llave() {
  var j = PropertiesService.getScriptProperties().getProperty('CLAVE_SERVICIO'); if (!j) return ScriptApp.getOAuthToken();
  var ca = CacheService.getScriptCache(), t = ca.get('llave'); if (t) return t;
  var s = JSON.parse(j), h = Math.floor(Date.now() / 1000), b = function (x) { return Utilities.base64EncodeWebSafe(x).replace(/=+$/, ''); };
  var f = b(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b(JSON.stringify({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: h, exp: h + 3600 }));
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: f + '.' + b(Utilities.computeRsaSha256Signature(f, s.private_key)) } });
  t = JSON.parse(r.getContentText()).access_token; ca.put('llave', t, 3000); return t;
}
function leer(ruta) {
  var r = api('get', FS + DOCS + '/' + ruta.split('/').map(encodeURIComponent).join('/'), null, [404]);
  return r.codigo === 404 ? null : campos(JSON.parse(r.texto).fields);
}
function buscar(col, campo, desde, op, tope, padre) {
  var v = typeof desde === 'number' ? { integerValue: String(desde) } : { stringValue: desde };
  var q = { structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: campo }, op: op || 'GREATER_THAN_OR_EQUAL', value: v } }, limit: tope || 100 } };
  return JSON.parse(api('post', FS + DOCS + (padre || '') + ':runQuery', q).texto).filter(function (r) { return r.document; }).map(function (r) { return { id: r.document.name.split('/').pop(), x: campos(r.document.fields) }; });
}
function campos(f) { var o = {}; Object.keys(f || {}).forEach(function (k) { o[k] = valor(f[k]); }); return o; }
function valor(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return campos(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(valor);
  return null;
}
