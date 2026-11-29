# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.10

## Endurecimiento del respaldo JSON

La auditoría del importador detectó que la versión anterior comprobaba que `sectorResults`, `accessResults`, `findings` e `incomplete` fueran listas, pero no validaba sus elementos. Un archivo JSON malformado podía introducir valores `null` u objetos de tipo incorrecto y provocar errores al mostrar el historial o generar un DOCX histórico.

En v0.5.10:

- Se valida que cada resultado de sector sea un objeto con `sector` y `status` de texto.
- Se valida que cada resultado de acceso sea un objeto con `name` y `status` de texto.
- Se valida que cada hallazgo sea un objeto con `kind`, `rule` y `detail` de texto.
- Se valida que cada dato pendiente sea texto.
- Los registros malformados se rechazan antes de abrir la transacción de importación; los registros existentes no se eliminan ni se sustituyen.
- Se conserva la compatibilidad estructural de los expedientes v0.4 válidos, que fue comprobada generando y abriendo un DOCX histórico.

## Elementos conservados

- Base IndexedDB `SM_GOLFO_BATABANO_VNEXT`, versión 1, almacén `evaluations` y clave primaria `id`.
- Sectores A/B/C/D/F sin selección inicial.
- Catálogo local inmutable de nueve reglas meteorológicas del Libro de Calados 2026.
- DSIM 5/2008 Art. 4 como referencia de trabajo confirmada por el usuario; DSIM 1/2025 no se utiliza.
- F3 local conservador 9.71 kn; 9.72 kn excede.
- Historial, respaldo JSON, generación DOCX y Service Worker.

## Versión

- Motor y paquete: `0.5.10`.
- Caché PWA: `sm-golfo-v0510-cache`.
- No se modificaron umbrales meteorológicos ni criterios de clasificación en esta versión.
