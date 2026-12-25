// Wersjonowanie danych. Gdy zmienisz kształt danych:
// 1) zwiększ DATA_VERSION, 2) dopisz funkcję MIGRATIONS[staraWersja].
// Dzięki temu stare kopie zapasowe nadal się wczytają.

export const DATA_VERSION = 1;

const MIGRATIONS = {
  // 1: (data) => ({ ...data, noweCos: [], version: 2 }),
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
    schemas: list(data.schemas).map((s) => ({ ...s, chunks: s.chunks || {}, fields: list(s.fields) })),
    records: list(data.records).map((r) => ({ ...r, values: r.values || {}, links: r.links || [], chunkData: r.chunkData || {} })),
    reminders: list(data.reminders).map((r) => ({ ...r, title: String(r.title || ''), links: r.links || [], subtasks: r.subtasks || [], quickNotes: r.quickNotes || [] })),
    fired: isObject(data.fired) ? data.fired : {}
  };
}
