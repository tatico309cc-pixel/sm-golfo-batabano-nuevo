# Cambios técnicos — v0.5.4 candidato

Esta versión se limita a correcciones de seguridad de evaluación, claridad de interfaz, persistencia, generación de documentos y trazabilidad. No incorpora funciones nuevas de alcance.

1. **Excedencias conocidas con datos parciales:** el motor evalúa viento y oleaje por separado; si uno falta y el otro excede, conserva PROHIBIDO y además registra INCOMPLETO.
2. **Clasificación:** catamarán/aerodeslizador permanece Especial por tipo aunque falten AB/eslora; la falta de dimensiones impide guardar y se consigna.
3. **Validación:** sector E, sectores duplicados, formato de accesos inválido, vínculos ausentes y umbrales locales no codificados producen INCOMPLETO, no una conclusión favorable.
4. **Interfaz:** mensajes separados para PROHIBIDO, RESTRICCIÓN, PRECAUCIÓN e INCOMPLETO; cambios en el formulario invalidan y ocultan resultados anteriores; se informa cuando los accesos locales no fueron seleccionados.
5. **IndexedDB:** guardado/lectura esperan el cierre de transacción; se mantiene el nombre de base de v0.4.
6. **DOCX:** sanitización XML 1.0, validación de partes XML, redacción más clara cuando el análisis está incompleto.
7. **PWA:** caché de servicio versionada `sm-golfo-v054-cache`.
8. **Documentación:** precisión sobre uso de eslora (solo clasificación DSIM), alcance de reglas meteorológicas, sectorización manual, exclusiones y limitaciones de pruebas.

La instalación, IndexedDB nativo, Service Worker real, modo offline, HTTPS publicado y Android requieren aceptación externa y no se declaran verificados.


### Correcciones adicionales v0.5.4
- Rechazo explícito de valores numéricos implícitos no válidos (booleanos, listas, cadenas vacías/espacios y objetos).
- Advertencia en DOCX cuando no se seleccionan accesos locales: restricciones meteorológicas del Libro de Calados no evaluadas.
- Pruebas de regresión añadidas.
