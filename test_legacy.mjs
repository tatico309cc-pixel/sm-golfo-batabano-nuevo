import assert from 'node:assert/strict';
import {
  LEGACY_DB_NAME, LEGACY_DB_STORE, LEGACY_LOCAL_STORAGE_KEY,
  isLegacyWeatherRecord, isLegacyWeatherWrapper, normalizeLegacyWeatherRecord,
  readLegacyDatabaseRecords, readLegacyLocalStorage
} from '../legacy.js';

const oldRecord = {
  id: 'parte-001', mode: 'manual', source: 'Centro de Pronósticos',
  issuedAt: '2026-11-10T06:00:00', validFrom: '2026-11-10T06:00:00',
  validTo: '2026-11-10T12:00:00', sector: 'C', windDirection: 'NE',
  windBeaufort: 4, windKnots: 16, seaDouglas: 3, waveHeight: 1.2,
  waveDirection: 'E', notes: 'Parte anterior', createdAt: '2026-11-10T06:05:00'
};

assert.equal(isLegacyWeatherRecord(oldRecord), true);
assert.equal(isLegacyWeatherRecord({id:'not-legacy',input:{},result:{}}), false);
const migrated = normalizeLegacyWeatherRecord(oldRecord, 0, '2026-11-29T00:00:00Z', 'migración local', false);
assert.equal(migrated.id, 'legacy-v0.2.0:parte-001');
assert.equal(migrated.sourceVersion, '0.2.0');
assert.equal(migrated.importedUnverified, false);
assert.deepEqual(migrated.record, oldRecord);
assert.equal('result' in migrated, false, 'un parte meteorológico antiguo no debe convertirse en evaluación');
const wrapper = normalizeLegacyWeatherRecord(migrated, 0, '2026-11-29T01:00:00Z', 'backup', true);
assert.equal(isLegacyWeatherWrapper(migrated), true);
assert.equal(wrapper.id, migrated.id, 'el identificador debe ser estable para evitar duplicados');
assert.equal(wrapper.importedUnverified, true, 'un archivo JSON importado debe marcarse como no autenticado');

let openCalls = 0;
const noDb = { databases: async () => [], open(){ openCalls++; throw new Error('no debe abrirse'); } };
assert.deepEqual(await readLegacyDatabaseRecords(noDb), []);
assert.equal(openCalls, 0);

const fakeDb = {
  objectStoreNames: { contains: name => name === LEGACY_DB_STORE },
  transaction(name, mode) {
    assert.equal(name, LEGACY_DB_STORE); assert.equal(mode, 'readonly');
    const tx = { oncomplete:null, onerror:null, onabort:null, objectStore(){ return { getAll(){
      const request = {result:null,onsuccess:null,onerror:null};
      queueMicrotask(() => { request.result = [oldRecord]; request.onsuccess?.(); tx.oncomplete?.(); });
      return request;
    } }; } };
    return tx;
  },
  close(){ this.closed = true; }
};
const fakeIndexedDB = {
  databases: async () => [{name:LEGACY_DB_NAME,version:1}],
  open(name) {
    assert.equal(name, LEGACY_DB_NAME);
    const request = {result:fakeDb,onsuccess:null,onerror:null,onupgradeneeded:null};
    queueMicrotask(() => request.onsuccess?.());
    return request;
  }
};
assert.deepEqual(await readLegacyDatabaseRecords(fakeIndexedDB), [oldRecord]);
assert.equal(fakeDb.closed, true);

const storage = { getItem(key){ assert.equal(key, LEGACY_LOCAL_STORAGE_KEY); return JSON.stringify([oldRecord,{bad:true}]); } };
assert.deepEqual(readLegacyLocalStorage(storage), [oldRecord]);
const brokenStorage = { getItem(){ return '{broken'; } };
assert.deepEqual(readLegacyLocalStorage(brokenStorage), []);
console.log('PASS: reconocimiento, migración estable y no destructiva de registros v0.2.0, lectura IndexedDB heredada y respaldo local; sin recalcular evaluaciones.');
