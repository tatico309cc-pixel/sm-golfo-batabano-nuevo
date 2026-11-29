import assert from 'node:assert/strict';
import {evaluate,classifyVessel,testBoundaryCases,SECTORS,ACCESS_CATALOG,BEAUFORT_MAX_KNOTS,ENGINE_VERSION,ROUTES,ROUTE_VARIANTS,ROUTE_COMMON_ACCESS_IDS,ROUTE_ACCESS_REQUIREMENTS,makeRecord} from '../engine.js';
const run = input => evaluate({route:ROUTES.OTHER,routeVariant:'NA',accessReviewConfirmed:true,forecastSource:'Fuente de prueba',forecastValidity:'Validez de prueba',...input});
assert.equal(ENGINE_VERSION,'0.5.12');
assert.deepEqual(SECTORS,['A','B','C','D','F']);
assert.equal(ACCESS_CATALOG.length,9);
assert.ok(Object.isFrozen(ACCESS_CATALOG) && ACCESS_CATALOG.every(Object.isFrozen), 'el catálogo de reglas locales debe ser inmutable');
assert.deepEqual(BEAUFORT_MAX_KNOTS,{3:9.71,4:16,5:21});
assert.ok(ACCESS_CATALOG.every(a=>[3,4,5].includes(a.limitF)));
const expectedLocalRules = new Map([
  ['bat_manteca',4],['bat_monterrey',4],['bat_cometas_s',3],['bat_cometas_n',3],
  ['bat_mpd',3],['bat_roro',3],['ng_siguanea',5],['ng_lascasas',5],['cl_anchorage',5]
]);
assert.deepEqual(new Map(ACCESS_CATALOG.map(a=>[a.id,a.limitF])), expectedLocalRules,
  'el catálogo debe cubrir exactamente las nueve reglas meteorológicas verificadas en el Libro de Calados 2026');
assert.ok(ACCESS_CATALOG.some(a=>a.id==='cl_anchorage'&&a.port==='Cayo Largo del Sur'));
assert.ok(ACCESS_CATALOG.some(a=>a.id==='ng_siguanea'&&a.limitF===5));
const expectedCommonAccesses=['ng_siguanea','ng_lascasas','bat_manteca'];
assert.deepEqual(ROUTE_COMMON_ACCESS_IDS,expectedCommonAccesses);
assert.equal(ROUTE_VARIANTS.SE,'Derrota Sudeste (Canal de Monterrey)');
assert.equal(ROUTE_VARIANTS.NW,'Derrota Noroeste (Canal del Hacha)');
for(const route of [ROUTES.COMPLETE,ROUTES.NG_TO_BAT,ROUTES.BAT_TO_NG]) {
  assert.deepEqual(ROUTE_ACCESS_REQUIREMENTS[route].variants.SE,[...expectedCommonAccesses,'bat_monterrey'],`${route}: Sudeste incluye Canal de Monterrey`);
  assert.deepEqual(ROUTE_ACCESS_REQUIREMENTS[route].variants.NW,expectedCommonAccesses,`${route}: Noroeste no debe exigir Canal de Monterrey`);
  const common=expectedCommonAccesses.map(id=>({...ACCESS_CATALOG.find(a=>a.id===id),sector:'C'}));
  const missingVariant=run({route,routeVariant:'',accessReviewConfirmed:true,vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:common});
  assert.equal(missingVariant.status,'INCOMPLETO','la travesía exige seleccionar la derrota Sudeste o Noroeste');
  for(const variant of ['SE','NW']) {
    const required=ROUTE_ACCESS_REQUIREMENTS[route].variants[variant];
    const accesses=required.map(id=>({...ACCESS_CATALOG.find(a=>a.id===id),sector:'C'}));
    const complete=run({route,routeVariant:variant,accessReviewConfirmed:true,vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses});
    assert.equal(complete.status,'SIN RESTRICCIÓN DETECTADA',`${route} ${variant}: debe completar los accesos exigidos`);
    assert.deepEqual(complete.requiredAccessIds,required);
  }
}
assert.deepEqual(ROUTE_ACCESS_REQUIREMENTS[ROUTES.CAYO_LARGO].NA,['cl_anchorage']);
const cayo=run({route:ROUTES.CAYO_LARGO,routeVariant:'NA',accessReviewConfirmed:true,vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'F',windKnots:8,wavesM:0.5}],accesses:[{...ACCESS_CATALOG.find(a=>a.id==='cl_anchorage'),sector:'F'}]});
assert.equal(cayo.status,'SIN RESTRICCIÓN DETECTADA');
assert.equal(run({route:ROUTES.OTHER,routeVariant:'NA',accessReviewConfirmed:false,vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:[]}).status,'INCOMPLETO','la revisión explícita del catálogo es obligatoria');
assert.equal(run({route:'Ruta inventada',routeVariant:'NA',accessReviewConfirmed:true,vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:[]}).status,'INCOMPLETO','no se aceptan rutas fuera del catálogo');
// Cada uno de los nueve accesos debe evaluarse en igualdad y en excedencia.
for (const access of ACCESS_CATALOG) {
  const max = BEAUFORT_MAX_KNOTS[access.limitF];
  const baseInput = {vessel:{type:'Buque de carga',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:max,wavesM:1}],accesses:[{...access,sector:'C'}]};
  const atLimit = run(baseInput);
  assert.equal(atLimit.accessResults[0].status,'EN LÍMITE',`${access.id}: igualdad en límite`);
  const exceeded = run({...baseInput,sectors:[{sector:'C',windKnots:Number((max+0.01).toFixed(2)),wavesM:1}]});
  assert.equal(exceeded.accessResults[0].status,'RESTRICCIÓN',`${access.id}: excedencia local`);
  assert.ok(['RESTRICCIÓN','PROHIBIDO'].includes(exceeded.status),`${access.id}: la excedencia no debe dar resultado favorable`);
}
const cases=testBoundaryCases();
for(const c of cases)assert.equal(c.pass,true,`${c.name}: esperado ${c.expect}, obtenido ${c.got}`);
assert.equal(classifyVessel({ab:99.99,lengthM:30,type:'Monocasco'}).category,'ESPECIAL');
assert.equal(classifyVessel({ab:100,lengthM:23.99,type:'Monocasco'}).category,'ESPECIAL');
assert.equal(classifyVessel({ab:100,lengthM:24,type:'Monocasco'}).category,'GENERAL');
assert.equal(classifyVessel({ab:80,lengthM:null,type:'Pasaje'}).category,'ESPECIAL','AB < 100 determina Especial aunque falte eslora');
assert.equal(classifyVessel({ab:80,lengthM:null,type:'Pasaje'}).dimensionsIncomplete,true);
assert.equal(classifyVessel({ab:null,lengthM:20,type:'Pasaje'}).category,'ESPECIAL','eslora < 24 determina Especial aunque falte AB');
assert.equal(classifyVessel({ab:100,lengthM:null,type:'Pasaje'}).category,null,'AB ≥ 100 sin eslora no permite concluir categoría General');
const partialKnownSpecial=run({vessel:{ab:80,lengthM:null,type:'Pasaje'},sectors:[{sector:'C',windKnots:17,wavesM:1}],accesses:[]});
assert.equal(partialKnownSpecial.classification.category,'ESPECIAL');
assert.equal(partialKnownSpecial.status,'PROHIBIDO','una dimensión conocida que determina Especial permite aplicar su umbral aunque la otra falte');
assert.ok(partialKnownSpecial.incomplete.length>0,'debe conservar la dimensión faltante');
assert.equal(classifyVessel({ab:200,lengthM:40,type:'Catamarán'}).category,'ESPECIAL');
assert.equal(classifyVessel({ab:200,lengthM:40,type:'Aerodeslizador'}).category,'ESPECIAL');
assert.equal(classifyVessel({ab:100,lengthM:24,type:'Buque de apoyo'}).category,'GENERAL','un tipo libre no incluido en sugerencias se clasifica por sus dimensiones');
assert.equal(classifyVessel({ab:null,lengthM:null,type:'Catamarán'}).category,'ESPECIAL','el tipo catamarán determina clase especial aunque falten dimensiones');
const specialMissingDimensions=run({vessel:{ab:null,lengthM:null,type:'Catamarán'},sectors:[{sector:'C',windKnots:16,wavesM:1.25}],accesses:[]});
assert.equal(specialMissingDimensions.classification.category,'ESPECIAL');
assert.equal(specialMissingDimensions.status,'INCOMPLETO','el tipo especial se clasifica pero dimensiones faltantes mantienen incompleta la evaluación');
assert.equal(classifyVessel({ab:null,lengthM:24,type:'Monocasco'}).category,null,'AB ausente no debe clasificarse como cero');
assert.equal(run({vessel:{ab:'   ',lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:[]}).status,'INCOMPLETO','una cadena vacía de espacios no debe convertirse en cero');
assert.equal(run({vessel:{ab:true,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:[]}).status,'INCOMPLETO','booleanos no deben aceptarse como datos numéricos');
assert.equal(run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:[11],wavesM:0.5}],accesses:[]}).status,'INCOMPLETO','listas no deben convertirse implícitamente en valores numéricos');
assert.equal(run({vessel:{ab:'100',lengthM:'24',type:'Monocasco'},sectors:[{sector:'C',windKnots:'21',wavesM:'2.5'}],accesses:[]}).status,'PRECAUCIÓN','cadenas numéricas explícitas se aceptan al importar, con igualdad en límite');
function evalAt(wind, accessF, sector='C'){const id=accessF===3?'bat_cometas_s':accessF===4?'bat_manteca':accessF===5?'ng_siguanea':null;return run({vessel:{name:'Prueba',type:'Monocasco',ab:100,lengthM:24},sectors:[{sector,windKnots:wind,wavesM:1}],accesses:id?[{id,sector}]:[]});}
assert.equal(evalAt(9.70,3).status,'SIN RESTRICCIÓN DETECTADA','F3 debe admitir valores inferiores al umbral conservador de 9.71 kn');
assert.equal(evalAt(9.71,3).status,'PRECAUCIÓN','9.71 kn es el máximo conservador redondeado hacia abajo');
assert.equal(evalAt(9.72,3).status,'RESTRICCIÓN','9.72 kn supera el máximo conservador F3');
assert.equal(evalAt(10,3).status,'RESTRICCIÓN');
assert.equal(evalAt(11,3).status,'RESTRICCIÓN');
assert.equal(evalAt(16,4).status,'PRECAUCIÓN');
assert.equal(evalAt(17,4).status,'RESTRICCIÓN');
assert.equal(evalAt(21,5).status,'PRECAUCIÓN');
assert.equal(evalAt(22,5).status,'PROHIBIDO');
// Límites locales: el acceso debe restringir, sin convertir por sí solo la ruta en prohibida.
assert.equal(evalAt(16,4).status,'PRECAUCIÓN');
assert.equal(evalAt(17,4).status,'RESTRICCIÓN');
assert.equal(evalAt(20,5).status,'SIN RESTRICCIÓN DETECTADA');
assert.equal(evalAt(21,5).status,'PRECAUCIÓN');
assert.equal(run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:null,wavesM:null}],accesses:[]}).status,'INCOMPLETO');
assert.equal(run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:10,wavesM:1}],accesses:[{name:'X',limitF:3,sector:'F'}]}).status,'INCOMPLETO');
assert.equal(run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:22,wavesM:1},{sector:'A',windKnots:null,wavesM:null}],accesses:[]}).status,'PROHIBIDO','Prohibición prevalece sobre datos incompletos');
assert.ok(run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:22,wavesM:1},{sector:'A',windKnots:null,wavesM:null}],accesses:[]}).incomplete.length>0,'debe conservar faltantes aunque el estado sea prohibido');
assert.equal(run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:-1,wavesM:1}],accesses:[]}).status,'INCOMPLETO','valores meteorológicos negativos no son válidos');
const routeResult=run({route:'Nueva Gerona → Batabanó',vessel:{name:'Ruta',ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:10,wavesM:1},{sector:'D',windKnots:22,wavesM:1}],accesses:[]});
assert.equal(routeResult.status,'PROHIBIDO','la ruta debe quedar prohibida si un sector seleccionado excede Art. 4');
assert.equal(routeResult.sectorResults.length,2,'la evaluación debe conservar los sectores seleccionados');
assert.equal(run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[],accesses:[]}).status,'INCOMPLETO','no puede evaluarse una ruta sin sectores');

const invalidSector=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'E',windKnots:8,wavesM:0.5}],accesses:[]});
assert.equal(invalidSector.status,'INCOMPLETO','sector E no reconocido debe bloquear conclusión');
assert.equal(invalidSector.sectorResults[0].status,'SECTOR INVÁLIDO');
assert.ok(invalidSector.incomplete[0].includes('A, B, C, D y F'));
const duplicateSector=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:0.5},{sector:'C',windKnots:8,wavesM:0.5}],accesses:[]});
assert.equal(duplicateSector.status,'INCOMPLETO');
assert.equal(duplicateSector.sectorResults[1].status,'DUPLICADO');
const unsupportedLocal=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:[{id:'not_catalogued',name:'Regla no codificada',limitF:6,sector:'C'}]});
assert.equal(unsupportedLocal.status,'INCOMPLETO','no se debe tratar un umbral local desconocido como sin restricción');
assert.equal(unsupportedLocal.accessResults[0].status,'INCOMPLETO');
const missingLink=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:[{id:'bat_manteca',sector:'F'}]});
assert.equal(missingLink.status,'INCOMPLETO','un acceso sin sector vinculado no puede dar una conclusión favorable');
const malformedAccesses=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:{name:'no es una lista'}});
assert.equal(malformedAccesses.status,'INCOMPLETO');
const invalidClass=run({vessel:{ab:null,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:0.5}],accesses:[]});
assert.equal(invalidClass.sectorResults[0].status,'NO EVALUABLE','datos completos de meteo sin clasificación no deben mostrar OK');
assert.equal(invalidClass.windLimitKnots,null,'sin categoría no debe mostrar umbrales de otra clase');
assert.equal(invalidClass.waveLimitM,null);
assert.equal(invalidClass.status,'INCOMPLETO');

const missingWindKnownWave=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:null,wavesM:2.51}],accesses:[]});
assert.equal(missingWindKnownWave.status,'PROHIBIDO','oleaje conocido excedido no debe ocultarse por viento faltante');
assert.equal(missingWindKnownWave.sectorResults[0].status,'PROHIBIDO');
assert.ok(missingWindKnownWave.incomplete.length>0,'debe conservar el dato de viento faltante');
const missingWaveKnownWind=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:22,wavesM:null}],accesses:[]});
assert.equal(missingWaveKnownWind.status,'PROHIBIDO','viento conocido excedido no debe ocultarse por oleaje faltante');
assert.ok(missingWaveKnownWind.incomplete.length>0,'debe conservar el dato de oleaje faltante');



const missingForecastSource=run({forecastSource:'',vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:10,wavesM:1}],accesses:[]});
assert.equal(missingForecastSource.status,'INCOMPLETO','la fuente del pronóstico es obligatoria');
assert.ok(missingForecastSource.incomplete.some(x=>x.includes('fuente del pronóstico')));
const missingForecastValidity=run({forecastValidity:'',vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:10,wavesM:1}],accesses:[]});
assert.equal(missingForecastValidity.status,'INCOMPLETO','la vigencia del pronóstico es obligatoria');
const invalidForecastType=run({forecastSource:42,vessel:{type:'Monocasco',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:10,wavesM:1}],accesses:[]});
assert.equal(invalidForecastType.status,'INCOMPLETO','la fuente debe ser texto, no un valor arbitrario');
const missingVesselType=run({vessel:{type:'',ab:100,lengthM:24},sectors:[{sector:'C',windKnots:10,wavesM:1}],accesses:[]});
assert.equal(missingVesselType.status,'INCOMPLETO','el tipo real de buque es obligatorio');
const newRecord=makeRecord({forecastSource:'Fuente',forecastValidity:'Validez',vessel:{type:'Buque de apoyo',ab:100,lengthM:24},sectors:[],accesses:[]},{});
assert.equal(newRecord.engineVersion,'0.5.12');
assert.equal(newRecord.input.engineVersion,'0.5.12');
assert.equal(newRecord.result.engineVersion,'0.5.12');

// Las reglas locales se resuelven por ID inmutable del catálogo; no se acepta un acceso inventado.
const unknownAccess=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:10,wavesM:1}],accesses:[{id:'acceso_falso',name:'Falso',limitF:5,sector:'C'}]});
assert.equal(unknownAccess.status,'INCOMPLETO');
assert.equal(unknownAccess.accessResults[0].status,'INCOMPLETO');
assert.ok(unknownAccess.incomplete.some(x=>x.includes('identificador no reconocido')));
// Un JSON alterado no puede elevar F3 a F5: se usa el límite canónico F3 (9.71 kn).
const forgedLimit=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:9.72,wavesM:1}],accesses:[{id:'bat_cometas_s',name:'Nombre manipulado',limitF:5,sector:'C'}]});
assert.equal(forgedLimit.accessResults[0].limitF,3);
assert.equal(forgedLimit.accessResults[0].name,'Muelle Cometas — Sur');
assert.equal(forgedLimit.accessResults[0].status,'RESTRICCIÓN');
assert.ok(forgedLimit.incomplete.some(x=>x.includes('se aplicó el límite codificado F3')));
for (const access of ACCESS_CATALOG) {
  const max=BEAUFORT_MAX_KNOTS[access.limitF];
  const forged=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:Number((max+0.01).toFixed(2)),wavesM:1}],accesses:[{id:access.id,limitF:access.limitF===3?5:3,sector:'C'}]});
  assert.equal(forged.accessResults[0].limitF,access.limitF,`${access.id}: el límite del catálogo prevalece sobre JSON alterado`);
  assert.equal(forged.accessResults[0].status,'RESTRICCIÓN',`${access.id}: la regla canónica detecta excedencia`);
}
// Si un sector aparece duplicado, todos los registros conocidos se comprueban; la segunda lectura no oculta una excedencia.
const duplicateWithOverrun=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:1},{sector:'C',windKnots:22,wavesM:1}],accesses:[]});
assert.equal(duplicateWithOverrun.status,'PROHIBIDO');
assert.equal(duplicateWithOverrun.sectorResults[1].status,'PROHIBIDO');
assert.ok(duplicateWithOverrun.incomplete.some(x=>x.includes('duplicado')));
// Para una regla local vinculada a un sector duplicado, se considera el mayor viento conocido.
const duplicateLocal=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:1},{sector:'C',windKnots:10,wavesM:1}],accesses:[{id:'bat_cometas_s',sector:'C'}]});
assert.equal(duplicateLocal.accessResults[0].windKnots,10);
assert.equal(duplicateLocal.accessResults[0].status,'RESTRICCIÓN');
// Un acceso repetido no pasa inadvertido.
const duplicateAccess=run({vessel:{ab:100,lengthM:24,type:'Monocasco'},sectors:[{sector:'C',windKnots:8,wavesM:1}],accesses:[{id:'bat_manteca',sector:'C'},{id:'bat_manteca',sector:'C'}]});
assert.equal(duplicateAccess.status,'INCOMPLETO');
assert.ok(duplicateAccess.incomplete.some(x=>x.includes('acceso/operación está duplicado')));
console.log(`PASS: ${cases.length} casos frontera + 9 accesos en igualdad/excedencia + variantes Sudeste/Noroeste + accesos obligatorios + revisión explícita + catálogo local inmutable + IDs falsos/límites manipulados + duplicados + datos incompletos.`);
