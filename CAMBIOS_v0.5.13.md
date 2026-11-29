# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.13

## Corrección crítica: conservación del historial v0.2.0

La inspección del repositorio y de la web pública encontró que el sitio publicado todavía servía la versión 0.2.0. Esa versión guardaba los partes meteorológicos en IndexedDB `sm-golfo-batabano`, tienda `records`, y exportaba JSON con un arreglo `records` de partes meteorológicos. La candidata 0.5.12 usaba la base `SM_GOLFO_BATABANO_VNEXT` y esperaba registros de evaluación con `input` y `result`; por eso no recuperaba automáticamente la base antigua y rechazaba los respaldos JSON de v0.2.0.

v0.5.13:
- Mantiene la base `SM_GOLFO_BATABANO_VNEXT` y la tienda `evaluations` existentes.
- Actualiza IndexedDB a versión 2 y añade `legacyWeatherRecords` sin borrar ni reemplazar el historial de evaluaciones.
- En el mismo origen, intenta leer `sm-golfo-batabano.records` y `localStorage['sm-golfo-records']`; copia los partes al archivo nuevo, deja intacto el origen y evita duplicados.
- Acepta el respaldo JSON antiguo v0.2.0. Los partes se muestran como **NO EVALUADO**, conservando fuente, fecha, sector, viento, estado de la mar y observaciones. No se les inventa una ruta ni se recalculan.
- Exporta `formatVersion: 2` con `records` y `legacyRecords`; al importar, marca el archivo JSON como no autenticado.
- Añade `legacy.js` al precache y cambia el nombre de caché a `sm-golfo-v0513-cache`.

## Criterios meteorológicos y de ruta

Se mantienen sin cambios los criterios y reglas de la v0.5.12: DSIM 5/2008 Art. 4 como referencia de trabajo confirmada por el usuario, Libro de Calados 2026, sectores A/B/C/D/F, rutas y accesos obligatorios, sin utilizar DSIM 1/2025 ni vencimientos de certificados como criterio meteorológico.
