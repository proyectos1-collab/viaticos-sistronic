# Conexión con la app de Órdenes de servicio (fase 4)

Desde la v106, cada persona publica en la base central de viáticos un resumen por cada OS en la que tiene gastos:

```
os/{OS}/personas/{correo}
  os, cliente, nombre, email
  n        número de gastos
  emp      pagado por el empleado (pesos)
  sis      pagado por Sistronic (pesos)
  total    emp + sis
  viajes   { idViaje: { titulo, cot, ciudad } }
  gastos   [ { id, viaje, fecha, concepto, sub, proveedor, nit, factura, valor, pagadoPor, estado } ]
           estado: sin (sin enviar), enviado, aprobado, devuelto
  act      fecha de la última actualización
```

El número de OS va sin la palabra "OS", sin espacios y en mayúsculas (`OS 3201` queda `3201`; una barra `/` queda como `-`).

## Qué hace la app de OS

La app de OS está en otro proyecto de Firebase, así que abre una segunda conexión a la base de viáticos y entra con la misma cuenta de Google de Sistronic:

```js
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const viaticos = initializeApp({ /* firebaseConfig de viaticos-sistronic-4507d */ }, 'viaticos');
const auth = getAuth(viaticos), db = getFirestore(viaticos);
await signInWithPopup(auth, new GoogleAuthProvider());

async function gastosDeOS(os) {
  const sn = await getDocs(collection(db, 'os', String(os).replace(/^os\s*/i, '').trim().toUpperCase(), 'personas'));
  const personas = sn.docs.map(d => d.data()).filter(p => p.n > 0);
  return { personas, total: personas.reduce((t, p) => t + p.total, 0) };
}
```

## Lo que hay que configurar en Firebase (una sola vez)

1. Firebase › Authentication › Settings › Dominios autorizados: agregar `sistronic-os.web.app`.
2. Pegar las reglas de `firebase/reglas-firestore.txt` (v106 o posterior), que permiten leer `os/...` a quien tiene acceso a la app de viáticos.
