// Chunk "Checklista": szybkie dodawanie Enterem, odhaczanie, sumy.

import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { checklistStats } from '../model.js';
import { formatMoney, formatNumber } from '../fields/index.js';
import { icon } from '../ui/icons.js';

export function checklistPanel(draft, config = {}) {
  const items = draft.data.chunkData.checklist;
  const stats = checklistStats(items);
  const active = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);

  const row = (item) => {
    const qty = Number(item.qty);
    const price = Number(item.price);
    let meta = '';
    if (price > 0) meta = qty > 0 ? `${formatNumber(qty)} × ${formatMoney(price)} = ${formatMoney(qty * price)}` : formatMoney(price);
    else if (qty > 0) meta = `× ${formatNumber(qty)}`;
    return html`<div class="cl-item ${item.done ? 'checked' : ''}" data-action="cl.toggle" data-id="${item.id}" role="checkbox" aria-checked="${item.done ? 'true' : 'false'}">
      <div class="cl-box">${item.done ? icon('check') : ''}</div>
      <div class="cl-text">${item.text}</div>
      ${meta ? html`<span class="cl-meta">${meta}</span>` : ''}
      <button type="button" class="mini-del" data-action="cl.remove" data-id="${item.id}" aria-label="${t('common.delete')}">${icon('close')}</button>
    </div>`;
  };

  const input = (id, key, type) =>
    html`<input class="form-input" id="${id}" type="${type}" step="any" placeholder="${t(key)}" data-enter="cl.add" data-keep>`;

  return html`<div class="meta-panel">
    <div class="meta-panel-title">
      <span>${icon('check_box')} ${t('chunk.checklist.name')} (${stats.done}/${stats.total})</span>
      ${stats.done ? html`<span class="row">
        <button type="button" class="icon-pill-btn" data-action="cl.reset">${icon('restart_alt')} ${t('cl.uncheckAll')}</button>
        <button type="button" class="icon-pill-btn danger" data-action="cl.clear">${icon('delete')} ${t('cl.removeChecked')}</button>
      </span>` : ''}
    </div>
    <div class="cl-add-row">
      ${input('clText', 'cl.item', 'text')}
      ${config.qty === false ? '' : input('clQty', 'cl.qty', 'number')}
      ${config.price === false ? '' : input('clPrice', 'cl.price', 'number')}
      <button type="button" class="btn-add" data-action="cl.add" aria-label="${t('common.add')}">${icon('add')}</button>
    </div>
    ${active.map(row)}
    ${!items.length ? html`<div class="hint">${t('cl.empty')}</div>` : ''}
    ${items.length && !active.length ? html`<div class="hint">${icon('celebration')} ${t('cl.allDone')}</div>` : ''}
    ${done.length ? html`<div class="cl-divider">${t('cl.checked')} (${done.length})</div>${done.map(row)}` : ''}
    ${stats.hasPrices ? html`<div class="cl-footer">
      <span>${t('cl.inCart')}: <b>${formatMoney(stats.doneCost)}</b></span>
      <span>${t('cl.wholeList')}: <b>${formatMoney(stats.totalCost)}</b></span>
    </div>` : ''}
  </div>`;
}
