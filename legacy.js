export const LEGACY_DB_NAME = 'sm-golfo-batabano';
export const LEGACY_DB_STORE = 'records';
export const LEGACY_LOCAL_STORAGE_KEY = 'sm-golfo-records';

const LEGACY_FIELDS = [
  'source', 'mode', 'issuedAt', 'validFrom', 'validTo', 'windDirection',
  'windBeaufort', 'windKnots', 'seaDouglas', 'waveHeight', 'waveDirection', 'createdAt'
];

function isLegacyPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function isLegacyWeatherRecord(value) {
  return isLegacyPlainObject(value) && !('input' in value && 'result' in value) &&
    LEGACY_FIELDS.filter(field => Object.prototype.hasOwnProperty.call(value, field)).length >= 2;
}

export function isLegacyWeatherWrapper(value) {
  return isLegacyPlainObject(value) && value.sourceVersion === '0.2.0' && isLegacyWeatherRecord(value.record);
}

function stableAnonymousId(record) {
  const source = JSON.stringify(record);
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `sin-id-${(hash >>> 0).toString(16)}`;
}

export function normalizeLegacyWeatherRecord(value, index = 0, importedAt = new Date().toISOString(), origin = 'respaldo JSON importado', importedUnverified = true) {
  const wrapper = isLegacyWeatherWrapper(value) ? value : null;
  const record = wrapper ? wrapper.record : value;
  if (!isLegacyWeatherRecord(record)) return null;
  const originalId = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : stableAnonymousId(record, index);
  return {
    id: `legacy-v0.2.0:${originalId}`,
    originalId,
    sourceVersion: '0.2.0',
    origin: wrapper?.origin || origin,
    importedAt,
    importedUnverified: wrapper ? true : importedUnverified,
    record: structuredClone(record)
  };
}

export async function readLegacyDatabaseRecords(indexedDBApi = globalThis.indexedDB) {
  if (!indexedDBApi || typeof indexedDBApi.open !== 'function') return [];
  if (typeof indexedDBApi.databases === 'function') {
    const databases = await indexedDBApi.databases();
    if (!databases.some(database => database.name === LEGACY_DB_NAME)) return [];
  }
  return new Promise((resolve, reject) => {
    const request = indexedDBApi.open(LEGACY_DB_NAME);
    request.onupgradeneeded = event => {
      // If the old database does not exist, abort the version-0 upgrade instead
      // of creating an empty legacy database. Existing databases are untouched.
      if (event.oldVersion === 0) event.target.transaction.abort();
    };
    request.onsuccess = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(LEGACY_DB_STORE)) {
        database.close?.();
        resolve([]);
        return;
      }
      try {
        const transaction = database.transaction(LEGACY_DB_STORE, 'readonly');
        const read = transaction.objectStore(LEGACY_DB_STORE).getAll();
        let records = [];
        read.onsuccess = () => { records = Array.isArray(read.result) ? read.result : []; };
        read.onerror = () => { database.close?.(); reject(read.error || new Error('No se pudo leer el historial anterior.')); };
        transaction.oncomplete = () => { database.close?.(); resolve(records); };
        transaction.onerror = () => { database.close?.(); reject(transaction.error || new Error('Falló la lectura del historial anterior.')); };
        transaction.onabort = () => { database.close?.(); reject(transaction.error || new Error('Se canceló la lectura del historial anterior.')); };
      } catch (error) {
        database.close?.();
        reject(error);
      }
    };
    request.onerror = () => {
      if (request.error?.name === 'AbortError') resolve([]);
      else reject(request.error || new Error('No se pudo abrir la base anterior.'));
    };
  });
}

export function readLegacyLocalStorage(storage = globalThis.localStorage) {
  if (!storage) return [];
  try {
    const value = JSON.parse(storage.getItem(LEGACY_LOCAL_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter(isLegacyWeatherRecord) : [];
  } catch {
    return [];
  }
}
