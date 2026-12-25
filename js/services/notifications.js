// Sprawdza godziny powiadomień, gdy aplikacja jest otwarta.
// Nowy kanał (np. Telegram przez własny serwer) = nowa funkcja w CHANNELS.

import { state, commit } from '../core/store.js';
import { nowISO } from '../core/dates.js';
import { t } from '../core/i18n.js';
import { allReminders, alerts, forecasts, recordTitle } from '../model.js';
import { label } from '../core/i18n.js';
import { toast } from '../ui/toast.js';

async function system(title) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const registration = await navigator.serviceWorker?.getRegistration();
  const options = { icon: 'icons/icon-192.png', tag: title };
  // Android wymaga powiadomień przez service workera.
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}

const CHANNELS = [
  (title) => toast(`${t('common.reminder')}: ${title}`, { iconName: 'notifications' }),
  system
];

export async function requestPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}

function check() {
  const now = nowISO();
  let changed = false;
  for (const x of allReminders()) {
    const { remindAt, done } = x.rem;
    if (!remindAt || done || remindAt > now || state.fired[x.id] === remindAt) continue;
    state.fired[x.id] = remindAt; // zapamiętane, żeby nie powtarzać po odświeżeniu
    changed = true;
    CHANNELS.forEach((send) => Promise.resolve(send(x.title)).catch(console.error));
  }
  // Zapas i cykl: jeden sygnał przy wejściu w "kończy się" i jeden po terminie.
  for (const { record, schema, fragment, status } of alerts()) {
    const key = `${record.id}:${fragment.id}`;
    if (state.fired[key] === status.level) continue;
    state.fired[key] = status.level;
    changed = true;
    const title = `${recordTitle(record, schema)} · ${label(fragment)}`;
    CHANNELS.forEach((send) => Promise.resolve(send(title)).catch(console.error));
  }
  for (const { record, fragment, status } of forecasts()) {
    const key = `${record.id}:${fragment.id}`;
    if (status.level === 'ok' && state.fired[key]) { delete state.fired[key]; changed = true; }
  }
  if (changed) commit();
}

export function startNotifications() {
  check();
  setInterval(check, 15000);
}
