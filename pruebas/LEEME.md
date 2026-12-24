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
- `pagos.test.mjs`: 1.40, en "Saldo a favor" cada persona ve solo lo que la empresa le debe a ella; quien tiene "Registrar pagos" o "Ver saldos a favor" ve el de todos. 1.47: Ingeniería y Comercial solo ven lo suyo aunque su perfil tenga esos permisos, con el cruce de sus anticipos. 1.76: al marcar como pagado la tarjeta cambia una sola vez (antes se salía y volvía a entrar) y lo escrito no se borra.
- `comercial.test.mjs`: 1.49, el perfil Comercial pide viáticos solo con cliente, motivo, contacto, ciudad y fechas; el anticipo es opcional y quien aprueba lo puede poner con Ajustar valores. Los demás perfiles siguen con el formulario completo.
- `correo.test.mjs`: 1.50, el correo de la solicitud trae el detalle de lo que se pide y el botón "Revisar y aprobar" abre la app en esa solicitud, lista para aprobar con un toque.
- `leg-comercial.test.mjs`: 1.79, las legalizaciones del perfil Comercial le llegan a Administración con cualquier anticipo, también las que ya estaban pendientes del líder comercial (así era desde la 1.51); a él solo le llegan las solicitudes. Se pueden elegir otras personas en Quién aprueba.
- `texto-ajustado.test.mjs`: 1.54, en la hoja Control de Gastos el texto largo (Observaciones, Descripción…) baja de línea y la fila crece; los Excel que ya están en Drive se arreglan igual sin tocar la legalización.
- `aprobador.test.mjs`: 1.52, la solicitud toma el aprobador de la base central (lo que revisan las reglas) y en Quién aprueba el administrador ve cuando la base central quedó con otro aprobador y lo vuelve a guardar. 1.62: las áreas viejas guardadas ya no borran el aprobador de cada perfil.
- `cruce-inicio.test.mjs`: 1.55, el saldo a favor que se cruzó con el anticipo de un viaje se descuenta en el Inicio, y no cambia la legalización (desde la 1.66), así al revisar el viaje no se suelta (caso Jaime: $318.002 de LG-0005 con el anticipo de $500.000).
- `mes-carpeta.test.mjs`: 1.56, en Servicios diarios el mes de la carpeta de Drive y del Excel sale de la primera factura del viaje (no de la fecha de inicio); si se borra la factura de un mes, la carpeta se renombra (caso Sebastián).
- `bloqueo-drive.test.mjs`: 1.58, los Excel y PDF de Drive son de solo lectura: la app los desbloquea antes de cambiarles el contenido o el nombre, reintenta si falla y, si no puede, dice el motivo en español (caso AGOFER). Un solo PDF de facturas por viaje: si cambia la COT o el nombre se actualiza el mismo, y los repetidos van a la papelera.
- `avisos.test.mjs`: 1.59, avisos con la app cerrada: a quién le avisa el servicio de Apps Script, que no se repitan ni muestren valores, el registro de cada equipo y que tocar el aviso abra la solicitud. 1.65: el recordatorio de las 8 AM y las 2 PM a quien tiene algo sin aprobar.
- `filtros-curso.test.mjs`: 1.64, Proyectos en curso se filtra por estado (sin enviar, enviadas, devueltas, aprobadas, cerradas) y por tipo (proyectos o servicios diarios); el estado sale de la base central aunque la persona no haya abierto la app.
- `legalizacion-gastos.test.mjs`: 1.66, cada legalización lleva su anticipo completo y solo sus gastos; la app ya no reparte ni cruza anticipos sola. Administración cruza después los saldos a favor con lo que sobró en las revisadas o con un anticipo sin enviar (caso Jaime). Las ya enviadas y por revisar se ponen al día solas cuando la persona abre la app, sin devolverlas. El Inicio muestra los anticipos sin legalizar y lo gastado en los viajes en curso.
- `corte-deuda.test.mjs`: 1.67, el saldo a favor de un corte no pasa como anticipo negativo al corte siguiente (caso Fanalca, LG-0009 y LG-0012). Las ya revisadas se leen corregidas y su Excel de Drive se corrige al abrirlas, sin tocar firma, consecutivo ni estado.
- `cuentas-persona.test.mjs`: 1.68, cuadro de cuentas por persona: lo que hay a su favor frente a lo que le sobró y es de la empresa (revisado y por revisar), sin lo ya pagado o cruzado.
- `cuentas-cobro.test.mjs`: 1.70, cuentas de cobro desde el correo (Gmail y Gemini simulados): las encuentra en PDF, foto, Word o ZIP, pregunta quién la pagó antes de asignarla al viaje, y no deja asignar la misma dos veces ni en dos cuentas.
- `fecha-fin.test.mjs`: 1.71, la fecha de fin del viaje no se escribe: la pone la app el día del corte o del envío a revisión; en curso llega hasta el último gasto.
- `colab-lista.test.mjs`: 1.72, al agregar un colaborador salen los usuarios de la app con su nombre y se filtran al escribir; los nombres los publica la app del administrador principal.
- `fecha-factura.test.mjs`: 1.74, una factura con el año equivocado o con fecha futura no se deja guardar ni enviar; la app propone el mismo día en el año correcto (caso Jaime: 2024 por 2026).
- `fuera-mes.test.mjs`: 1.78, una factura se recibe en su mes y hasta 8 días calendario después; pasado el plazo sale en rojo a quien registra y a quien revisa (cuántas, cuáles y cuánto suman). Cuenta el primer envío: una devuelta no pierde el plazo. Solo avisa. Del 1 al 8 de cada mes recuerda las del mes anterior sin enviar (el aviso con la app cerrada se prueba en `avisos.test.mjs`).
- `menu-desplaza.test.mjs`: 1.75, mientras la app termina de abrir, la lista del menú no se devuelve arriba (celular y computador).
- `clientes.test.mjs`: 1.77, la lista de clientes se llena sola con los de todos (viajes, solicitudes y OS) sin repetidos; sale como sugerencia al escribir, y el administrador une los parecidos, corrige y quita sin cambiar los viajes ya registrados.
- `varios-aprobadores.test.mjs`: 1.79, varias personas por perfil en Quién aprueba (solicitudes) y por anticipo (legalizaciones): les llega a todas, basta con que una decida y la otra no pisa su firma.
- `gastos-os.test.mjs`: 1.73, Gastos por OS junta lo de todas las personas en cada orden de servicio (proyectos y servicios diarios), con búsqueda, filtros, detalle y Excel.
- `foto-perfil.test.mjs`: 1.72, la foto y el nombre de Google se vuelven a leer al abrir la app y al renovar el permiso, sin cambiar de cuenta (antes un equipo podía quedarse con la foto vieja).
- `solicitudes.test.mjs`: solicitudes en dos pasos (líder → Administración). 1.60: la OS es obligatoria en el formulario completo y la fecha de la solicitud la pone la app el día en que se envía.

Corren solas en GitHub en cada cambio que se propone para publicar (pestaña "Actions"). Para correrlas a mano: `cd pruebas && npm install && npm run todo` (necesita Java).

Si se cambian las reglas, se cambia `firebase/reglas-firestore.txt` y se pega ese mismo texto en Firebase.
