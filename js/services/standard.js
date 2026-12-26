// Projekty standardowe: kopia konstrukcji bez danych klienta, do ponownego użycia.
// standard: true — wzór; part: true — element należący do wzoru.

import { state } from '../core/store.js';
import { label, t } from '../core/i18n.js';
import { fieldTypes } from '../fields/index.js';
import { chunks } from '../chunks/index.js';
import { uid, clone, getSchema, getRecord, getReminder, getFragment, activeFragmentIds, applyFormulas, titleField } from '../model.js';

// Co domyślnie uznajemy za dane klienta (można to zmienić przed zapisem).
const CLIENT_FIELDS = ['card_kind', 'card_status', 'card_phone', 'card_email', 'card_value'];
const CLIENT_FRAGMENTS = ['fr_contact', 'fr_payment', 'fr_history', 'reminders'];

// Lista części wpisu do wyboru: { key, name, icon, on }.
export function parts(record) {
  const schema = getSchema(record.schemaId);
  const title = titleField(schema);
  const fields = schema.fields.filter((f) => f !== title && f.type !== 'formula').map((f) => ({
    key: `f:${f.id}`, name: label(f), icon: 'description',
    on: !['date', 'time'].includes(f.type) && !CLIENT_FIELDS.includes(f.id)
  }));
  const blocks = activeFragmentIds(record, schema).filter((id) => !['links', 'calendar'].includes(id)).flatMap((id) => {
    const chunk = chunks.get(id);
    const fragment = getFragment(id);
    if (!chunk && !fragment) return [];
    return [{
      key: `c:${id}`, name: chunk ? t(`chunk.${id}.name`) : label(fragment), icon: (chunk || fragment).icon,
      on: !CLIENT_FRAGMENTS.includes(id) && !['stock', 'cycle'].includes(fragment?.kind)
    }];
  });
  return [...fields, ...blocks];
}

export const defaultPick = (record) => parts(record).filter((p) => p.on).map((p) => p.key);

function cleanRecord(record, picked) {
  const schema = getSchema(record.schemaId);
  const title = titleField(schema);
  const values = {};
  for (const f of schema.fields) {
    if ((f === title || picked.includes(`f:${f.id}`)) && record.values[f.id] !== undefined) values[f.id] = record.values[f.id];
  }
  applyFormulas(schema, values);
  const chunkData = {};
  for (const [id, data] of Object.entries(record.chunkData)) {
    if (!picked.includes(`c:${id}`)) continue;
    const copy = clone(data);
    if (Array.isArray(copy)) copy.forEach((row) => { if (row?.done) row.done = false; });
    chunkData[id] = copy;
  }
  const fragments = (record.fragments || []).filter((id) => picked.includes(`c:${id}`) || ['links', 'calendar'].includes(id));
  return { schemaId: record.schemaId, values, chunkData, fragments, links: [] };
}

const cleanReminder = (rem) => ({
  title: rem.title, priority: rem.priority, repeat: rem.repeat, dueAt: '', remindAt: '', done: false,
  subtasks: (rem.subtasks || []).map((s) => ({ ...s, done: false })), quickNotes: clone(rem.quickNotes || []), links: []
});

// Kopiuje wpis razem z zawartością karty. Nic nie zapisuje — zwraca nowe elementy.
function copyTree(id, record, reminder, childFlags) {
  const out = { records: [], reminders: [] };
  const seen = new Map();
  const walk = (sourceId, flags) => {
    if (seen.has(sourceId)) return seen.get(sourceId);
    const rem = getReminder(sourceId);
    const source = rem || getRecord(sourceId);
    if (!source || (!rem && !getSchema(source.schemaId))) return null;
    const newId = uid();
    seen.set(sourceId, newId);
    const copy = { ...(rem ? reminder(rem) : record(source, !flags)), id: newId, ...flags };
    out[rem ? 'reminders' : 'records'].push(copy);
    if (copy.chunkData?.contents) copy.chunkData.contents = copy.chunkData.contents.map((c) => walk(c, childFlags)).filter(Boolean);
    return newId;
  };
  walk(id, null);
  return { ...out, root: out.records[0] };
}

// Wzór z wybranych części. "name" zastępuje nazwę klienta.
export function buildStandard(id, name, picked) {
  const tree = copyTree(id, (record, isRoot) => cleanRecord(record, isRoot ? picked : defaultPick(record)), cleanReminder, { part: true });
  const title = titleField(getSchema(tree.root.schemaId));
  if (title.type === 'text') tree.root.values[title.id] = name;
  else tree.root.standardName = name;
  tree.root.standard = true;
  return tree;
}

// Nowy wpis dla kolejnego klienta na podstawie wzoru.
export function buildFromStandard(id) {
  const plain = ({ standard, part, standardName, ...rest }) => clone(rest);
  return copyTree(id, plain, plain, {});
}

export function addTree(tree) {
  state.records.unshift(...tree.records);
  state.reminders.unshift(...tree.reminders);
  return tree.root.id;
}

export const standards = () => state.records.filter((r) => r.standard && getSchema(r.schemaId));

// Wartość pola jako tekst (dla wydruku).
export const fieldText = (f, values) => fieldTypes.get(f.type)?.format(f, values[f.id]) ?? '';
