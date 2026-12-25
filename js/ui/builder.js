// Kreator baz: nazwa, ikona, fragmenty (wbudowane i własne), pola i formuły.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state, commit } from '../core/store.js';
import { fieldTypes } from '../fields/index.js';
import { chunks } from '../chunks/index.js';
import { uid, clone, getSchema, getFragment, applyFormulas, removeSchema } from '../model.js';
import { openModal, refresh, closeModal } from './modal.js';
import { ask } from './picker.js';
import { editFields, fieldList, finishFields, iconPicker, rename } from './field-editor.js';
import { openFragmentBuilder } from './fragment-builder.js';
import { toast } from './toast.js';
import { closeDatabase } from '../views/databases.js';
import { icon } from './icons.js';

const COLORS = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#8b5cf6', '#f97316'];

let draft = null;
let snapshot = '';

export function openBuilder(id = null) {
  draft = id ? clone(getSchema(id)) : {
    id: null, name: '', icon: 'inventory_2', color: COLORS[0],
    chunks: { checklist: false, reminders: false, calendar: true, links: true },
    fragments: [], chunkConfig: {},
    fields: [
      { id: uid(), type: 'text', name: t('builder.defaultTitle') },
      { id: uid(), type: 'date', name: t('builder.defaultDate') }
    ]
  };
  draft.fragments ||= [];
  draft.chunkConfig ||= {};
  editFields(draft, { lockFirst: true });
  snapshot = JSON.stringify(draft);
  show();
}

function show() {
  openModal(view, { isDirty: () => JSON.stringify(draft) !== snapshot });
}

// Pola liczbowe bazy i jej fragmentów (do podsumowania miesięcznego).
const summaryFields = () => [
  ...draft.fields,
  ...draft.fragments.map(getFragment).filter(Boolean)
    .flatMap((fr) => fr.fields.map((f) => ({ ...f, name: `${label(fr)}: ${label(f)}`, nameKey: undefined })))
].filter((f) => fieldTypes.get(f.type)?.numeric);

const chunkToggle = (c) => html`<div class="chunk-box">
  <label class="chunk-toggle">
    <span><span class="name">${icon(c.icon)} ${t(`chunk.${c.id}.name`)}</span><br><span class="desc">${t(`chunk.${c.id}.desc`)}</span></span>
    <input type="checkbox" ${draft.chunks[c.id] ? 'checked' : ''} data-change="builder.chunk" data-id="${c.id}">
  </label>
  ${draft.chunks[c.id] && c.options ? html`<div class="chunk-options">
    ${c.options.map((part) => html`<label class="check-line">
      <input type="checkbox" ${draft.chunkConfig[c.id]?.[part] === false ? '' : 'checked'} data-change="builder.option" data-id="${c.id}" data-part="${part}">
      ${t(`part.${part}`)}
    </label>`)}
  </div>` : ''}
</div>`;

const fragmentToggle = (fr) => html`<div class="chunk-toggle">
  <label class="flex-1 cursor-pointer">
    <span class="name">${icon(fr.icon)} ${label(fr)}</span><br><span class="desc">${t(`fragment.${fr.kind}`)}</span>
  </label>
  <button type="button" class="mini-edit" data-action="builder.editFragment" data-id="${fr.id}" aria-label="${t('fragment.editTitle')}">${icon('settings')}</button>
  <input type="checkbox" ${draft.fragments.includes(fr.id) ? 'checked' : ''} data-change="builder.fragment" data-id="${fr.id}" aria-label="${label(fr)}">
</div>`;

function view() {
  return html`
    <div class="modal-title">${t(draft.id ? 'builder.editTitle' : 'builder.newTitle')}</div>
    <div class="modal-sub">${t('builder.subtitle')}</div>
    <div class="form-group">
      <label class="form-label" for="dbName">${t('builder.name')}</label>
      <input class="form-input" id="dbName" value="${label(draft)}" placeholder="${t('builder.nameHint')}" data-input="builder.name">
    </div>
    ${iconPicker(draft.icon, 'builder.icon')}
    <div class="form-group">
      <span class="form-label">${t('builder.color')}</span>
      <div class="row">${COLORS.map((color) => html`<button type="button" class="pill ${draft.color === color ? 'active' : ''}" data-action="builder.color" data-value="${color}" style="color:${color}" aria-label="${color}">${icon('circle')}</button>`)}</div>
    </div>
    <div class="form-group">
      <span class="form-label">${t('builder.fields')}</span>
      ${fieldList()}
    </div>
    <div class="form-group">
      <span class="form-label warm">${icon('extension')} ${t('builder.chunks')}</span>
      ${chunks.all().map(chunkToggle)}
      ${state.fragments.map(fragmentToggle)}
      <button type="button" class="icon-pill-btn accent full" data-action="builder.newFragment">${icon('add')} ${t('fragment.newTitle')}</button>
    </div>
    <div class="grid-2 form-group">
      <div>
        <label class="form-label" for="sumKind">${t('builder.summary')}</label>
        <select class="form-select" id="sumKind" data-change="builder.summaryKind">
          ${['none', 'expense', 'income'].map((k) => html`<option value="${k}" ${(draft.summary?.kind || 'none') === k ? 'selected' : ''}>${t(`summary.${k}`)}</option>`)}
        </select>
      </div>
      ${draft.summary ? html`<div>
        <label class="form-label" for="sumField">${t('builder.summaryField')}</label>
        <select class="form-select" id="sumField" data-change="builder.summaryField">
          ${summaryFields().map((f) => html`<option value="${f.id}" ${draft.summary.fieldId === f.id ? 'selected' : ''}>${label(f)}</option>`)}
        </select>
      </div>` : ''}
    </div>
    ${draft.id ? html`<button type="button" class="btn btn-danger mb-3" data-action="builder.delete">${t('builder.delete')}</button>` : ''}
    <div class="sheet-footer">
      <button type="button" class="btn btn-primary" data-action="builder.save">${t('common.save')}</button>
      <button type="button" class="btn btn-secondary" data-action="modal.close">${t('common.cancel')}</button>
    </div>`;
}

// Kreator fragmentu otwarty z kreatora bazy wraca do niego z zachowanymi zmianami.
function openFragmentFromHere(id) {
  openFragmentBuilder(id, {
    onDone: (savedId) => {
      if (!id && savedId && !draft.fragments.includes(savedId)) draft.fragments.push(savedId);
      editFields(draft, { lockFirst: true });
      show();
    }
  });
}

on('schema.new', () => openBuilder());
on('schema.edit', (el) => openBuilder(el.dataset.id));

on('builder.name', (el) => rename(draft, el.value));
on('builder.icon', (el) => { draft.icon = el.dataset.value; refresh(); });
on('builder.color', (el) => { draft.color = el.dataset.value; refresh(); });
on('builder.chunk', (el) => { draft.chunks[el.dataset.id] = el.checked; refresh(); });
on('builder.option', (el) => {
  draft.chunkConfig[el.dataset.id] = { ...draft.chunkConfig[el.dataset.id], [el.dataset.part]: el.checked };
});
on('builder.fragment', (el) => {
  draft.fragments = draft.fragments.filter((x) => x !== el.dataset.id);
  if (el.checked) draft.fragments.push(el.dataset.id);
  refresh();
});
on('builder.newFragment', () => openFragmentFromHere(null));
on('builder.editFragment', (el) => openFragmentFromHere(el.dataset.id));
on('builder.summaryKind', (el) => {
  const first = summaryFields()[0];
  if (el.value === 'none') delete draft.summary;
  else if (first) draft.summary = { kind: el.value, fieldId: draft.summary?.fieldId || first.id };
  else toast(t('builder.needNumber'));
  refresh();
});
on('builder.summaryField', (el) => { draft.summary.fieldId = el.value; });

on('builder.save', () => {
  if (!label(draft).trim()) return toast(t('builder.needName'));
  const fields = finishFields();
  if (!fields) return;
  fields.forEach((f, i) => { f.isTitle = i === 0; });
  const schema = { ...draft, fields };
  if (schema.summary && !summaryFields().some((f) => f.id === schema.summary.fieldId)) delete schema.summary;

  if (schema.id) {
    state.schemas[state.schemas.findIndex((s) => s.id === schema.id)] = schema;
    state.records.filter((r) => r.schemaId === schema.id).forEach((r) => applyFormulas(schema, r.values));
  } else {
    schema.id = uid();
    state.schemas.push(schema);
  }
  closeModal();
  commit();
});

on('builder.delete', async () => {
  const count = state.records.filter((r) => r.schemaId === draft.id).length;
  if (!(await ask(t('confirm.deleteDb', { name: label(draft), count })))) return;
  const restore = removeSchema(draft.id);
  closeDatabase();
  closeModal();
  commit();
  toast(t('common.deleted'), { onUndo: () => { restore(); commit(); } });
});
