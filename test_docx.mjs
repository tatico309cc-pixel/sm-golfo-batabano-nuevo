import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDocx } from '../docx.js';
import { evaluate, makeRecord } from '../engine.js';

const input = {
  route: 'Otra ruta en el Golfo de Batabanó',
  routeVariant: 'NA',
  accessReviewConfirmed: true,
  evaluatedAt: '2026-11-21T20:00:00Z',
  vessel: { name: 'Buque Prueba', type: 'Monocasco', ab: 100, lengthM: 24 },
  forecastSource: 'Centro de Pronósticos',
  forecastValidity: '2026-11-21 18:00',
  sectors: [{ sector: 'C', windKnots: 15, wavesM: 1.2 }],
  accesses: [{ id: 'bat_manteca', port: 'Batabanó', name: 'Pasa de la Manteca', limitF: 4, source: 'Libro de Calados 2026', sector: 'C' }],
  notes: 'Prueba automatizada'
};
const result = evaluate(input);
assert.equal(result.status, 'SIN RESTRICCIÓN DETECTADA');
assert.equal(result.accessResults[0].status, 'OK');
const record = makeRecord(input, result);
const blob = buildDocx(record);
const bytes = new Uint8Array(await blob.arrayBuffer());
assert.ok(bytes.length > 1000, 'DOCX no debe ser un archivo vacío o demasiado pequeño');
const temp = await mkdtemp(join(tmpdir(), 'sm-golfo-docx-'));
const file = join(temp, 'reporte-prueba.docx');
try {
  await writeFile(file, bytes);
  execFileSync('unzip', ['-t', file], { stdio: 'pipe' });
  const document = execFileSync('unzip', ['-p', file, 'word/document.xml'], { encoding: 'utf8' });
  execFileSync('python3', ['-c', 'import xml.etree.ElementTree as E,sys; E.fromstring(sys.stdin.read())'], {input:document});
  execFileSync('python3',['-c',`import zipfile,xml.etree.ElementTree as E,sys; z=zipfile.ZipFile(sys.argv[1]); [E.fromstring(z.read(n)) for n in ['[Content_Types].xml','_rels/.rels','word/styles.xml','word/_rels/document.xml.rels']]`,file],{stdio:'pipe'});
  assert.match(document, /SM-GOLFO-BATABANÓ/);
  assert.match(document, /Versión del motor de evaluación: 0.5.12/);
  assert.match(document, /Revisión del catálogo de accesos locales: CONFIRMADA/);
  assert.match(document, /Derrota recomendada: No aplica/);
  assert.match(document, /REPORTE DE EVALUACIÓN METEOROLÓGICA/);
  assert.match(document, /Buque Prueba/);
  assert.match(document, /Pasa de la Manteca/);
  assert.match(document, /SIN RESTRICCIÓN DETECTADA/);
  assert.match(document, /no constituye autorización de navegación/);
  const restrictedInput = { ...input, sectors: [{ sector: 'C', windKnots: 17, wavesM: 1.2 }] };
  const restrictedResult = evaluate(restrictedInput);
  assert.equal(restrictedResult.status, 'RESTRICCIÓN', 'un límite local F4 excedido debe restringir la operación');
  assert.equal(restrictedResult.accessResults[0].status, 'RESTRICCIÓN');
  const restrictedDocx = new Uint8Array(await buildDocx(makeRecord(restrictedInput, restrictedResult)).arrayBuffer());
  const restrictedFile = join(temp, 'reporte-restriccion.docx');
  await writeFile(restrictedFile, restrictedDocx);
  execFileSync('unzip', ['-t', restrictedFile], { stdio: 'pipe' });
  const restrictedXml = execFileSync('unzip', ['-p', restrictedFile, 'word/document.xml'], { encoding: 'utf8' });
  assert.match(restrictedXml, /RESTRICCIÓN/);
  assert.match(restrictedXml, /Pasa de la Manteca/);

  const f3Input = { ...input,
    sectors: [{ sector: 'C', windKnots: 9.72, wavesM: 1.2 }],
    accesses: [{ id: 'bat_cometas_s', port: 'Batabanó', name: 'Muelle Cometas — Sur', limitF: 3, source: 'Libro de Calados 2026', sector: 'C' }]
  };
  const f3Result = evaluate(f3Input);
  assert.equal(f3Result.status, 'RESTRICCIÓN', '9.72 kn debe superar el máximo local F3 de 9.71 kn');
  const f3Docx = new Uint8Array(await buildDocx(makeRecord(f3Input, f3Result)).arrayBuffer());
  const f3File = join(temp, 'reporte-f3.docx');
  await writeFile(f3File, f3Docx);
  execFileSync('unzip', ['-t', f3File], { stdio: 'pipe' });
  const f3Xml = execFileSync('unzip', ['-p', f3File, 'word/document.xml'], { encoding: 'utf8' });
  assert.match(f3Xml, /F3 \(≤9\.71 kn\)/, 'el DOCX debe consignar el límite F3 convertido');
  assert.match(f3Xml, /9\.72/);

  const northwestInput={...input,route:'Nueva Gerona → Surgidero de Batabanó',routeVariant:'NW',accesses:[
    ...['ng_siguanea','ng_lascasas','bat_manteca'].map(id=>({id,sector:'C'}))
  ]};
  const northwestXml=await buildDocx(makeRecord(northwestInput,evaluate(northwestInput))).arrayBuffer();
  const northwestFile=join(temp,'reporte-noroeste.docx'); await writeFile(northwestFile,new Uint8Array(northwestXml));
  const northwestDoc=execFileSync('unzip',['-p',northwestFile,'word/document.xml'],{encoding:'utf8'});
  assert.match(northwestDoc,/Derrota Noroeste \(Canal del Hacha\)/);
  assert.match(northwestDoc,/no se identificó una regla meteorológica local específica/);

  const legacyDocx = new Uint8Array(await buildDocx({input:{...input,engineVersion:undefined},result:{...result,engineVersion:undefined}}).arrayBuffer());
  const legacyFile=join(temp,'reporte-historico-sin-version.docx'); await writeFile(legacyFile,legacyDocx);
  const legacyXml=execFileSync('unzip',['-p',legacyFile,'word/document.xml'],{encoding:'utf8'});
  assert.match(legacyXml,/ADVERTENCIA: este expediente histórico no conserva la versión del motor/);

  const importedDocx = new Uint8Array(await buildDocx({...makeRecord(input,result), importedUnverified:true, importedAt:'2026-11-28T14:00:00Z'}).arrayBuffer());
  const importedFile=join(temp,'reporte-importado-no-verificado.docx'); await writeFile(importedFile,importedDocx);
  const importedXml=execFileSync('unzip',['-p',importedFile,'word/document.xml'],{encoding:'utf8'});
  assert.match(importedXml,/expediente importado desde un respaldo JSON/);
  assert.match(importedXml,/no autentica la autoría ni la integridad/);

  const unsafeInput={...input,vessel:{...input.vessel,name:'Buque\u0001 <Control> & prueba'},notes:'Control XML prohibido: \u0001 y texto válido.'};
  const unsafeDocx=new Uint8Array(await buildDocx(makeRecord(unsafeInput,evaluate(unsafeInput))).arrayBuffer());
  const unsafeFile=join(temp,'reporte-sanitizado.docx');
  await writeFile(unsafeFile,unsafeDocx);
  execFileSync('unzip',['-t',unsafeFile],{stdio:'pipe'});
  const unsafeXml=execFileSync('unzip',['-p',unsafeFile,'word/document.xml'],{encoding:'utf8'});
  assert.doesNotMatch(unsafeXml,/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/,'El DOCX debe eliminar caracteres XML 1.0 no permitidos');
  execFileSync('python3',['-c','import xml.etree.ElementTree as E,sys; E.fromstring(sys.stdin.read())'],{input:unsafeXml});
  assert.match(unsafeXml,/Buque &lt;Control&gt; &amp; prueba/);
  const incompleteInput={...input,accessReviewConfirmed:false,sectors:[{sector:'C',windKnots:null,wavesM:null}],accesses:[]};
  const incompleteDocx=new Uint8Array(await buildDocx(makeRecord(incompleteInput,evaluate(incompleteInput))).arrayBuffer());
  const incompleteFile=join(temp,'reporte-incompleto.docx'); await writeFile(incompleteFile,incompleteDocx);
  const incompleteXml=execFileSync('unzip',['-p',incompleteFile,'word/document.xml'],{encoding:'utf8'});
  assert.match(incompleteXml,/evaluación está incompleta/);
  assert.match(incompleteXml,/no consta la revisión del catálogo/,'el reporte debe advertir cuando no se confirma la revisión de accesos locales');
  console.log(`PASS: DOCX válido/XML parseable: escenarios normal, RESTRICCIÓN F4/F3, incompleto y advertencia de importación JSON no autenticada, sanitización de control XML (${bytes.length} bytes base).`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
