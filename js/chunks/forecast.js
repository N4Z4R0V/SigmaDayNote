// Panele i plakietki fragmentów "Zapas" i "Cykl".

import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { formatDate } from '../core/dates.js';
import { forecast } from '../core/forecast.js';
import { formatNumber } from '../fields/index.js';
import { icon } from '../ui/icons.js';

// Krótki opis stanu, np. "Zostało 12 szt. · 6 dni · do 31 gru".
export function statusText(kind, data) {
  const s = forecast(kind, data);
  if (!s) return t(kind === 'stock' ? 'stock.fill' : 'cycle.fill');
  const parts = [];
  if (kind === 'stock') parts.push(`${t('stock.left')}: ${formatNumber(s.current)} ${data.unit || ''}`.trim());
  if (s.kmLeft !== undefined && s.kmLeft !== null) parts.push(`${formatNumber(s.kmLeft)} km`);
  if (s.daysLeft !== null) parts.push(s.daysLeft < 0 ? `${t('due.overdue')}: ${t('days.count', { count: -s.daysLeft })}` : t('days.left', { count: s.daysLeft }));
  if (s.date) parts.push(formatDate(s.date));
  return parts.join(' · ');
}

const input = (fragment, data, key, textKey, type = 'number') => html`<div class="form-group">
  <label class="form-label" for="fc_${fragment.id}_${key}">${t(textKey)}</label>
  <input class="form-input" id="fc_${fragment.id}_${key}" type="${type}" step="any" min="0" value="${data[key] ?? ''}" data-input="forecast.set" data-frag="${fragment.id}" data-key="${key}">
</div>`;

const button = (fragment, action, iconName, textKey) =>
  html`<button type="button" class="icon-pill-btn flex-1" data-action="${action}" data-frag="${fragment.id}">${icon(iconName)} ${t(textKey)}</button>`;

export function forecastPanel(draft, fragment) {
  const data = draft.data.chunkData[fragment.id];
  const level = forecast(fragment.kind, data)?.level || '';
  const f = (key, textKey, type) => input(fragment, data, key, textKey, type);

  return html`<div class="meta-panel">
    <div class="meta-panel-title"><span class="inline-item">${icon(fragment.icon)} ${label(fragment)}</span></div>
    <div class="status-box ${level}" data-status="${fragment.id}">${statusText(fragment.kind, data)}</div>
    ${fragment.kind === 'stock' ? html`
      <div class="row mb-3">
        ${button(fragment, 'forecast.use', 'check', 'stock.use')}
        ${button(fragment, 'forecast.refill', 'add', 'stock.refill')}
      </div>
      <div class="grid-2">${f('qty', 'stock.qty')}${f('unit', 'stock.unit', 'text')}</div>
      <div class="grid-2">${f('perDay', 'stock.perDay')}${f('dose', 'stock.dose')}</div>
      <div class="grid-2">${f('pack', 'stock.pack')}${f('warnDays', 'forecast.warnDays')}</div>
      <label class="check-line"><input type="checkbox" ${data.auto ? 'checked' : ''} data-change="forecast.auto" data-frag="${fragment.id}"> ${t('stock.auto')}</label>
    ` : html`
      <div class="row mb-3">${button(fragment, 'forecast.done', 'check', 'cycle.done')}</div>
      <div class="grid-2">${f('every', 'cycle.every')}
        <div class="form-group">
          <label class="form-label" for="fc_${fragment.id}_period">${t('cycle.period')}</label>
          <select class="form-select" id="fc_${fragment.id}_period" data-change="forecast.set" data-frag="${fragment.id}" data-key="period">
            ${['days', 'months'].map((p) => html`<option value="${p}" ${data.period === p ? 'selected' : ''}>${t(`cycle.${p}`)}</option>`)}
          </select>
        </div>
      </div>
      <div class="grid-2">${f('lastDate', 'cycle.lastDate', 'date')}${f('warnDays', 'forecast.warnDays')}</div>
      <div class="grid-2">${f('everyKm', 'cycle.everyKm')}${f('lastKm', 'cycle.lastKm')}</div>
      <div class="grid-2">${f('kmNow', 'cycle.kmNow')}${f('warnKm', 'cycle.warnKm')}</div>
      ${data.history?.length ? html`<div class="hint">${t('cycle.history')}: ${data.history.slice(0, 5)
    .map((h) => `${formatDate(h.date)}${h.km ? ` (${formatNumber(Number(h.km))} km)` : ''}`).join(', ')}</div>` : ''}
    `}
  </div>`;
}

export function forecastBadges(record, fragment) {
  const data = record.chunkData[fragment.id];
  const s = forecast(fragment.kind, data);
  if (!s) return '';
  return html`<span class="mini-badge ${s.level === 'over' ? 'p1' : s.level === 'soon' ? 'p2' : 'chunk'}">${icon(fragment.icon)} ${statusText(fragment.kind, data)}</span>`;
}
