// Wyszukiwarka we wszystkich wpisach i przypomnieniach (ikona lupy w nagłówku).

import { on } from '../core/actions.js';
import { html, $ } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { searchItems } from '../model.js';
import { icon } from '../ui/icons.js';

let query = '';

function results() {
  if (!query.trim()) return html`<p class="hint">${t('search.hint')}</p>`;
  const found = searchItems(query);
  if (!found.length) return html`<div class="empty-box">${t('search.empty')}</div>`;
  return html`<p class="hint">${t('search.count', { count: found.length })}</p>
    ${found.map((it) => html`<div class="card" data-action="item.open" data-id="${it.id}">
      <div class="card-icon">${icon(it.icon)}</div>
      <div class="card-body"><div class="card-title">${it.title}</div><div class="hint">${it.typeName}</div></div>
    </div>`)}`;
}

export const searchView = {
  id: 'search',
  icon: 'search',
  titleKey: 'search.title',
  inNav: false,
  render: () => html`<div class="content">
    <input class="form-input" id="searchInput" type="search" value="${query}" placeholder="${t('search.placeholder')}" aria-label="${t('search.title')}" data-input="search.query" data-autofocus>
    <div class="content px-0" id="searchResults">${results()}</div>
  </div>`
};

// Podmieniamy tylko wyniki, więc pole zachowuje fokus podczas pisania.
on('search.query', (el) => { query = el.value; $('#searchResults').innerHTML = results(); });
