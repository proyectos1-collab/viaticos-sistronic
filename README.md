# Viáticos Sistronic

App web (PWA) para el control de gastos y la legalización de viáticos (formato FO-AD-03).

- Abrir: https://proyectos1-collab.github.io/viaticos-sistronic/
- Los viajes, gastos, legalizaciones y solicitudes se guardan en la base central de Firebase (Firestore), y el celular guarda una copia para trabajar sin internet.
- Las fotos de las facturas y los Excel se guardan en Google Drive de cada persona. El administrador recibe cada semana una copia de seguridad de toda la base en su Drive.
- Las reglas de seguridad de Firebase están en la carpeta del proyecto (`reglas-firestore-vNNN.txt`) y se pegan a mano en la consola de Firebase.
- Este repositorio no contiene datos de nadie.
- `fuente/`: código fuente; `python3 fuente/build.py` genera `index.html` (compacto) y pone la huella de la versión en `sw.js`. Siempre hay que correrlo antes de publicar: la app abre primero la copia guardada y sin huella nueva nadie recibe el cambio.
