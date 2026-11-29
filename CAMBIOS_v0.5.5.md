# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.5

Fecha de auditoría: 24 de noviembre de 2026.

## Correcciones

1. Se alineó `package.json` con la versión real del paquete (0.5.5); el candidato anterior 0.5.4 conservaba erróneamente el metadato 0.5.3.
2. Se corrigió la validación de entrada para catamaranes y aerodeslizadores: si falta AB o eslora, ahora puede generarse una evaluación provisional, clasificada como ESPECIAL e INCOMPLETA. Se mantiene bloqueado el guardado hasta completar dimensiones. Para los demás tipos, AB y eslora siguen siendo obligatorios.
3. El reinicio del formulario ahora limpia el resultado anterior y deshabilita Guardar y Generar reporte DOCX, evitando acciones visualmente habilitadas sin una evaluación vigente.
4. Se precisó el nombre del puerto como Cayo Largo del Sur.
5. Se reforzó la prueba de cobertura del catálogo para comprobar exactamente las nueve reglas meteorológicas locales identificadas en el Libro de Calados 2026.
6. Se corrigió el harness de interfaz: el segundo caso de prueba debe desmarcar todos los sectores antes de seleccionar C, y ahora espera el cambio real del historial en lugar de usar una pausa fija.
7. Se incrementó la caché del Service Worker a `sm-golfo-v055-cache`.

## Alcance normativo

Se mantiene DSIM Instrucción 5/2008, Art. 4, conforme a la confirmación expresa del usuario. No se usa DSIM 1/2025. Los sectores admitidos siguen siendo A, B, C, D y F. Se incluyen los nueve límites meteorológicos locales del Libro de Calados 2026 identificados en Batabanó, Nueva Gerona y Cayo Largo del Sur. Los vencimientos de certificados no se utilizan como criterio de navegación.

## No incorporado

No se añadieron restricciones no meteorológicas del Libro (horarios, eslora, calado, desplazamiento, velocidad, remolcadores, simultaneidad, estado de instalaciones u otras condiciones de atraque). Tampoco se añadió descarga automática de pronósticos ni georreferenciación de sectores.

8. Se documentó la hipótesis F5 (20 kn) del anexo de remolcadores como base de cálculo de tracción a punto fijo, sin convertirla en una prohibición general ni añadir un cálculo de capacidad de remolque.
9. Se ajustó el pie de la interfaz para indicar que la prueba de funcionamiento sin conexión está pendiente, evitando presentar como verificado un comportamiento que requiere un entorno HTTPS/dispositivo real.

10. Se ajustó la clasificación conforme a la regla OR del Art. 4: si un solo dato dimensional conocido (AB < 100 o eslora < 24 m) ya determina categoría ESPECIAL, puede evaluarse provisionalmente aunque falte la otra dimensión; la evaluación conserva INCOMPLETO y no se guarda. Si los datos disponibles no determinan categoría, la validación exige completar ambos.
