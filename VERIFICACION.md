# Verificación técnica — SM-GOLFO-BATABANÓ v0.5.12-candidato

**Fecha:** 28 de noviembre de 2026.
**Estado:** candidata técnica; pendiente de aceptación en origen HTTPS y Android físico.

## Cambio auditado

Se corrigió un defecto de integridad de la evaluación de ruta: en v0.5.11 la opción inicial “Travesía completa” podía producir “SIN RESTRICCIÓN DETECTADA” sin que se hubieran evaluado los accesos locales de la ruta. También se detectó que las dos derrotas recomendadas de DSIM Art. 2 no podían tratarse como si ambas pasaran por Canal de Monterrey. La v0.5.12 incorpora obligaciones en el motor y en la interfaz para las rutas conocidas, exige vincular cada acceso con un sector y requiere confirmación explícita de revisión del catálogo.

## Accesos exigidos

- Travesía completa y ambos sentidos Nueva Gerona–Surgidero de Batabanó: se exige elegir Derrota Sudeste o Noroeste. Ambas requieren Canal Siguanea, Canal Río Las Casas y Pasa de la Manteca; solo Sudeste requiere Canal de Monterrey. Noroeste usa Canal del Hacha; no se identificó en el texto revisado del Libro una regla meteorológica local específica y no se inventa un límite.
- Operación Cayo Largo: Fondeadero Internacional.
- Otra ruta: revisión expresa del catálogo y selección de todos los accesos aplicables, incluso si no corresponde ninguno.

Las instalaciones/atraques (Cometas, Manuel Porto Dapena y Ro/Ro) continúan siendo selecciones adicionales según la operación. La vinculación a sectores sigue siendo manual; no se inventan límites geográficos exactos.

## Criterios normativos conservados

- DSIM 5/2008, Art. 4, conforme a la referencia de trabajo confirmada por el usuario; no se usa DSIM 1/2025.
- Especial: catamaranes/aerodeslizadores y buques con AB <100 o eslora <24 m; prohibición si viento >16 kn o oleaje >1.25 m.
- General: restantes buques con AB ≥100 y eslora ≥24 m; prohibición si viento >21 kn o oleaje >2.50 m.
- Libro de Calados 2026, DSM 01-2026: nueve reglas meteorológicas locales. F3 conservador 9.71 kn (9.72 excede), F4 16 kn y F5 21 kn.
- Sectores A/B/C/D/F. Certificados vencidos fuera de la lógica meteorológica. F5 (20 kn) del anexo de remolcadores es hipótesis de cálculo, no prohibición general.

## Conservación de datos

Se mantiene `SM_GOLFO_BATABANO_VNEXT`, versión IndexedDB 1 y almacén `evaluations`; no se migra ni borra el historial local. Los registros importados desde JSON se marcan como no verificados.

## Pruebas ejecutadas sobre extracción limpia v0.5.12

- **`npm test`: PASS**, cuatro suites Node (motor, DOCX, UI estática y Service Worker simulado). Incluye 13 casos de frontera, nueve accesos en igualdad/excedencia, variantes Sudeste/Noroeste, accesos obligatorios, operación Cayo Largo, rutas desconocidas, revisión no confirmada, catálogo inmutable, límites manipulados y datos incompletos.
- **Harness UI Chromium: PASS** en `about:blank` con IndexedDB en memoria simulado. Probó selección de variante, accesos automáticos por ruta, vínculo manual a sectores, bloqueo de guardado sin confirmar revisión, cambio de ruta, conservación de selecciones manuales adicionales, evaluación, DOCX, historial simulado, respaldo JSON, importación, advertencias de origen no autenticado y expedientes históricos v0.4. No equivale a E2E sobre un origen real ni prueba persistencia nativa.
- **`node --check`: 8/8 archivos JS/MJS — PASS**; `python3 -m py_compile tests/test_ui_harness.py` — PASS.
- **HTML:** 38 IDs únicos. Manifest JSON válido; iconos PNG válidos de 192×192 y 512×512.
- **HTTP local:** 10/10 recursos principales respondieron 200 con contenido no vacío.
- **DOCX independiente:** un informe de prueba abrió con `python-docx`: 21 párrafos y 2 tablas; versión 0.5.12 y confirmación de revisión de accesos presentes.
- **Historial v0.4:** comparación directa del código confirma la misma base `SM_GOLFO_BATABANO_VNEXT`, versión IndexedDB 1, almacén `evaluations` y clave `id`. Esto verifica compatibilidad de esquema, no persistencia nativa en Android.
- **ZIP:** integridad comprobada con `unzip -t`; SHA-256 publicado por separado.

## Pendiente

No se han validado IndexedDB nativo persistente, Service Worker real, HTTPS publicado, modo avión ni instalación/operación en Android físico. Chromium de este entorno tiene una política administrada `URLBlocklist: ["*"]`, que impide la navegación a orígenes locales o externos; por ello el harness de UI sigue limitado a `about:blank` e IndexedDB simulado.
