// Eksport terminu do pliku .ics (Kalendarz Google, Outlook, telefon).

import { download } from './download.js';

export const canExportIcs = (rem) => !!(rem.dueAt || rem.remindAt);

const stamp = (iso) => `${iso.slice(0, 10).replace(/-/g, '')}T${(iso.slice(11, 16) || '09:00').replace(':', '')}00`;
const text = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const RULES = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' };

export function buildIcs(title, rem, now = new Date()) {
  const start = rem.dueAt || rem.remindAt;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SigmaDayNote//EN',
    'BEGIN:VEVENT',
    `UID:${now.getTime()}@sigmadaynote`,
    `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${stamp(start)}`,
    'DURATION:PT30M',
    `SUMMARY:${text(title)}`
  ];
  if (RULES[rem.repeat]) lines.push(`RRULE:FREQ=${RULES[rem.repeat]}`);
  if (rem.remindAt && rem.remindAt <= start) {
    const minutes = Math.round((new Date(start) - new Date(rem.remindAt)) / 60000);
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(title)}`, `TRIGGER:-PT${minutes}M`, 'END:VALARM');
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcs(title, rem) {
  download('reminder.ics', buildIcs(title, rem), 'text/calendar;charset=utf-8');
}
