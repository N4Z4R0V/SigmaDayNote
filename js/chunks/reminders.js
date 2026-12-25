// Panel przypomnienia — wspólny dla samodzielnych przypomnień i chunka w bazach.

import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { REPEATS, formatDate, nowISO, shiftMinutes } from '../core/dates.js';
import { canExportIcs } from '../services/ics.js';
import { icon } from '../ui/icons.js';

// Ile minut przed terminem ma przyjść powiadomienie.
const LEADS = [[0, 'rem.atDue'], [60, 'rem.before1h'], [1440, 'rem.before1d'], [4320, 'rem.before3d'], [20160, 'rem.before14d']];

export const signalIsLate = (rem) => !!(rem.remindAt && rem.dueAt && rem.remindAt > rem.dueAt);

// Przycisk jest nieaktywny, gdy nie ma terminu albo wyliczona chwila już minęła.
const leadButton = (rem, [minutes, key]) => {
  const at = rem.dueAt ? shiftMinutes(rem.dueAt, -minutes) : '';
  return html`<button type="button" class="token-chip ${at && rem.remindAt === at ? 'active' : ''}" data-action="rem.lead" data-minutes="${minutes}" ${!at || at < nowISO() ? 'disabled' : ''}>${t(key)}</button>`;
};

// config[część] === false ukrywa ją (ustawienie bazy).
export function reminderPanel(rem, config = {}) {
  const show = (part) => config[part] !== false;
  return html`<div class="meta-panel">
    <div class="meta-panel-title">
      <span>${icon('notifications')} ${t('rem.details')}</span>
      <label class="check-line"><input type="checkbox" id="remDone" ${rem.done ? 'checked' : ''} data-change="rem.set" data-key="done"> ${t('rem.done')}</label>
    </div>

    ${show('priority') ? html`<div class="form-group">
      <span class="form-label">${t('rem.priority')}</span>
      <div class="row">
        ${['P1', 'P2', 'P3'].map((p) => html`<button type="button" class="prio-btn ${rem.priority === p ? `active-${p}` : ''}" data-action="rem.priority" data-value="${p}">${icon('flag')} ${p}</button>`)}
      </div>
    </div>` : ''}

    <div class="form-group">
      <label class="form-label warm" for="remDue">${icon('hourglass_empty')} ${t('rem.due')}</label>
      <input class="form-input" id="remDue" type="datetime-local" value="${rem.dueAt || ''}" data-input="rem.set" data-key="dueAt">
      <div class="row">
        ${[[0, 'rem.today'], [1, 'rem.tomorrow'], [3, 'rem.in3'], [14, 'rem.in14']].map(([days, key]) =>
          html`<button type="button" class="token-chip" data-action="rem.quickDue" data-days="${days}">${t(key)}</button>`)}
      </div>
    </div>

    ${show('signal') ? html`<div class="form-group">
      <label class="form-label" for="remSignal">${icon('notifications')} ${t('rem.signal')}</label>
      <input class="form-input" id="remSignal" type="datetime-local" value="${rem.remindAt || ''}" max="${rem.dueAt || ''}" data-input="rem.set" data-key="remindAt">
      <div class="row mt-1.5">${LEADS.map((lead) => leadButton(rem, lead))}</div>
      <p class="warning" data-signal-late ${signalIsLate(rem) ? '' : 'hidden'}>${icon('error')} ${t('rem.signalLate')}</p>
    </div>` : ''}

    ${show('repeat') ? html`<div class="form-group">
        <label class="form-label" for="remRepeat">${icon('repeat')} ${t('rem.repeat')}</label>
        <select class="form-select" id="remRepeat" data-change="rem.set" data-key="repeat">
          ${REPEATS.map((r) => html`<option value="${r}" ${rem.repeat === r ? 'selected' : ''}>${t(`repeat.${r}`)}</option>`)}
        </select>
    </div>` : ''}

    ${show('subtasks') ? html`<div class="form-group">
      <span class="form-label">${t('rem.subtasks')}</span>
      ${(rem.subtasks || []).map((s, i) => html`<div class="subtask-row">
        <input type="checkbox" ${s.done ? 'checked' : ''} data-change="sub.toggle" data-index="${i}">
        <span class="text ${s.done ? 'struck' : ''}">${s.text}</span>
        <button type="button" class="mini-del" data-action="sub.remove" data-index="${i}" aria-label="${t('common.delete')}">${icon('close')}</button>
      </div>`)}
      <div class="row">
        <input class="form-input" id="newSub" style="flex:1" placeholder="${t('rem.addStep')}" data-enter="sub.add" data-keep>
        <button type="button" class="btn-add" style="align-self:stretch" data-action="sub.add" aria-label="${t('common.add')}">${icon('add')}</button>
      </div>
    </div>` : ''}

    ${show('notes') ? html`<div class="form-group">
      <span class="form-label warm">${icon('sticky_note_2')} ${t('rem.notes')}</span>
      ${(rem.quickNotes || []).map((n, i) => html`<div class="note-item">
        <div><div>${n.text}</div><div class="note-date">${formatDate(n.createdAt)}</div></div>
        <button type="button" class="mini-del" data-action="note.remove" data-index="${i}" aria-label="${t('common.delete')}">${icon('close')}</button>
      </div>`)}
      <div class="row">
        <input class="form-input" id="newNote" style="flex:1" placeholder="${t('rem.addNote')}" data-enter="note.add" data-keep>
        <button type="button" class="btn-add red" style="align-self:stretch" data-action="note.add" aria-label="${t('common.add')}">${icon('add')}</button>
      </div>
    </div>` : ''}

    <button type="button" class="icon-pill-btn full" data-action="rem.ics" ${canExportIcs(rem) ? '' : 'disabled'}>${icon('file_download')} ${t('rem.ics')}</button>
  </div>`;
}
