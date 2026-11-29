# Cambios técnicos — SM-GOLFO-BATABANÓ v0.5.9

## Correcciones de seguridad lógica

1. **Catálogo local como fuente única de umbrales.** Las nueve reglas meteorológicas se resuelven por `id` contra un catálogo inmutable. El motor ya no confía en `limitF`, nombre, puerto u otros metadatos aportados por un JSON. Un ID desconocido queda `INCOMPLETO`. Si un ID conocido trae un límite diferente, se usa el límite canónico y se añade una advertencia de discrepancia.
2. **Sectores duplicados.** Un sector duplicado mantiene el resultado `INCOMPLETO`, pero sus valores se siguen evaluando. Una excedencia conocida en una entrada duplicada ya no queda oculta por la detección del duplicado.
3. **Vinculación local ante duplicados.** Si un sector aparece más de una vez, la regla local usa el mayor viento válido conocido entre sus entradas. Esto evita que una primera entrada segura o vacía oculte otra lectura excedida; el expediente permanece `INCOMPLETO` por duplicidad.
4. **Accesos duplicados.** Se advierte la repetición del mismo acceso y la evaluación queda `INCOMPLETO`.
5. **Selección explícita de sectores.** A, B, C, D y F aparecen inicialmente desmarcados. El usuario debe seleccionar los sectores aplicables; el reinicio conserva ese comportamiento.

## Reglas y alcance conservados

- DSIM 5/2008, Art. 4, como referencia de trabajo confirmada por el usuario; no se utiliza DSIM 1/2025.
- Certificados vencidos no intervienen en la decisión meteorológica.
- Libro de Calados 2026, DSM 01-2026, versión 11/02/2026: nueve reglas meteorológicas locales.
- F3 local: 9.71 kn en límite; 9.72 kn excede.
- F5 (20 kn) del anexo de remolcadores: solo hipótesis de cálculo, no prohibición general.
- Se mantienen todos los tipos de buques, el tipo real obligatorio y el registro de versión del motor.

## Versión

- Motor: `0.5.9`.
- Caché PWA: `sm-golfo-v059-cache`.
- No se agregan funciones de pronóstico automático ni nuevos parámetros operacionales.
