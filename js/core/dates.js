// Daty trzymamy jako tekst w czasie lokalnym: "2026-12-25" lub "2026-12-25T18:00".

import { intlLocale } from './i18n.js';

const pad = (n) => String(n).padStart(2, '0');

export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISODate(new Date());
export const nowISO = () => {
  const d = new Date();
  return `${toISODate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const parseDate = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00`);

export function addDays(iso, days) {
  const d = parseDate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export const diffDays = (iso, from = todayISO()) => Math.round((parseDate(iso) - parseDate(from)) / 86400000);

// Dodaje miesiące bez "przeskoku": 31 stycznia + 1 miesiąc = 28/29 lutego.
// anchorDay pamięta pierwotny dzień, więc w marcu wracamy na 31.
function addMonths(d, months, anchorDay) {
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(anchorDay, lastDay));
  return target;
}

// Arytmetyka na "czasie z zegarka" (RRRR-MM-DDTGG:MM). Liczymy w UTC,
// więc zmiana czasu letniego nie przesuwa godziny.
const wallClock = (iso) => Date.parse(`${iso.slice(0, 16)}Z`);
export const shiftMinutes = (iso, minutes) => new Date(wallClock(iso) + minutes * 60000).toISOString().slice(0, 16);
export const minutesBetween = (from, to) => Math.round((wallClock(to) - wallClock(from)) / 60000);

export const REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

export function shiftDate(iso, repeat, anchorDay) {
  if (!iso) return '';
  let d = parseDate(iso);
  const anchor = anchorDay || d.getDate();
  if (repeat === 'daily') d.setDate(d.getDate() + 1);
  else if (repeat === 'weekly') d.setDate(d.getDate() + 7);
  else if (repeat === 'monthly') d = addMonths(d, 1, anchor);
  else if (repeat === 'yearly') d = addMonths(d, 12, anchor);
  return toISODate(d) + iso.slice(10);
}

export const formatDate = (iso, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  iso ? new Intl.DateTimeFormat(intlLocale(), options).format(parseDate(iso)) : '';

export const formatDateTime = (iso) =>
  iso ? formatDate(iso) + (iso.length > 10 ? `, ${iso.slice(11, 16)}` : '') : '';
