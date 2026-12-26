// Logika danych, niezależna od wyglądu.

import { state } from './core/store.js';
import { t, label } from './core/i18n.js';
import { evaluate } from './core/formula.js';
import { forecast, FORECAST_KINDS } from './core/forecast.js';
import { todayISO, shiftDate, parseDate, formatDate } from './core/dates.js';
import { fieldTypes } from './fields/index.js';
import { defaultSchemas } from './data/templates.js';
import { defaultFragments } from './data/fragments.js';

export const uid = () => `id_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const clone = (v) => JSON.parse(JSON.stringify(v));

export const getSchema = (id) => state.schemas.find((s) => s.id === id);
export const getRecord = (id) => state.records.find((r) => r.id === id);
export const getReminder = (id) => state.reminders.find((r) => r.id === id);

export const titleField = (schema) => schema?.fields.find((x) => x.isTitle) || schema?.fields[0];

// Wzory i ich elementy nie są zadaniami. Element wzoru wyjęty z niego znów jest zwykłym wpisem.
export const isTemplateItem = (x) => !!x.standard
  || (!!x.part && state.records.some((r) => r.chunkData.contents?.includes(x.id)));

export function recordTitle(record, schema = getSchema(record.schemaId)) {
  if (record.standardName) return record.standardName;
  const f = titleField(schema);
  const text = f ? (fieldTypes.get(f.type)?.format(f, record.values[f.id]) ?? '') : '';
  if (text) return text;
  // Bez tytułu (np. tankowanie bez nazwy auta) pokazujemy datę wpisu.
  const date = schema?.fields.find((x) => x.type === 'date');
  return (date && formatDate(record.values[date.id])) || t('common.untitled');
}

// ---------- Fragmenty ----------
// Wpis ma fragmenty swojej bazy oraz te dołączone tylko do niego (record.fragments).

export const getFragment = (id) => state.fragments.find((f) => f.id === id);

export function activeFragmentIds(record, schema = getSchema(record.schemaId)) {
  const builtIn = Object.keys(schema?.chunks || {}).filter((id) => schema.chunks[id]);
  return [...new Set([...builtIn, ...(schema?.fragments || []), ...(record.fragments || [])])];
}

export const hasFragment = (record, id, schema) => activeFragmentIds(record, schema).includes(id);

export const customFragments = (record, schema) => activeFragmentIds(record, schema).map(getFragment).filter(Boolean);

// Wiersze danych fragmentu: sekcja to jeden "wiersz", podtabela — wiele.
export function fragmentRows(record, fragment) {
  const data = record.chunkData[fragment.id];
  if (fragment.kind !== 'section' && fragment.kind !== 'table') return [];
  if (fragment.kind === 'table') return (Array.isArray(data) ? data : []).map((row) => row.values);
  return data && !Array.isArray(data) ? [data] : [];
}

// Wartość liczbowa pola: z bazy albo z fragmentu (dla podtabeli — suma kolumny).
export function fieldNumber(record, fieldId) {
  if (fieldId in record.values) return Number(record.values[fieldId]) || 0;
  return customFragments(record)
    .filter((fr) => fr.fields.some((f) => f.id === fieldId))
    .flatMap((fr) => fragmentRows(record, fr))
    .reduce((acc, values) => acc + (Number(values[fieldId]) || 0), 0);
}

export const reminderChunk = (record, schema = getSchema(record.schemaId)) =>
  (schema && hasFragment(record, 'reminders', schema) ? record.chunkData.reminders || null : null);

// Identyfikatory wszystkich obrazów użytych we wpisach.
export const usedMedia = (records = state.records) => new Set(records
  .flatMap((r) => Object.values(r.chunkData))
  .flatMap((data) => (Array.isArray(data) ? data : []))
  .map((item) => item.media)
  .filter(Boolean));

// Usuwa definicję fragmentu, odpina go od baz i wpisów, kasuje jego dane. Zwraca "cofnij".
export function removeFragment(id) {
  const restore = [take('fragments', (f) => f.id === id)];
  for (const s of state.schemas) {
    const index = s.fragments.indexOf(id);
    if (index < 0) continue;
    s.fragments = s.fragments.filter((x) => x !== id);
    restore.push(() => { const now = getSchema(s.id); if (now && !now.fragments.includes(id)) now.fragments.splice(index, 0, id); });
  }
  for (const r of state.records) {
    const plugged = r.fragments?.includes(id);
    const data = r.chunkData[id];
    if (!plugged && data === undefined) continue;
    r.fragments = (r.fragments || []).filter((x) => x !== id);
    delete r.chunkData[id];
    restore.push(() => {
      const now = getRecord(r.id);
      if (!now) return;
      if (plugged && !now.fragments.includes(id)) now.fragments.push(id);
      if (data !== undefined) now.chunkData[id] = data;
    });
  }
  return () => restore.forEach((fn) => fn());
}

export function recordDate(record, schema) {
  const rem = reminderChunk(record, schema);
  if (rem?.dueAt) return rem.dueAt.slice(0, 10);
  const f = schema.fields.find((x) => x.type === 'date');
  if (f) return record.values[f.id] || '';
  // Baza bez własnej daty: bierzemy datę z sekcji (np. "Zapłacić do").
  for (const fr of customFragments(record, schema).filter((x) => x.kind === 'section')) {
    const date = fr.fields.find((x) => x.type === 'date');
    if (date && record.chunkData[fr.id]?.[date.id]) return record.chunkData[fr.id][date.id];
  }
  return '';
}

export function applyFormulas(schema, values) {
  const done = new Set();
  const value = (id, seen) => {
    const f = schema.fields.find((x) => x.id === id);
    if (!f) return undefined;
    if (f.type !== 'formula') return values[id] ?? 0;
    if (seen.has(id)) return undefined; // formuła odwołująca się do samej siebie
    if (!done.has(id)) {
      values[id] = evaluate(f.formula || '', (ref) => value(ref, new Set([...seen, id])));
      done.add(id);
    }
    return values[id] ?? undefined;
  };
  schema.fields.filter((f) => f.type === 'formula').forEach((f) => value(f.id, new Set()));
}

export function findAny(id) {
  const rem = getReminder(id);
  if (rem) return { kind: 'reminder', id, icon: 'notifications', typeName: t('common.reminder'), title: rem.title };
  const rec = getRecord(id);
  const schema = rec && getSchema(rec.schemaId);
  if (!schema) return null;
  return { kind: 'record', id, icon: schema.icon, typeName: label(schema), title: recordTitle(rec, schema) };
}

// Lista główna: samodzielne przypomnienia + wpisy z baz z włączonym chunkiem.
export function allReminders() {
  const own = state.reminders.filter((r) => !isTemplateItem(r)).map((r) => ({
    kind: 'reminder', id: r.id, title: r.title, tag: t('common.reminder'), icon: 'notifications', rem: r, links: r.links
  }));
  const fromDb = state.records.flatMap((r) => {
    const s = getSchema(r.schemaId);
    const rem = s && !isTemplateItem(r) && reminderChunk(r, s);
    return rem ? [{ kind: 'record', id: r.id, title: recordTitle(r, s), tag: label(s), icon: s.icon, rem, links: r.links }] : [];
  });
  return [...own, ...fromDb];
}

// Stan wszystkich fragmentów "Zapas" i "Cykl" we wpisach.
export function forecasts() {
  return state.records.flatMap((record) => {
    const schema = getSchema(record.schemaId);
    if (!schema) return [];
    return customFragments(record, schema).filter((f) => FORECAST_KINDS.includes(f.kind)).flatMap((fragment) => {
      const data = record.chunkData[fragment.id];
      const status = forecast(fragment.kind, data);
      return status ? [{ record, schema, fragment, data, status }] : [];
    });
  });
}

// To, co się kończy lub jest po terminie — najpilniejsze na górze.
export const alerts = () => forecasts().filter((x) => x.status.level !== 'ok')
  .sort((a, b) => (a.status.date || '0').localeCompare(b.status.date || '0'));

// Wszystko, co ma datę — dla Wydarzeń i Kalendarza.
export function datedItems({ done = false } = {}) {
  const items = state.reminders
    .filter((r) => r.dueAt && (done || !r.done) && !isTemplateItem(r))
    .map((r) => ({ kind: 'reminder', id: r.id, title: r.title, sub: t('common.reminder'), icon: 'notifications', color: '#ef4444', date: r.dueAt.slice(0, 10) }));
  for (const r of state.records) {
    const s = getSchema(r.schemaId);
    if (!s || isTemplateItem(r) || (!done && reminderChunk(r, s)?.done)) continue;
    // Przypomnienie dołączone do pojedynczego wpisu też trafia do kalendarza.
    if (!hasFragment(r, 'calendar', s) && !(r.fragments?.includes('reminders') && reminderChunk(r, s))) continue;
    const date = recordDate(r, s);
    if (date) items.push({ kind: 'record', id: r.id, title: recordTitle(r, s), sub: label(s), icon: s.icon, color: s.color, date });
  }
  for (const { record, schema, fragment, status } of forecasts()) {
    if (status.date) items.push({ kind: 'record', id: record.id, title: recordTitle(record, schema), sub: label(fragment), icon: fragment.icon, color: schema.color, date: status.date });
  }
  return items;
}

// Oznacza zadanie. Zadanie cykliczne przesuwa się na następny termin.
// Zwraca 'shifted' albo 'toggled'.
export function toggleDone(rem) {
  if (!rem.done && rem.repeat && rem.repeat !== 'none') {
    rem.anchorDay ||= (rem.dueAt || rem.remindAt) ? parseDate(rem.dueAt || rem.remindAt).getDate() : undefined;
    const remindAnchor = rem.remindAt ? (rem.remindAnchorDay ||= parseDate(rem.remindAt).getDate()) : undefined;
    rem.dueAt = shiftDate(rem.dueAt, rem.repeat, rem.anchorDay);
    rem.remindAt = shiftDate(rem.remindAt, rem.repeat, remindAnchor);
    (rem.subtasks || []).forEach((s) => { s.done = false; });
    return 'shifted';
  }
  rem.done = !rem.done;
  return 'toggled';
}

// Usuwa elementy i zwraca funkcję, która wstawia je z powrotem na to samo miejsce.
// Cofamy tylko usunięte rzeczy, więc późniejsze zmiany w innych danych zostają.
function take(listName, match) {
  const removed = state[listName].map((item, index) => ({ item, index })).filter((x) => match(x.item));
  state[listName] = state[listName].filter((x) => !match(x));
  return () => removed.forEach(({ item, index }) => {
    if (!state[listName].some((x) => x.id === item.id)) state[listName].splice(index, 0, item);
  });
}

function unlink(ids) {
  const touched = [];
  for (const x of [...state.records, ...state.reminders]) {
    const lost = x.links.filter((l) => ids.has(l));
    const inside = (x.chunkData?.contents || []).filter((l) => ids.has(l)); // zawartość kart
    if (!lost.length && !inside.length) continue;
    x.links = x.links.filter((l) => !ids.has(l));
    if (inside.length) x.chunkData.contents = x.chunkData.contents.filter((l) => !ids.has(l));
    touched.push({ id: x.id, lost, inside });
  }
  return () => touched.forEach(({ id, lost, inside }) => {
    const x = getRecord(id) || getReminder(id);
    if (!x) return;
    x.links = [...new Set([...x.links, ...lost])];
    if (inside.length) x.chunkData.contents = [...new Set([...(x.chunkData.contents || []), ...inside])];
  });
}

// Usuwa wpis lub przypomnienie razem z linkami, które na nie wskazywały. Zwraca "cofnij".
export function removeItem(id) {
  // Razem ze wzorem znikają jego elementy (part), ale nie zwykłe wpisy włożone do karty.
  const ids = new Set([id]);
  for (const current of ids) {
    for (const child of getRecord(current)?.chunkData.contents || []) {
      if ((getRecord(child) || getReminder(child))?.part) ids.add(child);
    }
  }
  const restore = [take('records', (r) => ids.has(r.id)), take('reminders', (r) => ids.has(r.id)), unlink(ids)];
  return () => restore.forEach((fn) => fn());
}

export function removeSchema(schemaId) {
  const ids = new Set(state.records.filter((r) => r.schemaId === schemaId).map((r) => r.id));
  const restore = [take('schemas', (s) => s.id === schemaId), take('records', (r) => ids.has(r.id)), unlink(ids)];
  return () => restore.forEach((fn) => fn());
}

// ---------- Wyszukiwarka ----------

// Małe litery i bez polskich ogonków: "zolw" znajdzie "Żółw". Cyrylica zostaje bez zmian.
export const fold = (text) => String(text ?? '').toLowerCase().normalize('NFD')
  .replace(/([a-z])[\u0300-\u036f]+/g, '$1').replace(/ł/g, 'l').normalize('NFC');

const reminderTexts = (rem) => (rem
  ? [...(rem.subtasks || []).map((s) => s.text), ...(rem.quickNotes || []).map((n) => n.text)]
  : []);

// Każde słowo z zapytania musi występować gdzieś we wpisie.
export function searchItems(query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found = (texts) => { const all = fold(texts.join(' \n ')); return words.every((w) => all.includes(w)); };

  const reminders = state.reminders
    .filter((r) => found([r.title, ...reminderTexts(r)]))
    .map((r) => findAny(r.id));
  const records = state.records.filter((r) => {
    const schema = getSchema(r.schemaId);
    if (!schema) return false;
    return found([
      label(schema),
      ...schema.fields.map((f) => fieldTypes.get(f.type)?.format(f, r.values[f.id]) ?? ''),
      ...(r.chunkData.checklist || []).map((i) => i.text),
      ...Object.values(r.chunkData).flatMap((d) => (Array.isArray(d) ? d.map((i) => i.caption || '') : [])),
      ...customFragments(r, schema).flatMap((fr) => [label(fr), ...fragmentRows(r, fr)
        .flatMap((values) => fr.fields.map((f) => fieldTypes.get(f.type)?.format(f, values[f.id]) ?? ''))]),
      ...reminderTexts(r.chunkData.reminders)
    ]);
  }).map((r) => findAny(r.id));
  return [...reminders, ...records];
}

// ---------- Dane do filtrów ----------

const reminderFacts = (rem) => ({
  priority: rem?.priority || '', done: !!rem?.done,
  repeat: !!rem?.repeat && rem.repeat !== 'none', notify: !!rem?.remindAt
});

export function itemFacts(id) {
  const own = getReminder(id);
  if (own) {
    return {
      source: 'reminder', date: own.dueAt?.slice(0, 10) || '', ...reminderFacts(own),
      links: own.links.length > 0, photo: false, standard: false, checklist: !!own.subtasks?.length
    };
  }
  const record = getRecord(id);
  const schema = record && getSchema(record.schemaId);
  if (!schema) return null;
  return {
    source: schema.id, date: recordDate(record, schema), ...reminderFacts(reminderChunk(record, schema)),
    links: record.links.length > 0,
    standard: !!record.standard,
    photo: Object.values(record.chunkData).some((d) => Array.isArray(d) && d.some((i) => i.media)),
    checklist: !!record.chunkData.checklist?.length
  };
}

// Kiedy wpis powstał — zapisane jest w jego identyfikatorze (patrz uid).
export const createdAt = (id) => (/^id_[0-9a-z]{13}$/.test(id) ? parseInt(id.slice(3, -5), 36) : 0);

// ---------- Domyślne bazy i fragmenty ----------

// Przywraca fabryczne definicje. Własne bazy, fragmenty i wszystkie wpisy zostają.
// Zwraca "cofnij".
export function restoreDefaults() {
  const before = { schemas: clone(state.schemas), fragments: clone(state.fragments) };
  const merge = (own, defaults, build) => {
    const result = own.map((x) => {
      const def = defaults.find((d) => d.id === x.id);
      return def ? build(def, x) : x;
    });
    return [...result, ...defaults.filter((d) => !own.some((x) => x.id === d.id)).map((d) => build(d))];
  };
  state.schemas = merge(state.schemas, defaultSchemas(), (def, old) => ({ ...def, fragments: old?.fragments || [], chunkConfig: {} }));
  state.fragments = merge(state.fragments, defaultFragments(), (def) => def);
  return () => Object.assign(state, before);
}

export function checklistStats(items = []) {
  let totalCost = 0;
  let doneCost = 0;
  let hasPrices = false;
  for (const i of items) {
    const price = Number(i.price);
    if (!(price > 0)) continue;
    const qty = Number(i.qty);
    const line = price * (qty > 0 ? qty : 1);
    hasPrices = true;
    totalCost += line;
    if (i.done) doneCost += line;
  }
  const round = (n) => Math.round(n * 100) / 100;
  return { total: items.length, done: items.filter((i) => i.done).length, hasPrices, totalCost: round(totalCost), doneCost: round(doneCost) };
}

export const sumField = (records, fieldId) =>
  Math.round(records.reduce((acc, r) => acc + fieldNumber(r, fieldId), 0) * 100) / 100;

// Koszty i zarobki w bieżącym miesiącu (wg ustawienia "summary" w bazie).
export function monthSummary() {
  const month = todayISO().slice(0, 7);
  const result = { expense: 0, income: 0 };
  for (const s of state.schemas) {
    if (!s.summary) continue;
    const dateField = s.fields.find((f) => f.type === 'date');
    if (!dateField) continue;
    const records = state.records.filter((r) => r.schemaId === s.id && String(r.values[dateField.id] || '').startsWith(month));
    result[s.summary.kind] += sumField(records, s.summary.fieldId);
  }
  return result;
}
