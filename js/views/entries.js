// Zakładka "Wpisy": wszystkie notatki, listy i przypomnienia w jednym miejscu.

import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { state } from '../core/store.js';
import { allReminders, getSchema, createdAt, itemFacts, findAny, isTemplateItem } from '../model.js';
import { filterBar, filterOf, matcher, isFiltering } from '../ui/filters.js';
import { recordCard } from './databases.js';
import { reminderCard } from './reminders.js';

function feed() {
  const match = matcher('entries');
  const { sort } = filterOf('entries');
  const items = [...state.records.filter((r) => getSchema(r.schemaId)), ...state.reminders]
    // Elementy wzoru widać tylko wewnątrz niego.
    .filter((x) => (x.standard || !isTemplateItem(x)) && match(x.id))
    .map((x) => ({ x, date: itemFacts(x.id).date, title: findAny(x.id).title, created: createdAt(x.id) }));
  items.sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title);
    if (sort === 'date') return (a.date || '9999').localeCompare(b.date || '9999');
    return b.created - a.created;
  });
  if (!items.length) return html`<div class="empty-box">${t(isFiltering('entries') ? 'filter.nothing' : 'entries.empty')}</div>`;
  const reminders = new Map(allReminders().map((r) => [r.id, r]));
  return html`${items.map(({ x }) => (x.schemaId ? recordCard(x, getSchema(x.schemaId)) : reminders.has(x.id) ? reminderCard(reminders.get(x.id)) : ''))}`;
}

export const entriesView = {
  id: 'entries',
  icon: 'sticky_note_2',
  titleKey: 'nav.entries',
  render: () => html`<div class="content">
    ${filterBar('entries', feed, { sortable: true })}
    <div class="content px-0" id="feed">${feed()}</div>
  </div>`
};
