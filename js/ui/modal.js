// Okno modalne. Przekazujesz funkcję rysującą zawartość; refresh() rysuje ją
// ponownie, zachowując fokus, przewinięcie i niezatwierdzony tekst (data-keep).
//
// onBack()  - cofnij podstronę okna; zwróć true, jeśli było dokąd
// depth()   - ile takich podstron jest otwartych (dla przycisku "wstecz")

import { $ } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { ask } from './picker.js';

let current = null;

const backdrop = () => $('#modalBackdrop');
const sheet = () => $('#modalSheet');

// after()   - co zrobić po zamknięciu (np. wrócić do karty)
export function openModal(render, { isDirty = () => false, onBack = () => false, depth = () => 0, after = null } = {}) {
  current = { render, isDirty, onBack, depth, after };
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
  const after = current?.after;
  closeListeners.forEach((fn) => fn());
  current = null;
  backdrop().classList.remove('open');
  sheet().innerHTML = '';
  after?.();
}

// Zwraca false, gdy użytkownik nie chce porzucać niezapisanych zmian.
export const canLeave = async () => !current?.isDirty() || ask(t('confirm.discard'));

export async function requestClose() {
  if (await canLeave()) closeModal();
}

export const modalDepth = () => (current ? 1 + current.depth() : 0);

export function modalBack() {
  if (!current) return false;
  if (!current.onBack()) requestClose();
  return true;
}

export function startModal() {
  backdrop().addEventListener('click', (e) => { if (e.target === backdrop()) requestClose(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) modalBack(); });
}
