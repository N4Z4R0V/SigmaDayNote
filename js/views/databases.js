// Zakładka "Bazy": lista baz i widok jednej bazy.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state, commit } from '../core/store.js';
import { ask } from '../ui/picker.js';
import { toast } from '../ui/toast.js';
import { restoreDefaults } from '../model.js';
import { formatDate } from '../core/dates.js';
import { fieldTypes } from '../fields/index.js';
import { chunks } from '../chunks/index.js';
import { getSchema, getFragment, activeFragmentIds, recordTitle, reminderChunk, checklistStats, sumField } from '../model.js';
import { customBadges, tableTotals } from '../chunks/custom.js';
import { openRecord } from '../ui/editor.js';
import { exportCsv } from '../services/backup.js';
import { rerender } from '../ui/app.js';
import { icon } from '../ui/icons.js';

let activeId = null;
export const closeDatabase = () => { activeId = null; };

function list() {
  return html`<div class="content">
    <p class="hint">${t('db.hint')}</p>
    <div class="db-grid">
      ${state.schemas.map((s) => html`<button type="button" class="db-card" data-action="db.open" data-id="${s.id}">
        <span class="big-icon" style="color:${s.color}">${icon(s.icon)}</span>
        <b>${label(s)}</b>
        <span class="hint">${t('db.count', { count: state.records.filter((r) => r.schemaId === s.id).length })}</span>
        <span class="row">
          ${chunks.all().filter((c) => s.chunks[c.id]).map((c) => html`<span class="mini-badge" title="${t(`chunk.${c.id}.name`)}">${icon(c.icon)}</span>`)}
          ${s.fields.some((f) => f.type === 'formula') ? html`<span class="mini-badge formula">${icon('calculate')}</span>` : ''}
          ${(s.fragments || []).map(getFragment).filter(Boolean).map((f) => html`<span class="mini-badge chunk" title="${label(f)}">${icon(f.icon)}</span>`)}
        </span>
      </button>`)}
      <button type="button" class="db-card new" data-action="schema.new">
        <span class="big-icon">${icon('add')}</span><b>${t('db.create')}</b>
      </button>
    </div>
    <h2 class="section-title">${icon('extension')} ${t('fragment.list')}</h2>
    <p class="hint">${t('fragment.listHint')}</p>
    <div class="db-grid">
      ${state.fragments.map((f) => html`<button type="button" class="db-card" data-action="fragment.edit" data-id="${f.id}">
        <span class="big-icon">${icon(f.icon)}</span>
        <b>${label(f)}</b>
        <span class="hint">${t(`fragment.${f.kind}`)}${f.fields.length ? ` · ${f.fields.map(label).join(', ')}` : ''}</span>
      </button>`)}
      <button type="button" class="db-card new" data-action="fragment.new">
        <span class="big-icon">${icon('add')}</span><b>${t('fragment.newTitle')}</b>
      </button>
    </div>
    <button type="button" class="icon-pill-btn full mt-4" data-action="db.defaults">${icon('restart_alt')} ${t('db.defaults')}</button>
  </div>`;
}

export function recordCard(record, schema) {
  const rem = reminderChunk(record, schema);
  const previews = [];
  const formulas = [];
  const titleField = schema.fields.find((f) => f.isTitle) || schema.fields[0];
  for (const f of schema.fields) {
    if (f === titleField) continue;
    const text = fieldTypes.get(f.type)?.format(f, record.values[f.id]);
    if (!text) continue;
    if (f.type === 'formula') formulas.push(html`<span class="mini-badge formula">${icon('calculate')} ${label(f)}: ${text}</span>`);
    else previews.push(html`<span>${label(f)}: ${text.slice(0, 80)}</span>`);
  }
  const active = activeFragmentIds(record, schema);
  const stats = active.includes('checklist') ? checklistStats(record.chunkData.checklist) : null;

  return html`<div class="card ${rem?.done ? 'done' : ''}" data-action="item.open" data-id="${record.id}">
    <div class="card-icon" style="background:${schema.color}22;color:${schema.color}">${icon(schema.icon)}</div>
    <div class="card-body">
      <div class="card-top">
        <div class="card-title">${recordTitle(record, schema)}</div>
        ${rem?.dueAt ? html`<span class="card-tag">${icon('hourglass_empty')} ${formatDate(rem.dueAt)}</span>` : ''}
      </div>
      <div class="card-meta">${previews.slice(0, 4)}</div>
      <div class="card-badges">
        ${record.standard ? html`<span class="mini-badge formula">${icon('save')} ${t('std.badge')}</span>` : ''}
        ${active.map((id) => (chunks.get(id) ? chunks.get(id).badges?.(record, schema) : getFragment(id) && customBadges(record, getFragment(id))))}
        ${formulas}
      </div>
      ${stats?.total ? html`<div class="progress"><div style="width:${Math.round((stats.done / stats.total) * 100)}%"></div></div>` : ''}
    </div>
    ${rem ? html`<button type="button" class="card-check ${rem.done ? 'checked' : ''}" data-action="rem.toggle" data-id="${record.id}" aria-label="${t('rem.done')}">${rem.done ? icon('check') : ''}</button>` : ''}
  </div>`;
}

function single(schema) {
  const records = state.records.filter((r) => r.schemaId === schema.id && !r.standard && !r.part);
  const totals = schema.fields
    .filter((f) => fieldTypes.get(f.type)?.numeric)
    .map((f) => html`<span class="mini-badge formula">Σ ${label(f)}: ${fieldTypes.get(f.type).format(f, sumField(records, f.id))}</span>`);

  // Sumy kolumn z podtabel dołączonych do tej bazy.
  for (const fr of (schema.fragments || []).map(getFragment).filter((f) => f?.kind === 'table')) {
    const rows = records.flatMap((r) => (r.chunkData[fr.id] || []).map((row) => row.values));
    if (rows.length) totals.push(...tableTotals(fr, rows).map((x) => html`<span class="mini-badge chunk">Σ ${label(fr)} · ${x.name}: ${x.text}</span>`));
  }

  return html`<div class="content">
    <div class="row">
      <button type="button" class="icon-pill-btn" data-action="db.close">${icon('arrow_back')} ${t('db.all')}</button>
      <button type="button" class="icon-pill-btn accent" data-action="db.add" data-id="${schema.id}">${icon('add')} ${t('db.addRecord')}</button>
      <button type="button" class="icon-pill-btn" data-action="schema.edit" data-id="${schema.id}">${icon('settings')} ${t('db.configure')}</button>
      <button type="button" class="icon-pill-btn" data-action="db.csv" data-id="${schema.id}">${icon('file_upload')} CSV</button>
    </div>
    ${totals.length ? html`<div class="row">${totals}</div>` : ''}
    ${records.length ? records.map((r) => recordCard(r, schema)) : html`<div class="empty-box">${t('db.empty')}</div>`}
  </div>`;
}

export const databasesView = {
  id: 'databases',
  icon: 'folder_copy',
  titleKey: 'nav.databases',
  inNav: false, // dla budujących aplikację — wejście z Ustawień
  title: () => {
    const s = activeId && getSchema(activeId);
    return s ? html`${icon(s.icon)} ${label(s)}` : t('db.title');
  },
  leave: closeDatabase,
  // Dla przycisku "wstecz": otwarta baza to jeden poziom w głąb.
  depth: () => (activeId ? 1 : 0),
  back: () => {
    if (!activeId) return false;
    activeId = null;
    rerender();
    return true;
  },
  render() {
    const schema = activeId && getSchema(activeId);
    return schema ? single(schema) : list();
  }
};

on('db.open', (el) => { activeId = el.dataset.id; rerender(); });
on('db.close', () => { activeId = null; rerender(); });
on('db.add', (el) => openRecord(el.dataset.id));
on('db.defaults', async () => {
  if (!(await ask(t('confirm.defaults')))) return;
  const restore = restoreDefaults();
  commit();
  toast(t('db.defaultsDone'), { onUndo: () => { restore(); commit(); } });
});
on('db.csv', (el) => exportCsv(el.dataset.id));
