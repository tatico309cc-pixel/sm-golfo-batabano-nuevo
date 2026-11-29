# Lista de aceptación externa — SM-GOLFO-BATABANÓ v0.5.13

Esta lista debe completarse en un navegador real y un teléfono Android antes de declarar aceptación operacional.

## Datos y evaluación
- [ ] El campo Tipo real de buque inicia vacío, es obligatorio y permite escribir tipos no incluidos en las sugerencias.
- [ ] La fuente del pronóstico y la emisión/período de validez son obligatorios.
- [ ] La opción Travesía completa aparece y se conserva en el expediente.
- [ ] Se muestran únicamente A, B, C, D y F; no existe sector E.
- [ ] Se pueden seleccionar varios sectores y registrar viento (kn) y altura de ola (m).
- [ ] Catamarán/aerodeslizador queda ESPECIAL por tipo; cualquier otro tipo con AB <100 o eslora <24 m queda ESPECIAL.
- [ ] Si falta una dimensión, la evaluación no puede guardarse; una excedencia conocida no queda oculta.
- [ ] Art. 4: Especial viento >16 kn u oleaje >1.25 m; General viento >21 kn u oleaje >2.50 m.
- [ ] F3 local: 9.70 kn bajo límite; 9.71 kn en límite; 9.72 kn excede.
- [ ] F4 local: 16 kn en límite; 16.1 kn excede.
- [ ] F5 local: 21 kn en límite; 21.1 kn excede.
- [ ] Se prueban las nueve reglas locales y sus vínculos de sector.
- [ ] La hipótesis F5 (20 kn) del anexo de remolcadores no aparece como prohibición general.
- [ ] No se usa el vencimiento de certificados para prohibir, restringir o bloquear.

## Integridad de la ruta y accesos locales
- [ ] Las rutas entre Nueva Gerona y Batabanó exigen seleccionar Derrota Sudeste o Noroeste; sin variante, la evaluación queda INCOMPLETA.
- [ ] Si ida y regreso usan variantes distintas, se ejecutan dos evaluaciones independientes.
- [ ] Ambas variantes exigen Siguanea, Río Las Casas y Pasa de la Manteca.
- [ ] Solo Derrota Sudeste exige Canal de Monterrey; Noroeste no aplica esa regla local y documenta que Canal del Hacha se evalúa por sectores conforme Art. 4.
- [ ] Operación Cayo Largo exige Fondeadero Internacional.
- [ ] Cada acceso obligatorio requiere vinculación a un sector con viento válido.
- [ ] Cambiar de ruta retira accesos que dejaron de ser obligatorios y conserva selecciones manuales adicionales.
- [ ] “Otra ruta” exige revisar el catálogo y confirmar todos los accesos aplicables; si ninguno aplica, se confirma expresamente.
- [ ] Sin confirmación de revisión de accesos, la evaluación queda INCOMPLETA y no se puede guardar.

## Migración y conservación del historial v0.2.0
- [ ] En el mismo origen del sitio anterior, verificar que la primera apertura copia los registros de IndexedDB `sm-golfo-batabano` / `records` a la sección de archivo v0.2.0.
- [ ] Confirmar que la base y tienda originales permanecen intactas y que reiniciar no duplica registros.
- [ ] Si el origen cambió o la migración automática no encuentra la base antigua, importar el JSON exportado desde v0.2.0.
- [ ] Verificar que cada parte antiguo aparece como **NO EVALUADO**, conserva sus datos y no se convierte en evaluación de ruta.
- [ ] Exportar un JSON v0.5.13 y confirmar que incluye `records` y `legacyRecords`; reimportarlo sin duplicados.

## Historial y trazabilidad
- [ ] Un expediente nuevo guarda `engineVersion: 0.5.13`.
- [ ] Un expediente histórico sin versión muestra advertencia en historial y DOCX.
- [ ] Guardar, cerrar el navegador y volver a abrir conserva evaluaciones y archivo heredado (IndexedDB nativo).
- [ ] Exportar JSON, borrar solo una copia de prueba e importar recupera registros sin duplicar ni borrar los existentes.
- [ ] El DOCX nuevo muestra versión de motor, fuente, validez, sectores, accesos y estado.
- [ ] El DOCX histórico sin versión advierte que el motor original no puede identificarse.

## PWA y Android
- [ ] Publicar por HTTPS y comprobar registro/activación del Service Worker.
- [ ] Confirmar que `sm-golfo-v0513-cache` contiene el shell y los recursos necesarios.
- [ ] Confirmar que los cinco sectores A, B, C, D y F aparecen sin seleccionar y que el operador debe marcar los aplicables.
- [ ] Importar un JSON de prueba con un ID de acceso desconocido y verificar INCOMPLETO.
- [ ] Todo registro nuevo importado desde JSON debe mostrar advertencia de expediente importado no autenticado en historial y DOCX.
- [ ] Importar respaldos con elementos malformados dentro de las listas de sectores, accesos, hallazgos o datos pendientes; verificar que se rechazan sin alterar ni bloquear el historial.
- [ ] Importar metadatos de texto con caracteres HTML; verificar que se muestran como texto y no se ejecutan.
- [ ] Alterar el límite de un acceso conocido en un JSON de prueba y verificar que se aplica el límite canónico y se advierte la discrepancia.
- [ ] En modo Offline, una navegación recupera `index.html` desde caché.
- [ ] En modo Offline, un recurso estático ausente devuelve 503 y no HTML de la aplicación.
- [ ] Instalar desde Chrome Android y abrir desde el icono.
- [ ] Reiniciar el teléfono y abrir sin conexión.
- [ ] Verificar evaluación, generación DOCX, historial y respaldo sin red.
- [ ] Confirmar que un fallo de IndexedDB no impide intentar registrar el Service Worker, pero bloquea guardado/respaldo con mensaje visible.

## Seguridad operacional
- [ ] Verificar que el operador entiende que “SIN RESTRICCIÓN DETECTADA” no es autorización.
- [ ] Confirmar que los pronósticos son oficiales, vigentes y cubren todos los sectores/períodos de la travesía.
- [ ] Revisar por separado restricciones no meteorológicas del Libro de Calados y las instrucciones de la autoridad competente.
- [ ] Confirmar con la autoridad competente la referencia normativa aplicable antes del uso institucional.

**No marcar como aceptada hasta completar las pruebas externas y resolver cualquier discrepancia.**
