// 2.03: las reglas piden que cada aprobación, pago, eliminación… lleve su línea en el historial. Estas versiones de setDoc, deleteDoc y
// writeBatch la agregan solas, como hace la app, para que las demás pruebas de reglas sigan revisando lo suyo.
import * as F from 'firebase/firestore';
let env = null, n = 0; export const usarEnv = e => { env = e; };
const COLS = ['legalizaciones', 'solicitudes', 'docsoporte', 'pagosSaldo'];
const accion = (col, d) => col === 'pagosSaldo' ? (d.anulado ? ['anulado', d.anulado.por] : d.leg ? [d.medio === 'Cruce con anticipo' ? 'cruce' : 'pago', d.por] : null)
  : d.nc && !d.estado ? ['nc', d.nc.por] : d.contPor && d.estado === 'contabilizado' ? ['contabilizado', d.contPor]
  : d.decididoPor && !d.email ? [d.estado === 'pendiente' ? 'aprobado1' : d.estado, d.decididoPor] : null;
export function writeBatch(db) {
  const ops = [], b = { set: (r, d, o) => { ops.push([r, d, o]); return b; }, delete: r => { ops.push([r]); return b; }, commit: async () => {
    const w = F.writeBatch(db), m = {}; let por = db._quien;
    for (const [r, d, o] of ops) {
      const col = r.parent.id, linea = async (acc, quien, email, id = r.id) => { const h = F.doc(F.collection(db, 'historial')); w.set(h, { t: F.serverTimestamp(), por: quien, col, id, acc, email, ref: 'x', valor: (d && d.valor) || 0, txt: '', mot: '' }); return h.id; };
      let antes = {}; if (COLS.includes(col)) await env.withSecurityRulesDisabled(async c => { const s = await F.getDoc(F.doc(c.firestore(), r.path)); antes = s.exists() ? s.data() : {}; });
      if (!d) { if (COLS.includes(col)) m[col + '/' + r.id] = await linea('eliminar', por, antes.email || 'x@x.co'); w.delete(r); continue; }
      const a = COLS.includes(col) && accion(col, d); let x = d;
      if (a) x = { ...d, hist: await linea(a[0], a[1] || '', antes.email || d.email || 'x@x.co') };
      else if (col === 'recs' && d.borr) { const e = r.parent.parent.id, h = F.doc(F.collection(db, 'historial')); w.set(h, { t: F.serverTimestamp(), por: d.borr, col: 'datos', id: e + '|' + d.viaje, acc: 'eliminar', email: e, ref: 'x', valor: 0, txt: '', mot: '' }); x = { ...d, hist: h.id }; }
      if (o) w.set(r, x, o); else w.set(r, x);
    }
    if (Object.keys(m).length) w.set(F.doc(db, 'config/eliminacion'), { m });
    return w.commit(); } };
  return b;
}
export const setDoc = (r, d, o) => writeBatch(r.firestore).set(r, d, o).commit();
export const deleteDoc = r => writeBatch(r.firestore).delete(r).commit();
