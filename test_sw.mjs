import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
const listeners = new Map();
const store = new Map();
const origin = 'https://sm-golfo.test';
let skipWaitingCalled = false;
let claimCalled = false;
let fetchShouldFail = false;

function normalize(value) {
  const raw = typeof value === 'string' ? value : value.url;
  return new URL(raw, origin + '/').href;
}
class FakeCache {
  constructor(name) { this.name = name; this.items = new Map(); }
  async addAll(items) { for (const item of items) this.items.set(normalize(item), {url:normalize(item),status:200,body:`cache:${normalize(item)}`,clone(){return {...this}}}); }
  async match(request) { return this.items.get(normalize(request)); }
  async put(request, response) { if (normalize(request).endsWith('/uncacheable.js')) throw new Error('quota'); this.items.set(normalize(request), response); }
}
const caches = {
  async open(name) { if (!store.has(name)) store.set(name, new FakeCache(name)); return store.get(name); },
  async keys() { return [...store.keys()]; },
  async delete(name) { return store.delete(name); },
  async match(request) { for (const cache of store.values()) { const response=await cache.match(request); if(response) return response; } return undefined; }
};
const self = {
  location: {origin},
  clients: {async claim(){claimCalled=true;}},
  skipWaiting(){skipWaitingCalled=true;},
  addEventListener(name, callback){listeners.set(name,callback);}
};
const context = {self,caches,URL,Response,location:{origin},fetch:async request=>{
  if(fetchShouldFail) throw new Error('offline');
  return {url:normalize(request),status:200,body:`network:${normalize(request)}`,ok:true,clone(){return {...this}}};
}};
vm.runInNewContext(source, context, {filename:'sw.js'});
assert.ok(listeners.has('install') && listeners.has('activate') && listeners.has('fetch'));

let installPromise;
listeners.get('install')({waitUntil(p){installPromise=p;}});
await installPromise;
assert.ok(skipWaitingCalled);
const current='sm-golfo-v0513-cache';
assert.ok(store.has(current));
for (const asset of ['./','./index.html','./styles.css','./app.js','./engine.js','./docx.js','./legacy.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png']) assert.ok((await caches.match(asset)), `precache missing ${asset}`);

await caches.open('sm-golfo-old-cache');
const unrelated=await caches.open('unrelated-cache');
await unrelated.put(origin+'/missing.js',{url:origin+'/missing.js',status:200,body:'stale-unrelated-cache'});
let activatePromise;
listeners.get('activate')({waitUntil(p){activatePromise=p;}});
await activatePromise;
assert.ok(claimCalled);
assert.deepEqual(await caches.keys(),[current,'unrelated-cache']);

function fetchEvent(url, method='GET', mode='cors') { return {request:{url,method,mode},responsePromise:null,respondWith(p){this.responsePromise=Promise.resolve(p);}}; }
const cachedEvent=fetchEvent(origin+'/styles.css');
listeners.get('fetch')(cachedEvent);
assert.ok(cachedEvent.responsePromise);
assert.equal((await cachedEvent.responsePromise).body,`cache:${origin}/styles.css`);
const external=fetchEvent('https://other.test/data.json'); listeners.get('fetch')(external); assert.equal(external.responsePromise,null);
const post=fetchEvent(origin+'/upload','POST'); listeners.get('fetch')(post); assert.equal(post.responsePromise,null);
const fresh=fetchEvent(origin+'/new-resource.js'); listeners.get('fetch')(fresh);
const freshResponse=await fresh.responsePromise;
assert.equal(freshResponse.body,`network:${origin}/new-resource.js`);
assert.equal((await caches.match(origin+'/new-resource.js')).body,freshResponse.body);
const cacheWriteFailure=fetchEvent(origin+'/uncacheable.js'); listeners.get('fetch')(cacheWriteFailure);
assert.equal((await cacheWriteFailure.responsePromise).body,`network:${origin}/uncacheable.js`,'un fallo de caché no debe descartar una respuesta de red válida');
fetchShouldFail=true;
const offline=fetchEvent(origin+'/uncached-page','GET','navigate'); listeners.get('fetch')(offline);
assert.equal((await offline.responsePromise).body,`cache:${origin}/index.html`,'solo la navegación debe recibir index.html como fallback');
const missingStatic=fetchEvent(origin+'/missing.js','GET','cors'); listeners.get('fetch')(missingStatic);
const staticResponse=await missingStatic.responsePromise;
assert.equal(staticResponse.status,503,'un recurso estático ausente offline debe devolver 503 aunque exista en una caché ajena');
assert.match(await staticResponse.text(),/Recurso estático no disponible/);
console.log('PASS: service worker precache, activation cleanup, same-origin cache-first, network cache, external/non-GET bypass, navigation-only offline fallback and 503 for missing static resources.');
