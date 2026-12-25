// Zakładka "Przypomnienia".

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { commit } from '../core/store.js';
import { todayISO, diffDays, formatDate, formatDateTime } from '../core/dates.js';
import { formatMoney } from '../fields/index.js';
import { allReminders, monthSummary, toggleDone } from '../model.js';
import { openReminder } from '../ui/editor.js';
import { toast } from '../ui/toast.js';
import { rerender } from '../ui/app.js';

const FILTERS = [
  { id: 'all', match: () => true },
  { id: 'today', match: (x) => x.rem.dueAt?.slice(0, 10) === todayISO() },
  { id: 'soon', match: (x) => { if (!x.rem.dueAt) return false; const d = diffDays(x.rem.dueAt); return d >= 0 && d <= 3; } },
  { id: 'p1', match: (x) => x.rem.priority === 'P1' },
  { id: 'standalone', match: (x) => x.kind === 'reminder' },
  { id: 'linked', match: (x) => x.links.length > 0 }
];
let filter = 'all';

function dueLabel(dueAt) {
  if (!dueAt) return '';
  const diff = diffDays(dueAt);
  const time = dueAt.length > 10 ? `, ${dueAt.slice(11, 16)}` : '';
  if (diff === 0) return `⏳ ${t('due.today')}${time}`;
  if (diff === 1) return `⏳ ${t('due.tomorrow')}${time}`;
  if (diff > 1) return `⏳ ${formatDate(dueAt)}${time} (${t('days.left', { count: diff })})`;
  return `❗ ${t('due.overdue')}: ${formatDate(dueAt)} (${t('days.count', { count: -diff })})`;
}

function card(x) {
  const r = x.rem;
  const subDone = (r.subtasks || []).filter((s) => s.done).length;
  return html`<div class="card ${r.done ? 'done' : ''}" data-action="item.open" data-id="${x.id}">
    <button type="button" class="card-check ${r.done ? 'checked' : ''}" data-action="rem.toggle" data-id="${x.id}" aria-label="${t('rem.done')}">${r.done ? '✓' : ''}</button>
    <div class="card-body">
      <div class="card-top"><div class="card-title">${x.icon} ${x.title}</div><span class="card-tag">${x.tag}</span></div>
      <div class="card-meta">
        ${r.dueAt ? html`<span>${dueLabel(r.dueAt)}</span>` : ''}
        ${r.remindAt ? html`<span>🔔 ${formatDateTime(r.remindAt)}</span>` : ''}
      </div>
      <div class="card-badges">
        ${r.priority && r.priority !== 'P3' ? html`<span class="mini-badge ${r.priority.toLowerCase()}">⚑ ${r.priority}</span>` : ''}
        ${r.repeat && r.repeat !== 'none' ? html`<span class="mini-badge">🔁 ${t(`repeat.${r.repeat}`)}</span>` : ''}
        ${r.subtasks?.length ? html`<span class="mini-badge">☑ ${subDone}/${r.subtasks.length}</span>` : ''}
        ${r.quickNotes?.length ? html`<span class="mini-badge">🗒 ${r.quickNotes.length}</span>` : ''}
        ${x.links.length ? html`<span class="mini-badge link">📎 ${x.links.length}</span>` : ''}
      </div>
    </div>
  </div>`;
}

export const remindersView = {
  id: 'reminders',
  icon: '☑️',
  titleKey: 'nav.reminders',
  render() {
    const all = allReminders();
    const pending = all.filter((x) => !x.rem.done);
    // Pilne na dziś: termin dzisiaj lub już minął.
    const urgent = pending.filter((x) => x.rem.dueAt && diffDays(x.rem.dueAt) <= 0).length;
    const money = monthSummary();
    const sortKey = (x) => `${x.rem.done ? 1 : 0}|${x.rem.priority || 'P3'}|${x.rem.dueAt || '9999'}`;
    const feed = all.filter(FILTERS.find((f) => f.id === filter).match).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));

    return html`<div class="content">
      <div class="summary-card">
        <div class="sum-left">
          <div class="sum-badge ${urgent ? 'urgent' : ''}">${pending.length}</div>
          <div>
            <div class="sum-title">${urgent ? t('summary.urgent', { count: urgent }) : t('summary.active')}</div>
            <div class="sum-sub">${t('summary.thisMonth')}</div>
          </div>
        </div>
        <div class="sum-right">
          <div>${t('summary.expense')}: <b>${formatMoney(money.expense)}</b></div>
          <div>${t('summary.income')}: <b>${formatMoney(money.income)}</b></div>
        </div>
      </div>
      <div class="filters">
        ${FILTERS.map((f) => html`<button type="button" class="pill ${filter === f.id ? 'active' : ''}" data-action="filter.set" data-id="${f.id}">${t(`filter.${f.id}`)}</button>`)}
      </div>
      <button type="button" class="icon-pill-btn accent block" data-action="rem.new">+ ${t('rem.newTitle')}</button>
      ${feed.length ? feed.map(card) : html`<div class="empty-box">${t('rem.empty')}</div>`}
    </div>`;
  }
};

on('filter.set', (el) => { filter = el.dataset.id; rerender(); });
on('rem.new', () => openReminder());
on('rem.toggle', (el) => {
  const item = allReminders().find((x) => x.id === el.dataset.id);
  if (!item) return;
  if (toggleDone(item.rem) === 'shifted') toast(`🔁 ${t('rem.shifted')}`);
  commit();
});
