// Zasady filtrowania — bez wyglądu, żeby dało się je sprawdzić testami.

import { todayISO, diffDays } from './dates.js';

export const PERIODS = ['all', 'today', 'tomorrow', 'next3', 'week', 'month', 'overdue', 'nodate', 'custom'];
export const FLAGS = ['links', 'photo', 'repeat', 'notify', 'checklist', 'standard'];
export const SORTS = ['newest', 'date', 'title'];

export const emptyFilter = () => ({ q: '', period: 'all', from: '', to: '', sources: [], prios: [], status: '', flags: [], sort: 'newest' });

// Ile grup filtrów jest włączonych (tekst i sortowanie się nie liczą).
export const activeCount = (f) => [f.period !== 'all', f.sources.length, f.prios.length, f.status, f.flags.length].filter(Boolean).length;

function inPeriod(f, date, done, today) {
  if (f.period === 'all') return true;
  if (f.period === 'nodate') return !date;
  if (!date) return false;
  const d = diffDays(date, today);
  if (f.period === 'today') return d === 0;
  if (f.period === 'tomorrow') return d === 1;
  if (f.period === 'next3') return d >= 0 && d <= 3;
  if (f.period === 'week') return d >= 0 && d <= 7;
  if (f.period === 'month') return d >= 0 && d <= 30;
  if (f.period === 'overdue') return d < 0 && !done;
  const day = date.slice(0, 10);
  return (!f.from || day >= f.from) && (!f.to || day <= f.to);
}

// facts: { source, date, priority, done, links, photo, repeat, notify, checklist }
export function matchesFilter(f, facts, today = todayISO()) {
  if (f.sources.length && !f.sources.includes(facts.source)) return false;
  if (f.prios.length && !f.prios.includes(facts.priority)) return false;
  if (f.status === 'active' && facts.done) return false;
  if (f.status === 'done' && !facts.done) return false;
  if (f.flags.some((flag) => !facts[flag])) return false;
  return inPeriod(f, facts.date, facts.done, today);
}
