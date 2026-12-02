// Pruebas de las reglas de Firebase (firebase/reglas-firestore.txt) en el emulador. Correr: npm run reglas
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, writeBatch, serverTimestamp, getDoc, deleteDoc } from 'firebase/firestore';
import fs from 'fs';
const env = await initializeTestEnvironment({ projectId: 'viaticos-sistronic-4507d', firestore: { rules: fs.readFileSync(new URL('../firebase/reglas-firestore.txt', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8085 } });
const ADM = 'proyectos1@sistronic.com.co', ANA = 'ana@sistronic.com.co', APR = 'administracion@sistronic.com.co', LUIS = 'luis@sistronic.com.co';
const db = e => env.authenticatedContext('u-' + e, { email: e, email_verified: true }).firestore();
let ok = 0, mal = 0;
async function t(nombre, p) { try { await p; ok++; console.log('  ✔', nombre); } catch (e) { mal++; console.log('  ✖', nombre, '-', e.message.slice(0, 160)); } }
const sembrar = async f => env.withSecurityRulesDisabled(c => f(c.firestore()));
await env.clearFirestore();
await sembrar(async d => {
  await setDoc(doc(d, 'config/acceso'), { aprobadores: [APR], bloqueados: [], externos: [] });
  await setDoc(doc(d, 'config/consecutivos'), { sv: 5 });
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
await t('aprobador aprueba la solicitud con su correo', assertSucceeds(setDoc(doc(db(APR), 'solicitudes', ANA + '__s1'), { estado: 'aprobado', decididoPor: APR, decididoEn: 'x' }, { merge: true })));
await t('aprobador no puede poner otro correo en la solicitud', assertFails(setDoc(doc(db(APR), 'solicitudes', ANA + '__s1'), { estado: 'devuelto', decididoPor: ADM, decididoEn: 'x' }, { merge: true })));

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
await t('un trabajador no lee el uso de otros', assertFails(getDoc(doc(db(LUIS), 'uso', ANA))));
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
await env.cleanup();
console.log(`\n${ok} pruebas bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
