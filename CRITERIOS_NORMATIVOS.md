# Criterios normativos incorporados — SM-GOLFO-BATABANÓ v0.5.13

Documento de trazabilidad del subconjunto meteorológico automatizado. No constituye certificación jurídica de vigencia ni implementación exhaustiva de todas las restricciones del Libro de Calados.

## 1. DSIM Instrucción No. 05/2008 · Artículo 4

Fuente documental recuperada: Gaceta Oficial de la República de Cuba, 22 de mayo de 2008, páginas impresas 584–585. La nota histórica incluida en el nombre del PDF no se interpreta como determinación jurídica. Para este proyecto se aplica la confirmación expresa del usuario: DSIM 5/2008 es la referencia de trabajo; DSIM 1/2025 no se utiliza.

- **Especial:** aerodeslizadores y catamaranes, así como otros tipos de buques de AB inferior a 100 **o** eslora inferior a 24 m. Se prohíbe la navegación cuando el estado de la mar supera Douglas F3 (altura máxima indicada hasta 1,25 m) **o** el viento supera Beaufort F4 (intervalo citado 11–16 kn; activación operacional >16 kn).
- **General:** los restantes buques con AB ≥100 **y** eslora ≥24 m. Se prohíbe la navegación cuando el estado de la mar supera Douglas F4 (hasta 2,50 m) **o** el viento supera Beaufort F5 (intervalo citado 17–21 kn; activación operacional >21 kn).
- La clasificación dimensional utiliza OR para categoría especial (AB <100 **o** eslora <24 m). La categoría general requiere ambas dimensiones por encima o iguales al umbral y que el tipo no sea catamarán/aerodeslizador.
- Una excedencia en cualquier sector seleccionado activa PROHIBIDO. La igualdad no se considera excedencia. Los faltantes se conservan y se muestran.
- El tipo real del buque es obligatorio y se captura como texto libre, para no limitar la operación a una lista cerrada de tipos.

## 2. Libro de Calados 2026 · DSM 01-2026

Fuente: `LIBRO DE CALADOS 2026.pdf`, aprobado por Instrucción DSM 01-2026, versión de 11 de febrero de 2026. Se revisaron las secciones de Surgidero de Batabanó (pp. 109–111), Nueva Gerona (p. 112) y Cayo Largo del Sur (p. 117); el anexo de remolcadores comienza en la p. 118 del PDF (p. 119 en el índice impreso).

| Puerto / acceso u operación | Texto de referencia | Límite operacional codificado |
|---|---|---:|
| Batabanó — Pasa de la Manteca | p. 109: entradas y salidas con vientos no superiores a F4 | F4 ≤16 kn |
| Batabanó — Canal de Monterrey | p. 109: vientos no superiores a F4 | F4 ≤16 kn |
| Batabanó — Espigón Cometas, banda Sur | pp. 109–110: operaciones con vientos no superiores a F3 (13–18 km/h) | F3 ≤9.71 kn |
| Batabanó — Espigón Cometas, banda Norte | p. 110: operaciones con vientos no superiores a F3 (13–18 km/h) | F3 ≤9.71 kn |
| Batabanó — Muelle Manuel Porto Dapena, carga general | p. 110: maniobras prohibidas con viento superior a F3 | F3 ≤9.71 kn |
| Batabanó — Muelle Ro/Ro | p. 111: maniobras prohibidas con viento superior a F3 | F3 ≤9.71 kn |
| Nueva Gerona — Canal de entrada Siguanea | p. 112: entradas y salidas con vientos no superiores a F5 | F5 ≤21 kn |
| Nueva Gerona — Canal de entrada Río Las Casas | p. 112: entradas y salidas con vientos no superiores a F5 | F5 ≤21 kn |
| Cayo Largo del Sur — Fondeadero internacional | p. 117: fondeo y leva con vientos no superiores a F5 | F5 ≤21 kn |

### Equivalencias y redondeo F3

El Libro expresa F3 como 13–18 km/h. La conversión del máximo es 18 ÷ 1.852 = 9.719… kn. Para evitar redondear el umbral hacia arriba, el motor adopta **9.71 kn** (truncamiento/redondeo conservador hacia abajo a dos decimales). 9.71 kn se trata como igualdad/en límite y **9.72 kn es excedencia**. F4 ≤16 kn y F5 ≤21 kn se toman de los intervalos expresos en nudos del Art. 4 DSIM 5/2008.

Una excedencia local produce RESTRICCIÓN para el acceso/operación seleccionada; no implica automáticamente PROHIBIDO para toda la travesía. El acceso debe estar seleccionado y vinculado a un sector con dato de viento válido. El motor resuelve la regla por el identificador del catálogo de nueve accesos; no confía en el límite F ni en el nombre recibidos desde un respaldo. Un ID desconocido queda INCOMPLETO; si el límite recibido para un ID conocido no coincide, se aplica el límite canónico y se advierte la discrepancia.

### Anexo de remolcadores

El anexo (p. 118 del PDF; p. 119 en el índice impreso) expresa que los valores de tracción a punto fijo de su tabla se calcularon para viento no superior a F5 (20 kn). En este proyecto se registra solo como **hipótesis de cálculo de la tabla de remolcadores**. No se transforma en prohibición general de navegación ni se automatiza la suficiencia de remolcadores.

## 3. Sectorización

Se admiten exclusivamente los sectores meteorológicos **A, B, C, D y F**. No existe sector E. La selección es manual y los límites son áreas aproximadas de referencia, no polígonos geográficos exactos. No se realiza asignación automática por coordenadas. Ningún sector se marca por defecto: el operador debe seleccionar expresamente los sectores aplicables. Si un sector está duplicado, la evaluación queda INCOMPLETA, pero se examinan todos sus valores conocidos para no ocultar una excedencia.

## 4. Alcance y exclusiones

Se automatizan los umbrales meteorológicos del Art. 4 y las nueve reglas locales listadas. No se evalúan eslora máxima de accesos, calado, desplazamiento, horarios, velocidad, remolcadores, simultaneidad, atraques, condiciones de maniobra, estado de instalaciones ni otros requisitos no meteorológicos. La eslora se utiliza solo para la clasificación del Art. 4. La vigencia/vencimiento de certificados no es criterio de prohibición, restricción ni bloqueo.

La fuente del pronóstico y su emisión/período de validez son campos obligatorios, pero se almacenan como texto; la aplicación no autentica la fuente ni comprueba automáticamente la cobertura temporal del pronóstico.

## 5. Responsabilidad

La aplicación no descarga pronósticos oficiales ni emite órdenes administrativas. “SIN RESTRICCIÓN DETECTADA” no equivale a autorización de navegación. La decisión corresponde a la autoridad competente, con el pronóstico oficial vigente y la evaluación de todas las condiciones aplicables.

## 6. Integridad de expedientes importados

Los respaldos JSON no están firmados digitalmente. Al importar un registro nuevo, la aplicación lo conserva y marca como **importado no verificado** en el historial y en el DOCX. No se recalculan resultados históricos ni se presume autenticidad, integridad o correspondencia con la versión del motor declarada. Los registros importados deben cotejarse con el expediente original antes de usarse como evidencia. Los registros que ya estaban almacenados antes de v0.5.13 y no conservan marca de origen no pueden identificarse retroactivamente como importados.


## 7. Integridad de la evaluación de ruta (v0.5.12)

Para las tres opciones de travesía entre Nueva Gerona y Surgidero de Batabanó (completa o por sentido), el motor exige seleccionar la derrota recomendada del Art. 2 DSIM 5/2008. En ambas variantes exige Canal de entrada Siguanea, Canal de entrada Río Las Casas y Pasa de la Manteca. Solo para la Derrota Sudeste exige además Canal de Monterrey. La Derrota Noroeste utiliza Canal del Hacha; en el texto revisado del Libro de Calados 2026 no se identificó una regla meteorológica local específica para ese canal, por lo que se evalúa por los sectores conforme al Art. 4. Para la opción de operación en Cayo Largo exige el Fondeadero Internacional. Cada acceso obligatorio debe vincularse manualmente con un sector seleccionado y un viento válido.

Los muelles/instalaciones (Cometas Sur/Norte, Manuel Porto Dapena y Ro/Ro) siguen siendo selecciones adicionales según la operación concreta. Para rutas no predefinidas, el operador debe revisar el catálogo y confirmar que seleccionó todos los accesos aplicables, incluso cuando no aplique ninguno. Esta confirmación no sustituye el juicio del Capitán, Práctico ni autoridad competente y no comprueba automáticamente la derrota real.


## 8. Conservación del archivo meteorológico anterior (v0.5.13)

Los partes de v0.2.0 se copian, cuando están disponibles en el mismo origen, desde IndexedDB `sm-golfo-batabano` / `records` o desde `localStorage['sm-golfo-records']` hacia `legacyWeatherRecords`. La copia no elimina el origen y no produce una evaluación de ruta. Los respaldos JSON antiguos se aceptan y se conservan como archivo **NO EVALUADO**; los importados se marcan como no autenticados. El respaldo nuevo incluye `records` y `legacyRecords`.
