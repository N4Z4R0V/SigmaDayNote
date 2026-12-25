// Zakładka "Wydarzenia": odliczanie dni.

import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { diffDays, formatDate } from '../core/dates.js';
import { datedItems } from '../model.js';
import { icon } from '../ui/icons.js';
import { filterBar, filterOf, matcher, isFiltering } from '../ui/filters.js';

function row(it) {
  const diff = diffDays(it.date);
  return html`<div class="card" data-action="item.open" data-id="${it.id}">
    <div class="card-icon" style="background:${it.color}22;color:${it.color}">${icon(it.icon)}</div>
    <div class="card-body">
      <div class="card-title">${it.title}</div>
      <div class="card-meta">${it.sub} • ${formatDate(it.date)}</div>
    </div>
    <div class="event-days">
      <div class="event-days-num ${diff >= 0 && diff <= 5 ? 'soon' : ''}">${diff === 0 ? t('due.today') : Math.abs(diff)}</div>
      <div class="event-days-lbl">${diff === 0 ? '' : t(diff > 0 ? 'events.left' : 'events.ago', { count: Math.abs(diff) })}</div>
    </div>
  </div>`;
}

export const eventsView = {
  id: 'events',
  icon: 'hourglass_empty',
  titleKey: 'nav.events',
  render() {
    return html`<div class="content">
      <p class="hint">${t('events.hint')}</p>
      ${filterBar('events', feed)}
      <div class="content px-0" id="feed">${feed()}</div>
    </div>`;
  }
};

function feed() {
  const match = matcher('events');
  // Najpierw nadchodzące (od najbliższego), potem minione (od najświeższego).
  const items = datedItems({ done: filterOf('events').status === 'done' })
    .filter((it) => match(it.id, it.date))
    .sort((a, b) => {
      const da = diffDays(a.date);
      const db = diffDays(b.date);
      if ((da < 0) !== (db < 0)) return da < 0 ? 1 : -1;
      return Math.abs(da) - Math.abs(db);
    });
  return items.length ? html`${items.map(row)}` : html`<div class="empty-box">${t(isFiltering('events') ? 'filter.nothing' : 'events.empty')}</div>`;
}
