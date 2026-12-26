// Menu przycisku "+".

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state } from '../core/store.js';
import { openModal } from './modal.js';
import { recordTitle } from '../model.js';
import { standards } from '../services/standard.js';
import { openReminder, openRecord } from './editor.js';
import { icon } from './icons.js';

export function openAddMenu(date = '') {
  openModal(() => html`
    <div class="modal-title">${t('add.title')}</div>
    <div class="modal-sub">${t('add.subtitle')}</div>
    <div class="action-grid">
      <button type="button" class="action-tile featured" data-action="add.reminder" data-date="${date}">
        <span class="big-icon">${icon('notifications')}</span>${t('common.reminder')}
      </button>
      ${state.schemas.map((s) => html`<button type="button" class="action-tile" data-action="add.record" data-id="${s.id}" data-date="${date}">
        <span class="big-icon">${icon(s.icon)}</span>${label(s)}
      </button>`)}
    </div>
    ${standards().length ? html`<h2 class="section-title mt-0 mb-2">${icon('save')} ${t('std.section')}</h2>
      <div class="content px-0 mb-3">${standards().map((r) => html`<button type="button" class="icon-pill-btn full" data-action="standard.use" data-id="${r.id}">${icon('add')} ${recordTitle(r)}</button>`)}</div>` : ''}
    <button type="button" class="btn btn-secondary" data-action="modal.close">${t('common.cancel')}</button>`);
}

on('add.open', (el) => openAddMenu(el.dataset.date || ''));
on('add.reminder', (el) => openReminder(null, { date: el.dataset.date }));
on('add.record', (el) => openRecord(el.dataset.id, null, { date: el.dataset.date }));
