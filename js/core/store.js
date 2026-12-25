// Jedno źródło prawdy o danych aplikacji.
// Po każdej zmianie wywołaj commit() — zapisze dane i odświeży ekran.

import * as storage from './storage.js';
import { normalize, DATA_VERSION } from './migrations.js';
import { setLang } from './i18n.js';
import { defaultSchemas } from '../data/templates.js';

export let state;

const listeners = new Set();
let errorHandler = console.error;
let queue = Promise.resolve();
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('sigmadaynote') : null;

export const subscribe = (fn) => listeners.add(fn);
export const onStorageError = (fn) => { errorHandler = fn; };
const emit = () => listeners.forEach((fn) => fn());

export const freshState = (settings) =>
  normalize({ version: DATA_VERSION, settings, schemas: defaultSchemas(), records: [], reminders: [] });

export async function load() {
  // Błąd odczytu celowo przerywa start: nie wolno nadpisać danych pustymi.
  const saved = await storage.read();
  state = saved ? normalize(saved) : freshState();
  setLang(state.settings.lang);
}

export function commit() {
  const snapshot = JSON.parse(JSON.stringify(state));
  queue = queue
    .then(() => storage.write(snapshot))
    .then(() => channel?.postMessage('changed'))
    .catch((err) => errorHandler(err));
  emit();
  return queue;
}

export function replaceState(data) {
  state = normalize(data);
  setLang(state.settings.lang);
  return commit();
}

// Inna karta przeglądarki zapisała dane — wczytujemy je, żeby ich nie nadpisać.
if (channel) {
  channel.onmessage = async () => {
    state = normalize(await storage.read());
    setLang(state.settings.lang);
    emit();
  };
}
