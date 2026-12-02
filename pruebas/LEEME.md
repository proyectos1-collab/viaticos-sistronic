# Pruebas automáticas

Revisan, antes de publicar, lo que no puede fallar:

- `reglas.test.mjs`: las reglas de Firebase (`../firebase/reglas-firestore.txt`): quién puede ver, cambiar, aprobar y devolver cada cosa.
- `colaboradores.test.mjs`: v114, otra persona registra gastos en el viaje de un responsable; el bloqueo al enviar y que quien colaboró no apruebe.
- `app.test.mjs`: la app en un navegador contra una base de prueba: estado de cada gasto, saldos, el Excel FO-AD-03, Reportes, la copia de seguridad y la recuperación.
- `drive.test.mjs`: la carpeta común de Drive (v112) con un Drive simulado: que todo pase a la carpeta del año (viajes de todos juntos) con los mismos enlaces y que sin permiso siga subiendo a su Drive.

Corren solas en GitHub en cada cambio que se propone para publicar (pestaña "Actions"). Para correrlas a mano: `cd pruebas && npm install && npm run todo` (necesita Java).

Si se cambian las reglas, se cambia `firebase/reglas-firestore.txt` y se pega ese mismo texto en Firebase.
