// Kreator baz: nazwa, ikona, pola, formuły i chunki.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state, commit } from '../core/store.js';
import { evaluate, toDisplay, fromDisplay } from '../core/formula.js';
import { fieldTypes } from '../fields/index.js';
import { chunks } from '../chunks/index.js';
import { uid, clone, getSchema, applyFormulas, removeSchema } from '../model.js';
import { icon } from './icons.js';
import { openModal, refresh, closeModal } from './modal.js';
import { toast } from './toast.js';
import { closeDatabase } from '../views/databases.js';

const ICONS = ['inventory_2', 'shopping_cart', 'local_gas_station', 'directions_car', 'medication', 'work', 'description', 'group', 'credit_card', 'home', 'flight', 'pets'];
const COLORS = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#8b5cf6', '#f97316'];

let draft = null;
let snapshot = '';

export function openBuilder(id = null) {
  draft = id ? clone(getSchema(id)) : {
    id: null, name: '', icon: 'inventory_2', color: COLORS[0],
    chunks: { checklist: false, reminders: false, calendar: true, links: true },
    fields: [
      { id: uid(), type: 'text', name: t('builder.defaultTitle') },
      { id: uid(), type: 'date', name: t('builder.defaultDate') }
    ]
  };
  for (const f of draft.fields) if (f.type === 'select') f.optionsText = (f.options || []).map(label).join(', ');
  snapshot = JSON.stringify(draft);
  openModal(view, { isDirty: () => JSON.stringify(draft) !== snapshot });
}

function fieldCard(f, index) {
  const numeric = draft.fields.filter((x) => x !== f && fieldTypes.get(x.type)?.numeric && label(x).trim());
  const tokens = [...numeric.map((x) => ({ text: `+ ${label(x)}`, value: `{${x.id}}` })),
    ...['+', '-', '*', '/', '(', ')'].map((op) => ({ text: op, value: ` ${op} ` }))];

  return html`<div class="field-card">
    <div class="field-row">
      <input class="form-input" id="fname_${f.id}" placeholder="${t('builder.fieldName')}" value="${label(f)}" data-input="builder.fieldName" data-index="${index}">
      <select class="form-select" id="ftype_${f.id}" data-change="builder.fieldType" data-index="${index}">
        ${fieldTypes.all().map((type) => html`<option value="${type.id}" ${f.type === type.id ? 'selected' : ''}>${t(`field.${type.id}`)}</option>`)}
      </select>
      <button type="button" class="mini-del" data-action="builder.removeField" data-index="${index}" ${index === 0 ? 'disabled' : ''} aria-label="${t('common.delete')}">${icon('close')}</button>
    </div>
    ${f.type === 'select' ? html`<input class="form-input" id="fopt_${f.id}" placeholder="${t('builder.options')}" value="${f.optionsText || ''}" data-input="builder.options" data-index="${index}">` : ''}
    ${f.type === 'formula' ? html`
      <input class="form-input" id="fx_${f.id}" placeholder="${t('builder.formulaHint')}" value="${toDisplay(f.formula, draft.fields, label)}" data-input="builder.formula" data-index="${index}">
      <div class="row" style="margin-top:6px">
        ${tokens.map((tk) => html`<button type="button" class="token-chip" data-action="builder.token" data-index="${index}" data-token="${tk.value}">${tk.text}</button>`)}
      </div>
      <label class="check-line" style="margin-top:8px"><input type="checkbox" ${f.money ? 'checked' : ''} data-change="builder.money" data-index="${index}"> ${t('builder.isMoney')}</label>
    ` : ''}
  </div>`;
}

function view() {
  const numeric = draft.fields.filter((f) => fieldTypes.get(f.type)?.numeric);
  return html`
    <div class="modal-title">${t(draft.id ? 'builder.editTitle' : 'builder.newTitle')}</div>
    <div class="modal-sub">${t('builder.subtitle')}</div>
    <div class="form-group">
      <label class="form-label" for="dbName">${t('builder.name')}</label>
      <input class="form-input" id="dbName" value="${label(draft)}" placeholder="${t('builder.nameHint')}" data-input="builder.name">
    </div>
    <div class="form-group">
      <span class="form-label">${t('builder.icon')}</span>
      <div class="row">${ICONS.map((name) => html`<button type="button" class="pill ${draft.icon === name ? 'active' : ''}" data-action="builder.icon" data-value="${name}" aria-label="${name}">${icon(name)}</button>`)}</div>
    </div>
    <div class="form-group">
      <span class="form-label">${t('builder.color')}</span>
      <div class="row">${COLORS.map((color) => html`<button type="button" class="pill ${draft.color === color ? 'active' : ''}" data-action="builder.color" data-value="${color}" style="color:${color}" aria-label="${color}">${icon('circle', 'filled')}</button>`)}</div>
    </div>
    <div class="form-group">
      <span class="form-label warm">${icon('extension')} ${t('builder.chunks')}</span>
      ${chunks.all().map((c) => html`<label class="chunk-toggle">
        <span><span class="name">${icon(c.icon)} ${t(`chunk.${c.id}.name`)}</span><br><span class="desc">${t(`chunk.${c.id}.desc`)}</span></span>
        <input type="checkbox" ${draft.chunks[c.id] ? 'checked' : ''} data-change="builder.chunk" data-id="${c.id}">
      </label>`)}
    </div>
    <div class="form-group">
      <span class="form-label">${t('builder.fields')}</span>
      ${draft.fields.map(fieldCard)}
      <button type="button" class="icon-pill-btn full" data-action="builder.addField">+ ${t('builder.addField')}</button>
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
          ${numeric.map((f) => html`<option value="${f.id}" ${draft.summary.fieldId === f.id ? 'selected' : ''}>${label(f)}</option>`)}
        </select>
      </div>` : ''}
    </div>
    <button type="button" class="btn btn-primary" data-action="builder.save">${t('common.save')}</button>
    ${draft.id ? html`<button type="button" class="btn btn-danger" data-action="builder.delete">${t('builder.delete')}</button>` : ''}
    <button type="button" class="btn btn-secondary" data-action="modal.close">${t('common.cancel')}</button>`;
}

const fieldOf = (el) => draft.fields[Number(el.dataset.index)];

// Ręcznie wpisana nazwa zastępuje tłumaczoną nazwę z szablonu.
const rename = (obj, value) => { obj.name = value; delete obj.nameKey; };

on('schema.new', () => openBuilder());
on('schema.edit', (el) => openBuilder(el.dataset.id));

on('builder.name', (el) => rename(draft, el.value));
on('builder.icon', (el) => { draft.icon = el.dataset.value; refresh(); });
on('builder.color', (el) => { draft.color = el.dataset.value; refresh(); });
on('builder.chunk', (el) => { draft.chunks[el.dataset.id] = el.checked; });
on('builder.fieldName', (el) => rename(fieldOf(el), el.value));
on('builder.fieldType', (el) => {
  const f = fieldOf(el);
  f.type = el.value;
  if (f.type === 'select') f.optionsText ??= (f.options || []).map(label).join(', ');
  refresh();
});
on('builder.options', (el) => { fieldOf(el).optionsText = el.value; });
on('builder.formula', (el) => { fieldOf(el).formula = fromDisplay(el.value, draft.fields, label); });
on('builder.token', (el) => { const f = fieldOf(el); f.formula = `${f.formula || ''}${el.dataset.token}`.trimStart(); refresh(); });
on('builder.money', (el) => { fieldOf(el).money = el.checked; });
on('builder.addField', () => { draft.fields.push({ id: uid(), type: 'text', name: '' }); refresh(); });
on('builder.removeField', (el) => { draft.fields.splice(Number(el.dataset.index), 1); refresh(); });
on('builder.summaryKind', (el) => {
  const first = draft.fields.find((f) => fieldTypes.get(f.type)?.numeric);
  if (el.value === 'none') delete draft.summary;
  else if (first) draft.summary = { kind: el.value, fieldId: draft.summary?.fieldId || first.id };
  else toast(t('builder.needNumber'));
  refresh();
});
on('builder.summaryField', (el) => { draft.summary.fieldId = el.value; });

// Zachowuje ID opcji, żeby stare wpisy nie straciły wybranej wartości.
function parseOptions(field) {
  const names = [...new Set((field.optionsText || '').split(',').map((s) => s.trim()).filter(Boolean))];
  const old = field.options || [];
  const used = new Set();
  const byName = names.map((name) => old.find((o) => label(o) === name));
  byName.forEach((o) => o && used.add(o.id));
  return names.map((name, i) => {
    if (byName[i]) return byName[i];
    // zmiana nazwy w tym samym miejscu listy
    if (names.length === old.length && old[i] && !used.has(old[i].id)) return { id: old[i].id, name };
    return { id: uid(), name };
  });
}

on('builder.save', () => {
  if (!label(draft).trim()) return toast(t('builder.needName'));
  const fields = draft.fields.filter((f) => label(f).trim());
  if (!fields.length) return toast(t('builder.needField'));
  if (new Set(fields.map((f) => label(f).trim())).size !== fields.length) return toast(t('builder.duplicate'));
  for (const f of fields) {
    if (f.type !== 'formula') continue;
    f.formula = fromDisplay(f.formula, fields, label);
    const ok = evaluate(f.formula || '', (id) => (fields.some((x) => x.id === id && x !== f) ? 1 : undefined));
    if (ok === null) return toast(t('builder.badFormula', { name: label(f) }));
  }
  for (const f of fields) {
    f.isTitle = f === fields[0];
    if (f.type === 'select') f.options = parseOptions(f);
    delete f.optionsText;
  }
  draft.fields = fields;
  if (draft.summary && !fields.some((f) => f.id === draft.summary.fieldId)) delete draft.summary;

  if (draft.id) {
    state.schemas[state.schemas.findIndex((s) => s.id === draft.id)] = draft;
    state.records.filter((r) => r.schemaId === draft.id).forEach((r) => applyFormulas(draft, r.values));
  } else {
    draft.id = uid();
    state.schemas.push(draft);
  }
  closeModal();
  commit();
});

on('builder.delete', () => {
  const count = state.records.filter((r) => r.schemaId === draft.id).length;
  if (!confirm(t('confirm.deleteDb', { name: label(draft), count }))) return;
  const restore = removeSchema(draft.id);
  closeDatabase();
  closeModal();
  commit();
  toast(t('common.deleted'), { onUndo: () => { restore(); commit(); } });
});
