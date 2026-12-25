// Zakładka "Kalendarz": siatka miesiąca, tydzień od poniedziałku.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { todayISO, toISODate, formatDate, parseDate } from '../core/dates.js';
import { datedItems } from '../model.js';
import { rerender } from '../ui/app.js';
import { icon } from '../ui/icons.js';
import { filterBar, filterOf, matcher } from '../ui/filters.js';

let selected = todayISO();
let month = selected.slice(0, 7);

export const calendarView = {
  id: 'calendar',
  icon: 'calendar_month',
  titleKey: 'nav.calendar',
  render() {
    return html`<div class="content">
      ${filterBar('calendar', feed)}
      <div class="content px-0" id="feed">${feed()}</div>
    </div>`;
  }
};

function feed() {
    const match = matcher('calendar');
    const first = parseDate(`${month}-01`);
    const year = first.getFullYear();
    const m = first.getMonth();
    const offset = (first.getDay() + 6) % 7;
    const days = new Date(year, m + 1, 0).getDate();
    const byDate = {};
    for (const item of datedItems({ done: filterOf('calendar').status === 'done' })) {
      if (match(item.id, item.date)) (byDate[item.date] ||= []).push(item);
    }

    // 2024-01-01 to poniedziałek — z niego bierzemy nazwy dni tygodnia.
    const weekdays = Array.from({ length: 7 }, (_, i) => formatDate(`2024-01-0${i + 1}`, { weekday: 'short' }));
    const cells = Array.from({ length: days }, (_, i) => {
      const iso = toISODate(new Date(year, m, i + 1));
      return html`<button type="button" class="cal-day ${iso === todayISO() ? 'today' : ''} ${iso === selected ? 'selected' : ''}" data-action="cal.select" data-date="${iso}">
        <span>${i + 1}</span>
        <span class="cal-dots">${(byDate[iso] || []).slice(0, 4).map((e) => html`<span class="cal-dot" style="background:${e.color}"></span>`)}</span>
      </button>`;
    });
    const events = byDate[selected] || [];

    return html`<div class="row between">
        <button type="button" class="icon-pill-btn" data-action="cal.move" data-step="-1" aria-label="${t('cal.prev')}">${icon('chevron_left')}</button>
        <strong class="cap-first">${formatDate(`${month}-01`, { month: 'long', year: 'numeric' })}</strong>
        <button type="button" class="icon-pill-btn" data-action="cal.move" data-step="1" aria-label="${t('cal.next')}">${icon('chevron_right')}</button>
      </div>
      <div class="cal-grid">
        ${weekdays.map((d) => html`<div class="cal-dow">${d}</div>`)}
        ${Array.from({ length: offset }, () => html`<div></div>`)}
        ${cells}
      </div>
      <div class="row between">
        <span class="hint">${formatDate(selected)}</span>
        <button type="button" class="icon-pill-btn" data-action="add.open" data-date="${selected}">${icon('add')} ${t('cal.addHere')}</button>
      </div>
      ${events.length ? events.map((e) => html`<div class="card" data-action="item.open" data-id="${e.id}">
        <div class="card-icon" style="background:${e.color}22;color:${e.color}">${icon(e.icon)}</div>
        <div class="card-body"><div class="card-top"><div class="card-title">${e.title}</div><span class="card-tag">${e.sub}</span></div></div>
      </div>`) : html`<div class="empty-box">${t('cal.empty')}</div>`}`;
}

on('cal.select', (el) => { selected = el.dataset.date; rerender(); });
on('cal.move', (el) => {
  const d = parseDate(`${month}-01`);
  d.setMonth(d.getMonth() + Number(el.dataset.step));
  month = toISODate(d).slice(0, 7);
  rerender();
});
