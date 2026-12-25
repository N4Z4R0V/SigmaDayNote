// Przypomnienie o kopii zapasowej (po 30 dniach bez eksportu).

import { state } from '../core/store.js';
import { todayISO, addDays, diffDays } from '../core/dates.js';

export const BACKUP_DAYS = 30;

const hasData = () => state.records.length + state.reminders.length > 0;

// Liczymy od ostatniej kopii, a gdy jej nie było — od pierwszego dnia z danymi.
// Zwraca true, gdy zmienił ustawienia (trzeba je zapisać).
export function trackBackupAge() {
  const s = state.settings;
  if (s.lastBackupAt || s.backupBaseline || !hasData()) return false;
  s.backupBaseline = todayISO();
  return true;
}

export function backupDue() {
  const s = state.settings;
  const since = s.lastBackupAt || s.backupBaseline;
  if (!since || !hasData() || (s.backupSnoozeUntil && s.backupSnoozeUntil > todayISO())) return false;
  return diffDays(since) <= -BACKUP_DAYS;
}

export function markBackedUp() {
  state.settings.lastBackupAt = todayISO();
  delete state.settings.backupSnoozeUntil;
}

export const snoozeBackup = () => { state.settings.backupSnoozeUntil = addDays(todayISO(), 7); };
