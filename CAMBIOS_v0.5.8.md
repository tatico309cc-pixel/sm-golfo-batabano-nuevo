# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.8

## Correcciones de auditoría
- F3 local conservador actualizado de 9.72 a **9.71 kn**: 18 km/h ÷ 1.852 = 9.719… kn, con redondeo hacia abajo. 9.71 kn queda en límite y 9.72 kn excede.
- El tipo real de buque pasa a ser un campo libre obligatorio con sugerencias, sin valor predeterminado ni lista cerrada. Se admite cualquier tipo; la clasificación especial se mantiene para catamaranes/aerodeslizadores y para AB <100 o eslora <24 m.
- Fuente del pronóstico y emisión/período de validez pasan a ser obligatorios tanto en la interfaz como en el motor. Se almacenan como texto y no se verifica su autenticidad/cobertura.
- Se incorpora la opción **Travesía completa — Nueva Gerona ↔ Surgidero de Batabanó**.
- Cada nuevo expediente registra la versión del motor `0.5.8` en el registro, la entrada y el resultado. El historial y los DOCX advierten cuando un expediente histórico no conserva la versión del motor.
- Service Worker incrementado a `sm-golfo-v058-cache`; fallback `index.html` reservado a solicitudes de navegación. Los recursos estáticos no cacheados que fallen sin conexión devuelven HTTP 503; un fallo al escribir la caché no descarta una respuesta de red válida.
- Si falla una lectura del historial IndexedDB, se marca el almacenamiento como no disponible, se deshabilitan guardado/respaldo y se muestra el motivo.

## Trazabilidad normativa
- DSIM 5/2008 Art. 4 permanece como referencia de trabajo confirmada por el usuario. No se usa DSIM 1/2025 ni se infiere efecto jurídico a partir de la nota del nombre del PDF.
- Libro de Calados 2026: DSM 01-2026, versión 11/02/2026; nueve reglas meteorológicas locales codificadas.
- F5 (20 kn) del anexo de remolcadores (p. 118 del PDF) se conserva únicamente como hipótesis de cálculo de la tracción a punto fijo, no como prohibición general.
- Se mantienen sectores A, B, C, D y F; no existe E. Ningún vencimiento de certificado interviene en la evaluación meteorológica.

## Pruebas
- Cuatro suites Node: motor, DOCX, UI estática y Service Worker simulado.
- Harness UI Chromium `about:blank` con IndexedDB simulado: campos obligatorios, evaluación, DOCX, historial, respaldo JSON, importación y expedientes históricos.
- Sintaxis JS/MJS y compilación Python.
- Recursos HTTP, integridad ZIP, checksum y apertura DOCX independiente.

## Pendiente
No se han probado navegador E2E en origen HTTPS, IndexedDB nativo persistente, Service Worker real, modo avión ni instalación/uso en Android. El entorno bloquea la navegación Chromium a localhost (`ERR_BLOCKED_BY_ADMINISTRATOR`).
