// Wersjonowanie danych. Gdy zmienisz kształt danych:
// 1) zwiększ DATA_VERSION, 2) dopisz funkcję MIGRATIONS[staraWersja].
// Dzięki temu stare kopie zapasowe nadal się wczytają.

import { defaultFragments, mediaFragments, forecastFragments, historyFragments } from '../data/fragments.js';
import { cardSchema } from '../data/templates.js';

export const DATA_VERSION = 6;
const KINDS = ['section', 'table', 'photo', 'drawing', 'stock', 'cycle'];

const addFragments = (data, extra, version) => {
  const own = data.fragments || [];
  return { ...data, fragments: [...own, ...extra.filter((f) => !own.some((x) => x.id === f.id))], version };
};

// Wersja 1 trzymała ikony baz jako emoji; od wersji 2 to nazwy ikon Material.
const EMOJI_ICONS = {
  '📦': 'inventory_2', '🛒': 'shopping_cart', '⛽': 'local_gas_station', '🚗': 'directions_car',
  '💊': 'medication', '💼': 'work', '📝': 'description', '👥': 'group', '💳': 'credit_card',
  '🏠': 'home', '✈️': 'flight', '🐾': 'pets'
};

const MIGRATIONS = {
  1: (data) => ({
    ...data,
    schemas: data.schemas.map((s) => ({ ...s, icon: EMOJI_ICONS[s?.icon] || 'inventory_2' })),
    version: 2
  }),
  // Wersja 3 dodaje własne fragmenty użytkownika.
  2: (data) => ({ ...data, fragments: defaultFragments().filter((f) => f.fields.length), version: 3 }),
  // Wersja 4 dodaje fragmenty ze zdjęciami i rysunkami.
  3: (data) => addFragments(data, mediaFragments(), 4),
  // Wersja 5 dodaje "Zapas" i "Cykl".
  4: (data) => addFragments(data, forecastFragments(), 5),
  // Wersja 6 dodaje karty strategiczne i historię kontaktów.
  5: (data) => {
    const schemas = data.schemas.some((s) => s?.id === 'card') ? data.schemas : [...data.schemas, cardSchema()];
    return addFragments({ ...data, schemas }, historyFragments(), 6);
  }
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v.filter(isObject) : []);

// Sprawdza i porządkuje dane z pamięci lub z importowanego pliku.
export function normalize(input) {
  if (!isObject(input) || !Array.isArray(input.schemas) || !Array.isArray(input.records) || !Array.isArray(input.reminders)) {
    throw new Error('Invalid data');
  }
  if (input.version > DATA_VERSION) throw new Error('Data comes from a newer app version');
  let data = input;
  for (let v = data.version || 1; v < DATA_VERSION; v++) data = MIGRATIONS[v](data);

  return {
    version: DATA_VERSION,
    settings: { lang: 'en', currency: 'PLN', wide: false, ...(isObject(data.settings) ? data.settings : {}) },
    schemas: list(data.schemas).map((s) => ({ ...s, chunks: s.chunks || {}, fields: list(s.fields), fragments: s.fragments || [], chunkConfig: s.chunkConfig || {} })),
    fragments: list(data.fragments).map((f) => ({ ...f, kind: KINDS.includes(f.kind) ? f.kind : 'section', fields: list(f.fields) })),
    records: list(data.records).map((r) => ({ ...r, values: r.values || {}, links: r.links || [], chunkData: r.chunkData || {}, fragments: r.fragments || [] })),
    reminders: list(data.reminders).map((r) => ({ ...r, title: String(r.title || ''), links: r.links || [], subtasks: r.subtasks || [], quickNotes: r.quickNotes || [] })),
    fired: isObject(data.fired) ? data.fired : {}
  };
}
