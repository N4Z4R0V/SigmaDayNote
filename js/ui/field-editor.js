// Edytor listy pól — wspólny dla kreatora baz i kreatora fragmentów.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { evaluate, toDisplay, fromDisplay } from '../core/formula.js';
import { fieldTypes } from '../fields/index.js';
import { uid } from '../model.js';
import { refresh } from './modal.js';
import { toast } from './toast.js';
import { icon } from './icons.js';

let draft = null;
let lockFirst = false;

export const ICONS = ['inventory_2', 'shopping_cart', 'local_gas_station', 'directions_car', 'medication', 'work', 'description', 'group', 'credit_card', 'home', 'flight', 'pets', 'check_box', 'notifications', 'calculate', 'sticky_note_2', 'photo_camera', 'brush', 'image', 'repeat'];

// Ręcznie wpisana nazwa zastępuje tłumaczoną nazwę z szablonu.
export const rename = (obj, value) => { obj.name = value; delete obj.nameKey; };

export const iconPicker = (selected, action) => html`<div class="form-group">
  <span class="form-label">${t('builder.icon')}</span>
  <div class="row">${ICONS.map((name) => html`<button type="button" class="pill ${selected === name ? 'active' : ''}" data-action="${action}" data-value="${name}" aria-label="${name}">${icon(name)}</button>`)}</div>
</div>`;

// owner to obiekt z tablicą fields. lockFirst: pierwszego pola nie można usunąć (tytuł).
export function editFields(owner, options = {}) {
  draft = owner;
  lockFirst = !!options.lockFirst;
  for (const f of draft.fields) if (f.type === 'select') f.optionsText ??= (f.options || []).map(label).join(', ');
}

function fieldCard(f, index) {
  const numeric = draft.fields.filter((x) => x !== f && fieldTypes.get(x.type)?.numeric && label(x).trim());
  const tokens = [...numeric.map((x) => ({ text: `+ ${label(x)}`, value: `{${x.id}}` })),
    ...['+', '-', '*', '/', '(', ')'].map((op) => ({ text: op, value: ` ${op} ` }))];

  return html`<div class="field-card">
    <div class="field-row">
      <input class="form-input" id="fname_${f.id}" placeholder="${t('builder.fieldName')}" value="${label(f)}" data-input="field.name" data-index="${index}">
      <select class="form-select" id="ftype_${f.id}" data-change="field.type" data-index="${index}">
        ${fieldTypes.all().map((type) => html`<option value="${type.id}" ${f.type === type.id ? 'selected' : ''}>${t(`field.${type.id}`)}</option>`)}
      </select>
      <button type="button" class="mini-del" data-action="field.remove" data-index="${index}" ${lockFirst && index === 0 ? 'disabled' : ''} aria-label="${t('common.delete')}">${icon('close')}</button>
    </div>
    ${f.type === 'select' ? html`<input class="form-input" id="fopt_${f.id}" placeholder="${t('builder.options')}" value="${f.optionsText || ''}" data-input="field.options" data-index="${index}">` : ''}
    ${f.type === 'formula' ? html`
      <input class="form-input" id="fx_${f.id}" placeholder="${t('builder.formulaHint')}" value="${toDisplay(f.formula, draft.fields, label)}" data-input="field.formula" data-index="${index}">
      <div class="row" style="margin-top:6px">
        ${tokens.map((tk) => html`<button type="button" class="token-chip" data-action="field.token" data-index="${index}" data-token="${tk.value}">${tk.text}</button>`)}
      </div>
      <label class="check-line" style="margin-top:8px"><input type="checkbox" ${f.money ? 'checked' : ''} data-change="field.money" data-index="${index}"> ${t('builder.isMoney')}</label>
    ` : ''}
  </div>`;
}

export const fieldList = () => html`
  ${draft.fields.map(fieldCard)}
  <button type="button" class="icon-pill-btn full" data-action="field.add">${icon('add')} ${t('builder.addField')}</button>`;

const fieldOf = (el) => draft.fields[Number(el.dataset.index)];

on('field.name', (el) => rename(fieldOf(el), el.value));
on('field.type', (el) => {
  const f = fieldOf(el);
  f.type = el.value;
  if (f.type === 'select') f.optionsText ??= (f.options || []).map(label).join(', ');
  refresh();
});
on('field.options', (el) => { fieldOf(el).optionsText = el.value; });
on('field.formula', (el) => { fieldOf(el).formula = fromDisplay(el.value, draft.fields, label); });
on('field.token', (el) => { const f = fieldOf(el); f.formula = `${f.formula || ''}${el.dataset.token}`.trimStart(); refresh(); });
on('field.money', (el) => { fieldOf(el).money = el.checked; });
on('field.add', () => { draft.fields.push({ id: uid(), type: 'text', name: '' }); refresh(); });
on('field.remove', (el) => { draft.fields.splice(Number(el.dataset.index), 1); refresh(); });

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

// Sprawdza pola i zwraca gotową listę albo null (z komunikatem).
export function finishFields() {
  const fail = (message) => { toast(message); return null; };
  const fields = draft.fields.filter((f) => label(f).trim());
  if (!fields.length) return fail(t('builder.needField'));
  if (new Set(fields.map((f) => label(f).trim())).size !== fields.length) return fail(t('builder.duplicate'));
  for (const f of fields) {
    if (f.type !== 'formula') continue;
    f.formula = fromDisplay(f.formula, fields, label);
    const ok = evaluate(f.formula || '', (id) => (fields.some((x) => x.id === id && x !== f) ? 1 : undefined));
    if (ok === null) return fail(t('builder.badFormula', { name: label(f) }));
  }
  return fields.map((f) => {
    const out = { ...f };
    if (out.type === 'select') out.options = parseOptions(out);
    delete out.optionsText;
    return out;
  });
}
