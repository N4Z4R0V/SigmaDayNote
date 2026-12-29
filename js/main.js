// Punkt startowy aplikacji.

import { startActions } from './core/actions.js';
import { load, subscribe, onStorageError, onBeforeSave, commit } from './core/store.js';
import { watchImages, cleanMedia } from './services/media.js';
import { startPicker } from './ui/picker.js';
import { startDatePicker } from './ui/datepicker.js';
import { usedMedia } from './model.js';
import { trackBackupAge } from './services/reminder-backup.js';
import { loadStyles } from './ui/styles.js';
import { entriesView } from './views/entries.js';
import { todayISO } from './core/dates.js';
import { t } from './core/i18n.js';
import { views, rerender, startNavigation } from './ui/app.js';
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
import { startDriveSync } from './services/drive.js';

// Kolejność rejestracji = kolejność zakładek w dolnym pasku.
[remindersView, eventsView, entriesView, calendarView, databasesView, settingsView].forEach((v) => views.register(v));

async function main() {
  await loadStyles().catch(console.error);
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
  onBeforeSave(trackBackupAge);
  if (trackBackupAge()) commit();
  rerender();
  startPicker();
  startDatePicker();
  startNavigation();
  watchImages();
  cleanMedia(usedMedia()).catch(console.error);
  startNotifications();
  startDriveSync();

  // iPhone nie słucha "touch-action" przy powiększaniu — blokujemy gest osobno.
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  // Po północy odświeżamy "dziś".
  let day = todayISO();
  setInterval(() => { if (day !== todayISO()) { day = todayISO(); rerender(); } }, 60000);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
  navigator.storage?.persist?.();
}

main();
