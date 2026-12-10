# Pruebas automáticas

Revisan, antes de publicar, lo que no puede fallar:

- `reglas.test.mjs`: las reglas de Firebase (`../firebase/reglas-firestore.txt`): quién puede ver, cambiar, aprobar y devolver cada cosa.
- `colaboradores.test.mjs`: v114, otra persona registra gastos en el viaje de un responsable; el bloqueo al enviar y que quien colaboró no apruebe.
- `app.test.mjs`: la app en un navegador contra una base de prueba: estado de cada gasto, saldos, el Excel FO-AD-03, Reportes, la copia de seguridad y la recuperación.
- `drive.test.mjs`: la carpeta común de Drive (v112) con un Drive simulado: que todo pase a la carpeta del año (viajes de todos juntos) con los mismos enlaces y que sin permiso siga subiendo a su Drive.
- `por-dia.test.mjs`: v1.42, la tabla "Gastos por día" del Excel lleva solo los días con gastos, y los Excel que ya están en Drive se arreglan sin tocar nada más.
- `datos-personales.test.mjs`: v1.44, cada persona cambia en Configuración su nombre, cédula y ciudad; se actualizan sus viajes en curso y no las legalizaciones enviadas.
- `anticipos-saldos.test.mjs`: v1.45, Anticipos por persona toma las legalizaciones ya revisadas aunque la persona no haya abierto la app, y un saldo a favor queda "En espera" mientras la persona tenga anticipos sin legalizar.
- `fase4.test.mjs`: v1.18, la copia oculta en Drive pasa a ser una copia de seguridad diaria (con botón "Hacer copia ahora"); si Drive falla los datos siguen por la base central, y quien no pasó a la base central sigue como antes.

Corren solas en GitHub en cada cambio que se propone para publicar (pestaña "Actions"). Para correrlas a mano: `cd pruebas && npm install && npm run todo` (necesita Java).

Si se cambian las reglas, se cambia `firebase/reglas-firestore.txt` y se pega ese mismo texto en Firebase.
