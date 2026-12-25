// Zdjęcia i rysunki. Trzymamy je w osobnej bazie IndexedDB, żeby zapis zwykłych
// danych pozostał szybki. We wpisie jest tylko identyfikator obrazu.

const DB_NAME = 'sigmadaynote-media';
const STORE = 'media';
export const MAX_SIDE = 1600;
const DAY = 24 * 60 * 60 * 1000;

const cache = new Map();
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

// Tylko zwykłe obrazy zakodowane w base64 (ważne przy imporcie cudzej kopii).
export const isImageData = (value) => typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);

export async function putMedia(id, data) {
  await run('readwrite', (s) => s.put({ data, createdAt: Date.now() }, id));
  cache.set(id, data);
}

export async function getMedia(id) {
  if (!cache.has(id)) {
    const item = await run('readonly', (s) => s.get(id));
    if (item) cache.set(id, item.data);
  }
  return cache.get(id);
}

// Usuwa obrazy, których nie używa żaden wpis. Świeże zostają: mogą należeć
// do jeszcze niezapisanego formularza w innej karcie.
export async function cleanMedia(used) {
  const keys = await run('readonly', (s) => s.getAllKeys());
  for (const key of keys) {
    if (used.has(key)) continue;
    const item = await run('readonly', (s) => s.get(key));
    if (item && Date.now() - item.createdAt > DAY) await run('readwrite', (s) => s.delete(key));
  }
}

export async function clearMedia() {
  cache.clear();
  await run('readwrite', (s) => s.clear());
}

// Zdjęcie z aparatu zmniejszamy i kompresujemy przed zapisem.
export async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // przezroczyste PNG nie zrobi się czarne
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.75);
}

// Każdy <img data-media="id"> dostaje obraz, gdy tylko pojawi się na ekranie.
export function watchImages() {
  const fill = () => document.querySelectorAll('img[data-media]:not([src])').forEach((img) => {
    img.setAttribute('src', '');
    getMedia(img.dataset.media).then((data) => { if (data) img.src = data; }).catch(console.error);
  });
  new MutationObserver(fill).observe(document.body, { childList: true, subtree: true });
  fill();
}
