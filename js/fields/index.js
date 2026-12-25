// Typy pól w kreatorze baz i fragmentów. Aby dodać nowy typ (np. telefon, ocena),
// wywołaj fieldTypes.register({...}) i dodaj klucz tłumaczenia 'field.<id>'.
//
// numeric  - czy sumować w nagłówku bazy
// input    - HTML pola w formularzu (ctx mówi, czy to pole bazy, sekcji czy wiersza)
// format   - tekst pokazywany na karcie i w CSV

import { createRegistry } from '../core/registry.js';
import { html } from '../core/dom.js';
import { t, label, intlLocale } from '../core/i18n.js';
import { formatDate, todayISO } from '../core/dates.js';
import { state } from '../core/store.js';
import { icon } from '../ui/icons.js';

export const fieldTypes = createRegistry();

export const formatNumber = (n) => new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 2 }).format(n);
export const formatMoney = (n) =>
  new Intl.NumberFormat(intlLocale(), { style: 'currency', currency: state.settings.currency }).format(n);

const isEmpty = (v) => v === '' || v === null || v === undefined;

export const formulaKey = (field, { frag = '', row = '' } = {}) => `${frag}|${row}|${field.id}`;
const inputId = (field, ctx = {}) => `f_${ctx.frag || ''}_${ctx.row || ''}_${field.id}`;
const attrs = (field, ctx = {}) => html`data-field="${field.id}" data-frag="${ctx.frag || ''}" data-row="${ctx.row || ''}"`;

const simpleInput = (type) => (field, value, ctx) =>
  html`<div class="form-group">
    <label class="form-label" for="${inputId(field, ctx)}">${label(field)}</label>
    <input class="form-input" id="${inputId(field, ctx)}" type="${type}" step="any" value="${value ?? ''}" data-input="record.field" ${attrs(field, ctx)}>
  </div>`;

const define = (id, extra = {}) =>
  fieldTypes.register({ id, numeric: false, input: simpleInput(id), format: (f, v) => (isEmpty(v) ? '' : String(v)), ...extra });

define('text');
define('number', { numeric: true, format: (f, v) => (isEmpty(v) ? '' : formatNumber(Number(v))) });
define('money', { numeric: true, input: simpleInput('number'), format: (f, v) => (isEmpty(v) ? '' : formatMoney(Number(v))) });
define('date', { format: (f, v) => formatDate(v), defaultValue: (prefill) => prefill || todayISO() });
define('time');

define('select', {
  input: (field, value, ctx) =>
    html`<div class="form-group">
      <label class="form-label" for="${inputId(field, ctx)}">${label(field)}</label>
      <select class="form-select" id="${inputId(field, ctx)}" data-change="record.field" ${attrs(field, ctx)}>
        ${(field.options || []).map((o) => html`<option value="${o.id}" ${value === o.id ? 'selected' : ''}>${label(o)}</option>`)}
      </select>
    </div>`,
  format: (f, v) => label((f.options || []).find((o) => o.id === v)),
  defaultValue: (prefill, field) => field.options?.[0]?.id ?? ''
});

define('textarea', {
  input: (field, value, ctx) =>
    html`<div class="form-group">
      <label class="form-label" for="${inputId(field, ctx)}">${label(field)}</label>
      <textarea class="form-textarea" id="${inputId(field, ctx)}" data-input="record.field" ${attrs(field, ctx)}>${value ?? ''}</textarea>
    </div>`
});

define('checkbox', {
  input: (field, value, ctx) =>
    html`<div class="form-group">
      <label class="check-line">
        <input type="checkbox" id="${inputId(field, ctx)}" ${value ? 'checked' : ''} data-change="record.field" ${attrs(field, ctx)}>
        ${label(field)}
      </label>
    </div>`,
  format: (f, v) => (v ? '✓' : '')
});

define('formula', {
  numeric: true,
  input: (field, value, ctx) =>
    html`<div class="form-group">
      <span class="form-label">${icon('calculate')} ${label(field)} (${t('form.auto')})</span>
      <div class="formula-box">
        <span class="formula-val" data-formula="${formulaKey(field, ctx)}">${value === null || value === undefined ? '—' : fieldTypes.get('formula').format(field, value)}</span>
      </div>
    </div>`,
  format: (f, v) => (isEmpty(v) ? '' : (f.money ? formatMoney(Number(v)) : formatNumber(Number(v))))
});
