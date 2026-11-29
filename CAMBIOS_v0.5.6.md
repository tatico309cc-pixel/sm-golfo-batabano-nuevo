# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.6

Fecha: 24 de noviembre de 2026.

## Corrección metrológica del umbral local F3

En v0.5.5 el máximo local F3 se representaba como 10 kn. La revisión del Libro de Calados 2026 muestra que las restricciones de los atraques de Cometas, el muelle Manuel Porto Dapena y el muelle Ro/Ro expresan F3 con el intervalo de 13–18 km/h. Se ajustó el máximo utilizado por el motor a 9.72 kn, conversión de 18 km/h ÷ 1.852, redondeada a dos decimales.

- 9.71 kn: por debajo del máximo F3.
- 9.72 kn: igualdad con el máximo redondeado; PRECAUCIÓN.
- 9.73 kn: excedencia; RESTRICCIÓN para el acceso/operación local seleccionado.
- F4 permanece en 16 kn y F5 en 21 kn, según los intervalos expresos en nudos de DSIM 5/2008.

## Archivos actualizados

- `engine.js`: máximo F3 actualizado a 9.72 kn.
- `app.js` y `docx.js`: consumen el valor compartido del motor; por ello la interfaz y los reportes muestran el nuevo límite automáticamente.
- `index.html`, `README.md`, `CRITERIOS_NORMATIVOS.md`, `CHECKLIST_PRUEBA_ANDROID.md`: umbral y trazabilidad actualizados.
- Pruebas de motor y harness UI: incorporados casos de frontera 9.71/9.72/9.73 kn.
- Se añadió al harness una importación de respaldo con estructura heredada v0.4 (`formatVersion: 1`) y se verificó que se agrega sin reemplazar los registros existentes. Se reforzaron aserciones estáticas del nombre/versión/object store IndexedDB heredados.
- `package.json`, pie de interfaz y caché Service Worker: versión 0.5.6.

No se modifican los criterios DSIM de prohibición general, la selección de sectores A/B/C/D/F, el esquema IndexedDB heredado, el historial, el respaldo JSON ni la generación DOCX.
