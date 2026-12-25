import { $, html } from '../core/dom.js';
import { on } from '../core/actions.js';
import { t } from '../core/i18n.js';
import { icon } from './icons.js';

let timer;
let undo = null;

const hide = () => { $('#toast').classList.remove('show'); undo = null; };

export function toast(message, { iconName = '', onUndo = null } = {}) {
  const el = $('#toast');
  undo = onUndo;
  el.innerHTML = html`${iconName ? icon(iconName) : ''}<span>${message}</span>
    ${onUndo ? html`<button type="button" class="toast-btn" data-action="toast.undo">${icon('undo')} ${t('common.undo')}</button>` : ''}`;
  el.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(hide, onUndo ? 8000 : 3500);
}

on('toast.undo', () => {
  const fn = undo;
  hide();
  fn?.();
});
