// Zapis danych: IndexedDB (duży limit), a gdy niedostępne — localStorage.
// Chcesz w przyszłości synchronizację z serwerem? Wystarczy podmienić read/write.

const DB_NAME = 'sigmadaynote';
const STORE = 'kv';
const KEY = 'state';

let dbPromise;

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function run(mode, action) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  }));
}

const useIdb = typeof indexedDB !== 'undefined';

export async function read() {
  if (useIdb) return run('readonly', (s) => s.get(KEY));
  const raw = localStorage.getItem(DB_NAME);
  return raw ? JSON.parse(raw) : undefined;
}

export async function write(value) {
  if (useIdb) await run('readwrite', (s) => s.put(value, KEY));
  else localStorage.setItem(DB_NAME, JSON.stringify(value));
}
