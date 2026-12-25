// Pasek filtrów wspólny dla zakładek. Każda zakładka ma własne ustawienia.
// Użycie w widoku:  ${filterBar('events', feed)}<div id="feed">${feed()}</div>

import { on } from '../core/actions.js';
import { html, $ } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state } from '../core/store.js';
import { formatDate } from '../core/dates.js';
import { PERIODS, FLAGS, SORTS, emptyFilter, activeCount, matchesFilter } from '../core/filter.js';
import { itemFacts, searchItems } from '../model.js';
import { openModal, refresh } from './modal.js';
import { rerender } from './app.js';
import { icon } from './icons.js';

const filters = {};
const feeds = {};
let editing = null; // { view, sortable }

export const filterOf = (view) => (filters[view] ||= emptyFilter());
export const isFiltering = (view) => !!(filterOf(view).q.trim() || activeCount(filterOf(view)));

// Zwraca funkcję: czy wpis o tym id przechodzi filtry. "date" zastępuje datę wpisu
// (np. w Kalendarzu jeden wpis może mieć kilka dat).
export function matcher(view) {
  const f = filterOf(view);
  const found = f.q.trim() ? new Set(searchItems(f.q).map((x) => x.id)) : null;
  return (id, date) => {
    if (found && !found.has(id)) return false;
    const facts = itemFacts(id);
    return !!facts && matchesFilter(f, date === undefined ? facts : { ...facts, date });
  };
}

const sources = () => [{ id: 'reminder', name: t('common.reminder') }, ...state.schemas.map((s) => ({ id: s.id, name: label(s) }))];

// Włączone filtry jako etykietki — dotknięcie usuwa dany filtr.
function chips(view) {
  const f = filterOf(view);
  const list = [];
  const add = (key, value, text) => list.push(html`<button type="button" class="pill active" data-action="f.remove" data-view="${view}" data-key="${key}" data-value="${value}">${text} ${icon('close')}</button>`);
  if (f.period !== 'all') add('period', '', f.period === 'custom' ? `${formatDate(f.from) || '…'} – ${formatDate(f.to) || '…'}` : t(`period.${f.period}`));
  for (const id of f.sources) add('sources', id, sources().find((s) => s.id === id)?.name ?? id);
  for (const p of f.prios) add('prios', p, p);
  if (f.status) add('status', '', t(`status.${f.status}`));
  for (const flag of f.flags) add('flags', flag, t(`flag.${flag}`));
  return list.length ? html`<div class="filters">${list}<button type="button" class="pill" data-action="f.clear" data-view="${view}">${t('filter.clear')}</button></div>` : '';
}

export function filterBar(view, feed, { sortable = false } = {}) {
  feeds[view] = feed;
  const f = filterOf(view);
  const count = activeCount(f);
  return html`<div class="filter-bar">
    <input class="form-input" id="q_${view}" type="search" value="${f.q}" placeholder="${t('filter.search')}" aria-label="${t('search.title')}" data-input="f.q" data-view="${view}">
    <button type="button" class="icon-pill-btn ${count ? 'accent' : ''}" data-action="f.open" data-view="${view}" data-sortable="${sortable ? '1' : ''}">${icon('filter_list')} ${t('filter.button')}${count ? ` (${count})` : ''}</button>
  </div>${chips(view)}`;
}

function sheet() {
  const f = filterOf(editing.view);
  const pill = (key, value, text, active) => html`<button type="button" class="pill ${active ? 'active' : ''}" data-action="f.pick" data-key="${key}" data-value="${value}">${text}</button>`;
  const group = (title, pills) => html`<div class="form-group"><span class="form-label">${title}</span><div class="filters">${pills}</div></div>`;
  const dateInput = (key) => html`<div>
    <label class="form-label" for="f_${key}">${t(`filter.${key}`)}</label>
    <input class="form-input" type="date" id="f_${key}" value="${f[key]}" data-input="f.date" data-key="${key}">
  </div>`;
  return html`
    <div class="modal-title">${icon('filter_list')} ${t('filter.button')}</div>
    ${group(t('filter.period'), PERIODS.map((p) => pill('period', p, t(`period.${p}`), f.period === p)))}
    ${f.period === 'custom' ? html`<div class="grid-2 form-group">${dateInput('from')}${dateInput('to')}</div>` : ''}
    ${group(t('filter.source'), sources().map((s) => pill('sources', s.id, s.name, f.sources.includes(s.id))))}
    ${group(t('filter.priority'), ['P1', 'P2', 'P3'].map((p) => pill('prios', p, p, f.prios.includes(p))))}
    ${group(t('filter.status'), ['', 'active', 'done'].map((s) => pill('status', s, t(`status.${s || 'any'}`), f.status === s)))}
    ${group(t('filter.has'), FLAGS.map((x) => pill('flags', x, t(`flag.${x}`), f.flags.includes(x))))}
    ${editing.sortable ? group(t('filter.sort'), SORTS.map((s) => pill('sort', s, t(`sort.${s}`), f.sort === s))) : ''}
    <div class="sheet-footer">
      <button type="button" class="btn btn-primary" data-action="modal.close">${t('filter.apply')}</button>
      <button type="button" class="btn btn-secondary" data-action="f.clear" data-view="${editing.view}">${t('filter.clear')}</button>
    </div>`;
}

// Zmiana w okienku filtrów odświeża i okienko, i listę pod nim.
function changed() {
  if (editing && $('#modalBackdrop').classList.contains('open')) refresh();
  rerender();
}

on('f.open', (el) => {
  editing = { view: el.dataset.view, sortable: !!el.dataset.sortable };
  openModal(sheet);
});
on('f.pick', (el) => {
  const f = filterOf(editing.view);
  const { key, value } = el.dataset;
  if (Array.isArray(f[key])) f[key] = f[key].includes(value) ? f[key].filter((x) => x !== value) : [...f[key], value];
  else f[key] = value;
  changed();
});
on('f.date', (el) => { filterOf(editing.view)[el.dataset.key] = el.value; changed(); });
on('f.remove', (el) => {
  const f = filterOf(el.dataset.view);
  const { key, value } = el.dataset;
  if (Array.isArray(f[key])) f[key] = f[key].filter((x) => x !== value);
  else f[key] = emptyFilter()[key];
  rerender();
});
on('f.clear', (el) => {
  const { sort } = filterOf(el.dataset.view);
  filters[el.dataset.view] = { ...emptyFilter(), sort };
  changed();
});
// Podczas pisania podmieniamy tylko listę, więc klawiatura nie znika.
on('f.q', (el) => { filterOf(el.dataset.view).q = el.value; $('#feed').innerHTML = feeds[el.dataset.view](); });
