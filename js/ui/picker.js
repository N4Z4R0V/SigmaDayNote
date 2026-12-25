// Własne listy wyboru zamiast systemowych. Zwykły <select> zostaje w HTML
// (to on trzyma wartość i wysyła zdarzenie "change"), a my pokazujemy przycisk
// i okienko z opcjami. Nowe listy w aplikacji działają tak od razu.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { icon } from './icons.js';
import { syncBack } from './back.js';

let overlay = null;
let target = null;

export const pickerDepth = () => (target ? 1 : 0);

// Dowolne okienko nad aplikacją (np. kalendarz). Wywołane ponownie tylko je przerysowuje.
export function showSheet(content, title) {
  target ||= {};
  overlay.innerHTML = html`<div class="picker-box" role="dialog" aria-label="${title}">${content}</div>`;
  overlay.hidden = false;
}

export function closePicker() {
  if (!target) return false;
  finish(false);
  return true;
}

function finish(answer) {
  const current = target;
  target = null;
  overlay.hidden = true;
  current?.resolve?.(answer);
  setTimeout(syncBack); // po zamknięciu czegoś pod spodem historia musi to dogonić
}

// Pytanie "czy na pewno?" w wyglądzie aplikacji. Użycie: if (await ask(tekst)) ...
export function ask(message) {
  closePicker();
  return new Promise((resolve) => {
    target = { resolve };
    overlay.innerHTML = html`<div class="picker-box" role="alertdialog" aria-label="${message}">
      <p class="ask-text">${message}</p>
      <button type="button" class="btn btn-primary" data-action="ask.yes">${t('common.yes')}</button>
      <button type="button" class="btn btn-secondary" data-action="picker.close">${t('common.cancel')}</button>
    </div>`;
    overlay.hidden = false;
  });
}

const titleOf = (select) => select.labels?.[0]?.textContent.trim() || select.getAttribute('aria-label') || '';

function open(select) {
  target = select;
  overlay.innerHTML = html`<div class="picker-box" role="listbox" aria-label="${titleOf(select)}">
    <div class="picker-title">${titleOf(select)}</div>
    ${[...select.options].map((o, i) => html`<button type="button" class="picker-option ${o.selected ? 'active' : ''}" role="option" aria-selected="${o.selected}" data-action="picker.choose" data-index="${i}">
      <span>${o.textContent}</span>${o.selected ? icon('check') : ''}
    </button>`)}
    <button type="button" class="btn btn-secondary mt-2" data-action="picker.close">${t('common.cancel')}</button>
  </div>`;
  overlay.hidden = false;
  overlay.querySelector('.picker-option.active')?.scrollIntoView({ block: 'center' });
}

// Obok każdego <select> wstawiamy przycisk; sam select chowamy.
function enhance() {
  for (const select of document.querySelectorAll('select:not([data-enhanced])')) {
    select.dataset.enhanced = '1';
    select.classList.add('sr-only');
    select.tabIndex = -1;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'form-select select-btn';
    button.dataset.action = 'picker.open';
    button.id = select.id ? `${select.id}_btn` : '';
    button.innerHTML = html`<span>${select.options[select.selectedIndex]?.textContent ?? ''}</span>${icon('chevron_right', 'rotate-90')}`;
    select.after(button);
  }
}

export function startPicker() {
  overlay = document.createElement('div');
  overlay.className = 'picker-backdrop';
  overlay.hidden = true;
  document.body.append(overlay);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closePicker(); });
  // Faza przechwytywania: Escape zamyka listę, zanim zareaguje okno pod nią.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && closePicker()) { e.stopImmediatePropagation(); syncBack(); }
  }, true);
  // Kliknięcie w etykietę pola też otwiera listę.
  document.addEventListener('click', (e) => {
    const label = e.target.closest('label[for]');
    const select = label && document.getElementById(label.htmlFor);
    if (select?.tagName === 'SELECT') { e.preventDefault(); open(select); }
  });
  new MutationObserver(enhance).observe(document.body, { childList: true, subtree: true });
  enhance();
}

on('picker.open', (el) => open(el.previousElementSibling));
on('picker.close', () => closePicker());
on('ask.yes', () => finish(true));
on('picker.choose', (el) => {
  const select = target;
  closePicker();
  if (!select?.isConnected) return;
  select.selectedIndex = Number(el.dataset.index);
  const text = select.nextElementSibling?.querySelector('span');
  if (text) text.textContent = select.options[select.selectedIndex].textContent;
  select.dispatchEvent(new Event('change', { bubbles: true }));
});
