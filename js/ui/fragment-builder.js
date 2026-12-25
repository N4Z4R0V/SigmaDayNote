// Kreator własnych fragmentów: sekcja pól albo podtabela.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state, commit } from '../core/store.js';
import { uid, clone, getFragment, removeFragment } from '../model.js';
import { openModal, refresh, closeModal, canLeave } from './modal.js';
import { ask } from './picker.js';
import { editFields, fieldList, finishFields, iconPicker, rename } from './field-editor.js';
import { toast } from './toast.js';

const KIND_ICONS = { photo: 'photo_camera', drawing: 'brush', stock: 'inventory_2', cycle: 'repeat' };
const hasFields = (kind) => kind === 'section' || kind === 'table';
import { icon } from './icons.js';

let draft = null;
let snapshot = '';
let done = null; // dokąd wrócić (np. do kreatora bazy); brak = zamknij okno

const isDirty = () => JSON.stringify(draft) !== snapshot;

function leave(savedId = null) {
  const back = done;
  done = null;
  if (back) back(savedId);
  else closeModal();
}

export function openFragmentBuilder(id = null, { onDone = null } = {}) {
  done = onDone;
  draft = id ? clone(getFragment(id)) : {
    id: null, kind: 'section', name: '', icon: 'inventory_2', checkable: false,
    fields: [{ id: uid(), type: 'text', name: '' }]
  };
  editFields(draft);
  snapshot = JSON.stringify(draft);
  openModal(view, {
    isDirty,
    depth: () => (done ? 1 : 0),
    onBack: () => {
      if (!done) return false;
      canLeave().then((ok) => { if (ok) leave(); });
      return true;
    }
  });
}

const view = () => html`
  <div class="modal-title">${icon('extension')} ${t(draft.id ? 'fragment.editTitle' : 'fragment.newTitle')}</div>
  <div class="modal-sub">${t('fragment.subtitle')}</div>
  <div class="form-group">
    <label class="form-label" for="frName">${t('fragment.name')}</label>
    <input class="form-input" id="frName" value="${label(draft)}" placeholder="${t('fragment.nameHint')}" data-input="fragment.name">
  </div>
  ${draft.id ? '' : html`<div class="form-group">
    <span class="form-label">${t('fragment.kind')}</span>
    ${['section', 'table', 'photo', 'drawing', 'stock', 'cycle'].map((kind) => html`<label class="chunk-toggle">
      <span><span class="name">${t(`fragment.${kind}`)}</span><br><span class="desc">${t(`fragment.${kind}Desc`)}</span></span>
      <input type="radio" name="frKind" ${draft.kind === kind ? 'checked' : ''} data-change="fragment.kind" data-value="${kind}">
    </label>`)}
  </div>`}
  ${draft.kind === 'table' ? html`<div class="form-group"><label class="check-line">
    <input type="checkbox" ${draft.checkable ? 'checked' : ''} data-change="fragment.checkable"> ${t('fragment.checkable')}
  </label></div>` : ''}
  ${iconPicker(draft.icon, 'fragment.icon')}
  ${!hasFields(draft.kind) ? '' : html`<div class="form-group">
    <span class="form-label">${t(draft.kind === 'table' ? 'fragment.columns' : 'fragment.fields')}</span>
    ${fieldList()}
  </div>`}
  ${draft.id && !done ? html`<button type="button" class="btn btn-danger mb-3" data-action="fragment.delete">${t('fragment.delete')}</button>` : ''}
  <div class="sheet-footer">
    <button type="button" class="btn btn-primary" data-action="fragment.save">${t('common.save')}</button>
    <button type="button" class="btn btn-secondary" data-action="fragment.cancel">${t('common.cancel')}</button>
  </div>`;

on('fragment.new', () => openFragmentBuilder());
on('fragment.edit', (el) => openFragmentBuilder(el.dataset.id));
on('fragment.name', (el) => rename(draft, el.value));
on('fragment.kind', (el) => {
  draft.kind = el.dataset.value;
  draft.icon = KIND_ICONS[draft.kind] || 'inventory_2';
  refresh();
});
on('fragment.checkable', (el) => { draft.checkable = el.checked; });
on('fragment.icon', (el) => { draft.icon = el.dataset.value; refresh(); });
on('fragment.cancel', () => { canLeave().then((ok) => { if (ok) leave(); }); });

on('fragment.save', () => {
  if (!label(draft).trim()) return toast(t('fragment.needName'));
  const fields = hasFields(draft.kind) ? finishFields() : [];
  if (!fields) return;
  const fragment = { ...draft, fields, id: draft.id || uid() };
  const index = state.fragments.findIndex((f) => f.id === fragment.id);
  if (index >= 0) state.fragments[index] = fragment;
  else state.fragments.push(fragment);
  commit();
  leave(fragment.id);
});

on('fragment.delete', async () => {
  if (!(await ask(t('confirm.deleteFragment', { name: label(draft) })))) return;
  const restore = removeFragment(draft.id);
  closeModal();
  commit();
  toast(t('common.deleted'), { onUndo: () => { restore(); commit(); } });
});
