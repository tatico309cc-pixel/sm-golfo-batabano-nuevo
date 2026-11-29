# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.12

## Evaluación de ruta y accesos locales obligatorios

La auditoría de v0.5.11 detectó que la opción inicial “Travesía completa” podía evaluarse sin seleccionar los accesos locales de la derrota entre Nueva Gerona y Surgidero de Batabanó. Aunque la interfaz advertía que los accesos no habían sido evaluados, el motor podía devolver “SIN RESTRICCIÓN DETECTADA”.

En v0.5.12:
- Las tres opciones de travesía (completa y ambos sentidos) exigen seleccionar la derrota DSIM: Sudeste o Noroeste. Ambas exigen Canal Siguanea, Canal Río Las Casas y Pasa de la Manteca; solo Sudeste exige Canal de Monterrey. Noroeste utiliza Canal del Hacha; no se identificó en el texto revisado del Libro de Calados 2026 una regla meteorológica local específica para ese canal.
- La opción Cayo Largo exige el Fondeadero Internacional.
- Los accesos obligatorios se seleccionan automáticamente, no se pueden omitir y deben vincularse manualmente con un sector.
- El operador debe confirmar que revisó el catálogo y seleccionó todos los accesos adicionales aplicables. “Otra ruta” requiere esa revisión aunque no aplique ningún acceso del catálogo.
- El motor también verifica las obligaciones; no depende solo de la interfaz. La evaluación queda INCOMPLETA y no se guarda si falta una selección, vínculo o confirmación.
- El DOCX y el resultado muestran si la revisión del catálogo fue confirmada; los expedientes históricos sin ese campo indican que no consta.

Se conservan el esquema IndexedDB heredado, los registros históricos, la importación JSON con advertencia de no autenticación, los nueve límites locales, los sectores A/B/C/D/F y los umbrales DSIM 5/2008. No se usa DSIM 1/2025 ni vencimientos de certificados como criterio meteorológico.
