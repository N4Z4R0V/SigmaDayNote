// Logika danych, niezależna od wyglądu.

import { state } from './core/store.js';
import { t, label } from './core/i18n.js';
import { evaluate } from './core/formula.js';
import { todayISO, shiftDate, parseDate, formatDate } from './core/dates.js';
import { fieldTypes } from './fields/index.js';

export const uid = () => `id_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const clone = (v) => JSON.parse(JSON.stringify(v));

export const getSchema = (id) => state.schemas.find((s) => s.id === id);
export const getRecord = (id) => state.records.find((r) => r.id === id);
export const getReminder = (id) => state.reminders.find((r) => r.id === id);

export function recordTitle(record, schema = getSchema(record.schemaId)) {
  const f = schema?.fields.find((x) => x.isTitle) || schema?.fields[0];
  const text = f ? (fieldTypes.get(f.type)?.format(f, record.values[f.id]) ?? '') : '';
  if (text) return text;
  // Bez tytułu (np. tankowanie bez nazwy auta) pokazujemy datę wpisu.
  const date = schema?.fields.find((x) => x.type === 'date');
  return (date && formatDate(record.values[date.id])) || t('common.untitled');
}

export const reminderChunk = (record, schema = getSchema(record.schemaId)) =>
  (schema?.chunks.reminders ? record.chunkData.reminders : null);

export function recordDate(record, schema) {
  const rem = reminderChunk(record, schema);
  if (rem?.dueAt) return rem.dueAt.slice(0, 10);
  const f = schema.fields.find((x) => x.type === 'date');
  return f ? (record.values[f.id] || '') : '';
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
  if (rem) return { kind: 'reminder', id, icon: '🔔', typeName: t('common.reminder'), title: rem.title };
  const rec = getRecord(id);
  const schema = rec && getSchema(rec.schemaId);
  if (!schema) return null;
  return { kind: 'record', id, icon: schema.icon, typeName: label(schema), title: recordTitle(rec, schema) };
}

// Lista główna: samodzielne przypomnienia + wpisy z baz z włączonym chunkiem.
export function allReminders() {
  const own = state.reminders.map((r) => ({
    kind: 'reminder', id: r.id, title: r.title, tag: t('common.reminder'), icon: '🔔', rem: r, links: r.links
  }));
  const fromDb = state.records.flatMap((r) => {
    const s = getSchema(r.schemaId);
    const rem = s && reminderChunk(r, s);
    return rem ? [{ kind: 'record', id: r.id, title: recordTitle(r, s), tag: label(s), icon: s.icon, rem, links: r.links }] : [];
  });
  return [...own, ...fromDb];
}

// Wszystko, co ma datę — dla Wydarzeń i Kalendarza.
export function datedItems() {
  const items = state.reminders
    .filter((r) => r.dueAt && !r.done)
    .map((r) => ({ kind: 'reminder', id: r.id, title: r.title, sub: t('common.reminder'), icon: '🔔', color: '#ef4444', date: r.dueAt.slice(0, 10) }));
  for (const r of state.records) {
    const s = getSchema(r.schemaId);
    if (!s?.chunks.calendar || reminderChunk(r, s)?.done) continue;
    const date = recordDate(r, s);
    if (date) items.push({ kind: 'record', id: r.id, title: recordTitle(r, s), sub: label(s), icon: s.icon, color: s.color, date });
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

// Usuwa wpis lub przypomnienie razem z linkami, które na nie wskazywały.
export function removeItem(id) {
  state.records = state.records.filter((r) => r.id !== id);
  state.reminders = state.reminders.filter((r) => r.id !== id);
  [...state.records, ...state.reminders].forEach((x) => { x.links = x.links.filter((l) => l !== id); });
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
  Math.round(records.reduce((acc, r) => acc + (Number(r.values[fieldId]) || 0), 0) * 100) / 100;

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
