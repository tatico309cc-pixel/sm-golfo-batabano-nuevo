# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.7

## Robustez de inicio PWA / almacenamiento

- Se separó el registro del Service Worker de la apertura de IndexedDB. Si IndexedDB falla, el navegador todavía puede registrar el shell PWA y almacenar los recursos estáticos para uso offline.
- Se añadió estado explícito de disponibilidad del almacenamiento. Guardado, historial, exportación e importación no intentan usar una base no inicializada.
- Si IndexedDB no está disponible, se informa la limitación; la evaluación y la generación de DOCX permanecen disponibles, pero guardado y respaldo se deshabilitan.
- La exportación JSON ahora captura y muestra errores en lugar de dejar una promesa rechazada sin explicación.
- Se mantiene exactamente la base `SM_GOLFO_BATABANO_VNEXT`, versión 1, almacén `evaluations` de v0.4.
- Caché de Service Worker incrementada a `sm-golfo-v057-cache`.

## Pruebas

- Se ampliaron las comprobaciones estáticas para exigir que el registro del Service Worker preceda a la inicialización de IndexedDB.
- Se verifican guardas de almacenamiento, controles de respaldo deshabilitados inicialmente y el texto explicativo de la limitación.
- Se reejecutan suites del motor, DOCX, interfaz, Service Worker simulado y harness Chromium con IndexedDB en memoria.

## Pendiente

No se ha conseguido navegar en Chromium administrado a `localhost`, `127.0.0.1` o `file://` (`ERR_BLOCKED_BY_ADMINISTRATOR`). Por tanto, no se certifican IndexedDB nativo, Service Worker real, HTTPS, modo avión ni instalación Android.
