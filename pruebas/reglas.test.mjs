// Pruebas de las reglas de Firebase (firebase/reglas-firestore.txt) en el emulador. Correr: npm run reglas
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, getDoc, getDocs, query, collection, where, setDoc as setDocSolo, deleteDoc as borrarSolo, writeBatch as loteSolo } from 'firebase/firestore';
import { setDoc, writeBatch, deleteDoc, usarEnv } from './anotar.mjs';
import fs from 'fs';
// Se prueban como quedan al final (exige() = true: nada se acepta sin su línea en el historial); al terminar, los primeros días de la 2.04
const REGLAS = fs.readFileSync(new URL('../firebase/reglas-firestore.txt', import.meta.url), 'utf8'), ESTRICTAS = REGLAS.replace('function exige() { return false; }', 'function exige() { return true; }');
if (!ESTRICTAS.includes('function exige() { return true; }')) throw new Error('falta exige() en las reglas');
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: ESTRICTAS, host: '127.0.0.1', port: 8085 } });
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', APR = 'administracion@sistronic.com.co', LUIS = 'luis@sistronic.com.co';
usarEnv(env);
const CONT_ = 'contah@sistronic.com.co';
const db = e => { const d = env.authenticatedContext('u-' + e, { email: e, email_verified: true }).firestore(); d._quien = e; if (d._delegate) d._delegate._quien = e; return d; };
let ok = 0, mal = 0;
async function t(nombre, p) { try { await p; ok++; console.log('  ✔', nombre); } catch (e) { mal++; console.log('  ✖', nombre, '-', e.message.slice(0, 160)); } }
const sembrar = async f => env.withSecurityRulesDisabled(c => f(c.firestore()));
await env.clearFirestore();
await sembrar(async d => {
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], bloqueados: [], externos: [] });
  await setDoc(doc(d, 'config/consecutivos'), { sv: 5 });
  // v111: Ana es de un área cuyo líder es Luis; Administración hace la revisión final
  await setDoc(doc(d, 'config/empresa'), { admin: ADM, liderDe: { [ANA]: LUIS }, lideres: [LUIS], revisores: [APR] });
  // legalización antigua (antes de v105): sin hora del servidor
  await setDoc(doc(d, 'legalizaciones', ANA + '__vOld:viaje'), { email: ANA, estado: 'pendiente', enviadoMs: 1000 });
});
const leg = (e, extra) => ({ email: e, fichaId: 'v1:viaje', viajeId: 'v1', estado: 'pendiente', enviado: new Date().toISOString(), enviadoMs: Date.now(), nota: '', decididoPor: '', decididoEn: '', firmado: '', aprob: null, ...extra });
const gasto = (viaje, mod, extra) => ({ k: 'g:x', t: 'g', mod, viaje, corte: '', j: '{}', ...extra });

console.log('Punto 7: bloqueo con la hora del servidor');
await t('enviar legalización sin hora del servidor se rechaza', assertFails(setDoc(doc(db(ANA), 'legalizaciones', ANA + '__v1:viaje'), leg(ANA))));
await t('gasto antes de enviar se acepta', assertSucceeds(setDoc(doc(db(ANA), 'datos', ANA, 'recs', 'g:a'), gasto('v1', Date.now()))));
await t('enviar legalización con hora del servidor se acepta', assertSucceeds(setDoc(doc(db(ANA), 'legalizaciones', ANA + '__v1:viaje'), leg(ANA, { enviadoSrv: serverTimestamp() }))));
await t('cambiar un gasto después de enviar se rechaza', assertFails(setDoc(doc(db(ANA), 'datos', ANA, 'recs', 'g:a'), gasto('v1', Date.now() + 5000))));
await t('…aunque el celular tenga el reloj atrasado (mod viejo)', assertFails(setDoc(doc(db(ANA), 'datos', ANA, 'recs', 'g:a'), gasto('v1', 5))));
await t('gasto de otro viaje sigue libre', assertSucceeds(setDoc(doc(db(ANA), 'datos', ANA, 'recs', 'g:b'), gasto('v2', 5))));
await t('legalización antigua: gasto con mod viejo pasa (como antes)', assertSucceeds(setDoc(doc(db(ANA), 'datos', ANA, 'recs', 'g:c'), gasto('vOld', 500))));
await t('legalización antigua: gasto con mod nuevo se rechaza (como antes)', assertFails(setDoc(doc(db(ANA), 'datos', ANA, 'recs', 'g:c'), gasto('vOld', 5000))));

console.log('Punto 6 y 15: quién aprueba');
const L = 'legalizaciones/' + ANA + '__v1:viaje';
await t('aprobador que firma como otra persona se rechaza', assertFails(setDoc(doc(db(APR), L), { estado: 'aprobado', decididoPor: ADM, decididoEn: 'x' }, { merge: true })));
await t('aprobador que firma con su correo se acepta', assertSucceeds(setDoc(doc(db(APR), L), { estado: 'aprobado', decididoPor: APR, decididoEn: 'x' }, { merge: true })));
await t('aprobador vuelve a firmar una aprobada (sigue aprobada)', assertSucceeds(setDoc(doc(db(APR), L), { estado: 'aprobado', decididoPor: APR, decididoEn: 'y', firmado: '1' }, { merge: true })));
await t('aprobador que no es admin no puede devolver una aprobada', assertFails(setDoc(doc(db(APR), L), { estado: 'devuelto', decididoPor: APR, decididoEn: 'z' }, { merge: true })));
await t('el administrador sí puede devolver una aprobada', assertSucceeds(setDoc(doc(db(ADM), L), { estado: 'devuelto', decididoPor: ADM, decididoEn: 'z' }, { merge: true })));
await t('nadie aprueba lo suyo', assertFails(setDoc(doc(db(ANA), L), { estado: 'aprobado', decididoPor: ANA, decididoEn: 'x' }, { merge: true })));
await t('reenviar tras devolución con hora del servidor se acepta', assertSucceeds(setDoc(doc(db(ANA), L), leg(ANA, { enviadoSrv: serverTimestamp(), envios: 2 }))));
await t('reenviar sin hora del servidor se rechaza', assertFails(setDoc(doc(db(ANA), L), leg(ANA, { envios: 3 }))));

console.log('Punto 10: consecutivo de solicitudes');
const sol = (e, id, num) => ({ email: e, id, estado: 'pendiente', num, consecutivo: 'SV-' + String(num).padStart(4, '0'), d: '{}' });
await t('subir el contador sin crear solicitud se rechaza', assertFails(setDoc(doc(db(ANA), 'config/consecutivos'), { sv: 6 })));
await t('subir el contador apuntando a una solicitud que no se crea se rechaza', assertFails(setDoc(doc(db(ANA), 'config/consecutivos'), { sv: 6, ult: ANA + '__s1' })));
{ const d = db(ANA), b = writeBatch(d); b.set(doc(d, 'config/consecutivos'), { sv: 6, ult: ANA + '__s1' }); b.set(doc(d, 'solicitudes', ANA + '__s1'), sol(ANA, 's1', 6)); await t('contador + solicitud nueva juntos se acepta', assertSucceeds(b.commit())); }
{ const d = db(ANA), b = writeBatch(d); b.set(doc(d, 'config/consecutivos'), { sv: 7, ult: ANA + '__s2' }); b.set(doc(d, 'solicitudes', ANA + '__s2'), sol(ANA, 's2', 9)); await t('solicitud con número distinto al contador se rechaza', assertFails(b.commit())); }
await t('solicitud nueva sin subir el contador se rechaza', assertFails(setDoc(doc(db(ANA), 'solicitudes', ANA + '__s3'), sol(ANA, 's3', 6))));
await t('el trabajador corrige su solicitud sin cambiar el número', assertSucceeds(setDoc(doc(db(ANA), 'solicitudes', ANA + '__s1'), { ...sol(ANA, 's1', 6), d: '{"x":1}' })));
await t('…y no puede cambiarle el número', assertFails(setDoc(doc(db(ANA), 'solicitudes', ANA + '__s1'), { ...sol(ANA, 's1', 6), num: 2 })));

console.log('v111: solicitudes en dos pasos (líder → Administración)');
const S1 = 'solicitudes/' + ANA + '__s1', p1 = q => ({ estado: 'pendiente', paso: 2, aprob1: { por: q, nombre: q, fecha: 'x' }, nota: '', decididoPor: q, decididoEn: 'x' });
await t('Administración no puede aprobar en el paso del líder', assertFails(setDoc(doc(db(APR), S1), { estado: 'aprobado', decididoPor: APR, decididoEn: 'x' }, { merge: true })));
await t('otra persona que no es el líder no aprueba el paso 1', assertFails(setDoc(doc(db('pepe@sistronic.com.co'), S1), p1('pepe@sistronic.com.co'), { merge: true })));
await t('el líder no puede dejarla aprobada de una vez', assertFails(setDoc(doc(db(LUIS), S1), { estado: 'aprobado', decididoPor: LUIS, decididoEn: 'x' }, { merge: true })));
await t('el líder no firma con otro correo', assertFails(setDoc(doc(db(LUIS), S1), p1(APR), { merge: true })));
await t('el líder del área aprueba el paso 1', assertSucceeds(setDoc(doc(db(LUIS), S1), p1(LUIS), { merge: true })));
await t('el líder lee la solicitud de su área', assertSucceeds(getDoc(doc(db(LUIS), S1))));
await t('el líder no puede dar también el OK del paso 2', assertFails(setDoc(doc(db(LUIS), S1), { estado: 'aprobado', decididoPor: LUIS, decididoEn: 'y' }, { merge: true })));
await t('la dueña no puede pasar su solicitud como aprobada por el líder', assertFails(setDoc(doc(db(ANA), S1), { ...sol(ANA, 's1', 6), paso: 2, aprob1: { por: LUIS } })));
await t('Administración no puede poner otro correo', assertFails(setDoc(doc(db(APR), S1), { estado: 'aprobado', decididoPor: ADM, decididoEn: 'y' }, { merge: true })));
await t('Administración da el OK final (paso 2)', assertSucceeds(setDoc(doc(db(APR), S1), { estado: 'aprobado', decididoPor: APR, decididoEn: 'y', aprob: { por: APR } }, { merge: true })));
await t('ya aprobada, Administración no la puede devolver (solo el administrador)', assertFails(setDoc(doc(db(APR), S1), { estado: 'devuelto', decididoPor: APR, decididoEn: 'z' }, { merge: true })));
{ // nuevas con paso: Ana (de un área) va al paso 1 con su líder; Luis (líder) va directo al paso 2
  const nueva = async (e, id, n, extra) => { const d = db(e), b = writeBatch(d); b.set(doc(d, 'config/consecutivos'), { sv: n, ult: e + '__' + id }); b.set(doc(d, 'solicitudes', e + '__' + id), { ...sol(e, id, n), ...extra }); return b.commit(); };
  await t('Ana no puede mandar su solicitud directo al paso 2', assertFails(nueva(ANA, 's4', 7, { paso: 2, lider: '', aprob1: null })));
  await t('Ana no puede poner otro líder', assertFails(nueva(ANA, 's4', 7, { paso: 1, lider: APR, aprob1: null })));
  await t('Ana envía al líder de su área (paso 1)', assertSucceeds(nueva(ANA, 's4', 7, { paso: 1, lider: LUIS, aprob1: null })));
  await t('Luis (líder) envía directo a Administración (paso 2)', assertSucceeds(nueva(LUIS, 's5', 8, { paso: 2, lider: '', aprob1: null })));
  await t('nadie aprueba lo suyo, ni siendo líder', assertFails(setDoc(doc(db(LUIS), 'solicitudes', LUIS + '__s5'), { estado: 'aprobado', decididoPor: LUIS, decididoEn: 'x' }, { merge: true })));
  await t('Administración da el OK a la del líder con un solo paso', assertSucceeds(setDoc(doc(db(APR), 'solicitudes', LUIS + '__s5'), { estado: 'aprobado', decididoPor: APR, decididoEn: 'x', aprob: { por: APR } }, { merge: true })));
  const S4 = 'solicitudes/' + ANA + '__s4';
  await t('el administrador principal también aprueba el paso 1', assertSucceeds(setDoc(doc(db(ADM), S4), p1(ADM), { merge: true })));
  await t('…pero no firma también el paso 2', assertFails(setDoc(doc(db(ADM), S4), { estado: 'aprobado', decididoPor: ADM, decididoEn: 'y' }, { merge: true })));
  await t('Administración la devuelve en el paso 2', assertSucceeds(setDoc(doc(db(APR), S4), { estado: 'devuelto', nota: 'hotel', decididoPor: APR, decididoEn: 'y' }, { merge: true })));
  await t('al corregirla, Ana no puede conservar la firma del paso 1', assertFails(setDoc(doc(db(ANA), S4), { ...sol(ANA, 's4', 7), paso: 2, lider: '', aprob1: { por: ADM } })));
  await t('al corregirla vuelve al paso 1', assertSucceeds(setDoc(doc(db(ANA), S4), { ...sol(ANA, 's4', 7), paso: 1, lider: LUIS, aprob1: null })));
  await t('el líder la devuelve en el paso 1', assertSucceeds(setDoc(doc(db(LUIS), S4), { estado: 'devuelto', nota: 'x', decididoPor: LUIS, decididoEn: 'z' }, { merge: true })));
}

console.log('Punto 2: recuperar desde la copia');
await t('el administrador recupera un gasto de otra persona (marcado)', assertSucceeds(setDoc(doc(db(ADM), 'datos', LUIS, 'recs', 'g:z'), gasto('v9', Date.now(), { rest: ADM }))));
await t('…sin la marca se rechaza', assertFails(setDoc(doc(db(ADM), 'datos', LUIS, 'recs', 'g:y'), gasto('v9', Date.now()))));
await t('un aprobador no puede escribir datos de otro', assertFails(setDoc(doc(db(APR), 'datos', LUIS, 'recs', 'g:z'), gasto('v9', Date.now(), { rest: APR }))));
await t('el administrador no puede meter gastos en una legalización enviada', assertFails(setDoc(doc(db(ADM), 'datos', ANA, 'recs', 'g:a'), gasto('v1', 5, { rest: ADM }))));
await t('el administrador lee los datos de todos', assertSucceeds(getDoc(doc(db(ADM), 'datos', LUIS, 'recs', 'g:z'))));

console.log('Punto 1: cupo de lecturas');
await t('cada persona escribe su propio uso', assertSucceeds(setDoc(doc(db(ANA), 'uso', ANA), { abc: { d: '2026-12-01', n: 10 } }, { merge: true })));
await t('nadie escribe el uso de otro', assertFails(setDoc(doc(db(ANA), 'uso', LUIS), { abc: { d: '2026-12-01', n: 10 } })));
await t('el administrador lee el uso', assertSucceeds(getDoc(doc(db(ADM), 'uso', ANA))));
await t('2.11: el administrador ve el cupo de Firebase', assertSucceeds(getDoc(doc(db(ADM), 'config', 'cupo'))));
await t('2.11: nadie más lo ve', assertFails(getDoc(doc(db(LUIS), 'config', 'cupo'))));
await t('2.11: ni el administrador lo cambia desde la app', assertFails(setDoc(doc(db(ADM), 'config', 'cupo'), { lect: 1 })));
await t('un trabajador no lee el uso de otros', assertFails(getDoc(doc(db(LUIS), 'uso', ANA))));
await t('1.59: cada persona registra sus equipos', assertSucceeds(setDoc(doc(db(ANA), 'equipos', ANA), { abc: { tok: 'x' } }, { merge: true })));
await t('1.59: nadie registra equipos de otro', assertFails(setDoc(doc(db(ANA), 'equipos', LUIS), { abc: { tok: 'x' } })));
await t('1.59: nadie lee los equipos de otro', assertFails(getDoc(doc(db(LUIS), 'equipos', ANA))));
await t('1.59: solo el administrador principal configura los avisos', assertFails(setDoc(doc(db(LUIS), 'config/avisos'), { url: 'x' })));
await t('1.59: el administrador principal sí', assertSucceeds(setDoc(doc(db(ADM), 'config/avisos'), { url: 'x' })));
await t('1.59: todos leen la configuración de avisos', assertSucceeds(getDoc(doc(db(ANA), 'config/avisos'))));
await t('1.59: nadie toca las constancias del servicio', assertFails(setDoc(doc(db(ANA), 'avisosEnviados/x'), { f: 1 })));
console.log('Punto 13: facturas repetidas entre personas');
const fac = (e, est) => ({ email: e, nombre: 'x', estado: est, gid: 'g1', valor: 1000 });
await t('registrar una factura propia', assertSucceeds(setDoc(doc(db(ANA), 'facturas', 'N_900_F1'), fac(ANA, 'asignada'))));
await t('otra persona no puede quitársela', assertFails(setDoc(doc(db(LUIS), 'facturas', 'N_900_F1'), fac(LUIS, 'asignada'))));
await t('todos la pueden consultar', assertSucceeds(getDoc(doc(db(LUIS), 'facturas', 'N_900_F1'))));
await t('la dueña la libera', assertSucceeds(setDoc(doc(db(ANA), 'facturas', 'N_900_F1'), fac(ANA, 'liberada'))));
await t('liberada, otra persona la puede tomar', assertSucceeds(setDoc(doc(db(LUIS), 'facturas', 'N_900_F1'), fac(LUIS, 'asignada'))));
await t('no se registra a nombre de otro', assertFails(setDoc(doc(db(ANA), 'facturas', 'N_900_F2'), fac(LUIS, 'asignada'))));
console.log('Punto 11: resumen por OS');
await t('cada persona publica su resumen de una OS', assertSucceeds(setDoc(doc(db(ANA), 'os', '3201', 'personas', ANA), { email: ANA, os: '3201', total: 5 })));
await t('nadie publica el resumen de otro', assertFails(setDoc(doc(db(LUIS), 'os', '3201', 'personas', ANA), { email: ANA, os: '3201', total: 9 })));
await t('los demás lo pueden leer (app de OS)', assertSucceeds(getDoc(doc(db(LUIS), 'os', '3201', 'personas', ANA))));
console.log('v109: eliminar del historial (solo el administrador principal)');
const borr = (viaje, quien) => ({ k: 'g:a', t: 'g', mod: Date.now() + 9000, viaje, corte: '', j: JSON.stringify({ mod: Date.now() + 9000, x: 1 }), borr: quien });
await t('un aprobador no puede eliminar una legalización', assertFails(deleteDoc(doc(db(APR), 'legalizaciones', ANA + '__v1:viaje'))));
await t('la dueña no puede eliminar su legalización', assertFails(deleteDoc(doc(db(ANA), 'legalizaciones', ANA + '__v1:viaje'))));
await t('un aprobador no puede marcar borrado el viaje de otro', assertFails(setDoc(doc(db(APR), 'datos', ANA, 'recs', 'g:a'), borr('v1', APR))));
await t('el administrador solo puede marcar borrado, no cambiar gastos ajenos', assertFails(setDoc(doc(db(ADM), 'datos', LUIS, 'recs', 'g:w'), { ...gasto('v9', Date.now()), borr: ADM })));
await t('el administrador marca borrado un gasto aunque la legalización siga enviada', assertSucceeds(setDoc(doc(db(ADM), 'datos', ANA, 'recs', 'g:a'), borr('v1', ADM))));
await t('el administrador elimina la legalización', assertSucceeds(deleteDoc(doc(db(ADM), 'legalizaciones', ANA + '__v1:viaje'))));
await t('un aprobador no puede eliminar una solicitud', assertFails(deleteDoc(doc(db(APR), 'solicitudes', ANA + '__s1'))));
await t('la dueña no puede eliminar su solicitud', assertFails(deleteDoc(doc(db(ANA), 'solicitudes', ANA + '__s1'))));
await t('el administrador elimina la solicitud', assertSucceeds(deleteDoc(doc(db(ADM), 'solicitudes', ANA + '__s1'))));
await t('el administrador libera la factura de otra persona', assertSucceeds(setDoc(doc(db(ADM), 'facturas', 'N_900_F1'), fac(LUIS, 'liberada'))));
console.log('v114: colaboradores en el viaje de otra persona');
{ const PEPE = 'pepe@sistronic.com.co', K = ANA + '__v7', cdoc = c => ({ email: ANA, nombre: 'Ana', vid: 'v7', colab: c, estado: 'abierto', resumen: [], mod: 1 });
  const ap = (e, extra) => ({ por: e, nombre: e, mod: Date.now(), j: '{"valor":1000}', foto: false, fv: 0, x: false, ...extra });
  await t('otra persona no publica el viaje de Ana', assertFails(setDoc(doc(db(LUIS), 'colab', K), { ...cdoc([LUIS]), email: LUIS })));
  await t('Ana no publica con una llave que no es la de ese viaje', assertFails(setDoc(doc(db(ANA), 'colab', ANA + '__otro'), cdoc([LUIS]))));
  await t('Ana agrega a Luis y a Administración como colaboradores', assertSucceeds(setDoc(doc(db(ANA), 'colab', K), cdoc([LUIS, APR]))));
  await t('Luis lee el viaje donde colabora', assertSucceeds(getDoc(doc(db(LUIS), 'colab', K))));
  await t('Pepe (no colaborador) no lo lee', assertFails(getDoc(doc(db(PEPE), 'colab', K))));
  await t('Luis no puede agregarse más personas', assertFails(setDoc(doc(db(LUIS), 'colab', K), cdoc([LUIS, APR, PEPE]))));
  await t('Luis registra un gasto', assertSucceeds(setDoc(doc(db(LUIS), 'colab', K, 'gastos', 'g1'), ap(LUIS))));
  await t('Luis sube la foto', assertSucceeds(setDoc(doc(db(LUIS), 'colab', K, 'fotos', 'g1'), { por: LUIS, src: 'data:image/jpeg;base64,AA' })));
  await t('Luis no registra a nombre de otra persona', assertFails(setDoc(doc(db(LUIS), 'colab', K, 'gastos', 'g2'), ap(APR))));
  await t('Pepe no registra gastos', assertFails(setDoc(doc(db(PEPE), 'colab', K, 'gastos', 'g3'), ap(PEPE))));
  await t('Administración (colaboradora) no cambia el gasto de Luis', assertFails(setDoc(doc(db(APR), 'colab', K, 'gastos', 'g1'), ap(APR))));
  await t('Ana lee los gastos de sus colaboradores', assertSucceeds(getDoc(doc(db(ANA), 'colab', K, 'gastos', 'g1'))));
  await t('Ana corrige el gasto de Luis mientras va en la legalización de ella (1.95)', assertSucceeds(setDoc(doc(db(ANA), 'colab', K, 'gastos', 'g1'), ap(LUIS, { j: '{"valor":9}' }))));
  await t('…pero no lo pasa a nombre de otra persona', assertFails(setDoc(doc(db(ANA), 'colab', K, 'gastos', 'g1'), ap(ANA, { j: '{"valor":9}' }))));
  await t('Ana marca que Luis legaliza aparte', assertSucceeds(setDoc(doc(db(ANA), 'colab', K), { ...cdoc([LUIS, APR]), separados: [LUIS] })));
  await t('Ana ya no cambia el valor del gasto de Luis', assertFails(setDoc(doc(db(ANA), 'colab', K, 'gastos', 'g1'), ap(LUIS, { j: '{"valor":10}' }))));
  await t('…ni la foto', assertFails(setDoc(doc(db(ANA), 'colab', K, 'fotos', 'g1'), { por: LUIS, src: 'data:image/jpeg;base64,BB' })));
  await t('Ana vuelve a dejar todo en su legalización', assertSucceeds(setDoc(doc(db(ANA), 'colab', K), cdoc([LUIS, APR]))));
  await t('Ana lo puede marcar como eliminado', assertSucceeds(setDoc(doc(db(ANA), 'colab', K, 'gastos', 'g1'), ap(LUIS, { x: true, j: '', borradoPor: ANA }))));
  await t('Luis corrige su gasto', assertSucceeds(setDoc(doc(db(LUIS), 'colab', K, 'gastos', 'g1'), ap(LUIS, { j: '{"valor":2000}' }))));
  await t('Ana envía la legalización (con lista de colaboradores)', assertSucceeds(setDoc(doc(db(ANA), 'legalizaciones', ANA + '__v7:viaje'), leg(ANA, { fichaId: 'v7:viaje', viajeId: 'v7', enviadoSrv: serverTimestamp(), colab: [LUIS, APR] }))));
  await t('después de enviada, Luis ya no registra gastos', assertFails(setDoc(doc(db(LUIS), 'colab', K, 'gastos', 'g4'), ap(LUIS))));
  await t('…ni cambia los suyos', assertFails(setDoc(doc(db(LUIS), 'colab', K, 'gastos', 'g1'), ap(LUIS, { j: '{"valor":3}' }))));
  await t('…ni cambia la foto', assertFails(setDoc(doc(db(LUIS), 'colab', K, 'fotos', 'g1'), { por: LUIS, src: '' })));
  await t('Administración colaboró: no puede aprobar esta legalización', assertFails(setDoc(doc(db(APR), 'legalizaciones', ANA + '__v7:viaje'), { estado: 'aprobado', decididoPor: APR, decididoEn: 'x' }, { merge: true })));
  await t('el administrador (no colaboró) sí la aprueba', assertSucceeds(setDoc(doc(db(ADM), 'legalizaciones', ANA + '__v7:viaje'), { estado: 'aprobado', decididoPor: ADM, decididoEn: 'x' }, { merge: true })));
  await t('Ana quita a Luis: ya no lee el viaje', assertSucceeds(setDoc(doc(db(ANA), 'colab', K), cdoc([APR]))));
  await t('…y Luis ya no lo puede leer', assertFails(getDoc(doc(db(LUIS), 'colab', K))));
}
console.log('v1.20: legalizaciones revisadas según el anticipo, consecutivo LG y nota contable');
{
  const CONT = 'conta@sistronic.com.co';
  await sembrar(async d => { await setDoc(doc(d, 'config/empresa'), { revLegDe: { adm: APR, ing: LUIS } }, { merge: true }); await setDoc(doc(d, 'config/acceso'), { contadores: [CONT] }, { merge: true }); });
  const A8 = ANA + '__v8:viaje', A9 = ANA + '__v9:viaje', A10 = ANA + '__v10:viaje';
  const nueva = (f, ruta) => leg(ANA, { fichaId: f, viajeId: f.split(':')[0], ruta, enviadoSrv: serverTimestamp() });
  await t('enviar con un número ya puesto se rechaza', assertFails(setDoc(doc(db(ANA), 'legalizaciones', A10), { ...nueva('v10:viaje', 'adm'), num: 3, cons: 'LG-0003' })));
  await t('Ana envía una con anticipo a su cuenta (ruta adm)', assertSucceeds(setDoc(doc(db(ANA), 'legalizaciones', A8), nueva('v8:viaje', 'adm'))));
  await t('Ana envía una con anticipo a la tarjeta de ingeniería (ruta ing)', assertSucceeds(setDoc(doc(db(ANA), 'legalizaciones', A9), nueva('v9:viaje', 'ing'))));
  const rev = (q, n) => ({ estado: 'aprobado', decididoPor: q, decididoEn: 'x', nota: '', num: n, cons: 'LG-' + String(n).padStart(4, '0') });
  const revisar = (q, id, n, cons) => { const d = db(q), b = writeBatch(d); b.set(doc(d, 'config/consecutivosLeg'), { lg: n, ult: id }); b.set(doc(d, 'legalizaciones', id), { ...rev(q, n), ...(cons ? { cons } : {}) }, { merge: true }); return b.commit(); };
  await t('el líder de ingeniería no revisa la de la cuenta del empleado', assertFails(revisar(LUIS, A8, 1)));
  await t('la líder administrativa no revisa la de la tarjeta de ingeniería', assertFails(revisar(APR, A9, 1)));
  await t('revisar sin tomar consecutivo se rechaza', assertFails(setDoc(doc(db(APR), 'legalizaciones', A8), { estado: 'aprobado', decididoPor: APR, decididoEn: 'x' }, { merge: true })));
  await t('consecutivo con texto que no corresponde se rechaza', assertFails(revisar(APR, A8, 1, 'LG-0009')));
  await t('saltarse números se rechaza', assertFails(revisar(APR, A8, 2)));
  await t('la líder administrativa revisa y toma LG-0001', assertSucceeds(revisar(APR, A8, 1)));
  await t('al mismo tiempo el líder de ingeniería intenta LG-0001 otra vez: se rechaza', assertFails(revisar(LUIS, A9, 1)));
  await t('…y toma el siguiente, LG-0002', assertSucceeds(revisar(LUIS, A9, 2)));
  await t('subir el contador sin revisar ninguna se rechaza', assertFails(setDoc(doc(db(APR), 'config/consecutivosLeg'), { lg: 3, ult: A8 })));
  await t('una ya revisada no toma otro número', assertFails(revisar(APR, A8, 3)));
  await t('quien revisó vuelve a firmar (mismo número)', assertSucceeds(setDoc(doc(db(APR), 'legalizaciones', A8), { estado: 'aprobado', decididoPor: APR, decididoEn: 'y', firmado: 'si' }, { merge: true })));
  await t('Ana no cambia gastos de la revisada', assertFails(setDoc(doc(db(ANA), 'datos', ANA, 'recs', 'g:v8'), gasto('v8', Date.now() + 5000))));
  await t('la líder administrativa no la devuelve una vez revisada', assertFails(setDoc(doc(db(APR), 'legalizaciones', A8), { estado: 'devuelto', decididoPor: APR, decididoEn: 'z' }, { merge: true })));
  await t('el administrador principal sí la devuelve', assertSucceeds(setDoc(doc(db(ADM), 'legalizaciones', A8), { estado: 'devuelto', decididoPor: ADM, decididoEn: 'z' }, { merge: true })));
  await t('Ana la reenvía (conserva LG-0001)', assertSucceeds(setDoc(doc(db(ANA), 'legalizaciones', A8), nueva('v8:viaje', 'adm'), { merge: true })));
  await t('…y no puede cambiarle el número', assertFails(setDoc(doc(db(ANA), 'legalizaciones', A8), { ...nueva('v8:viaje', 'adm'), num: 7 }, { merge: true })));
  await t('se revisa otra vez con el mismo LG-0001, sin tomar otro', assertSucceeds(setDoc(doc(db(APR), 'legalizaciones', A8), { estado: 'aprobado', decididoPor: APR, decididoEn: 'w', nota: '' }, { merge: true })));
  const nc = q => ({ nc: { num: 'NC-1', obs: '', por: q, nombre: q, fecha: 'x' } });
  await t('contabilidad pone la nota contable: queda cerrada', assertSucceeds(setDoc(doc(db(CONT), 'legalizaciones', A8), nc(CONT), { merge: true })));
  await t('…ya no se cambia la nota', assertFails(setDoc(doc(db(CONT), 'legalizaciones', A8), { nc: { ...nc(CONT).nc, num: 'NC-2' } }, { merge: true })));
  await t('…ni se devuelve, ni siquiera el administrador', assertFails(setDoc(doc(db(ADM), 'legalizaciones', A8), { estado: 'devuelto', decididoPor: ADM, decididoEn: 'q' }, { merge: true })));
  await t('el administrador principal sí corrige la nota', assertSucceeds(setDoc(doc(db(ADM), 'legalizaciones', A8), { nc: { ...nc(ADM).nc, num: 'NC-1B' } }, { merge: true })));
}
console.log('1.51: las legalizaciones del perfil Comercial las revisa el líder comercial (ruta com)');
{
  const COM = 'comercial@sistronic.com.co', LCOM = 'lidercomercial@sistronic.com.co', C1 = COM + '__vc1:viaje';
  await sembrar(async d => { await setDoc(doc(d, 'config/empresa'), { revLegDe: { adm: APR, ing: LUIS, com: LCOM } }, { merge: true }); await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR, LCOM] }, { merge: true }); });
  await t('el comercial envía con ruta com (anticipo a la tarjeta)', assertSucceeds(setDoc(doc(db(COM), 'legalizaciones', C1), leg(COM, { fichaId: 'vc1:viaje', viajeId: 'vc1', ruta: 'com', enviadoSrv: serverTimestamp() }))));
  await t('el líder comercial la puede leer', assertSucceeds(getDoc(doc(db(LCOM), 'legalizaciones', C1))));
  const revisar = (q, n) => { const d = db(q), b = writeBatch(d); b.set(doc(d, 'config/consecutivosLeg'), { lg: n, ult: C1 }); b.set(doc(d, 'legalizaciones', C1), { estado: 'aprobado', decididoPor: q, decididoEn: 'x', nota: '', num: n, cons: 'LG-' + String(n).padStart(4, '0') }, { merge: true }); return b.commit(); };
  await t('el líder de ingeniería no la revisa', assertFails(revisar(LUIS, 3)));
  await t('la líder administrativa no la revisa', assertFails(revisar(APR, 3)));
  await t('el líder de ingeniería no la devuelve', assertFails(setDoc(doc(db(LUIS), 'legalizaciones', C1), { estado: 'devuelto', decididoPor: LUIS, decididoEn: 'x' }, { merge: true })));
  await t('el líder comercial la revisa y toma LG-0003', assertSucceeds(revisar(LCOM, 3)));
}
console.log('v1.22: sin áreas, aprueba quien se eligió para el perfil');
{
  const NUE = 'nuevo@sistronic.com.co', CAR = 'carla@sistronic.com.co', PEPE = 'pepe@sistronic.com.co';
  await sembrar(async d => {
    await setDoc(doc(d, 'config/empresa'), { liderDe: { [CAR]: '' }, liderBase: LUIS, lideres: [LUIS] }, { merge: true });
    for (const e of [NUE, CAR]) await setDoc(doc(d, 'solicitudes', e + '__x'), { email: e, id: 'x', estado: 'pendiente', paso: 1, ...(e === NUE ? {} : { lider: '' }), num: 1, consecutivo: 'SV-9999', d: '{}' });
  });
  const p1 = q => ({ estado: 'pendiente', paso: 2, aprob1: { por: q, nombre: q, fecha: 'x' }, nota: '', decididoPor: q, decididoEn: 'x' });
  await t('sin perfil asignado: lo aprueba el de Ingeniería (liderBase)', assertSucceeds(setDoc(doc(db(LUIS), 'solicitudes', NUE + '__x'), p1(LUIS), { merge: true })));
  await t('otra persona no aprueba ese paso', assertFails(setDoc(doc(db(PEPE), 'solicitudes', CAR + '__x'), p1(PEPE), { merge: true })));
  await t('perfil sin quién apruebe: Luis no la aprueba', assertFails(setDoc(doc(db(LUIS), 'solicitudes', CAR + '__x'), p1(LUIS), { merge: true })));
  await t('…el administrador principal sí', assertSucceeds(setDoc(doc(db(ADM), 'solicitudes', CAR + '__x'), p1(ADM), { merge: true })));
}
console.log('1.79: varias personas por perfil y por ruta; basta con una');
{
  const PA = 'pa@sistronic.com.co', PB = 'pb@sistronic.com.co', PZ = 'pz@sistronic.com.co', SO = 'soli@sistronic.com.co', NN = 'sinperfil@sistronic.com.co';
  let antes; await sembrar(async d => { antes = (await getDoc(doc(d, 'config/empresa'))).data();
    await setDoc(doc(d, 'config/empresa'), { liderDe: { [SO]: PA, [PA]: PB }, aprobDe: { [SO]: [PA, PB], [PA]: [PB] }, aprobBase: [PB], liderBase: PB, lideres: [PA, PB], revisores: [APR], revLegDe: { adm: APR, ing: PA }, revLegTodos: { adm: [APR], ing: [PA, PB] } });
    for (const [i, e, l] of [['1', SO, PA], ['2', SO, PA], ['3', SO, PA], ['4', NN, PB], ['5', SO, PZ]]) await setDoc(doc(d, 'solicitudes', e + '__m' + i), { email: e, id: 'm' + i, estado: 'pendiente', paso: 1, lider: l, num: 50, consecutivo: 'SV-0050', d: '{}' });
    for (const i of ['1', '2']) await setDoc(doc(d, 'legalizaciones', SO + '__k' + i), { email: SO, estado: 'pendiente', ruta: 'ing', enviadoMs: 1, num: 70, cons: 'LG-0070', nc: null, colab: i === '2' ? [PB] : [], decididoPor: '' }); });
  const p1 = q => ({ estado: 'pendiente', paso: 2, aprob1: { por: q, nombre: q, fecha: 'x' }, nota: '', decididoPor: q, decididoEn: 'x' }), S = (q, id, e = SO) => setDoc(doc(db(q), 'solicitudes', e + '__' + id), p1(q), { merge: true });
  const L = (q, id, estado) => setDoc(doc(db(q), 'legalizaciones', SO + '__' + id), { estado, nota: '', decididoPor: q, decididoEn: 'x', firmado: '', aprob: { por: q } }, { merge: true });
  await t('la segunda persona de la lista lee la solicitud', assertSucceeds(getDoc(doc(db(PB), 'solicitudes', SO + '__m1'))));
  await t('aprueba la primera de la lista', assertSucceeds(S(PA, 'm1')));
  await t('…y la segunda ya no la puede aprobar otra vez', assertFails(S(PB, 'm1')));
  await t('aprueba la segunda de la lista', assertSucceeds(S(PB, 'm2')));
  await t('quien no está en la lista no aprueba', assertFails(S(PZ, 'm3')));
  await t('a quien quitaron de la lista ya no le toca, aunque la solicitud se haya enviado a su nombre', assertFails(S(PZ, 'm5')));
  await t('sin perfil asignado: aprueba la lista de Ingeniería', assertSucceeds(S(PB, 'm4', NN)));
  await t('legalización: quien no está en la lista no la revisa', assertFails(L(PZ, 'k1', 'aprobado')));
  await t('legalización: la de la otra ruta no la revisa', assertFails(L(APR, 'k1', 'aprobado')));
  await t('legalización: la revisa la segunda de la lista', assertSucceeds(L(PB, 'k1', 'aprobado')));
  await t('legalización: la primera no pisa esa revisión', assertFails(L(PA, 'k1', 'aprobado')));
  await t('legalización: quien colaboró no la revisa aunque esté en la lista', assertFails(L(PB, 'k2', 'aprobado')));
  await t('legalización: el administrador principal también puede', assertSucceeds(L(ADM, 'k2', 'aprobado')));
  await sembrar(d => setDoc(doc(d, 'config/empresa'), antes));
}
console.log('v1.31: pagos de saldos a favor');
{
  const PAG = 'pagadora@sistronic.com.co', LG = ANA + '__vPag:viaje';
  await sembrar(async d => {
    await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], bloqueados: [], externos: [], pagadores: [PAG] }, { merge: true });
    await setDoc(doc(d, 'legalizaciones', LG), { email: ANA, estado: 'aprobado', enviadoMs: 1000 });
    await setDoc(doc(d, 'legalizaciones', PAG + '__vP:viaje'), { email: PAG, estado: 'aprobado', enviadoMs: 1000 });
  });
  const pago = (por, extra) => ({ leg: LG, email: ANA, nombre: 'Ana', leg_txt: 'x', saldo: 80000, valor: 80000, fecha: '2026-12-03', medio: 'Transferencia', obs: 'Bancolombia', por, porNombre: '', creado: serverTimestamp(), anulado: null, ...extra });
  await t('quien tiene el permiso registra el pago', assertSucceeds(setDoc(doc(db(PAG), 'pagosSaldo', 'p1'), pago(PAG))));
  await t('firmar el pago como otra persona se rechaza', assertFails(setDoc(doc(db(PAG), 'pagosSaldo', 'p2'), pago(APR))));
  await t('sin el permiso no se registra', assertFails(setDoc(doc(db(LUIS), 'pagosSaldo', 'p3'), pago(LUIS))));
  await t('nadie registra el pago de lo suyo', assertFails(setDoc(doc(db(PAG), 'pagosSaldo', 'p4'), pago(PAG, { leg: PAG + '__vP:viaje', email: PAG }))));
  await t('el correo debe ser el de la legalización', assertFails(setDoc(doc(db(PAG), 'pagosSaldo', 'p5'), pago(PAG, { email: LUIS }))));
  await t('valor en cero se rechaza', assertFails(setDoc(doc(db(PAG), 'pagosSaldo', 'p6'), pago(PAG, { valor: 0 }))));
  await t('1.57: quien tiene el permiso cruza el saldo con un anticipo (viaje)', assertSucceeds(setDoc(doc(db(PAG), 'pagosSaldo', 'c1'), pago(PAG, { medio: 'Cruce con anticipo', viaje: 'vX', viaje_txt: 'Bime · COT 1' }))));
  await t('1.57: un pago en plata no lleva viaje', assertFails(setDoc(doc(db(PAG), 'pagosSaldo', 'c2'), pago(PAG, { medio: 'Transferencia', viaje: 'vX', viaje_txt: 'Bime' }))));
  await t('Ana ve el pago de su legalización', assertSucceeds(getDoc(doc(db(ANA), 'pagosSaldo', 'p1'))));
  await t('Luis no ve pagos de otros', assertFails(getDoc(doc(db(LUIS), 'pagosSaldo', 'p1'))));
  await t('1.40: Ana lista solo sus pagos', assertSucceeds(getDocs(query(collection(db(ANA), 'pagosSaldo'), where('email', '==', ANA)))));
  await t('1.40: Luis no lista los pagos de todos', assertFails(getDocs(collection(db(LUIS), 'pagosSaldo'))));
  await t('un pago no se edita', assertFails(setDoc(doc(db(PAG), 'pagosSaldo', 'p1'), { valor: 1 }, { merge: true })));
  await t('se anula con motivo', assertSucceeds(setDoc(doc(db(PAG), 'pagosSaldo', 'p1'), { anulado: { por: PAG, en: 'x', motivo: 'valor errado' } }, { merge: true })));
  await t('uno anulado no se vuelve a cambiar', assertFails(setDoc(doc(db(PAG), 'pagosSaldo', 'p1'), { anulado: null }, { merge: true })));
  await t('solo el administrador principal lo borra', assertFails(deleteDoc(doc(db(PAG), 'pagosSaldo', 'p1'))));
  await t('…el administrador principal sí', assertSucceeds(deleteDoc(doc(db(ADM), 'pagosSaldo', 'p1'))));
}
console.log('1.77: lista de clientes');
{
  const C = q => doc(db(q), 'config/clientes'), pon = (q, d) => setDoc(C(q), d, { merge: true });
  await t('cualquiera con acceso agrega el primero', assertSucceeds(pon(ANA, { c: { abbott: { n: 'Abbott', por: ANA } } })));
  await t('otra persona agrega uno nuevo', assertSucceeds(pon(LUIS, { c: { amcor: { n: 'Amcor', por: LUIS } } })));
  await t('no cambia uno que ya está', assertFails(pon(LUIS, { c: { abbott: { n: 'Otro', por: LUIS } } })));
  await t('no quita los que ya están', assertFails(setDoc(C(LUIS), { c: { amcor: { n: 'Amcor', por: LUIS } } })));
  await t('no marca parecidos como distintos', assertFails(pon(LUIS, { d: { 'abbott|amcor': 1 } })));
  await t('todos la leen', assertSucceeds(getDoc(C(ANA))));
  await t('alguien de afuera no la lee ni agrega', assertFails(getDoc(C('x@gmail.com'))));
  await t('…ni agrega', assertFails(pon('x@gmail.com', { c: { z: { n: 'Z' } } })));
  await t('el administrador corrige y une', assertSucceeds(pon(ADM, { c: { abbott: { n: 'Abbott Colombia' }, amcor: { a: 'abbott' } }, d: { 'a|b': 1 } })));
}
console.log('2.04: historial que nadie puede borrar');
{ const X = 'legalizaciones/' + ANA + '__h1', LG = ANA + '__h1', col = d => doc(collection(d, 'historial'));
  await sembrar(async d => { await setDocSolo(doc(d, X), { email: ANA, estado: 'pendiente', enviadoMs: 1, colab: [] }); await setDocSolo(doc(d, 'solicitudes', ANA + '__h2'), { email: ANA, estado: 'aprobado', num: 1 }); await setDocSolo(doc(d, 'historial/viejo'), { por: APR, acc: 'aprobado' });
    await setDocSolo(doc(d, 'config/acceso'), { aprobadores: [APR], contadores: [CONT_], admins: [LUIS], bloqueados: [], externos: [] }, { merge: true }); });
  const dec = (q, estado = 'aprobado') => ({ estado, decididoPor: q, decididoEn: 'h' + Math.random(), nota: '' });
  const ln = (q, m = {}) => ({ t: serverTimestamp(), por: q, col: 'legalizaciones', id: LG, acc: 'aprobado', email: ANA, ref: 'LG-1', valor: 5, txt: '', mot: '', ...m });
  const con = (q, m, d2 = dec(q)) => { const d = db(q), b = loteSolo(d), h = col(d); b.set(h, ln(q, m)); b.set(doc(d, X), { ...d2, hist: h.id }, { merge: true }); return b.commit(); };
  await t('aprobar sin línea en el historial se rechaza', assertFails(setDocSolo(doc(db(APR), X), dec(APR), { merge: true })));
  await t('…con una línea vieja también', assertFails(setDocSolo(doc(db(APR), X), { ...dec(APR), hist: 'viejo' }, { merge: true })));
  await t('…con una línea que dice otra cosa', assertFails(con(APR, { acc: 'devuelto' })));
  await t('…con una línea a nombre de otra persona', assertFails(con(APR, { por: ADM })));
  await t('…con otro dueño', assertFails(con(APR, { email: LUIS })));
  await t('…con la hora del celular', assertFails(con(APR, { t: new Date(2020, 1, 1) })));
  await t('con su línea se acepta', assertSucceeds(con(APR)));
  await t('completar la firma del Excel no pide otra línea', assertSucceeds(setDocSolo(doc(db(APR), X), { firmado: 'si', aprob: { por: APR } }, { merge: true })));
  await t('cambiar la nota contable sin línea se rechaza', assertFails(setDocSolo(doc(db(CONT_), X), { nc: { num: 'N1', por: CONT_ } }, { merge: true })));
  await t('con línea se acepta', assertSucceeds(setDoc(doc(db(CONT_), X), { nc: { num: 'N1', por: CONT_ } }, { merge: true })));
  await t('nadie inventa una línea suelta', assertFails(setDocSolo(col(db(APR)), ln(APR))));
  await t('…ni el administrador dice que eliminó algo que sigue ahí', assertFails(setDocSolo(col(db(ADM)), ln(ADM, { acc: 'eliminar' }))));
  for (const [q, n] of [[ADM, 'el administrador principal'], [APR, 'un aprobador']]) {
    await t(n + ' no cambia una línea', assertFails(setDocSolo(doc(db(q), 'historial/viejo'), { acc: 'x' }, { merge: true })));
    await t(n + ' no borra una línea', assertFails(borrarSolo(doc(db(q), 'historial/viejo'))));
  }
  await t('el administrador principal consulta el historial', assertSucceeds(getDocs(collection(db(ADM), 'historial'))));
  await t('los demás no', assertFails(getDocs(collection(db(APR), 'historial'))));
  await t('eliminar sin línea se rechaza', assertFails(borrarSolo(doc(db(ADM), X))));
  await t('eliminar con línea se acepta', assertSucceeds(deleteDoc(doc(db(ADM), X))));
  await t('…y no sirve la línea vieja para eliminarla otra vez', (async () => { await sembrar(d => setDocSolo(doc(d, X), { email: ANA, estado: 'pendiente' })); await assertFails(borrarSolo(doc(db(ADM), X))); })());
  await t('…pero con otra línea sí', assertSucceeds(deleteDoc(doc(db(ADM), X))));
  { const d = db(ADM), k = []; await sembrar(async s => { for (let i = 0; i < 6; i++) { k.push(ANA + '__m' + i); await setDocSolo(doc(s, 'solicitudes', k[i]), { email: ANA, estado: 'aprobado' }); } });
    const b = writeBatch(d); for (const i of k) b.delete(doc(d, 'solicitudes', i)); await t('se eliminan seis en una tanda (como lo hace la app)', assertSucceeds(b.commit())); }
  const gx = { k: 'g:h', t: 'g', mod: 9, viaje: 'vh', corte: '', j: '{"mod":9,"x":1}', borr: ADM };
  await t('borrar gastos de otra persona sin línea se rechaza', assertFails(setDocSolo(doc(db(ADM), 'datos', ANA, 'recs', 'g:h'), gx)));
  await t('…con línea se acepta', assertSucceeds(setDoc(doc(db(ADM), 'datos', ANA, 'recs', 'g:h'), gx)));
  const cfg = (q, id, x, hl = {}) => { const d = db(q), b = loteSolo(d), h = col(d); b.set(h, ln(q, { col: 'config', id, acc: 'cambio', email: '', ...hl })); b.set(doc(d, 'config', id), { ...x, hist: h.id }, { merge: true }); return b.commit(); };
  await t('cambiar un perfil sin línea se rechaza', assertFails(setDocSolo(doc(db(ADM), 'config/empresa'), { perfiles: { [ANA]: 'lider' } }, { merge: true })));
  await t('…con línea se acepta', assertSucceeds(cfg(ADM, 'empresa', { perfiles: { [ANA]: 'lider' } })));
  await t('cambiar otra cosa (tarifa) no pide línea', assertSucceeds(setDocSolo(doc(db(ADM), 'config/empresa'), { tarifaKm: 900 }, { merge: true })));
  await t('cambiar permisos sin línea se rechaza, también a un administrador delegado', assertFails(setDocSolo(doc(db(LUIS), 'config/acceso'), { pagadores: [LUIS] }, { merge: true })));
  await t('…con línea se acepta', assertSucceeds(cfg(LUIS, 'acceso', { pagadores: [LUIS] })));
  await t('bloquear a alguien sin línea se rechaza', assertFails(setDocSolo(doc(db(ADM), 'config/acceso'), { bloqueados: [ANA] }, { merge: true })));
}

if (REGLAS !== ESTRICTAS) { console.log('2.04, primeros días: la app de antes sigue trabajando');
  await fetch('http://127.0.0.1:8085/emulator/v1/projects/viaticos-sistronic-4507d:securityRules', { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'r', content: REGLAS }] } }) }); await new Promise(r => setTimeout(r, 300));
  const X = 'legalizaciones/' + ANA + '__j1', d = { estado: 'aprobado', decididoPor: APR, decididoEn: 'h', nota: '' };
  await sembrar(async s => { await setDocSolo(doc(s, X), { email: ANA, estado: 'pendiente', enviadoMs: 1, colab: [] }); await setDocSolo(doc(s, 'historial/viejo'), { por: APR, acc: 'aprobado' }); });
  await t('la app de antes aprueba sin línea', assertSucceeds(setDocSolo(doc(db(APR), X), d, { merge: true })));
  await t('la nueva, con su línea', assertSucceeds(setDoc(doc(db(APR), X), { ...d, nota: 'x' }, { merge: true })));
  await t('después, la de antes sigue pudiendo', assertSucceeds(setDocSolo(doc(db(APR), X), d, { merge: true })));
  await t('no se acepta decir que hay línea si no la hay', assertFails(setDocSolo(doc(db(APR), X), { ...d, nota: 'y', hist: 'viejo' }, { merge: true })));
  await t('quien no aprueba sigue sin poder', assertFails(setDocSolo(doc(db(LUIS), X), { ...d, decididoPor: LUIS }, { merge: true })));
  await t('las líneas tampoco se cambian ni se borran', (async () => { await assertFails(setDocSolo(doc(db(ADM), 'historial/viejo'), { acc: 'x' }, { merge: true })); await assertFails(borrarSolo(doc(db(ADM), 'historial/viejo'))); })());
  await t('el administrador elimina con la app de antes', assertSucceeds(borrarSolo(doc(db(ADM), X)))); await sembrar(s => setDocSolo(doc(s, X), { email: ANA, estado: 'pendiente' })); await t('…y con la nueva, con línea', assertSucceeds(deleteDoc(doc(db(ADM), X))));
  await t('y cambia perfiles con la de antes', assertSucceeds(setDocSolo(doc(db(ADM), 'config/empresa'), { perfiles: { [ANA]: 'ing' } }, { merge: true })));
  await t('borra gastos de un viaje con la de antes', assertSucceeds(setDocSolo(doc(db(ADM), 'datos', ANA, 'recs', 'g:j'), { k: 'g:j', t: 'g', mod: 9, viaje: 'vj', corte: '', j: '{"mod":9,"x":1}', borr: ADM })));
}
await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
