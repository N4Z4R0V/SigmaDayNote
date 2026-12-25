// Edytor wpisu i przypomnienia. Pracuje na kopii ("draft"),
// którą zapisujemy dopiero po kliknięciu "Zapisz".

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state, commit } from '../core/store.js';
import { todayISO, addDays } from '../core/dates.js';
import { toDisplay } from '../core/formula.js';
import { fieldTypes } from '../fields/index.js';
import { chunks } from '../chunks/index.js';
import { linksPanel } from '../chunks/links.js';
import { reminderPanel } from '../chunks/reminders.js';
import { uid, clone, getSchema, getRecord, getReminder, recordTitle, applyFormulas, removeItem, findAny } from '../model.js';
import { downloadIcs, canExportIcs } from '../services/ics.js';
import { openModal, refresh, closeModal, requestClose, canLeave, onModalClose } from './modal.js';
import { toast } from './toast.js';
import { icon } from './icons.js';

let draft = null;
onModalClose(() => { draft = null; });

const isDirty = () => !!draft && JSON.stringify(draft.data) !== draft.snapshot;
const currentReminder = () => (draft.kind === 'reminder' ? draft.data : draft.data.chunkData.reminders);

function start(next) {
  draft = { ...next, picking: false, snapshot: JSON.stringify(next.data) };
  openModal(view, { isDirty });
}

export function openReminder(id = null, { date = '', title = '', linkId = null } = {}) {
  const existing = id && getReminder(id);
  start({
    kind: 'reminder',
    id: existing ? id : null,
    data: existing ? clone(existing) : {
      title, done: false, priority: 'P2', dueAt: date ? `${date}T12:00` : `${todayISO()}T18:00`,
      remindAt: '', repeat: 'none', subtasks: [], quickNotes: [], links: linkId ? [linkId] : []
    }
  });
}

export function openRecord(schemaId, id = null, { date = '' } = {}) {
  const schema = getSchema(schemaId);
  if (!schema) return;
  const existing = id && getRecord(id);
  const data = existing ? clone(existing) : { schemaId, values: {}, links: [], chunkData: {} };
  if (!existing) {
    for (const f of schema.fields) {
      const value = fieldTypes.get(f.type)?.defaultValue?.(date, f);
      if (value !== undefined) data.values[f.id] = value;
    }
  }
  for (const chunk of chunks.all()) {
    if (schema.chunks[chunk.id] && chunk.init && !data.chunkData[chunk.id]) data.chunkData[chunk.id] = chunk.init(schema, date);
  }
  applyFormulas(schema, data.values);
  start({ kind: 'record', id: existing ? id : null, schemaId, data });
}

export function openItem(id) {
  const info = findAny(id);
  if (!info) return;
  if (info.kind === 'reminder') openReminder(id);
  else openRecord(getRecord(id).schemaId, id);
}

// ---------- Rysowanie ----------

const footer = () => html`
  <button type="button" class="btn btn-primary" data-action="editor.save">${t('common.save')}</button>
  ${draft.id ? html`<button type="button" class="btn btn-danger" data-action="editor.delete">${t('common.delete')}</button>` : ''}
  <button type="button" class="btn btn-secondary" data-action="modal.close">${t('common.cancel')}</button>`;

function view() {
  if (draft.picking) return pickerView();
  if (draft.kind === 'reminder') {
    return html`
      <div class="modal-title">${icon('notifications')} ${t(draft.id ? 'rem.editTitle' : 'rem.newTitle')}</div>
      <div class="modal-sub">${t('rem.subtitle')}</div>
      <div class="form-group">
        <label class="form-label" for="remTitle">${t('rem.what')}</label>
        <input class="form-input" id="remTitle" value="${draft.data.title}" placeholder="${t('rem.whatHint')}" data-input="rem.title">
      </div>
      ${reminderPanel(draft.data)}
      ${linksPanel(draft.data.links)}
      ${footer()}`;
  }

  const schema = getSchema(draft.schemaId);
  const active = chunks.all().filter((c) => schema.chunks[c.id]);
  const fields = schema.fields.map((f) => fieldTypes.get(f.type)?.input(f, draft.data.values[f.id]));

  return html`
    <div class="modal-title">${icon(schema.icon)} ${t(draft.id ? 'record.edit' : 'record.new')}: ${label(schema)}</div>
    <div class="modal-sub row">${active.length ? active.map((c) => html`<span class="inline-item">${icon(c.icon)} ${t(`chunk.${c.id}.name`)}</span>`) : t('record.dataOnly')}</div>
    ${fields}
    ${schema.fields.filter((f) => f.type === 'formula').map((f) =>
      html`<div class="hint">${icon('calculate')} ${label(f)} = ${toDisplay(f.formula, schema.fields, label)}</div>`)}
    ${active.map((c) => c.panel?.(draft))}
    ${!schema.chunks.reminders && draft.id ? html`<div class="form-group">
      <button type="button" class="icon-pill-btn full" data-action="editor.spawnReminder">${icon('notifications')} ${t('record.spawnReminder')}</button>
    </div>` : ''}
    ${footer()}`;
}

function pickerView() {
  const taken = new Set([draft.id, ...draft.data.links]);
  const items = [...state.records, ...state.reminders].filter((x) => !taken.has(x.id)).map((x) => findAny(x.id)).filter(Boolean);
  return html`
    <div class="modal-title">${icon('link')} ${t('links.add')}</div>
    <div class="modal-sub">${t('links.pickHint')}</div>
    <div class="content" style="padding:0 0 14px">
      ${items.length ? items.map((it) => html`<div class="card" data-action="links.attach" data-id="${it.id}">
        <div class="big-icon">${icon(it.icon)}</div>
        <div class="card-body"><div class="card-title">${it.title}</div><div class="hint">${it.typeName}</div></div>
      </div>`) : html`<div class="empty-box">${t('links.none')}</div>`}
    </div>
    <button type="button" class="btn btn-secondary" data-action="links.back">${icon('arrow_back')} ${t('common.back')}</button>`;
}

// ---------- Akcje ----------

on('modal.close', requestClose);
on('item.open', (el) => { if (canLeave()) openItem(el.dataset.id); });

on('record.field', (el) => {
  draft.data.values[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value;
  // Formuły liczą się na żywo; podmieniamy tylko wynik, więc fokus zostaje.
  const schema = getSchema(draft.schemaId);
  applyFormulas(schema, draft.data.values);
  for (const f of schema.fields.filter((x) => x.type === 'formula')) {
    const out = document.querySelector(`[data-formula="${CSS.escape(f.id)}"]`);
    const value = draft.data.values[f.id];
    if (out) out.textContent = value === null ? '—' : fieldTypes.get('formula').format(f, value);
  }
});

on('rem.title', (el) => { draft.data.title = el.value; });
on('rem.set', (el) => {
  const rem = currentReminder();
  const key = el.dataset.key;
  rem[key] = el.type === 'checkbox' ? el.checked : el.value;
  if (key === 'dueAt' || key === 'repeat') delete rem.anchorDay;
  if (key === 'remindAt' || key === 'repeat') delete rem.remindAnchorDay;
  const ics = document.querySelector('[data-action="rem.ics"]');
  if (ics) ics.disabled = !canExportIcs(rem);
});
on('rem.priority', (el) => { currentReminder().priority = el.dataset.value; refresh(); });
on('rem.quickDue', (el) => {
  const rem = currentReminder();
  rem.dueAt = `${addDays(todayISO(), Number(el.dataset.days))}T18:00`;
  delete rem.anchorDay;
  refresh();
});
on('rem.ics', () => {
  const title = draft.kind === 'reminder' ? draft.data.title : recordTitle(draft.data);
  downloadIcs(title || t('common.reminder'), currentReminder());
});

// Dodawanie z pola tekstowego: czyści pole i zostawia w nim kursor.
function addFromInput(inputId, add) {
  const input = document.getElementById(inputId);
  const text = input?.value.trim();
  if (!text) return;
  add(text);
  input.value = '';
  refresh();
  document.getElementById(inputId)?.focus();
}
on('sub.add', () => addFromInput('newSub', (text) => currentReminder().subtasks.push({ text, done: false })));
on('sub.toggle', (el) => { currentReminder().subtasks[el.dataset.index].done = el.checked; refresh(); });
on('sub.remove', (el) => { currentReminder().subtasks.splice(el.dataset.index, 1); refresh(); });
on('note.add', () => addFromInput('newNote', (text) => currentReminder().quickNotes.push({ text, createdAt: todayISO() })));
on('note.remove', (el) => { currentReminder().quickNotes.splice(el.dataset.index, 1); refresh(); });

on('links.pick', () => { draft.picking = true; refresh(); });
on('links.back', () => { draft.picking = false; refresh(); });
on('links.attach', (el) => { draft.data.links.push(el.dataset.id); draft.picking = false; refresh(); });
on('links.remove', (el) => { draft.data.links = draft.data.links.filter((l) => l !== el.dataset.id); refresh(); });

// Checklista w zapisanym wpisie zapisuje się od razu (wygodne w sklepie).
function changeChecklist(change) {
  draft.data.chunkData.checklist = change(draft.data.chunkData.checklist);
  const saved = draft.id && getRecord(draft.id);
  if (saved) {
    saved.chunkData.checklist = clone(draft.data.chunkData.checklist);
    const snapshot = JSON.parse(draft.snapshot);
    snapshot.chunkData.checklist = saved.chunkData.checklist;
    draft.snapshot = JSON.stringify(snapshot);
    commit();
  }
  refresh();
}
on('cl.add', () => {
  const [text, qty, price] = ['clText', 'clQty', 'clPrice'].map((id) => document.getElementById(id));
  if (!text.value.trim()) return;
  const item = { id: uid(), text: text.value.trim(), qty: qty.value, price: price.value, done: false };
  text.value = qty.value = price.value = '';
  changeChecklist((list) => [...list, item]);
  document.getElementById('clText')?.focus();
});
on('cl.toggle', (el) => changeChecklist((list) => list.map((i) => (i.id === el.dataset.id ? { ...i, done: !i.done } : i))));
// Usuwa pozycje i pokazuje "Cofnij" (działa też po zamknięciu okna zapisanego wpisu).
function removeFromChecklist(match) {
  const removed = draft.data.chunkData.checklist.map((item, index) => ({ item, index })).filter((x) => match(x.item));
  if (!removed.length) return;
  const source = draft;
  const putBack = (list) => {
    const next = [...list];
    removed.forEach(({ item, index }) => { if (!next.some((i) => i.id === item.id)) next.splice(index, 0, clone(item)); });
    return next;
  };
  changeChecklist((list) => list.filter((i) => !match(i)));
  toast(t('common.deleted'), {
    onUndo: () => {
      if (draft === source || (source.id && draft?.id === source.id)) return changeChecklist(putBack);
      const saved = source.id && getRecord(source.id);
      if (!saved) return;
      saved.chunkData.checklist = putBack(saved.chunkData.checklist);
      commit();
    }
  });
}
on('cl.remove', (el) => removeFromChecklist((i) => i.id === el.dataset.id));
on('cl.reset', () => changeChecklist((list) => list.map((i) => ({ ...i, done: false }))));
on('cl.clear', () => removeFromChecklist((i) => i.done));

on('editor.save', () => {
  const list = draft.kind === 'reminder' ? state.reminders : state.records;
  if (draft.kind === 'reminder' && !draft.data.title.trim()) return toast(t('rem.needTitle'));
  if (draft.kind === 'record') applyFormulas(getSchema(draft.schemaId), draft.data.values);
  const index = list.findIndex((x) => x.id === draft.id);
  if (index >= 0) list[index] = draft.data;
  else list.unshift({ ...draft.data, id: uid() });
  closeModal();
  commit();
});

on('editor.delete', () => {
  const restore = removeItem(draft.id);
  closeModal();
  commit();
  toast(t('common.deleted'), { onUndo: () => { restore(); commit(); } });
});

on('editor.spawnReminder', () => {
  if (!canLeave()) return;
  const record = getRecord(draft.id);
  openReminder(null, { title: `${label(getSchema(record.schemaId))}: ${recordTitle(record)}`, linkId: record.id });
});
