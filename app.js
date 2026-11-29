import { ENGINE_VERSION, SECTORS, ACCESS_CATALOG, BEAUFORT_MAX_KNOTS, ROUTES, ROUTE_VARIANTS, ROUTE_ACCESS_REQUIREMENTS, evaluate, makeRecord } from './engine.js';
import { buildDocx } from './docx.js';
import { isLegacyWeatherRecord, isLegacyWeatherWrapper, normalizeLegacyWeatherRecord, readLegacyDatabaseRecords, readLegacyLocalStorage } from './legacy.js';

const $ = id => document.getElementById(id);
const DB_NAME = 'SM_GOLFO_BATABANO_VNEXT'; // Mantener para conservar el historial de v0.4.
const DB_VERSION = 2; // Agrega archivo heredado sin borrar la tienda evaluations existente.
const STORE = 'evaluations';
const LEGACY_STORE = 'legacyWeatherRecords';
const VALID_STATUSES = ['PROHIBIDO', 'INCOMPLETO', 'RESTRICCIÓN', 'PRECAUCIÓN', 'SIN RESTRICCIÓN DETECTADA'];
let db;
let storageReady = false;
let storageError = '';
let currentEvaluation = null;
let deferredInstall = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(LEGACY_STORE)) d.createObjectStore(LEGACY_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function allRecords() {
  if (!storageReady || !db) return Promise.reject(new Error(storageError || 'El almacenamiento local todavía no está disponible.'));
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const req = transaction.objectStore(STORE).getAll();
    let records = [];
    req.onsuccess = () => { records = req.result || []; };
    req.onerror = () => reject(req.error);
    transaction.oncomplete = () => resolve(records);
    transaction.onerror = () => reject(transaction.error || req.error);
    transaction.onabort = () => reject(transaction.error || new Error('Lectura del historial abortada.'));
  });
}
function saveRecord(record) {
  if (!storageReady || !db) return Promise.reject(new Error(storageError || 'El almacenamiento local no está disponible.'));
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).add(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('No se pudo guardar la evaluación.'));
    transaction.onabort = () => reject(transaction.error || new Error('Guardado abortado.'));
  });
}
function allLegacyRecords() {
  if (!storageReady || !db) return Promise.reject(new Error(storageError || 'El almacenamiento local no está disponible.'));
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(LEGACY_STORE, 'readonly');
    const request = transaction.objectStore(LEGACY_STORE).getAll();
    let records = [];
    request.onsuccess = () => { records = request.result || []; };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve(records);
    transaction.onerror = () => reject(transaction.error || request.error);
    transaction.onabort = () => reject(transaction.error || new Error('Lectura del archivo histórico abortada.'));
  });
}
function mergeLegacyWeatherRecords(records, origin = 'respaldo JSON importado', importedUnverified = true) {
  if (!storageReady || !db) return Promise.reject(new Error(storageError || 'El almacenamiento local no está disponible.'));
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(LEGACY_STORE, 'readwrite');
    const store = transaction.objectStore(LEGACY_STORE);
    const importedAt = new Date().toISOString();
    const normalized = records.map((record, index) => normalizeLegacyWeatherRecord(record, index, importedAt, origin, importedUnverified)).filter(Boolean);
    const rejected = records.length - normalized.length;
    let added = 0;
    let index = 0;
    const next = () => {
      if (index >= normalized.length) return;
      const record = normalized[index++];
      const request = store.get(record.id);
      request.onsuccess = () => {
        if (!request.result) {
          store.add(record);
          added++;
        }
        next();
      };
      request.onerror = () => transaction.abort();
    };
    next();
    transaction.oncomplete = () => resolve({ added, rejected, duplicates: normalized.length - added });
    transaction.onerror = () => reject(transaction.error || new Error('No se pudo conservar el historial anterior.'));
    transaction.onabort = () => reject(transaction.error || new Error('Se canceló la conservación del historial anterior.'));
  });
}
async function migrateLegacyHistory() {
  let databaseRecords = [];
  try { databaseRecords = await readLegacyDatabaseRecords(indexedDB); }
  catch (error) { console.warn('No se pudo leer la base histórica v0.2.0:', error); }
  const localRecords = readLegacyLocalStorage(window.localStorage);
  const sourceRecords = [...databaseRecords, ...localRecords].filter(isLegacyWeatherRecord);
  if (!sourceRecords.length) return 0;
  const result = await mergeLegacyWeatherRecords(sourceRecords, 'migración local automática desde v0.2.0', false);
  return result.added;
}
function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function isValidImportedRecord(record) {
  if (!isPlainObject(record) || typeof record.id !== 'string' || !record.id.trim() ||
      !isPlainObject(record.input) || !isPlainObject(record.input.vessel) ||
      !isPlainObject(record.result) || !VALID_STATUSES.includes(record.result.status)) return false;
  const result = record.result;
  // Validate array members as well as the arrays themselves. A malformed JSON
  // backup must not crash history rendering or DOCX generation after import.
  return Array.isArray(result.sectorResults) && result.sectorResults.every(item =>
      isPlainObject(item) && typeof item.sector === 'string' && typeof item.status === 'string') &&
    Array.isArray(result.accessResults) && result.accessResults.every(item =>
      isPlainObject(item) && typeof item.name === 'string' && typeof item.status === 'string') &&
    Array.isArray(result.findings) && result.findings.every(item =>
      isPlainObject(item) && typeof item.kind === 'string' && typeof item.rule === 'string' && typeof item.detail === 'string') &&
    Array.isArray(result.incomplete) && result.incomplete.every(item => typeof item === 'string');
}
function mergeRecords(records) {
  if (!storageReady || !db) return Promise.reject(new Error(storageError || 'El almacenamiento local no está disponible.'));
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    const store = transaction.objectStore(STORE);
    const valid = records.filter(isValidImportedRecord);
    const rejected = records.length - valid.length;
    let added = 0;
    let index = 0;
    const importedAt = new Date().toISOString();
    const next = () => {
      if (index >= valid.length) return;
      const record = valid[index++];
      const req = store.get(record.id);
      req.onsuccess = () => {
        if (!req.result) {
          // JSON backups are editable and unsigned. Preserve the record, but mark
          // its provenance so history and DOCX never imply authenticated integrity.
          store.add({ ...record, importedUnverified: true, importedAt });
          added++;
        }
        next();
      };
      req.onerror = () => transaction.abort();
    };
    next();
    transaction.oncomplete = () => resolve({ added, rejected });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Se canceló la transacción.'));
  });
}
function localDateTime() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}
function setStatus(status) {
  const badge = $('statusBadge');
  badge.textContent = status;
  badge.className = 'status';
  if (status === 'PROHIBIDO') badge.classList.add('prohibited');
  else if (status === 'RESTRICCIÓN') badge.classList.add('restriction');
  else if (status === 'INCOMPLETO') badge.classList.add('incomplete');
  else if (status === 'PRECAUCIÓN') badge.classList.add('precaution');
  else badge.classList.add('ok');
}
function makeSectorUI() {
  const grid = $('sectorGrid');
  grid.innerHTML = '';
  for (const sector of SECTORS) {
    const card = document.createElement('div');
    card.className = 'sectorcard disabled';
    card.dataset.sector = sector;
    card.innerHTML = `<div class="sectorhead"><input type="checkbox" class="sectorSelect" checked aria-label="Seleccionar sector ${sector}"><strong>Sector ${sector}</strong></div><div class="sectorinputs"><label>Viento (kn)<input class="wind" type="number" min="0" step="0.1" placeholder="kn" inputmode="decimal"></label><label>Altura de ola (m)<input class="waves" type="number" min="0" step="0.01" placeholder="m" inputmode="decimal"></label></div>`;
    const checkbox = card.querySelector('.sectorSelect');
    checkbox.checked = false;
    checkbox.addEventListener('change', () => { card.classList.toggle('disabled', !checkbox.checked); updateSectorToggleLabel(); invalidate(); });
    card.querySelectorAll('input').forEach(input => input.addEventListener('input', invalidate));
    grid.append(card);
  }
}
function updateSectorToggleLabel() {
  const checkboxes = [...document.querySelectorAll('.sectorSelect')];
  $('sectorToggleBtn').textContent = checkboxes.length && checkboxes.every(checkbox => checkbox.checked) ? 'Desmarcar todos' : 'Marcar todos';
}
function makeAccessUI() {
  const list = $('accessList');
  list.innerHTML = '';
  for (const access of ACCESS_CATALOG) {
    const row = document.createElement('div');
    row.className = 'accessrow';
    row.dataset.id = access.id;
    row.dataset.manualSelected = 'false';
    row.dataset.routeRequired = 'false';
    row.innerHTML = `<label class="accesscheck"><input type="checkbox" class="accessSelect"><span><strong>${escapeHtml(access.name)}</strong><small>${escapeHtml(access.port)} · límite meteorológico F${access.limitF} (≤${BEAUFORT_MAX_KNOTS[access.limitF]} kn)</small><small class="routeRequiredNote hidden">Requerido por la ruta/operación seleccionada</small></span></label><select class="accessSector" aria-label="Sector de viento para ${escapeHtml(access.name)}" disabled><option value="">Vincular con un sector…</option>${SECTORS.map(sector => `<option value="${sector}">Sector ${sector}</option>`).join('')}</select>`;
    const checkbox = row.querySelector('.accessSelect');
    const select = row.querySelector('.accessSector');
    checkbox.addEventListener('change', () => {
      row.dataset.manualSelected = checkbox.checked ? 'true' : 'false';
      select.disabled = !checkbox.checked;
      if (!checkbox.checked) select.value = '';
      invalidate();
    });
    select.addEventListener('change', invalidate);
    list.append(row);
  }
}
function updateRouteAccessRequirements() {
  const route = $('route').value;
  const routeConfig = ROUTE_ACCESS_REQUIREMENTS[route];
  const variantSelect = $('routeVariant');
  let requiredIds = [];
  if (routeConfig?.variants) {
    variantSelect.disabled = false;
    const variant = variantSelect.value;
    requiredIds = routeConfig.variants[variant] ? [...routeConfig.variants[variant]] : [...routeConfig.common];
  } else {
    variantSelect.disabled = true;
    variantSelect.value = 'NA';
    requiredIds = routeConfig?.NA ? [...routeConfig.NA] : [];
  }
  for (const row of document.querySelectorAll('.accessrow')) {
    const required = requiredIds.includes(row.dataset.id);
    const checkbox = row.querySelector('.accessSelect');
    const select = row.querySelector('.accessSector');
    const note = row.querySelector('.routeRequiredNote');
    if (required) {
      checkbox.checked = true;
      checkbox.disabled = true;
      select.disabled = false;
      note.classList.remove('hidden');
      row.classList.add('route-required');
    } else {
      if (row.dataset.routeRequired === 'true') {
        checkbox.checked = row.dataset.manualSelected === 'true';
        if (!checkbox.checked) select.value = '';
      }
      checkbox.disabled = false;
      select.disabled = !checkbox.checked;
      note.classList.add('hidden');
      row.classList.remove('route-required');
    }
    row.dataset.routeRequired = required ? 'true' : 'false';
  }
  const names = requiredIds.map(id => ACCESS_CATALOG.find(item => item.id === id)?.name).filter(Boolean);
  if (routeConfig?.variants && !variantSelect.value) {
    $('routeAccessHint').textContent = `Seleccione la derrota recomendada para esta evaluación. Si ida y regreso usan variantes distintas, realice una evaluación por variante. Los accesos comunes ya exigidos son: ${names.join('; ')}. Canal de Monterrey solo se exige para la Derrota Sudeste; la Derrota Noroeste utiliza Canal del Hacha.`;
  } else if (routeConfig?.variants && variantSelect.value === 'NW') {
    $('routeAccessHint').textContent = `Derrota Noroeste seleccionada. Accesos locales obligatorios: ${names.join('; ')}. No se identificó en el texto revisado del Libro de Calados 2026 un límite meteorológico local específico para Canal del Hacha; el prototipo no inventa uno y aplica el Art. 4 por los sectores seleccionados.`;
  } else if (routeConfig?.variants && variantSelect.value === 'SE') {
    $('routeAccessHint').textContent = `Derrota Sudeste seleccionada. Accesos locales obligatorios: ${names.join('; ')}. Vincule cada acceso con el sector correspondiente y añada cualquier muelle/instalación aplicable.`;
  } else if (route === ROUTES.CAYO_LARGO) {
    $('routeAccessHint').textContent = `La operación exige evaluar: ${names.join('; ')}. Vincule el fondeadero con el sector correspondiente y seleccione cualquier otra operación local aplicable.`;
  } else if (route === ROUTES.OTHER) {
    $('routeAccessHint').textContent = 'Esta ruta no tiene accesos preseleccionados. Revise el catálogo completo y seleccione todos los accesos/operaciones aplicables; si ninguno corresponde, confirme igualmente la revisión.';
  } else {
    $('routeAccessHint').textContent = 'Revise el catálogo y seleccione los accesos/operaciones locales aplicables.';
  }
}
function getInput() {
  const sectors = [];
  document.querySelectorAll('.sectorcard').forEach(card => {
    if (card.querySelector('.sectorSelect').checked) {
      sectors.push({
        sector: card.dataset.sector,
        windKnots: card.querySelector('.wind').value === '' ? null : Number(card.querySelector('.wind').value),
        wavesM: card.querySelector('.waves').value === '' ? null : Number(card.querySelector('.waves').value)
      });
    }
  });
  const accesses = [];
  document.querySelectorAll('.accessrow').forEach(row => {
    if (row.querySelector('.accessSelect').checked) {
      const item = ACCESS_CATALOG.find(access => access.id === row.dataset.id);
      accesses.push({ ...item, sector: row.querySelector('.accessSector').value || null });
    }
  });
  const localEvaluation = $('evalDate').value;
  return {
    route: $('route').value,
    routeVariant: $('routeVariant').value,
    evaluatedAt: localEvaluation ? new Date(localEvaluation).toISOString() : new Date().toISOString(),
    vessel: {
      name: $('vesselName').value.trim(),
      type: $('vesselType').value.trim(),
      ab: $('ab').value === '' ? null : Number($('ab').value),
      lengthM: $('lengthM').value === '' ? null : Number($('lengthM').value)
    },
    engineVersion: ENGINE_VERSION,
    forecastSource: $('forecastSource').value.trim(),
    forecastValidity: $('forecastValidity').value.trim(),
    accessReviewConfirmed: $('accessReviewConfirmed').checked,
    sectors,
    accesses,
    notes: $('notes').value.trim()
  };
}
function invalidate() {
  const hasVisibleResult = !$('resultPanel').classList.contains('hidden');
  if (currentEvaluation) currentEvaluation = null;
  $('saveBtn').disabled = true;
  $('docxBtn').disabled = true;
  if (hasVisibleResult) {
    $('resultPanel').classList.add('hidden');
    $('resultSummary').innerHTML = '';
    $('resultDetails').innerHTML = '';
    $('statusBadge').textContent = '';
  }
  $('saveHint').textContent = 'Se modificaron datos: vuelva a evaluar antes de guardar o generar el reporte.';
  $('evaluationState').textContent = hasVisibleResult ? 'Datos modificados: el resultado anterior se descartó. Evalúe de nuevo.' : '';
}
function formatKnots(value) { return value === null || value === undefined ? '—' : `${value} kn`; }
function renderResult(input, result) {
  $('resultPanel').classList.remove('hidden');
  setStatus(result.status);
  const classification = result.classification.category || 'No determinada';
  let warning;
  if (result.status === 'SIN RESTRICCIÓN DETECTADA') warning = 'No se detectaron excedencias en los datos introducidos. Esto NO constituye autorización para navegar.';
  else if (result.status === 'PROHIBIDO') warning = 'Se excede el Art. 4 en al menos un sector seleccionado. No se recomienda navegar; la decisión corresponde a la autoridad competente.';
  else if (result.status === 'RESTRICCIÓN') warning = 'Se excede una limitación meteorológica local en uno o más accesos seleccionados; revise la operación afectada.';
  else if (result.status === 'PRECAUCIÓN') warning = 'Uno o más parámetros están exactamente en el límite operativo. Mantenga vigilancia y confirme el pronóstico.';
  else warning = 'Faltan datos o hay datos inválidos. Esta evaluación está incompleta y no permite una conclusión definitiva.';
  const accessSummary = input.accesses?.length ? `${input.accesses.length} acceso(s)/operación(es) seleccionada(s)` : (input.accessReviewConfirmed ? 'Catálogo revisado; no se identificaron accesos locales aplicables.' : 'No se revisó el catálogo de accesos locales.');
  const accessReview = input.accessReviewConfirmed ? 'Confirmada' : 'No confirmada';
  const routeVariantLabel = ROUTE_VARIANTS[input.routeVariant] || 'No seleccionada';
  $('resultSummary').innerHTML = `<div class="resultline ${result.status === 'PROHIBIDO' ? 'alert' : ['RESTRICCIÓN','PRECAUCIÓN','INCOMPLETO'].includes(result.status) ? 'warn' : ''}"><h4>${warning}</h4><p>Buque: <strong>${escapeHtml(input.vessel.name)}</strong> · Categoría: ${classification} · Ruta/operación: ${escapeHtml(input.route)} · Derrota: ${escapeHtml(routeVariantLabel)}</p><p>Sectores considerados: ${input.sectors.map(item => `Sector ${escapeHtml(item.sector)}`).join(', ') || 'ninguno'}</p><p>Accesos/operaciones locales: ${escapeHtml(accessSummary)}</p><p>Revisión del catálogo de accesos: <strong>${accessReview}</strong></p><p>Umbral DSIM aplicado: viento &gt; ${result.windLimitKnots ?? '—'} kn y/o altura de ola &gt; ${result.waveLimitM ?? '—'} m.</p></div>`;
  let html = '<h3>Sectores de la derrota evaluados</h3><table class="resulttable"><thead><tr><th>Sector</th><th>Viento</th><th>Altura de ola</th><th>Resultado</th></tr></thead><tbody>';
  for (const sector of result.sectorResults) html += `<tr><td>${escapeHtml(sector.sector)}</td><td>${formatKnots(sector.windKnots)}</td><td>${sector.wavesM === null ? '—' : `${sector.wavesM} m`}</td><td>${escapeHtml(sector.status)}</td></tr>`;
  html += '</tbody></table>';
  if (result.accessResults.length) {
    html += '<h3>Accesos y operaciones seleccionados</h3><table class="resulttable"><thead><tr><th>Acceso</th><th>Sector vinculado</th><th>Viento</th><th>Límite</th><th>Estado</th></tr></thead><tbody>';
    for (const access of result.accessResults) html += `<tr><td>${escapeHtml(access.name)}</td><td>${escapeHtml(access.sector || '—')}</td><td>${formatKnots(access.windKnots)}</td><td>${access.limitF ? `F${access.limitF} (≤${BEAUFORT_MAX_KNOTS[access.limitF]} kn)` : '—'}</td><td>${escapeHtml(access.status)}</td></tr>`;
    html += '</tbody></table>';
  }
  if (result.findings.length) {
    html += '<h3>Hallazgos</h3>';
    for (const finding of result.findings) html += `<div class="resultline ${finding.kind === 'PROHIBIDO' ? 'alert' : 'warn'}"><strong>${escapeHtml(finding.kind)} · ${escapeHtml(finding.rule)}</strong><p>${escapeHtml(finding.detail)}</p></div>`;
  }
  if (result.incomplete.length) {
    html += '<h3>Datos pendientes</h3><ul>';
    for (const item of result.incomplete) html += `<li>${escapeHtml(item)}</li>`;
    html += '</ul>';
  }
  $('resultDetails').innerHTML = html;
  $('saveBtn').disabled = result.incomplete.length > 0 || !storageReady;
  $('docxBtn').disabled = false;
  $('saveHint').textContent = !storageReady
    ? 'El almacenamiento local no está disponible; puede generar el DOCX, pero no guardar ni respaldar el historial.'
    : result.incomplete.length > 0
      ? 'No se permite guardar si faltan datos, aunque se haya detectado una prohibición. Puede generar un DOCX que consigne los datos pendientes.'
      : 'Guarde expresamente para incorporar esta evaluación al historial. Solo se guardará si los datos permanecen sin cambios.';
}
function validateForm() {
  const name = $('vesselName').value.trim();
  const abText = $('ab').value;
  const lengthText = $('lengthM').value;
  const vesselTypeText = $('vesselType').value.trim();
  const vesselType = vesselTypeText.toLowerCase();
  const specialType = vesselType.includes('catamar') || vesselType.includes('aerodesliz');
  if (!name) { alert('Complete la identificación del buque.'); return false; }
  if (!vesselTypeText) { alert('Indique el tipo real del buque.'); return false; }
  if (!$('forecastSource').value.trim()) { alert('Indique la fuente del pronóstico.'); return false; }
  if (!$('forecastValidity').value.trim()) { alert('Indique la emisión y el período de validez del pronóstico.'); return false; }
  const ab = abText === '' ? null : Number(abText);
  const length = lengthText === '' ? null : Number(lengthText);
  if ((ab !== null && (!Number.isFinite(ab) || ab < 0)) ||
      (length !== null && (!Number.isFinite(length) || length <= 0))) {
    alert('Verifique el AB y la eslora: el AB debe ser numérico y no negativo; la eslora debe ser numérica y mayor que cero.'); return false;
  }
  // Catamaranes/aerodeslizadores son Especial por tipo. Para otros buques,
  // AB < 100 o eslora < 24 m ya determina Especial por la regla OR del Art. 4.
  // En ambos casos se permite documentar el dato conocido, pero el motor deja
  // INCOMPLETO y bloquea el guardado si falta la otra dimensión.
  const knownSpecialSize = (ab !== null && ab >= 0 && ab < 100) || (length !== null && length > 0 && length < 24);
  if (!specialType && !knownSpecialSize && (ab === null || length === null)) {
    alert('Complete AB y eslora para determinar la categoría del buque.'); return false;
  }
  if (!$('evalDate').value || Number.isNaN(new Date($('evalDate').value).getTime())) { alert('Indique una fecha y hora de evaluación válidas.'); return false; }
  if (!document.querySelectorAll('.sectorSelect:checked').length) { alert('Seleccione al menos un sector de pronóstico que cubra la derrota.'); return false; }
  return true;
}
function downloadBlob(blob, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  setTimeout(() => { URL.revokeObjectURL(url); link.remove(); }, 1200);
}
function downloadDocx(record, filename) {
  try { downloadBlob(buildDocx(record), filename); }
  catch (error) { alert('No se pudo generar el reporte DOCX: ' + error.message); }
}
function safeFilename(value) { return String(value || 'buque').replace(/[^a-z0-9_-]/gi, '_').slice(0, 30); }

$('evaluateBtn').addEventListener('click', () => {
  if (!validateForm()) return;
  const input = getInput();
  const result = evaluate(input);
  currentEvaluation = { input, result, signature: JSON.stringify(input) };
  renderResult(input, result);
  $('evaluationState').textContent = 'Resultado vigente para los datos actuales.';
  $('resultPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('saveBtn').addEventListener('click', async () => {
  if (!currentEvaluation || currentEvaluation.signature !== JSON.stringify(getInput())) {
    alert('Los datos cambiaron. Vuelva a evaluar.'); invalidate(); return;
  }
  try {
    await saveRecord(makeRecord(currentEvaluation.input, currentEvaluation.result));
    currentEvaluation = null;
    $('saveBtn').disabled = true;
    $('docxBtn').disabled = true;
    $('saveHint').textContent = 'Evaluación guardada en este dispositivo. El historial se conserva.';
    $('evaluationState').textContent = 'Evaluación guardada en el historial local.';
    await renderHistory();
    alert('Evaluación guardada.');
  } catch (error) { alert('No se pudo guardar: ' + error.message); }
});
$('docxBtn').addEventListener('click', () => {
  if (currentEvaluation) downloadDocx(currentEvaluation, 'SM_GOLFO_BATABANO_reporte.docx');
});
$('sectorToggleBtn').addEventListener('click', () => {
  const checkboxes = [...document.querySelectorAll('.sectorSelect')];
  const target = !(checkboxes.length && checkboxes.every(checkbox => checkbox.checked));
  checkboxes.forEach(checkbox => { checkbox.checked = target; checkbox.closest('.sectorcard').classList.toggle('disabled', !target); });
  updateSectorToggleLabel();
  invalidate();
});
$('resetBtn').addEventListener('click', () => {
  if (!confirm('¿Limpiar el formulario actual? Las evaluaciones guardadas no se afectan.')) return;
  $('evalForm').reset();
  $('evalDate').value = localDateTime();
  document.querySelectorAll('.sectorcard').forEach(card => { card.querySelector('.sectorSelect').checked = false; card.classList.add('disabled'); });
  updateSectorToggleLabel();
  document.querySelectorAll('.accessrow').forEach(row => {
    row.dataset.manualSelected = 'false';
    row.dataset.routeRequired = 'false';
    row.querySelector('.accessSelect').checked = false;
    row.querySelector('.accessSelect').disabled = false;
    row.querySelector('.accessSector').value = '';
    row.querySelector('.accessSector').disabled = true;
  });
  updateRouteAccessRequirements();
  $('accessReviewConfirmed').checked = false;
  currentEvaluation = null;
  $('resultPanel').classList.add('hidden');
  $('resultSummary').innerHTML = '';
  $('resultDetails').innerHTML = '';
  $('statusBadge').textContent = '';
  $('statusBadge').className = 'status';
  $('saveBtn').disabled = true;
  $('docxBtn').disabled = true;
  $('saveHint').textContent = 'Las evaluaciones guardadas se conservan en el historial.';
  $('evaluationState').textContent = 'Formulario reiniciado.';
});
function setTab(tab) {
  document.querySelectorAll('.tab').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
  document.querySelectorAll('.tabpage').forEach(page => page.classList.toggle('active', page.id === `${tab}Tab`));
  if (tab === 'history') renderHistory();
}
document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => setTab(button.dataset.tab)));
async function renderHistory() {
  if (!storageReady || !db) {
    $('historyCount').textContent = '—';
    $('historyList').innerHTML = `<p class="danger">${escapeHtml(storageError || 'El almacenamiento local no está disponible.')}</p>`;
    return;
  }
  let records, legacyRecords;
  try {
    records = await allRecords();
    legacyRecords = await allLegacyRecords();
  } catch (error) {
    storageReady = false;
    storageError = `Falló la lectura del historial local: ${error.message}. Guardado y respaldo quedan deshabilitados.`;
    db = null;
    $('exportBtn').disabled = true;
    $('importFile').disabled = true;
    $('refreshHistory').disabled = true;
    $('saveBtn').disabled = true;
    $('historyCount').textContent = '—';
    $('historyList').innerHTML = `<p class="danger">${escapeHtml(storageError)}</p>`;
    $('backupMessage').textContent = storageError;
    if (currentEvaluation) renderResult(currentEvaluation.input, currentEvaluation.result);
    return;
  }
  records.sort((a, b) => new Date(b.savedAt || b.result.evaluatedAt) - new Date(a.savedAt || a.result.evaluatedAt));
  legacyRecords.sort((a, b) => new Date(b.record?.createdAt || b.record?.issuedAt || b.importedAt) - new Date(a.record?.createdAt || a.record?.issuedAt || a.importedAt));
  $('historyCount').textContent = records.length + legacyRecords.length;
  const list = $('historyList');
  list.innerHTML = '';
  if (!records.length && !legacyRecords.length) {
    list.innerHTML = '<p class="muted">Todavía no hay evaluaciones ni registros meteorológicos históricos.</p>';
    return;
  }
  if (records.length) {
    const heading = document.createElement('h3');
    heading.textContent = 'Evaluaciones guardadas';
    list.append(heading);
  }
  for (const record of records) {
    const item = document.createElement('div');
    item.className = 'historyitem';
    const date = new Date(record.result.evaluatedAt || record.savedAt).toLocaleString();
    const status = VALID_STATUSES.includes(record.result.status) ? record.result.status : 'INCOMPLETO';
    const className = status === 'PROHIBIDO' ? 'prohibited' : status === 'RESTRICCIÓN' ? 'restriction' : status === 'INCOMPLETO' ? 'incomplete' : status === 'PRECAUCIÓN' ? 'precaution' : 'ok';
    const sectors = Array.isArray(record.result.sectorResults) ? record.result.sectorResults.map(sector => `Sector ${escapeHtml(sector.sector)}: ${escapeHtml(sector.status)}`).join(' | ') : '';
    const engineVersion = record.engineVersion || record.input?.engineVersion || record.result?.engineVersion;
    const engineLabel = engineVersion ? `Motor: ${escapeHtml(engineVersion)}` : 'ADVERTENCIA: versión del motor no registrada (expediente histórico)';
    const routeVariantLabel = ROUTE_VARIANTS[record.input.routeVariant] || 'Derrota no registrada';
    const accessReviewWarning = record.input.accessReviewConfirmed === true ? '' : '<p class="danger">ADVERTENCIA: no consta confirmación de revisión del catálogo de accesos locales.</p>';
    const importWarning = record.importedUnverified ? '<p class="danger">ADVERTENCIA: expediente importado desde JSON; contenido no autenticado ni verificado.</p>' : '';
    item.innerHTML = `<div class="historyitemhead"><div><strong>${escapeHtml(record.input.vessel?.name || 'Buque')}</strong><div class="muted">${escapeHtml(record.input.route || '')} · ${escapeHtml(routeVariantLabel)} · ${escapeHtml(date)}</div></div><span class="status ${className}">${escapeHtml(status)}</span></div><p class="muted">${escapeHtml(record.result.classification?.category || 'Sin categoría')} · ${sectors}</p><p class="muted">${engineLabel}</p>${accessReviewWarning}${importWarning}<div class="actions"><button class="secondary reportHistory">Generar reporte DOCX</button></div>`;
    item.querySelector('.reportHistory').addEventListener('click', () => downloadDocx(record, `SM_GOLFO_${safeFilename(record.input.vessel?.name)}_${date.replace(/[/:, ]/g, '-')}.docx`));
    list.append(item);
  }
  if (legacyRecords.length) {
    const heading = document.createElement('h3');
    heading.textContent = `Registros meteorológicos heredados de v0.2.0 (${legacyRecords.length})`;
    list.append(heading);
    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = 'Estos partes se conservaron sin recalcular. No son evaluaciones de ruta y no deben utilizarse como autorización ni como conclusión meteorológica actual.';
    list.append(note);
    for (const entry of legacyRecords) {
      const record = entry.record || {};
      const item = document.createElement('div');
      item.className = 'historyitem legacyhistoryitem';
      const dateValue = record.createdAt || record.issuedAt || entry.importedAt;
      const parsedDate = dateValue ? new Date(dateValue) : null;
      const date = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toLocaleString() : String(dateValue || 'Fecha no registrada');
      const wind = record.windKnots !== undefined && record.windKnots !== null ? `${record.windKnots} kn` : (record.windBeaufort !== undefined ? `Beaufort ${record.windBeaufort}` : 'No registrado');
      const sea = record.waveHeight !== undefined && record.waveHeight !== null ? `${record.waveHeight} m` : (record.seaDouglas !== undefined ? `Douglas ${record.seaDouglas}` : 'No registrado');
      const provenance = entry.importedUnverified ? '<p class="danger">Importado desde JSON; autoría e integridad no autenticadas.</p>' : '<p class="muted">Recuperado del almacenamiento local anterior; contenido conservado sin recalcular.</p>';
      item.innerHTML = `<div class="historyitemhead"><div><strong>${escapeHtml(record.source || 'Parte meteorológico histórico')}</strong><div class="muted">${escapeHtml(record.mode === 'demo' ? 'Escenario sintético — no es pronóstico' : 'Registro meteorológico anterior')} · ${escapeHtml(date)} · Sector ${escapeHtml(record.sector || 'No asignado')}</div></div><span class="status incomplete">NO EVALUADO</span></div><p class="muted">Viento: ${escapeHtml(wind)} · Estado de la mar: ${escapeHtml(sea)}</p><p class="muted">${escapeHtml(record.notes || 'Sin observaciones conservadas.')}</p>${provenance}<p class="danger">Registro v0.2.0 preservado sin evaluación de ruta, sin verificar vigencia y sin recalcular.</p>`;
      list.append(item);
    }
  }
}
$('refreshHistory').addEventListener('click', renderHistory);
$('exportBtn').addEventListener('click', async () => {
  try {
    const records = await allRecords();
    const legacyRecords = await allLegacyRecords();
    const payload = { app: 'SM-GOLFO-BATABANÓ', formatVersion: 2, exportedAt: new Date().toISOString(), records, legacyRecords };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `SM_GOLFO_BATABANO_respaldo_${new Date().toISOString().slice(0, 10)}.json`);
    $('backupMessage').textContent = `Respaldo exportado: ${records.length} evaluación(es) y ${legacyRecords.length} registro(s) meteorológico(s) heredado(s).`;
  } catch (error) { $('backupMessage').textContent = 'No se pudo exportar el respaldo: ' + error.message; }
});
$('importFile').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const payload = JSON.parse(await file.text());
    const records = Array.isArray(payload) ? payload : payload.records;
    const extraLegacyRecords = !Array.isArray(payload) && Array.isArray(payload.legacyRecords) ? payload.legacyRecords : [];
    if (!Array.isArray(records)) throw new Error('El archivo no contiene una lista de registros válida.');
    const legacyInRecords = records.filter(record => isLegacyWeatherRecord(record) || isLegacyWeatherWrapper(record));
    const evaluationRecords = records.filter(record => !isLegacyWeatherRecord(record) && !isLegacyWeatherWrapper(record));
    const evaluationResult = await mergeRecords(evaluationRecords);
    const legacyResult = await mergeLegacyWeatherRecords([...legacyInRecords, ...extraLegacyRecords], 'respaldo JSON importado', true);
    const added = evaluationResult.added + legacyResult.added;
    const rejected = evaluationResult.rejected + legacyResult.rejected;
    const duplicates = (evaluationRecords.length - evaluationResult.added - evaluationResult.rejected) + legacyResult.duplicates;
    await renderHistory();
    $('backupMessage').textContent = `Importación completada: ${added} registro(s) nuevo(s); ${duplicates} duplicado(s) omitido(s); ${rejected} registro(s) inválido(s) rechazado(s). El historial existente no se borró.`;
  } catch (error) { $('backupMessage').textContent = 'Error de importación: ' + error.message; }
  finally { event.target.value = ''; }
});
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredInstall = event; $('installBtn').classList.remove('hidden'); });
$('installBtn').addEventListener('click', async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  $('installBtn').classList.add('hidden');
});
for (const id of ['evalDate', 'vesselName', 'vesselType', 'ab', 'lengthM', 'forecastSource', 'forecastValidity', 'notes']) $(id).addEventListener('input', invalidate);
$('route').addEventListener('change', () => {
  $('routeVariant').value = ROUTE_ACCESS_REQUIREMENTS[$('route').value]?.variants ? '' : 'NA';
  $('accessReviewConfirmed').checked = false;
  updateRouteAccessRequirements();
  invalidate();
});
$('routeVariant').addEventListener('change', () => {
  $('accessReviewConfirmed').checked = false;
  updateRouteAccessRequirements();
  invalidate();
});
$('accessReviewConfirmed').addEventListener('change', invalidate);

makeSectorUI();
makeAccessUI();
updateRouteAccessRequirements();
updateSectorToggleLabel();
$('evalDate').value = localDateTime();
// Registrar la PWA independientemente de IndexedDB: un fallo de almacenamiento
// no debe impedir que el shell y los recursos estáticos queden disponibles offline.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(error => {
    console.warn('No se pudo registrar el Service Worker:', error);
    $('evaluationState').textContent = 'No se pudo registrar el componente offline. Compruebe la publicación HTTPS y vuelva a cargar.';
  });
}
try {
  db = await openDB();
  storageReady = true;
  storageError = '';
  $('exportBtn').disabled = false;
  $('importFile').disabled = false;
  $('refreshHistory').disabled = false;
  const migratedLegacyCount = await migrateLegacyHistory().catch(error => {
    console.warn('No se pudo completar la migración del historial anterior:', error);
    return 0;
  });
  if (migratedLegacyCount > 0) $('backupMessage').textContent = `Se recuperaron ${migratedLegacyCount} registro(s) meteorológico(s) heredado(s) de v0.2.0. El almacenamiento original se dejó intacto.`;
  await renderHistory();
  if (currentEvaluation) renderResult(currentEvaluation.input, currentEvaluation.result);
} catch (error) {
  storageReady = false;
  db = null;
  storageError = `No se pudo abrir el almacenamiento local: ${error.message}. El historial, guardado y respaldo no están disponibles.`;
  $('exportBtn').disabled = true;
  $('importFile').disabled = true;
  $('refreshHistory').disabled = true;
  $('historyList').innerHTML = `<p class="danger">${escapeHtml(storageError)}</p>`;
  $('backupMessage').textContent = storageError;
  if (currentEvaluation) renderResult(currentEvaluation.input, currentEvaluation.result);
}
