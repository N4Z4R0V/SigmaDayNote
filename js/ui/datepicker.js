// Własny kalendarz z godziną zamiast okienka telefonu. Pole <input type="date">
// lub "datetime-local" zostaje w HTML (trzyma wartość i wysyła "input"/"change"),
// a my pokazujemy przycisk i okienko. Nowe pola z datą działają tak od razu.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { todayISO, toISODate, parseDate, formatDate, formatDateTime } from '../core/dates.js';
import { showSheet, closePicker } from './picker.js';
import { icon } from './icons.js';

const SELECTOR = 'input[type="date"], input[type="datetime-local"]';
const QUICK_TIMES = ['08:00', '12:00', '18:00', '21:00'];
const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
const pad = (n) => String(n).padStart(2, '0');

let draft = null; // { input, withTime, month: 'RRRR-MM', date, hour, minute }

function paint(input) {
  const text = input.nextElementSibling?.querySelector('span');
  if (!text) return;
  const value = native.get.call(input);
  text.textContent = value ? (input.type === 'date' ? formatDate(value) : formatDateTime(value)) : t('dp.none');
  text.classList.toggle('text-muted', !value);
}

function enhance() {
  for (const input of document.querySelectorAll(SELECTOR)) {
    if (input.dataset.enhanced) continue;
    input.dataset.enhanced = '1';
    input.classList.add('sr-only');
    input.tabIndex = -1;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'form-input select-btn';
    button.dataset.action = 'dp.open';
    if (input.id) button.id = `${input.id}_btn`;
    button.innerHTML = html`<span></span>${icon('calendar_month')}`;
    input.after(button);
    // Gdy kod zmienia datę (np. "+3 dni"), napis na przycisku ma się zmienić razem z nią.
    Object.defineProperty(input, 'value', {
      configurable: true,
      get() { return native.get.call(this); },
      set(value) { native.set.call(this, value); paint(this); }
    });
    paint(input);
  }
}

function open(input) {
  const value = input.value;
  const date = value.slice(0, 10);
  const time = value.slice(11, 16) || '18:00';
  draft = {
    input, withTime: input.type === 'datetime-local', date,
    month: (date || todayISO()).slice(0, 7),
    hour: time.slice(0, 2), minute: time.slice(3, 5)
  };
  render();
}

function render() {
  const first = parseDate(`${draft.month}-01`);
  const year = first.getFullYear();
  const month = first.getMonth();
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const weekdays = Array.from({ length: 7 }, (_, i) => formatDate(`2024-01-0${i + 1}`, { weekday: 'short' }));
  const nav = (step, name, label) => html`<button type="button" class="icon-pill-btn" data-action="dp.move" data-step="${step}" aria-label="${label}">${icon(name)}</button>`;
  const title = draft.input.labels?.[0]?.textContent.trim() || t('dp.title');
  const spin = (part, label) => html`<div class="dp-spin">
    <button type="button" class="icon-pill-btn" data-action="dp.step" data-part="${part}" data-step="-1" aria-label="${label} −">−</button>
    <input class="form-input dp-num" inputmode="numeric" maxlength="2" value="${draft[part]}" aria-label="${label}" data-change="dp.type" data-part="${part}">
    <button type="button" class="icon-pill-btn" data-action="dp.step" data-part="${part}" data-step="1" aria-label="${label} +">+</button>
  </div>`;

  showSheet(html`
    <div class="picker-title">${title}</div>
    <div class="dp-head">
      <span class="row">${nav(-12, 'chevron_left', t('dp.prevYear'))}<b>${year}</b>${nav(12, 'chevron_right', t('dp.nextYear'))}</span>
      <span class="row">${nav(-1, 'chevron_left', t('cal.prev'))}<b class="cap-first dp-month">${formatDate(`${draft.month}-01`, { month: 'long' })}</b>${nav(1, 'chevron_right', t('cal.next'))}</span>
    </div>
    <div class="dp-grid">
      ${weekdays.map((d) => html`<div class="cal-dow">${d}</div>`)}
      ${Array.from({ length: offset }, () => html`<div></div>`)}
      ${Array.from({ length: days }, (_, i) => {
        const iso = toISODate(new Date(year, month, i + 1));
        return html`<button type="button" class="cal-day ${iso === todayISO() ? 'today' : ''} ${iso === draft.date ? 'selected' : ''}" data-action="dp.day" data-date="${iso}">${i + 1}</button>`;
      })}
    </div>
    ${draft.withTime ? html`
      <div class="dp-time">${spin('hour', t('dp.hour'))}<b>:</b>${spin('minute', t('dp.minute'))}</div>
      <div class="row dp-quick">${QUICK_TIMES.map((x) => html`<button type="button" class="token-chip ${x === `${draft.hour}:${draft.minute}` ? 'active' : ''}" data-action="dp.time" data-time="${x}">${x}</button>`)}</div>` : ''}
    <div class="dp-actions">
      <button type="button" class="btn btn-secondary" data-action="dp.clear">${t('dp.clear')}</button>
      <button type="button" class="btn btn-secondary" data-action="picker.close">${t('common.cancel')}</button>
      <button type="button" class="btn btn-primary" data-action="dp.ok">${t('dp.ok')}</button>
    </div>`, title);
}

function apply(value) {
  const { input } = draft;
  closePicker();
  if (!input.isConnected) return;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

const clamp = (part, n) => {
  const size = part === 'hour' ? 24 : 60;
  return pad(((n % size) + size) % size);
};

export function startDatePicker() {
  // Kliknięcie w etykietę pola otwiera kalendarz.
  document.addEventListener('click', (e) => {
    const label = e.target.closest('label[for]');
    const input = label && document.getElementById(label.htmlFor);
    if (input?.matches(SELECTOR)) { e.preventDefault(); open(input); }
  });
  new MutationObserver(enhance).observe(document.body, { childList: true, subtree: true });
  enhance();
}

on('dp.open', (el) => open(el.previousElementSibling));
on('dp.move', (el) => {
  const d = parseDate(`${draft.month}-01`);
  d.setMonth(d.getMonth() + Number(el.dataset.step));
  draft.month = toISODate(d).slice(0, 7);
  render();
});
on('dp.day', (el) => {
  draft.date = el.dataset.date;
  if (draft.withTime) render();
  else apply(draft.date); // sama data: wybór dnia od razu zamyka kalendarz
});
on('dp.step', (el) => {
  const { part, step } = el.dataset;
  draft[part] = clamp(part, Number(draft[part]) + Number(step) * (part === 'minute' ? 5 : 1));
  render();
});
on('dp.type', (el) => {
  const n = parseInt(el.value, 10);
  if (!Number.isNaN(n)) draft[el.dataset.part] = clamp(el.dataset.part, n);
  render();
});
on('dp.time', (el) => { [draft.hour, draft.minute] = el.dataset.time.split(':'); render(); });
on('dp.clear', () => apply(''));
on('dp.ok', () => {
  const date = draft.date || todayISO();
  apply(draft.withTime ? `${date}T${draft.hour}:${draft.minute}` : date);
});
