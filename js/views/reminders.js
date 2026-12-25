// Zakładka "Przypomnienia".

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { commit } from '../core/store.js';
import { todayISO, diffDays, formatDate, formatDateTime } from '../core/dates.js';
import { formatMoney } from '../fields/index.js';
import { allReminders, monthSummary, toggleDone, alerts, getRecord, getFragment, recordTitle } from '../model.js';
import { label } from '../core/i18n.js';
import { useStock, completeCycle } from '../core/forecast.js';
import { statusText } from '../chunks/forecast.js';
import { openReminder } from '../ui/editor.js';
import { toast } from '../ui/toast.js';
import { rerender } from '../ui/app.js';
import { icon } from '../ui/icons.js';
import { backupDue, snoozeBackup, BACKUP_DAYS } from '../services/reminder-backup.js';
import { exportBackup } from '../services/backup.js';

const FILTERS = [
  { id: 'all', match: () => true },
  { id: 'today', match: (x) => x.rem.dueAt?.slice(0, 10) === todayISO() },
  { id: 'soon', match: (x) => { if (!x.rem.dueAt) return false; const d = diffDays(x.rem.dueAt); return d >= 0 && d <= 3; } },
  { id: 'p1', icon: 'local_fire_department', match: (x) => x.rem.priority === 'P1' },
  { id: 'standalone', icon: 'notifications', match: (x) => x.kind === 'reminder' },
  { id: 'linked', icon: 'link', match: (x) => x.links.length > 0 }
];
let filter = 'all';

function dueLabel(dueAt) {
  const diff = diffDays(dueAt);
  const time = dueAt.length > 10 ? `, ${dueAt.slice(11, 16)}` : '';
  if (diff < 0) return html`${icon('error')} ${t('due.overdue')}: ${formatDate(dueAt)} (${t('days.count', { count: -diff })})`;
  const text = diff === 0 ? `${t('due.today')}${time}`
    : diff === 1 ? `${t('due.tomorrow')}${time}`
      : `${formatDate(dueAt)}${time} (${t('days.left', { count: diff })})`;
  return html`${icon('hourglass_empty')} ${text}`;
}

function card(x) {
  const r = x.rem;
  const subDone = (r.subtasks || []).filter((s) => s.done).length;
  return html`<div class="card ${r.done ? 'done' : ''}" data-action="item.open" data-id="${x.id}">
    <button type="button" class="card-check ${r.done ? 'checked' : ''}" data-action="rem.toggle" data-id="${x.id}" aria-label="${t('rem.done')}">${r.done ? icon('check') : ''}</button>
    <div class="card-body">
      <div class="card-top"><div class="card-title">${icon(x.icon)} ${x.title}</div><span class="card-tag">${x.tag}</span></div>
      <div class="card-meta">
        ${r.dueAt ? html`<span>${dueLabel(r.dueAt)}</span>` : ''}
        ${r.remindAt ? html`<span>${icon('notifications')} ${formatDateTime(r.remindAt)}</span>` : ''}
      </div>
      <div class="card-badges">
        ${r.priority && r.priority !== 'P3' ? html`<span class="mini-badge ${r.priority.toLowerCase()}">${icon('flag')} ${r.priority}</span>` : ''}
        ${r.repeat && r.repeat !== 'none' ? html`<span class="mini-badge">${icon('repeat')} ${t(`repeat.${r.repeat}`)}</span>` : ''}
        ${r.subtasks?.length ? html`<span class="mini-badge">${icon('check_box')} ${subDone}/${r.subtasks.length}</span>` : ''}
        ${r.quickNotes?.length ? html`<span class="mini-badge">${icon('sticky_note_2')} ${r.quickNotes.length}</span>` : ''}
        ${x.links.length ? html`<span class="mini-badge link">${icon('link')} ${x.links.length}</span>` : ''}
      </div>
    </div>
  </div>`;
}

// "Wymaga uwagi": kończące się zapasy i zbliżające się cykle.
function alertCard({ record, schema, fragment, data, status }) {
  const manualStock = fragment.kind === 'stock' && !data.auto;
  return html`<div class="card alert ${status.level}" data-action="item.open" data-id="${record.id}">
    <div class="card-icon" style="background:${schema.color}22;color:${schema.color}">${icon(fragment.icon)}</div>
    <div class="card-body">
      <div class="card-title">${recordTitle(record, schema)}</div>
      <div class="card-meta">${label(fragment)} · ${statusText(fragment.kind, data)}</div>
    </div>
    ${fragment.kind === 'cycle' || manualStock ? html`<button type="button" class="icon-pill-btn accent" data-action="alert.act" data-id="${record.id}" data-frag="${fragment.id}">
      ${t(manualStock ? 'stock.use' : 'cycle.done')}
    </button>` : ''}
  </div>`;
}

export const remindersView = {
  id: 'reminders',
  icon: 'checklist',
  titleKey: 'nav.reminders',
  render() {
    const all = allReminders();
    const pending = all.filter((x) => !x.rem.done);
    // Pilne na dziś: termin dzisiaj lub już minął.
    const urgent = pending.filter((x) => x.rem.dueAt && diffDays(x.rem.dueAt) <= 0).length;
    const money = monthSummary();
    const sortKey = (x) => `${x.rem.done ? 1 : 0}|${x.rem.priority || 'P3'}|${x.rem.dueAt || '9999'}`;
    const attention = filter === 'all' ? alerts() : [];
    const feed = all.filter(FILTERS.find((f) => f.id === filter).match).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));

    return html`<div class="content">
      ${backupDue() ? html`<div class="backup-banner">
        <span class="inline-item">${icon('save')} ${t('backup.due', { count: BACKUP_DAYS })}</span>
        <span class="row">
          <button type="button" class="icon-pill-btn accent" data-action="backup.now">${t('backup.now')}</button>
          <button type="button" class="icon-pill-btn" data-action="backup.later">${t('backup.later')}</button>
        </span>
      </div>` : ''}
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
        ${FILTERS.map((f) => html`<button type="button" class="pill ${filter === f.id ? 'active' : ''}" data-action="filter.set" data-id="${f.id}">${f.icon ? icon(f.icon) : ''} ${t(`filter.${f.id}`)}</button>`)}
      </div>
      <button type="button" class="icon-pill-btn accent full" data-action="rem.new">${icon('add')} ${t('rem.newTitle')}</button>
      ${attention.length ? html`<h2 class="section-title">${icon('error')} ${t('forecast.attention')}</h2>
        ${attention.map(alertCard)}
        <h2 class="section-title">${icon('checklist')} ${t('nav.reminders')}</h2>` : ''}
      ${feed.length ? feed.map(card) : html`<div class="empty-box">${t('rem.empty')}</div>`}
    </div>`;
  }
};

on('filter.set', (el) => { filter = el.dataset.id; rerender(); });
on('rem.new', () => openReminder());
on('rem.toggle', (el) => {
  const item = allReminders().find((x) => x.id === el.dataset.id);
  if (!item) return;
  if (toggleDone(item.rem) === 'shifted') toast(t('rem.shifted'), { iconName: 'repeat' });
  commit();
});
on('alert.act', (el) => {
  const { id, frag } = el.dataset;
  const record = getRecord(id);
  const before = record?.chunkData[frag];
  if (!before) return;
  const change = getFragment(frag).kind === 'stock' ? useStock : completeCycle;
  record.chunkData[frag] = change(before);
  commit();
  toast(t('common.done'), {
    onUndo: () => {
      const now = getRecord(id);
      if (now) { now.chunkData[frag] = before; commit(); }
    }
  });
});
on('backup.now', () => exportBackup());
on('backup.later', () => { snoozeBackup(); commit(); });
