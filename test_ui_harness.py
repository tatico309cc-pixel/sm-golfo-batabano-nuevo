from playwright.sync_api import sync_playwright
from pathlib import Path
import json, zipfile, re, tempfile, shutil
root=Path(__file__).resolve().parent.parent
html=(root/'index.html').read_text()
css=(root/'styles.css').read_text()
html=html.replace('<link rel="stylesheet" href="styles.css">', '<style>'+css+'</style>')
html=re.sub(r'<script type="module" src="app.js"></script>', '', html)
engine=(root/'engine.js').read_text().replace('export ', '')
docx=(root/'docx.js').read_text().replace('export ', '')
legacy=(root/'legacy.js').read_text().replace('export ', '')
docx=re.sub(r"^import .*?;\n", '', docx, flags=re.M)
app=(root/'app.js').read_text()
app=re.sub(r"^import .*?;\n", '', app, flags=re.M)
# In-memory IndexedDB shim: tests actual UI flows and app logic, not browser persistence/service workers.
shim=r'''(() => {
  const dbs = new Map();
  function req() { return {result:undefined,error:null,onsuccess:null,onerror:null,onupgradeneeded:null}; }
  function dispatch(r, event) { setTimeout(()=>{ if (r['on'+event]) r['on'+event]({target:r}); },0); }
  const indexedDB={
    databases: async () => [],
    open(name,version){
      const r=req(); setTimeout(()=>{
        let state=dbs.get(name); const fresh=!state;
        if(!state){state={version:version||1,stores:new Map()};dbs.set(name,state);}
        const db={
          objectStoreNames:{contains(n){return state.stores.has(n);}},
          createObjectStore(n){const store=new Map();state.stores.set(n,store);return {};},
          close(){},
          transaction(storeName,mode){
            const data=state.stores.get(storeName);
            const tx={error:null,oncomplete:null,onerror:null,onabort:null,objectStore(){return {
              getAll(){const q=req();setTimeout(()=>{q.result=data?[...data.values()]:[];dispatch(q,'success');},0);return q;},
              get(id){const q=req();setTimeout(()=>{q.result=data?.get(id);dispatch(q,'success');},0);return q;},
              add(record){const q=req();setTimeout(()=>{if(data.has(record.id)){q.error=new Error('ConstraintError');dispatch(q,'error');tx.onerror&&tx.onerror({target:tx});return;}data.set(record.id,structuredClone(record));q.result=record.id;dispatch(q,'success');},0);return q;}
            };}};
            setTimeout(()=>tx.oncomplete&&tx.oncomplete({target:tx}),40);
            return tx;
          }
        };
        r.result=db;
        if(fresh){r.onupgradeneeded&&r.onupgradeneeded({target:r,oldVersion:0});}
        dispatch(r,'success');
      },0);return r;
    }
  };
  Object.defineProperty(window,'indexedDB',{value:indexedDB,configurable:true}); if(!crypto.randomUUID) crypto.randomUUID=()=>('test-'+Math.random().toString(16).slice(2)+'-'+Date.now());
})();'''
full=html+f'<script>{shim}</script><script type="module">{engine}\n{docx}\n{legacy}\n{app}</script>'
with sync_playwright() as p:
    exe=shutil.which('chromium') or shutil.which('chromium-browser') or shutil.which('google-chrome')
    options={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}
    if exe: options['executable_path']=exe
    browser=p.chromium.launch(**options)
    context=browser.new_context(accept_downloads=True)
    page=context.new_page()
    errors=[]
    dialogs=[]
    page.on('dialog',lambda dialog:(dialogs.append(dialog.message),dialog.accept()))
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append('console error: '+m.text+' @ '+str(m.location)) if m.type=='error' else None)
    page.goto('about:blank')
    page.set_content(full,wait_until='load')
    page.wait_for_timeout(150)
    assert page.locator('.sectorcard').count()==5
    assert page.locator('.sectorSelect:checked').count()==0
    assert page.locator('#sectorToggleBtn').inner_text()=='Marcar todos'
    assert page.locator('#historyCount').inner_text()=='0'
    assert 'Travesía completa' in page.locator('#route').input_value()
    assert page.locator('#vesselType').input_value()==''
    assert page.locator('#routeVariant').is_enabled()
    assert page.locator('#routeVariant').input_value()==''
    page.locator('#routeVariant').select_option('SE')
    required_ids=['ng_siguanea','ng_lascasas','bat_manteca','bat_monterrey']
    assert page.locator('.accessSelect:checked').count()==4
    for access_id in required_ids:
        row=page.locator(f'.accessrow[data-id="{access_id}"]')
        assert row.locator('.accessSelect').is_disabled()
        row.locator('.accessSector').select_option('C')
    page.locator('#evaluateBtn').click()
    assert dialogs[-1]=='Complete la identificación del buque.'
    page.locator('#vesselName').fill('Prueba de validación')
    page.locator('#evaluateBtn').click()
    assert dialogs[-1]=='Indique el tipo real del buque.'
    page.locator('#vesselType').fill('Buque de apoyo')
    page.locator('#evaluateBtn').click()
    assert dialogs[-1]=='Indique la fuente del pronóstico.'
    page.locator('#forecastSource').fill('Centro de Pronósticos')
    page.locator('#evaluateBtn').click()
    assert dialogs[-1]=='Indique la emisión y el período de validez del pronóstico.'
    page.locator('#forecastValidity').fill('Emisión 26/11/2026; válido 26/11/2026 12:00–27/11/2026 00:00')
    # Enter a caution case for special category.
    page.locator('.sectorcard[data-sector="C"] .sectorSelect').check()
    page.locator('.sectorcard[data-sector="C"] .wind').fill('16')
    page.locator('.sectorcard[data-sector="C"] .waves').fill('1.25')
    page.locator('#vesselName').fill('E2E Especial')
    page.locator('#vesselType').fill('Monocasco')
    page.locator('#ab').fill('80'); page.locator('#lengthM').fill('30')
    page.locator('#evaluateBtn').click()
    assert page.locator('#statusBadge').inner_text()=='INCOMPLETO'
    assert page.locator('#saveBtn').is_disabled()
    page.locator('#accessReviewConfirmed').check()
    page.locator('#evaluateBtn').click()
    assert page.locator('#statusBadge').inner_text()=='PRECAUCIÓN'
    caution_text=page.locator('#resultSummary').inner_text()
    assert 'exactamente en el límite operativo' in caution_text and 'no está completa' not in caution_text
    assert 'Revisión del catálogo de accesos: Confirmada' in caution_text
    assert page.locator('#saveBtn').is_enabled()
    # Download current DOCX, confirm ZIP structure/content.
    with page.expect_download() as dl:
        page.locator('#docxBtn').click()
    tmp=Path(tempfile.mkdtemp(prefix='sm-golfo-ui-test-'))
    path=tmp/'current.docx'; dl.value.save_as(path)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        assert 'E2E Especial' in z.read('word/document.xml').decode()
    # A changed form invalidates and hides the old result; re-evaluate before saving.
    page.locator('#notes').fill('Cambio posterior a la evaluación inicial')
    assert page.locator('#resultPanel').is_hidden()
    assert 'resultado anterior se descartó' in page.locator('#evaluationState').inner_text()
    assert page.locator('#saveBtn').is_disabled() and page.locator('#docxBtn').is_disabled()
    page.locator('#evaluateBtn').click()
    assert page.locator('#statusBadge').inner_text()=='PRECAUCIÓN'
    # Save record, render history and generate history report.
    page.locator('#saveBtn').click(); page.wait_for_timeout(300)
    assert page.locator('#historyCount').inner_text()=='1'
    page.locator('[data-tab="history"]').click(); assert 'E2E Especial' in page.locator('#historyList').inner_text(); assert 'Derrota Sudeste (Canal de Monterrey)' in page.locator('#historyList').inner_text()
    with page.expect_download() as dl2:
        page.locator('.reportHistory').click()
    dl2.value.save_as(tmp/'history.docx')
    # Second evaluation: general category and local F3 restriction just above 18 km/h (9.72 kn).
    page.locator('[data-tab="evaluate"]').click()
    row=page.locator('.sectorcard[data-sector="C"]')
    row.locator('.sectorSelect').check(); row.locator('.wind').fill('9.72'); row.locator('.waves').fill('1')
    page.locator('#vesselName').fill('E2E General'); page.locator('#vesselType').fill('Buque de carga'); page.locator('#ab').fill('100'); page.locator('#lengthM').fill('24')
    acc=page.locator('.accessrow[data-id="bat_cometas_s"]'); acc.locator('.accessSelect').check(); acc.locator('.accessSector').select_option('C')
    page.locator('#evaluateBtn').click(); assert page.locator('#statusBadge').inner_text()=='RESTRICCIÓN'
    restriction_text=page.locator('#resultSummary').inner_text()
    assert 'revise la operación afectada' in restriction_text and 'no está completa' not in restriction_text
    assert 'Muelle Cometas' in page.locator('#resultDetails').inner_text()
    page.locator('#saveBtn').click(); page.wait_for_function("document.querySelector('#historyCount').textContent === '2'"); assert page.locator('#historyCount').inner_text()=='2'
    # Export JSON backup and inspect two records.
    page.locator('[data-tab="backup"]').click()
    with page.expect_download() as dl3: page.locator('#exportBtn').click()
    backup=tmp/'backup.json'; dl3.value.save_as(backup)
    payload=json.loads(backup.read_text()); assert len(payload['records'])==2
    assert all(r.get('engineVersion')=='0.5.13' and r['input'].get('engineVersion')=='0.5.13' and r['result'].get('engineVersion')=='0.5.13' for r in payload['records'])
    # Import into this test app: both duplicate records and one malformed record must be reported.
    import_path=tmp/'import.json'
    imported=json.loads(json.dumps(payload['records'][0])); imported['id']='imported-ui-test-record'; imported['importedUnverified']=False
    import_path.write_text(json.dumps({'records':[payload['records'][0],imported,payload['records'][0],{'invalid':True}]},ensure_ascii=False))
    page.locator('#importFile').set_input_files(str(import_path)); page.wait_for_function("document.querySelector('#historyCount').textContent === '3'")
    msg=page.locator('#backupMessage').inner_text()
    assert '1 registro(s) nuevo(s)' in msg and '2 duplicado(s) omitido(s)' in msg and '1 registro(s) inválido(s) rechazado(s)' in msg,msg
    assert page.locator('#historyCount').inner_text()=='3'
    page.locator('[data-tab="history"]').click()
    imported_item=page.locator('.historyitem').filter(has_text='ADVERTENCIA: expediente importado desde JSON')
    assert imported_item.count()==1
    assert 'contenido no autenticado ni verificado' in imported_item.inner_text()
    assert 'importedUnverified' not in imported_item.inner_text()  # la marca se fuerza en almacenamiento, no se confía en el JSON
    with page.expect_download() as imported_dl: imported_item.locator('.reportHistory').click()
    imported_report=tmp/'imported-unverified.docx'; imported_dl.value.save_as(imported_report)
    with zipfile.ZipFile(imported_report) as z:
        assert 'no autentica la autoría ni la integridad' in z.read('word/document.xml').decode()
    # Reject malformed nested arrays before they can crash history or DOCX rendering.
    malformed_records=[]
    for field, bad_value in [('sectorResults',[None]),('accessResults',[None]),('findings',[None]),('incomplete',[{}])]:
        bad=json.loads(json.dumps(payload['records'][0]))
        bad['id']='malformed-'+field
        bad['result'][field]=bad_value
        malformed_records.append(bad)
    malformed_path=tmp/'malformed-nested.json'
    malformed_path.write_text(json.dumps({'records':malformed_records},ensure_ascii=False))
    page.locator('#importFile').set_input_files(str(malformed_path))
    page.wait_for_function("document.querySelector('#backupMessage').textContent.includes('4 registro(s) inválido(s) rechazado(s)')")
    assert page.locator('#historyCount').inner_text()=='3'
    assert not page.locator('#historyList img').count()
    # Untrusted text in imported classification metadata must render as text, never HTML.
    hostile=json.loads(json.dumps(payload['records'][0]))
    hostile['id']='hostile-classification-test'
    hostile['result']['classification']['category']='<img id="import-xss" src=x onerror=alert(1)>'
    hostile_path=tmp/'hostile-text.json'
    hostile_path.write_text(json.dumps({'records':[hostile]},ensure_ascii=False))
    page.locator('#importFile').set_input_files(str(hostile_path))
    page.wait_for_function("document.querySelector('#historyCount').textContent === '4'")
    page.locator('[data-tab="history"]').click()
    assert page.locator('#historyList #import-xss').count()==0
    assert '<img id="import-xss"' in page.locator('#historyList').inner_text()
    # Import a formatVersion=1 backup record shaped like a v0.4 export; history must merge, not replace.
    legacy_record={
        'id':'legacy-v04-backup-record','savedAt':'2026-11-20T10:00:00.000Z',
        'input':{'route':'Nueva Gerona → Surgidero de Batabanó','evaluatedAt':'2026-11-20T09:00:00.000Z',
                 'vessel':{'name':'Historial v0.4','type':'Monocasco','ab':100,'lengthM':24},
                 'forecastSource':'Centro de Pronósticos','forecastValidity':'20/11/2026',
                 'sectors':[{'sector':'C','windKnots':21,'wavesM':2.5}],'accesses':[],'notes':'Registro histórico'},
        'result':{'status':'PRECAUCIÓN','classification':{'category':'GENERAL','reason':'AB ≥ 100 y eslora ≥ 24 m'},
                  'windLimitKnots':21,'waveLimitM':2.5,
                  'sectorResults':[{'sector':'C','windKnots':21,'wavesM':2.5,'status':'EN LÍMITE'}],
                  'accessResults':[],'findings':[],'incomplete':[],'evaluatedAt':'2026-11-20T09:00:00.000Z'}
    }
    legacy_path=tmp/'respaldo-v04.json'
    legacy_path.write_text(json.dumps({'app':'SM-GOLFO-BATABANÓ','formatVersion':1,'records':[legacy_record]},ensure_ascii=False))
    page.locator('#importFile').set_input_files(str(legacy_path)); page.wait_for_function("document.querySelector('#historyCount').textContent === '5'")
    assert '1 registro(s) nuevo(s)' in page.locator('#backupMessage').inner_text()
    page.locator('[data-tab="history"]').click()
    assert 'Historial v0.4' in page.locator('#historyList').inner_text()
    assert 'ADVERTENCIA: versión del motor no registrada' in page.locator('#historyList').inner_text()
    assert 'Derrota no registrada' in page.locator('#historyList').inner_text()
    assert 'no consta confirmación de revisión del catálogo' in page.locator('#historyList').inner_text()
    # Import the original v0.2.0 weather-record backup: preserve as an archive,
    # never synthesize a route evaluation or recalculate its old meteorology.
    old_weather_record={
        'id':'parte-v020-001','mode':'manual','source':'Centro de Pronósticos',
        'issuedAt':'2026-11-10T06:00:00','validFrom':'2026-11-10T06:00:00','validTo':'2026-11-10T12:00:00',
        'sector':'C','windDirection':'NE','windBeaufort':4,'windKnots':16,'seaDouglas':3,
        'waveHeight':1.2,'waveDirection':'E','notes':'Parte histórico conservado','createdAt':'2026-11-10T06:05:00'
    }
    old_backup=tmp/'respaldo-v020.json'
    old_backup.write_text(json.dumps({'application':'SM-GOLFO-BATABANÓ','version':'0.1.0','records':[old_weather_record]},ensure_ascii=False))
    page.locator('#importFile').set_input_files(str(old_backup)); page.wait_for_function("document.querySelector('#historyCount').textContent === '6'")
    assert '1 registro(s) nuevo(s)' in page.locator('#backupMessage').inner_text()
    page.locator('[data-tab="history"]').click()
    legacy_history=page.locator('#historyList').inner_text()
    assert 'Registros meteorológicos heredados de v0.2.0 (1)' in legacy_history
    assert 'Centro de Pronósticos' in legacy_history and 'Parte histórico conservado' in legacy_history
    assert 'NO EVALUADO' in legacy_history and 'sin recalcular' in legacy_history
    assert 'Importado desde JSON; autoría e integridad no autenticadas.' in legacy_history
    # Reimporting the same legacy backup must not create a second archived item.
    page.locator('#importFile').set_input_files(str(old_backup)); page.wait_for_function("document.querySelector('#backupMessage').textContent.includes('1 duplicado(s) omitido(s)')")
    assert page.locator('#historyCount').inner_text()=='6'
    page.locator('[data-tab="backup"]').click()
    with page.expect_download() as legacy_export_dl: page.locator('#exportBtn').click()
    legacy_export=tmp/'backup-with-v020.json'; legacy_export_dl.value.save_as(legacy_export)
    legacy_payload=json.loads(legacy_export.read_text())
    assert legacy_payload['formatVersion']==2 and len(legacy_payload['legacyRecords'])==1
    assert legacy_payload['legacyRecords'][0]['record']['id']=='parte-v020-001'
    # Incomplete selected sector: must not be saveable, but report remains available.
    page.locator('[data-tab="evaluate"]').click()
    page.locator('#resetBtn').click()
    assert page.locator('.sectorSelect:checked').count()==0
    assert page.locator('#sectorToggleBtn').inner_text()=='Marcar todos'
    assert page.locator('.accessSelect:checked').count()==3
    assert not page.locator('#accessReviewConfirmed').is_checked()
    page.locator('#forecastSource').fill('Centro de Pronósticos')
    page.locator('#forecastValidity').fill('Emisión y validez de prueba')
    page.locator('.sectorcard[data-sector="A"] .sectorSelect').check()
    page.locator('#vesselName').fill('E2E Incompleto'); page.locator('#vesselType').fill('Monocasco'); page.locator('#ab').fill('80'); page.locator('#lengthM').fill('30')
    page.locator('#evaluateBtn').click()
    assert page.locator('#statusBadge').inner_text()=='INCOMPLETO'
    assert 'esta evaluación está incompleta' in page.locator('#resultSummary').inner_text().lower()
    assert page.locator('#saveBtn').is_disabled() and page.locator('#docxBtn').is_enabled()
    with page.expect_download() as dl4: page.locator('#docxBtn').click()
    missing_docx=tmp/'incomplete.docx'; dl4.value.save_as(missing_docx)
    with zipfile.ZipFile(missing_docx) as z:
        assert z.testzip() is None and 'Falta' in z.read('word/document.xml').decode()
    # Catamarán sin dimensiones: debe poder documentarse como Especial, pero INCOMPLETO.
    page.locator('#resetBtn').click()
    assert page.locator('.sectorSelect:checked').count()==0
    assert page.locator('#sectorToggleBtn').inner_text()=='Marcar todos'
    page.locator('#forecastSource').fill('Centro de Pronósticos')
    page.locator('#forecastValidity').fill('Emisión y validez de prueba')
    page.locator('#vesselType').fill('Catamarán')
    page.locator('#vesselName').fill('Catamarán sin dimensiones')
    sector_c=page.locator('.sectorcard[data-sector="C"]')
    sector_c.locator('.sectorSelect').check(); sector_c.locator('.wind').fill('16'); sector_c.locator('.waves').fill('1.25')
    page.locator('#evaluateBtn').click()
    assert page.locator('#statusBadge').inner_text()=='INCOMPLETO'
    assert 'Categoría: ESPECIAL' in page.locator('#resultSummary').inner_text()
    assert page.locator('#saveBtn').is_disabled() and page.locator('#docxBtn').is_enabled()
    # Un buque ordinario con AB < 100 ya queda clasificado Especial aunque falte eslora.
    page.locator('#resetBtn').click()
    assert page.locator('.sectorSelect:checked').count()==0
    assert page.locator('#sectorToggleBtn').inner_text()=='Marcar todos'
    page.locator('#forecastSource').fill('Centro de Pronósticos')
    page.locator('#forecastValidity').fill('Emisión y validez de prueba')
    page.locator('#vesselType').fill('Pasaje')
    page.locator('#vesselName').fill('Pasaje AB bajo, sin eslora')
    page.locator('#ab').fill('80')
    sector_c=page.locator('.sectorcard[data-sector="C"]')
    sector_c.locator('.sectorSelect').check(); sector_c.locator('.wind').fill('17'); sector_c.locator('.waves').fill('1')
    page.locator('#evaluateBtn').click()
    assert page.locator('#statusBadge').inner_text()=='PROHIBIDO'
    assert 'Categoría: ESPECIAL' in page.locator('#resultSummary').inner_text()
    assert 'eslora' in page.locator('#resultDetails').inner_text().lower()
    assert page.locator('#saveBtn').is_disabled() and page.locator('#docxBtn').is_enabled()
    # Reiniciar tras un resultado debe deshabilitar acciones antiguas y ocultar el panel.
    page.locator('#resetBtn').click()
    assert page.locator('#resultPanel').is_hidden()
    assert page.locator('#saveBtn').is_disabled() and page.locator('#docxBtn').is_disabled()
    # Route changes apply only the required local accesses and preserve separately selected optional ones.
    assert page.locator('.accessSelect:checked').count()==3
    page.locator('#route').select_option('Otra ruta en el Golfo de Batabanó')
    assert page.locator('.accessSelect:checked').count()==0
    assert 'no tiene accesos preseleccionados' in page.locator('#routeAccessHint').inner_text()
    page.locator('.accessrow[data-id="bat_cometas_s"] .accessSelect').check()
    page.locator('#route').select_option('Operación que involucra Cayo Largo')
    assert page.locator('#routeVariant').is_disabled() and page.locator('#routeVariant').input_value()=='NA'
    assert page.locator('.accessSelect:checked').count()==2
    assert page.locator('.accessrow[data-id="cl_anchorage"] .accessSelect').is_checked()
    assert page.locator('.accessrow[data-id="bat_cometas_s"] .accessSelect').is_checked()
    page.locator('#route').select_option('Travesía completa — Nueva Gerona ↔ Surgidero de Batabanó')
    assert page.locator('#routeVariant').is_enabled() and page.locator('#routeVariant').input_value()==''
    assert page.locator('.accessSelect:checked').count()==4
    page.locator('#routeVariant').select_option('SE')
    assert page.locator('.accessSelect:checked').count()==5
    page.locator('#routeVariant').select_option('NW')
    assert page.locator('.accessSelect:checked').count()==4
    assert not page.locator('.accessrow[data-id="bat_monterrey"] .accessSelect').is_checked()
    assert not errors, errors
    print('PASS (UI smoke harness with in-memory IndexedDB shim): required vessel type/forecast provenance, route-required local accesses, manual sector links, explicit access-catalog review, route switching, status-specific messages, stale-result invalidation, caution evaluation, DOCX download/ZIP, save/history, history DOCX, local restriction, JSON export, import new/duplicate/invalid/nested-malformed, import provenance warning in history/DOCX, escaped untrusted metadata legacy v0.4 evaluations, preserved v0.2.0 weather archive/import/export, incomplete-case DOCX, catamarán sin dimensiones, AB conocido que determina Especial y reinicio de controles. Real IndexedDB, Service Worker, HTTPS/offline and Android are not tested.')
    context.close();browser.close()
