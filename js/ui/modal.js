// Okno modalne. Przekazujesz funkcję rysującą zawartość; refresh() rysuje ją
// ponownie, zachowując fokus, przewinięcie i niezatwierdzony tekst (data-keep).

import { $ } from '../core/dom.js';
import { t } from '../core/i18n.js';

let current = null;

const backdrop = () => $('#modalBackdrop');
const sheet = () => $('#modalSheet');

export function openModal(render, { isDirty = () => false } = {}) {
  current = { render, isDirty };
  sheet().innerHTML = render();
  sheet().scrollTop = 0;
  backdrop().classList.add('open');
}

export function refresh() {
  if (!current) return;
  const el = sheet();
  const scroll = el.scrollTop;
  const focusId = el.contains(document.activeElement) ? document.activeElement.id : '';
  const kept = [...el.querySelectorAll('[data-keep]')].map((i) => [i.id, i.value]);
  el.innerHTML = current.render();
  kept.forEach(([id, value]) => { const i = document.getElementById(id); if (i) i.value = value; });
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  el.scrollTop = scroll;
}

const closeListeners = new Set();
export const onModalClose = (fn) => closeListeners.add(fn);

export function closeModal() {
  closeListeners.forEach((fn) => fn());
  current = null;
  backdrop().classList.remove('open');
  sheet().innerHTML = '';
}

// Zwraca false, gdy użytkownik nie chce porzucać niezapisanych zmian.
export const canLeave = () => !current?.isDirty() || confirm(t('confirm.discard'));

export function requestClose() {
  if (canLeave()) closeModal();
}

export function startModal() {
  backdrop().addEventListener('click', (e) => { if (e.target === backdrop()) requestClose(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) requestClose(); });
}
