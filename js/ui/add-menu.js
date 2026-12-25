// Menu przycisku "+".

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state } from '../core/store.js';
import { openModal } from './modal.js';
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
      <button type="button" class="action-tile dashed" data-action="schema.new">
        <span class="big-icon">${icon('settings')}</span>${t('db.create')}
      </button>
    </div>
    <button type="button" class="btn btn-secondary" data-action="modal.close">${t('common.cancel')}</button>`);
}

on('add.open', (el) => openAddMenu(el.dataset.date || ''));
on('add.reminder', (el) => openReminder(null, { date: el.dataset.date }));
on('add.record', (el) => openRecord(el.dataset.id, null, { date: el.dataset.date }));
