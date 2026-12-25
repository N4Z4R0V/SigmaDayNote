// Punkt startowy aplikacji.

import { startActions } from './core/actions.js';
import { load, subscribe, onStorageError } from './core/store.js';
import { todayISO } from './core/dates.js';
import { t } from './core/i18n.js';
import { views, rerender } from './ui/app.js';
import { startModal } from './ui/modal.js';
import { toast } from './ui/toast.js';
import './ui/add-menu.js';
import './ui/builder.js';
import { remindersView } from './views/reminders.js';
import { eventsView } from './views/events.js';
import { databasesView } from './views/databases.js';
import { calendarView } from './views/calendar.js';
import { settingsView } from './views/settings.js';
import { startNotifications } from './services/notifications.js';

// Kolejność rejestracji = kolejność zakładek w dolnym pasku.
[remindersView, eventsView, databasesView, calendarView, settingsView].forEach((v) => views.register(v));

async function main() {
  try {
    await load();
  } catch (err) {
    console.error(err);
    document.getElementById('view').textContent = t('app.loadError');
    return;
  }
  onStorageError((err) => { console.error(err); toast(t('app.saveError')); });
  subscribe(rerender);
  startActions();
  startModal();
  rerender();
  startNotifications();

  // Po północy odświeżamy "dziś".
  let day = todayISO();
  setInterval(() => { if (day !== todayISO()) { day = todayISO(); rerender(); } }, 60000);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
  navigator.storage?.persist?.();
}

main();
