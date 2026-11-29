# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.11

## Trazabilidad de respaldos JSON importados

La auditoría detectó un riesgo de integridad: los respaldos JSON son editables y no están firmados. Aunque la aplicación valida la estructura y protege los límites canónicos del motor, un expediente histórico importado podía aparecer en el historial y en un DOCX sin advertir que sus datos y su resultado no habían sido autenticados.

En v0.5.11:

- Cada registro nuevo aceptado desde un respaldo JSON se conserva con `importedUnverified: true` y una marca temporal de importación.
- El historial muestra una advertencia visible de que el contenido importado no está autenticado ni verificado.
- El DOCX histórico incorpora la misma advertencia y recomienda cotejar el expediente original antes de usarlo como evidencia.
- Los registros locales existentes no se modifican, no se recalculan y no se reemplazan. Los duplicados por ID se siguen omitiendo.
- La marca se aplica en el momento de la importación, independientemente de los metadatos que contenga el JSON, por lo que un campo falso de “verificado” no puede suprimirla.

## Elementos conservados

- DSIM 5/2008 Art. 4 como referencia de trabajo confirmada por el usuario; no se usa DSIM 1/2025.
- Nueve reglas meteorológicas locales del Libro de Calados 2026, DSM 01-2026; F3 conservador 9.71 kn y 9.72 kn excede.
- Sectores A/B/C/D/F, sin E; selección manual.
- Todos los tipos de buques; tipo real libre y obligatorio.
- Certificados vencidos fuera de la lógica de restricción.
- Service Worker con caché `sm-golfo-v0511-cache`.

No se añaden funciones operativas nuevas ni se alteran los umbrales meteorológicos.
