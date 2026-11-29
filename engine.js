export const ENGINE_VERSION = '0.5.13';
export const SECTORS = ['A','B','C','D','F'];
export const BEAUFORT_MAX_KNOTS = Object.freeze({3:9.71,4:16,5:21}); // F3: 18 km/h ÷ 1.852 = 9.719… kn; se redondea hacia abajo por criterio conservador.
export const ACCESS_CATALOG = Object.freeze([
  {id:'bat_manteca',port:'Batabanó',name:'Pasa de la Manteca',limitF:4,source:'Libro de Calados 2026'},
  {id:'bat_monterrey',port:'Batabanó',name:'Canal de Monterrey',limitF:4,source:'Libro de Calados 2026'},
  {id:'bat_cometas_s',port:'Batabanó',name:'Muelle Cometas — Sur',limitF:3,source:'Libro de Calados 2026'},
  {id:'bat_cometas_n',port:'Batabanó',name:'Muelle Cometas — Norte',limitF:3,source:'Libro de Calados 2026'},
  {id:'bat_mpd',port:'Batabanó',name:'Muelle Manuel Porto Dapena (carga general)',limitF:3,source:'Libro de Calados 2026'},
  {id:'bat_roro',port:'Batabanó',name:'Muelle Ro/Ro',limitF:3,source:'Libro de Calados 2026'},
  {id:'ng_siguanea',port:'Nueva Gerona',name:'Canal de entrada — Siguanea',limitF:5,source:'Libro de Calados 2026'},
  {id:'ng_lascasas',port:'Nueva Gerona',name:'Canal de entrada — Río Las Casas',limitF:5,source:'Libro de Calados 2026'},
  {id:'cl_anchorage',port:'Cayo Largo del Sur',name:'Fondeadero internacional',limitF:5,source:'Libro de Calados 2026'}
].map(item => Object.freeze(item)));

export const ROUTES = Object.freeze({
  COMPLETE: 'Travesía completa — Nueva Gerona ↔ Surgidero de Batabanó',
  NG_TO_BAT: 'Nueva Gerona → Surgidero de Batabanó',
  BAT_TO_NG: 'Surgidero de Batabanó → Nueva Gerona',
  CAYO_LARGO: 'Operación que involucra Cayo Largo',
  OTHER: 'Otra ruta en el Golfo de Batabanó'
});
export const ROUTE_VARIANTS = Object.freeze({
  SE: 'Derrota Sudeste (Canal de Monterrey)',
  NW: 'Derrota Noroeste (Canal del Hacha)',
  NA: 'No aplica'
});

// Siguanea/Río Las Casas are the New Gerona port-entry channel; Pasa de la
// Manteca is common to both DSIM recommended routes. Canal de Monterrey is
// required only for the Southeast route. The Northwest route uses Canal del
// Hacha, for which the 2026 Book has no separate local meteorological limit.
export const ROUTE_COMMON_ACCESS_IDS = Object.freeze([
  'ng_siguanea', 'ng_lascasas', 'bat_manteca'
]);
const SE_ACCESS_IDS = Object.freeze([...ROUTE_COMMON_ACCESS_IDS, 'bat_monterrey']);
const NW_ACCESS_IDS = ROUTE_COMMON_ACCESS_IDS;
export const ROUTE_ACCESS_REQUIREMENTS = Object.freeze({
  [ROUTES.COMPLETE]: Object.freeze({variants:Object.freeze({SE:SE_ACCESS_IDS,NW:NW_ACCESS_IDS}),common:ROUTE_COMMON_ACCESS_IDS}),
  [ROUTES.NG_TO_BAT]: Object.freeze({variants:Object.freeze({SE:SE_ACCESS_IDS,NW:NW_ACCESS_IDS}),common:ROUTE_COMMON_ACCESS_IDS}),
  [ROUTES.BAT_TO_NG]: Object.freeze({variants:Object.freeze({SE:SE_ACCESS_IDS,NW:NW_ACCESS_IDS}),common:ROUTE_COMMON_ACCESS_IDS}),
  [ROUTES.CAYO_LARGO]: Object.freeze({NA:Object.freeze(['cl_anchorage'])}),
  [ROUTES.OTHER]: Object.freeze({NA:Object.freeze([])})
});

export function classifyVessel(vessel = {}) {
  vessel = vessel || {};
  const ab = num(vessel.ab);
  const length = num(vessel.lengthM);
  const rawType = typeof vessel.type === 'string' ? vessel.type.trim() : '';
  const type = rawType.toLowerCase();
  const typeMissing = !rawType;
  const specialType = type.includes('catamar') || type.includes('aerodesliz');
  const invalidAB=ab===null||ab<0;
  const invalidLength=length===null||length<=0;
  if(specialType) return {category:'ESPECIAL',reason:'Tipo de buque especial indicado.',dimensionsIncomplete:invalidAB||invalidLength,typeMissing};
  const knownSpecialSize = (ab!==null && ab>=0 && ab<100) || (length!==null && length>0 && length<24);
  if(knownSpecialSize) return {category:'ESPECIAL',reason:ab!==null && ab>=0 && ab<100?'AB < 100':'Eslora < 24 m',dimensionsIncomplete:invalidAB||invalidLength,typeMissing};
  if(invalidAB||invalidLength) return {category:null,reason:'Faltan o son inválidos el AB o la eslora.',typeMissing};
  return {category:'GENERAL',reason:'AB ≥ 100 y eslora ≥ 24 m',dimensionsIncomplete:false,typeMissing};
}

function num(v){
  if(typeof v==='number') return Number.isFinite(v)?v:null;
  if(typeof v==='string' && v.trim()!==''){ const n=Number(v.trim()); return Number.isFinite(n)?n:null; }
  return null;
}
function windMaxForF(f){ return BEAUFORT_MAX_KNOTS[f] ?? null; }

export function evaluate(input = {}) {
  input = input || {};
  const findings=[];
  const selected = Array.isArray(input.sectors)?input.sectors:[];
  const vessel = input.vessel||{};
  const classification=classifyVessel(vessel);
  const incomplete=[];
  if(classification.typeMissing) incomplete.push('Falta indicar el tipo real del buque.');
  if(typeof input.forecastSource!=='string' || !input.forecastSource.trim()) incomplete.push('Falta indicar la fuente del pronóstico.');
  if(typeof input.forecastValidity!=='string' || !input.forecastValidity.trim()) incomplete.push('Falta indicar la emisión y el período de validez del pronóstico.');
  if(!classification.category) incomplete.push(classification.reason);
  else if(classification.dimensionsIncomplete) incomplete.push('Tipo especial identificado, pero faltan o son inválidos el AB o la eslora; complete los datos del buque para trazabilidad.');
  if(!Array.isArray(input.sectors)) incomplete.push('La lista de sectores no tiene un formato válido.');
  if(!selected.length) incomplete.push('No se seleccionó ningún sector meteorológico.');
  const windLimit = classification.category ? (classification.category==='ESPECIAL'?16:21) : null;
  const waveLimit = classification.category ? (classification.category==='ESPECIAL'?1.25:2.5) : null;
  let prohibited=false;
  let atLimit=false;
  const sectorResults=[];
  const seenSectors=new Set();
  for(const raw of selected){
    const s=raw&&typeof raw==='object'?raw:{};
    const sector=String(s.sector??'');
    const w=num(s.windKnots), h=num(s.wavesM);
    if(!SECTORS.includes(sector)){
      incomplete.push(`Sector ${sector||'(sin identificar)'}: identificador no válido; solo se admiten A, B, C, D y F.`);
      sectorResults.push({sector:sector||'?',windKnots:w,wavesM:h,status:'SECTOR INVÁLIDO'});
      continue;
    }
    const duplicate = seenSectors.has(sector);
    if(duplicate) incomplete.push(`Sector ${sector}: está duplicado en la evaluación; se comprobarán todos los valores conocidos para no ocultar una excedencia.`);
    else seenSectors.add(sector);
    const windMissing=w===null||w<0;
    const waveMissing=h===null||h<0;
    if(windMissing||waveMissing) incomplete.push(`Sector ${sector}: ${windMissing?'falta viento o el valor es negativo. ':''}${waveMissing?'falta oleaje o el valor es negativo.':''}`.trim());
    if(!classification.category){
      sectorResults.push({sector,windKnots:w,wavesM:h,status:(windMissing||waveMissing)?'INCOMPLETO':'NO EVALUABLE'});
      continue;
    }
    // Evaluate every valid parameter independently: missing wind must not hide an
    // already-known prohibited wave, and missing waves must not hide excessive wind.
    const windOver=!windMissing&&w>windLimit;
    const wavesOver=!waveMissing&&h>waveLimit;
    const windEqual=!windMissing&&w===windLimit;
    const waveEqual=!waveMissing&&h===waveLimit;
    const over=windOver||wavesOver;
    if(over){
      prohibited=true;
      findings.push({kind:'PROHIBIDO',rule:'DSIM 5/2008, art. 4',sector,detail:`Sector ${sector}: ${windOver?`viento ${w} kn supera el máximo de ${windLimit} kn (${classification.category}, F${classification.category==='ESPECIAL'?4:5}).`:''}${windOver&&wavesOver?' y ':''}${wavesOver?`oleaje ${h} m supera ${waveLimit} m (${classification.category}, Douglas F${classification.category==='ESPECIAL'?3:4}).`:''}`});
    }
    if(windEqual||waveEqual) atLimit=true;
    sectorResults.push({sector,windKnots:w,wavesM:h,status:over?'PROHIBIDO':(duplicate?'DUPLICADO':((windMissing||waveMissing)?'INCOMPLETO':(windEqual||waveEqual?'EN LÍMITE':'OK'))),duplicate});
  }
  const rawAccesses=input.accesses;
  const accesses=Array.isArray(rawAccesses)?rawAccesses:[];
  if(rawAccesses!==undefined && rawAccesses!==null && !Array.isArray(rawAccesses)) incomplete.push('La lista de accesos/operaciones no tiene un formato válido.');
  const route = typeof input.route === 'string' ? input.route : '';
  const routeConfig = ROUTE_ACCESS_REQUIREMENTS[route];
  let requiredAccessIds = null;
  if(!routeConfig) {
    incomplete.push('La ruta/operación no está reconocida; seleccione una opción del catálogo.');
  } else if(routeConfig.variants) {
    const variant = typeof input.routeVariant === 'string' ? input.routeVariant : '';
    if(!Object.prototype.hasOwnProperty.call(routeConfig.variants, variant)) {
      incomplete.push('Seleccione la derrota recomendada: Sudeste (Canal de Monterrey) o Noroeste (Canal del Hacha).');
      requiredAccessIds = [...routeConfig.common];
    } else requiredAccessIds = [...routeConfig.variants[variant]];
  } else {
    if(input.routeVariant!=='NA') incomplete.push('La opción seleccionada no utiliza una derrota de la travesía principal.');
    requiredAccessIds = [...(routeConfig.NA||[])];
  }
  if(input.accessReviewConfirmed!==true) incomplete.push('Confirme que revisó el catálogo del Libro de Calados y seleccionó todos los accesos/operaciones locales aplicables.');
  if(requiredAccessIds) {
    for(const id of requiredAccessIds) {
      if(!accesses.some(item=>item&&typeof item==='object'&&!Array.isArray(item)&&item.id===id)) {
        const canonical=ACCESS_CATALOG.find(item=>item.id===id);
        incomplete.push(`La ruta/operación seleccionada requiere incluir ${canonical?.name||id}.`);
      }
    }
  }
  const accessResults=[];
  const seenAccesses=new Set();
  for(const raw of accesses){
    const a=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
    const canonical=ACCESS_CATALOG.find(item=>item.id===a.id);
    if(!canonical){
      incomplete.push(`${a.name||'Acceso/operación'}: identificador no reconocido; solo se admiten los nueve accesos meteorológicos del catálogo del Libro de Calados 2026.`);
      accessResults.push({id:a.id||null,name:'Acceso no reconocido',sector:a.sector||null,windKnots:null,status:'INCOMPLETO'});
      continue;
    }
    const duplicateAccess=seenAccesses.has(canonical.id);
    if(duplicateAccess) incomplete.push(`${canonical.name}: el acceso/operación está duplicado en la evaluación.`);
    else seenAccesses.add(canonical.id);
    const sector=String(a.sector??'');
    const metadataMismatch=a.limitF!==undefined && Number(a.limitF)!==canonical.limitF;
    if(metadataMismatch) incomplete.push(`${canonical.name}: el límite recibido no coincide con el catálogo normativo; se aplicó el límite codificado F${canonical.limitF}.`);
    // The ID selects the immutable local rule. Never trust an imported limit/name
    // to replace the reviewed Libro de Calados catalog.
    const linked=selected.filter(item=>item&&typeof item==='object'&&item.sector===sector&&SECTORS.includes(sector));
    const knownWinds=linked.map(item=>num(item.windKnots)).filter(value=>value!==null&&value>=0);
    const w=knownWinds.length?Math.max(...knownWinds):null;
    const max=BEAUFORT_MAX_KNOTS[canonical.limitF];
    if(!linked.length||w===null){
      incomplete.push(`${canonical.name}: no hay viento válido en el sector vinculado ${sector||'(sin sector)'}.`);
      accessResults.push({...canonical,sector:sector||null,windKnots:w,status:'INCOMPLETO',duplicate:duplicateAccess});
      continue;
    }
    if(w>max){
      accessResults.push({...canonical,sector,windKnots:w,status:'RESTRICCIÓN',duplicate:duplicateAccess});
      findings.push({kind:'RESTRICCIÓN',rule:'Libro de Calados 2026',access:canonical.name,detail:`${canonical.name}: viento ${w} kn supera el máximo F${canonical.limitF} (${max} kn). Restricción meteorológica de esa operación/acceso.`});
    }else if(w===max){
      accessResults.push({...canonical,sector,windKnots:w,status:'EN LÍMITE',duplicate:duplicateAccess});
      atLimit=true;
      findings.push({kind:'PRECAUCIÓN',rule:'Libro de Calados 2026',access:canonical.name,detail:`${canonical.name}: viento ${w} kn está en el límite superior de F${canonical.limitF}; no se considera excedido.`});
    }else accessResults.push({...canonical,sector,windKnots:w,status:duplicateAccess?'DUPLICADO':'OK',duplicate:duplicateAccess});
  }
  const isIncomplete=incomplete.length>0;
  let status;
  if(prohibited) status='PROHIBIDO';
  else if(isIncomplete) status='INCOMPLETO';
  else if(accessResults.some(a=>a.status==='RESTRICCIÓN')) status='RESTRICCIÓN';
  else if(atLimit) status='PRECAUCIÓN';
  else status='SIN RESTRICCIÓN DETECTADA';
  return {
    status,engineVersion:ENGINE_VERSION,classification,windLimitKnots:windLimit,waveLimitM:waveLimit,
    requiredAccessIds:requiredAccessIds||[],routeVariant:input.routeVariant||null,accessReviewConfirmed:input.accessReviewConfirmed===true,
    sectorResults,accessResults,findings,incomplete,
    evaluatedAt:input.evaluatedAt||new Date().toISOString(),
    inputSnapshot:structuredClone(input)
  };
}

export function makeRecord(input, result) {
  const inputSnapshot=structuredClone(input||{});
  inputSnapshot.engineVersion=ENGINE_VERSION;
  const resultSnapshot=structuredClone(result||{});
  resultSnapshot.engineVersion=ENGINE_VERSION;
  return {id:inputSnapshot.id||crypto.randomUUID(),savedAt:new Date().toISOString(),engineVersion:ENGINE_VERSION,input:inputSnapshot,result:resultSnapshot};
}

export function testBoundaryCases(){
 const cases=[
  {name:'Especial 15.9 kn / 1.20 m',v:{ab:80,lengthM:30,type:'Monocasco'},w:15.9,h:1.2,expect:'SIN RESTRICCIÓN DETECTADA'},
  {name:'Especial 16 kn / 1.20 m (en límite de viento)',v:{ab:80,lengthM:30,type:'Monocasco'},w:16,h:1.2,expect:'PRECAUCIÓN'},
  {name:'Especial 17 kn',v:{ab:80,lengthM:30,type:'Monocasco'},w:17,h:1.2,expect:'PROHIBIDO'},
  {name:'Especial 1.26 m',v:{ab:80,lengthM:30,type:'Monocasco'},w:16,h:1.26,expect:'PROHIBIDO'},
  {name:'Especial exacto 16 kn y 1.25 m',v:{ab:80,lengthM:30,type:'Monocasco'},w:16,h:1.25,expect:'PRECAUCIÓN'},
  {name:'General 21 kn / 2.50 m',v:{ab:100,lengthM:24,type:'Monocasco'},w:21,h:2.5,expect:'PRECAUCIÓN'},
  {name:'General 22 kn',v:{ab:100,lengthM:24,type:'Monocasco'},w:22,h:2.4,expect:'PROHIBIDO'},
  {name:'General 2.51 m',v:{ab:100,lengthM:24,type:'Monocasco'},w:21,h:2.51,expect:'PROHIBIDO'},
  {name:'General exacto 21 kn / 2.50 m',v:{ab:100,lengthM:24,type:'Monocasco'},w:21,h:2.5,expect:'PRECAUCIÓN'},
  {name:'AB 99 activa especial',v:{ab:99,lengthM:24,type:'Monocasco'},w:16,h:1.25,expect:'PRECAUCIÓN'},
  {name:'Eslora 23.99 activa especial',v:{ab:100,lengthM:23.99,type:'Monocasco'},w:16,h:1.25,expect:'PRECAUCIÓN'},
  {name:'Catamarán especial',v:{ab:200,lengthM:40,type:'Catamarán'},w:16,h:1.25,expect:'PRECAUCIÓN'},
  {name:'Sector sin dato',v:{ab:100,lengthM:24,type:'Monocasco'},w:null,h:null,expect:'INCOMPLETO'}
 ];
 return cases.map(c=>{
  const inp={route:ROUTES.OTHER,routeVariant:'NA',accessReviewConfirmed:true,forecastSource:'Fuente de prueba',forecastValidity:'Validez de prueba',vessel:c.v,sectors:[{sector:'C',windKnots:c.w,wavesM:c.h}],accesses:[]};
  const got=evaluate(inp).status;
  return {...c,got,pass:got===c.expect};
 });
}
