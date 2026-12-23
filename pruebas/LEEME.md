# Pruebas automáticas

Revisan, antes de publicar, lo que no puede fallar:

- `reglas.test.mjs`: las reglas de Firebase (`../firebase/reglas-firestore.txt`): quién puede ver, cambiar, aprobar y devolver cada cosa.
- `colaboradores.test.mjs`: v114, otra persona registra gastos en el viaje de un responsable; el bloqueo al enviar y que quien colaboró no apruebe.
- `app.test.mjs`: la app en un navegador contra una base de prueba: estado de cada gasto, saldos, el Excel FO-AD-03, Reportes, la copia de seguridad y la recuperación.
- `drive.test.mjs`: la carpeta común de Drive (v112) con un Drive simulado: que todo pase a la carpeta del año (viajes de todos juntos) con los mismos enlaces y que sin permiso siga subiendo a su Drive.
- `por-dia.test.mjs`: v1.42, la tabla "Gastos por día" del Excel lleva solo los días con gastos, y los Excel que ya están en Drive se arreglan sin tocar nada más.
- `datos-personales.test.mjs`: v1.44, cada persona cambia en Configuración su nombre, cédula y ciudad; se actualizan sus viajes en curso y no las legalizaciones enviadas.
- `anticipos-saldos.test.mjs`: v1.45 y 1.57, Anticipos por persona toma las legalizaciones ya revisadas aunque la persona no haya abierto la app; el saldo a favor ya no se cruza solo con un anticipo nuevo (caso Sebastián): Administración lo cruza a mano con "Cruzar con un anticipo", no deja cruzar más de lo que falta legalizar y al anular el cruce vuelve el saldo.
- `fase4.test.mjs`: v1.18, la copia oculta en Drive pasa a ser una copia de seguridad diaria (con botón "Hacer copia ahora"); si Drive falla los datos siguen por la base central, y quien no pasó a la base central sigue como antes.
- `pagos.test.mjs`: 1.40, en "Saldo a favor" cada persona ve solo lo que la empresa le debe a ella; quien tiene "Registrar pagos" o "Ver saldos a favor" ve el de todos. 1.47: Ingeniería y Comercial solo ven lo suyo aunque su perfil tenga esos permisos, con el cruce de sus anticipos.
- `comercial.test.mjs`: 1.49, el perfil Comercial pide viáticos solo con cliente, motivo, contacto, ciudad y fechas; el anticipo es opcional y quien aprueba lo puede poner con Ajustar valores. Los demás perfiles siguen con el formulario completo.
- `correo.test.mjs`: 1.50, el correo de la solicitud trae el detalle de lo que se pide y el botón "Revisar y aprobar" abre la app en esa solicitud, lista para aprobar con un toque.
- `leg-comercial.test.mjs`: 1.51, las legalizaciones del perfil Comercial le llegan a quien aprueba ese perfil (el líder comercial) con cualquier anticipo, nunca al líder de ingeniería; mientras la base central no tenga guardada esa ruta, siguen según el anticipo.
- `texto-ajustado.test.mjs`: 1.54, en la hoja Control de Gastos el texto largo (Observaciones, Descripción…) baja de línea y la fila crece; los Excel que ya están en Drive se arreglan igual sin tocar la legalización.
- `aprobador.test.mjs`: 1.52, la solicitud toma el aprobador de la base central (lo que revisan las reglas) y en Quién aprueba el administrador ve cuando la base central quedó con otro aprobador y lo vuelve a guardar. 1.62: las áreas viejas guardadas ya no borran el aprobador de cada perfil.
- `cruce-inicio.test.mjs`: 1.55, el saldo a favor que se cruzó con el anticipo de un viaje se descuenta en el Inicio, se resta del anticipo en la legalización (Excel y ficha; hasta la 1.65 iba como una línea más) y queda fijo al enviarla, así al revisar el viaje ya no se suelta (caso Jaime: $318.002 de LG-0005 con el anticipo de $500.000).
- `mes-carpeta.test.mjs`: 1.56, en Servicios diarios el mes de la carpeta de Drive y del Excel sale de la primera factura del viaje (no de la fecha de inicio); si se borra la factura de un mes, la carpeta se renombra (caso Sebastián).
- `bloqueo-drive.test.mjs`: 1.58, los Excel y PDF de Drive son de solo lectura: la app los desbloquea antes de cambiarles el contenido o el nombre, reintenta si falla y, si no puede, dice el motivo en español (caso AGOFER). Un solo PDF de facturas por viaje: si cambia la COT o el nombre se actualiza el mismo, y los repetidos van a la papelera.
- `avisos.test.mjs`: 1.59, avisos con la app cerrada: a quién le avisa el servicio de Apps Script, que no se repitan ni muestren valores, el registro de cada equipo y que tocar el aviso abra la solicitud. 1.65: el recordatorio de las 8 AM y las 2 PM a quien tiene algo sin aprobar.
- `filtros-curso.test.mjs`: 1.64, Proyectos en curso se filtra por estado (sin enviar, enviadas, devueltas, aprobadas, cerradas) y por tipo (proyectos o servicios diarios); el estado sale de la base central aunque la persona no haya abierto la app.
- `legalizacion-gastos.test.mjs`: 1.66, la legalización suma solo los gastos del viaje; lo usado en otros proyectos y el saldo a favor cruzado se restan del anticipo, también al ver las que se enviaron antes. Si se devuelve, Administración hace el cruce a mano (caso Jaime, Bime).
- `solicitudes.test.mjs`: solicitudes en dos pasos (líder → Administración). 1.60: la OS es obligatoria en el formulario completo y la fecha de la solicitud la pone la app el día en que se envía.

Corren solas en GitHub en cada cambio que se propone para publicar (pestaña "Actions"). Para correrlas a mano: `cd pruebas && npm install && npm run todo` (necesita Java).

Si se cambian las reglas, se cambia `firebase/reglas-firestore.txt` y se pega ese mismo texto en Firebase.
