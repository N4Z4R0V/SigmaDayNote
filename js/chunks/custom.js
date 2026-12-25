// Fragmenty utworzone przez użytkownika: sekcja pól i podtabela.

import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { fieldTypes, formatMoney, formatNumber } from '../fields/index.js';
import { fragmentRows } from '../model.js';
import { icon } from '../ui/icons.js';
import { isMediaKind, mediaPanel, mediaBadges } from './media.js';
import { forecastPanel, forecastBadges } from './forecast.js';
import { FORECAST_KINDS } from '../core/forecast.js';

const inputs = (fragment, values, row) =>
  fragment.fields.map((f) => fieldTypes.get(f.type)?.input(f, values[f.id], { frag: fragment.id, row }));

const columnSum = (rows, id) => Math.round(rows.reduce((a, v) => a + (Number(v[id]) || 0), 0) * 100) / 100;

// Sumujemy kwoty i liczby, ale nie ceny jednostkowe, gdy jest kolumna wyliczana.
export function tableTotals(fragment, rows) {
  const formulas = fragment.fields.filter((f) => f.type === 'formula');
  const columns = formulas.length ? formulas : fragment.fields.filter((f) => fieldTypes.get(f.type)?.numeric);
  return columns.map((f) => ({
    id: f.id, name: label(f),
    text: f.type === 'money' || f.money ? formatMoney(columnSum(rows, f.id)) : formatNumber(columnSum(rows, f.id))
  }));
}

export function customPanel(draft, fragment) {
  if (isMediaKind(fragment.kind)) return mediaPanel(draft, fragment);
  if (FORECAST_KINDS.includes(fragment.kind)) return forecastPanel(draft, fragment);
  const record = draft.data;
  const title = html`<div class="meta-panel-title"><span class="inline-item">${icon(fragment.icon)} ${label(fragment)}</span></div>`;
  if (fragment.kind === 'section') {
    return html`<div class="meta-panel">${title}${inputs(fragment, record.chunkData[fragment.id] || {}, '')}</div>`;
  }
  const rows = record.chunkData[fragment.id] || [];
  const totals = rows.length ? tableTotals(fragment, rows.map((r) => r.values)) : [];
  return html`<div class="meta-panel">${title}
    ${rows.map((row, i) => html`<div class="table-row ${row.done ? 'done' : ''}">
      <div class="row between">
        ${fragment.checkable
    ? html`<label class="check-line"><input type="checkbox" ${row.done ? 'checked' : ''} data-change="table.check" data-frag="${fragment.id}" data-row="${row.id}"> #${i + 1}</label>`
    : html`<span class="hint">#${i + 1}</span>`}
        <button type="button" class="mini-del" data-action="table.remove" data-frag="${fragment.id}" data-row="${row.id}" aria-label="${t('common.delete')}">${icon('close')}</button>
      </div>
      <div class="table-cells">${inputs(fragment, row.values, row.id)}</div>
    </div>`)}
    <button type="button" class="icon-pill-btn full" data-action="table.add" data-frag="${fragment.id}">${icon('add')} ${t('table.addRow')}</button>
    ${totals.length ? html`<div class="cl-footer">${totals.map((x) => html`<span>Σ ${x.name}: <b data-total="${fragment.id}|${x.id}">${x.text}</b></span>`)}</div>` : ''}
  </div>`;
}

export function customBadges(record, fragment) {
  if (isMediaKind(fragment.kind)) return mediaBadges(record, fragment);
  if (FORECAST_KINDS.includes(fragment.kind)) return forecastBadges(record, fragment);
  const rows = fragmentRows(record, fragment);
  if (fragment.kind === 'table') {
    if (!rows.length) return '';
    const total = tableTotals(fragment, rows)[0];
    return html`<span class="mini-badge chunk">${icon(fragment.icon)} ${label(fragment)}: ${rows.length}${total ? ` · ${total.text}` : ''}</span>`;
  }
  const parts = fragment.fields
    .map((f) => (rows[0] ? fieldTypes.get(f.type)?.format(f, rows[0][f.id]) : ''))
    .filter((x) => x && x !== '✓').slice(0, 2);
  return parts.length ? html`<span class="mini-badge chunk">${icon(fragment.icon)} ${parts.join(' · ')}</span>` : '';
}
