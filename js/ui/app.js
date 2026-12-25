// Szkielet ekranu: nagłówek, widok, dolna nawigacja.
// Nowa zakładka = obiekt widoku { id, icon, titleKey, render } + views.register().

import { on } from '../core/actions.js';
import { createRegistry } from '../core/registry.js';
import { html, $ } from '../core/dom.js';
import { t, getLang } from '../core/i18n.js';
import { state, commit } from '../core/store.js';
import { todayISO, formatDate } from '../core/dates.js';
import { icon } from './icons.js';
import { modalBack, modalDepth } from './modal.js';
import { startBack } from './back.js';
import { pickerDepth, closePicker } from './picker.js';

export const views = createRegistry();
const HOME = 'reminders';
let current = HOME;

function go(id) {
  views.get(current).leave?.();
  current = id;
  rerender();
  window.scrollTo(0, 0);
}

export const startNavigation = () => startBack({
  depth: () => pickerDepth() + modalDepth() + (views.get(current).depth?.() || 0) + (current === HOME ? 0 : 1),
  back: () => {
    if (closePicker() || modalBack() || views.get(current).back?.()) return;
    if (current !== HOME) go(HOME);
  }
});

export function rerender() {
  const view = views.get(current);
  document.documentElement.lang = getLang();
  document.body.classList.toggle('wide', state.settings.wide);

  $('#header').innerHTML = html`
    <div>
      <div class="date-sub cap-first">${formatDate(todayISO(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <h1 class="title-main">${view.title ? view.title() : t(view.titleKey)}</h1>
    </div>
    <div class="header-actions">
      <button type="button" class="icon-pill-btn" data-action="app.go" data-view="search" title="${t('search.title')}" aria-label="${t('search.title')}">${icon('search')}</button>
      <button type="button" class="icon-pill-btn max-sm:hidden" data-action="app.wide" title="${t('app.wide')}" aria-label="${t('app.wide')}">${icon('desktop_windows')}</button>
      <button type="button" class="icon-pill-btn" data-action="app.go" data-view="settings" title="${t('settings.title')}" aria-label="${t('settings.title')}">${icon('settings')}</button>
    </div>`;

  // Przerysowanie nie może zabrać kursora z pola (np. z wyszukiwarki).
  const box = $('#view');
  const focused = box.contains(document.activeElement) ? document.activeElement : null;
  const [focusId, caret] = [focused?.id, focused?.selectionStart];
  box.innerHTML = view.render();
  const again = focusId && document.getElementById(focusId);
  if (again) {
    again.focus({ preventScroll: true });
    if (typeof caret === 'number') again.setSelectionRange?.(caret, caret);
  }

  const tabs = views.all().filter((v) => v.inNav !== false).map((v) => html`
    <button type="button" class="nav-btn ${v.id === current ? 'active' : ''}" data-action="app.go" data-view="${v.id}">
      <span class="nav-icon">${icon(v.icon)}</span><span>${t(v.titleKey)}</span>
    </button>`);
  $('#nav').innerHTML = html`${tabs}
    <button type="button" class="fab-btn" data-action="add.open" aria-label="${t('common.add')}">${icon('add')}</button>`;
}

on('app.go', (el) => {
  go(el.dataset.view);
  document.querySelector('#view [data-autofocus]')?.focus();
});
on('app.wide', () => { state.settings.wide = !state.settings.wide; commit(); });
