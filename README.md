# SM-GOLFO-BATABANÓ · versión candidata v0.5.13

Aplicación web progresiva para apoyar la evaluación meteorológica de la seguridad de la navegación en el Golfo de Batabanó. Esta versión incorpora correcciones de reglas locales, validación de datos de entrada, trazabilidad del motor y manejo offline del Service Worker. **Sigue siendo candidata técnica**: no se declara aceptada ni probada en un teléfono Android real.

## Componentes
- `index.html`, `styles.css`, `app.js`: interfaz en español, formulario, evaluación, historial y respaldo.
- `engine.js`: motor meteorológico; versión identificada como **0.5.13**.
- `docx.js`: generación local de informes DOCX.
- `legacy.js`: recuperación y normalización del archivo meteorológico de la versión 0.2.0, sin recalcular sus datos.
- `sw.js`: caché PWA versionada `sm-golfo-v0513-cache`, que incluye `legacy.js`; fallback HTML solo para navegación y respuesta HTTP 503 cuando falta un recurso estático sin conexión.
- `manifest.webmanifest`, `icons/`: metadatos e iconos de instalación.
- `tests/`: cinco suites Node (motor, DOCX, migración heredada, interfaz estática y Service Worker simulado) más harness de UI.

## Probar en computadora
1. Descomprima el paquete.
2. Entre en `SM-GOLFO-BATABANO-v0.5.13`.
3. Ejecute `python3 -m http.server 8080`.
4. Abra `http://localhost:8080` en un navegador compatible.
5. Para verificar el Service Worker en un entorno real, publique en HTTPS, cargue todos los recursos, confirme el registro y pruebe una recarga sin conexión. Esa prueba real no se ha completado en este entorno.

## Instalar en Android
1. Publique la carpeta en un servidor HTTPS.
2. Abra la dirección en Chrome Android con conexión y permita que cargue completamente.
3. Use el menú del navegador para instalar la aplicación o añadirla a la pantalla principal.
4. Pruebe reinicio, historial, exportación/importación y apertura en modo avión.

**La instalación y el funcionamiento Android/offline real siguen pendientes de prueba en un dispositivo.** Consulte `CHECKLIST_PRUEBA_ANDROID.md`.

## Uso
1. Seleccione la ruta/operación. Para la travesía principal, seleccione además la derrota **Sudeste (Canal de Monterrey)** o **Noroeste (Canal del Hacha)**, según la derrota prevista. “Travesía completa — Nueva Gerona ↔ Surgidero de Batabanó” conserva la evaluación en ambos sentidos; la variante se elige para cada evaluación. Si la ida y el regreso utilizan derrotas distintas, haga una evaluación por cada variante.
2. Indique fecha y hora local de evaluación, identificación y **tipo real de buque**. El tipo es un campo libre obligatorio; la lista de sugerencias no limita los tipos admitidos.
3. Introduzca AB y eslora. No se excluye ningún tipo de buque por dimensiones: AB < 100 **o** eslora < 24 m activa la categoría especial; catamaranes y aerodeslizadores son especiales por tipo. Si un dato conocido determina la categoría pero falta la otra dimensión, el resultado queda INCOMPLETO y no puede guardarse.
Los datos del buque se conservan como parte de cada expediente histórico para trazabilidad, pero no se crea un registro permanente de buques ni perfiles reutilizables.
4. Indique obligatoriamente fuente del pronóstico y emisión/período de validez. Se conservan como texto: la aplicación no autentica la fuente ni comprueba la cobertura temporal.
5. Seleccione manualmente los sectores aplicables a la derrota: **A, B, C, D y F**. Ninguno aparece preseleccionado. No existe sector E. La sectorización es aproximada; no hay asignación automática por coordenadas.
6. Introduzca viento en nudos y altura de ola en metros para cada sector seleccionado.
7. Para las rutas entre Nueva Gerona y Batabanó, la aplicación exige Canal Siguanea, Canal Río Las Casas y Pasa de la Manteca. Si se elige la Derrota Sudeste, también exige Canal de Monterrey; si se elige la Derrota Noroeste, no aplica la regla local de Canal de Monterrey; para Canal del Hacha no se identificó un límite meteorológico local específico en el texto revisado del Libro, por lo que no se inventa uno y se aplica el Art. 4 por sectores. Para Cayo Largo exige el Fondeadero Internacional. Vincule cada acceso con el sector cuyo viento corresponda.
8. Revise el catálogo completo y marque la confirmación de que seleccionó todos los accesos/operaciones locales aplicables. Para “Otra ruta”, no hay accesos preseleccionados: seleccione los aplicables o confirme que ninguno corresponde. Puede añadir muelles/instalaciones adicionales a los accesos obligatorios. El motor identifica cada regla por el ID inmutable de su catálogo; no acepta límites aportados o alterados por un respaldo JSON.
9. Pulse **Evaluar condiciones**. Cualquier modificación posterior invalida el resultado anterior.
10. Guarde una evaluación completa en el historial o genere el DOCX. Las evaluaciones incompletas no se guardan, pero pueden documentarse en un DOCX.

## Criterios codificados

### DSIM Instrucción 5/2008 · Artículo 4
Se utiliza como referencia de trabajo conforme a la confirmación expresa del usuario. No se usa DSIM 1/2025 y no se interpreta la nota del nombre del PDF recuperado como determinación jurídica.

- **Categoría especial:** aerodeslizadores y catamaranes, así como otros tipos de buques con AB < 100 **o** eslora < 24 m. Prohibición si viento > F4 (máximo operacional 16 kn) **o** oleaje > Douglas F3 (1,25 m).
- **Categoría general:** restantes buques con AB ≥ 100 **y** eslora ≥ 24 m. Prohibición si viento > F5 (máximo operacional 21 kn) **o** oleaje > Douglas F4 (2,50 m).
- Una excedencia en cualquier sector seleccionado produce **PROHIBIDO**. La igualdad no es excedencia. Cada variable válida se evalúa aunque la otra falte, para no ocultar una condición ya excedida.

### Libro de Calados 2026 · DSM 01-2026
Fuente cotejada: versión de **11 de febrero de 2026**, páginas impresas 109–117. Se codifican nueve reglas meteorológicas locales:

| Puerto / acceso u operación | Límite de viento |
|---|---:|
| Batabanó — Pasa de la Manteca | F4 ≤16 kn |
| Batabanó — Canal de Monterrey | F4 ≤16 kn |
| Batabanó — Espigón Cometas, banda Sur | F3 ≤9.71 kn |
| Batabanó — Espigón Cometas, banda Norte | F3 ≤9.71 kn |
| Batabanó — Muelle Manuel Porto Dapena (carga general) | F3 ≤9.71 kn |
| Batabanó — Muelle Ro/Ro | F3 ≤9.71 kn |
| Nueva Gerona — Canal de entrada Siguanea | F5 ≤21 kn |
| Nueva Gerona — Canal de entrada Río Las Casas | F5 ≤21 kn |
| Cayo Largo del Sur — Fondeadero internacional | F5 ≤21 kn |

Para F3, el Libro expresa 13–18 km/h. La conversión de 18 km/h a nudos es 9.719… kn; el motor adopta **9.71 kn por redondeo hacia abajo**, como criterio conservador. Por tanto, 9.71 kn está en límite y **9.72 kn excede**. F4 y F5 se conservan en 16 y 21 kn según los intervalos en nudos del Art. 4 DSIM.

El anexo de remolcadores (p. 118 del PDF; p. 119 en el índice impreso) indica F5 (20 kn) como hipótesis para el cálculo de tracción a punto fijo. Se documenta solo como hipótesis de cálculo: no se codifica como prohibición general ni se calcula la suficiencia de remolcadores.

La aplicación no evalúa límites no meteorológicos del Libro (eslora máxima de acceso, calado, desplazamiento, horarios, velocidad, simultaneidad, remolcadores, maniobras, estado de instalaciones u otros). **La eslora se utiliza solo para la clasificación DSIM del Art. 4.** La vigencia/vencimiento de certificados no se utiliza como criterio de prohibición, restricción o bloqueo.

## Estados
- **PROHIBIDO:** excedencia del Art. 4 en uno o más sectores.
- **INCOMPLETO:** falta un dato obligatorio, un sector válido o una regla/vinculación local aplicable. Si también hay una excedencia del Art. 4, prevalece PROHIBIDO y se mantienen los faltantes.
- **RESTRICCIÓN:** excedencia de una regla local seleccionada, sin excedencia del Art. 4.
- **PRECAUCIÓN:** uno o más parámetros están exactamente en el límite.
- **SIN RESTRICCIÓN DETECTADA:** no se identifican excedencias con los datos introducidos; no equivale a autorización para navegar.

## Historial, motor y respaldo
- **Compatibilidad de historial v0.2.0:** la base actual `SM_GOLFO_BATABANO_VNEXT` conserva la tienda `evaluations` y ahora sube de versión IndexedDB 1 a 2 para añadir una tienda separada `legacyWeatherRecords`. No se borra ni se reemplaza el historial de evaluaciones existente.
- En el mismo origen HTTPS, el primer arranque intenta leer la antigua base `sm-golfo-batabano`, tienda `records`, y el respaldo localStorage `sm-golfo-records`. Copia los partes a la nueva tienda de archivo; deja intactos los datos originales y evita duplicados por identificador.
- Los partes v0.2.0 aparecen como **NO EVALUADO**. Se conservan fuente, fecha, sector, viento, estado de la mar y observaciones. No se inventa una ruta, no se recalculan los valores y no se convierten en una evaluación meteorológica nueva.
- El respaldo JSON `formatVersion: 2` contiene `records` (evaluaciones) y `legacyRecords` (archivo v0.2.0). También se acepta el formato antiguo v0.2.0 con una lista `records`; los partes se incorporan al archivo y se marcan como importados no autenticados. Si se instala bajo otro origen, la base IndexedDB anterior no es accesible: importe el JSON antiguo guardado por el usuario.
- Cada expediente nuevo registra `engineVersion: 0.5.13` en el registro, la entrada y el resultado.
- Las reglas locales se resuelven por el ID de los nueve accesos del catálogo. Los identificadores desconocidos quedan INCOMPLETOS; si un respaldo altera el límite de un acceso conocido, se aplica el límite canónico y se advierte la discrepancia.
- Sectores o accesos duplicados dejan la evaluación INCOMPLETA, pero se comprueban todos los valores meteorológicos conocidos para no ocultar una excedencia.
- Los expedientes históricos importados sin versión se conservan sin recalcular. El historial y el DOCX muestran una advertencia de versión no registrada.
- Todo expediente nuevo incorporado desde JSON se marca como importado no verificado. La aplicación no dispone de firma digital ni puede autenticar la autoría o integridad del respaldo; coteje el original antes de usarlo como evidencia. Los expedientes importados en versiones anteriores y ya presentes en IndexedDB pueden carecer de esta marca y no son identificables retroactivamente.
- IndexedDB local conserva el nombre de base y almacén heredados (`SM_GOLFO_BATABANO_VNEXT`, `evaluations`) para facilitar continuidad del historial.
- Exportar crea un respaldo JSON de evaluaciones y partes heredados. Importar combina por ID, omite duplicados y rechaza estructuras inválidas, incluidos elementos malformados dentro de las listas de sectores, accesos y hallazgos; no borra los registros existentes. Todo registro incorporado desde JSON queda marcado como **importado no verificado** en el historial y en su DOCX, porque el respaldo no está firmado y la aplicación no puede autenticar su autoría ni integridad. Los registros que ya estaban en el historial antes de v0.5.11 no pueden identificarse retroactivamente como importados si no conservan una marca de origen.
- Si IndexedDB no está disponible, se puede evaluar y generar DOCX, pero no guardar ni respaldar.

## Pruebas automatizadas
```bash
npm test
python3 tests/test_ui_harness.py
```
`npm test` ejecuta cinco suites Node: motor, DOCX, UI estática y Service Worker simulado. Para el harness UI, instale Playwright y Chromium (`python3 -m pip install playwright` y `python3 -m playwright install chromium`). El harness usa `about:blank` e IndexedDB simulado; no equivale a una prueba E2E real de navegador/origen.

## Limitaciones
- No descarga pronósticos ni valida su autenticidad, vigencia real o cobertura temporal.
- La selección de sectores y la vinculación de accesos con sectores son manuales; los accesos obligatorios de la ruta y variante elegidas se seleccionan automáticamente.
- El motor automatiza únicamente viento y altura de ola para el Art. 4 y las nueve reglas locales seleccionadas.
- No se ha probado IndexedDB nativo persistente, Service Worker real, publicación HTTPS, modo avión ni instalación/operación Android.
- No se certifica jurídicamente la vigencia actual de DSIM 5/2008; se sigue la confirmación del usuario y no se aplica DSIM 1/2025.
