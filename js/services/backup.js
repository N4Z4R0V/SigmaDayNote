// Kopia zapasowa JSON i eksport bazy do CSV.

import { state, commit } from '../core/store.js';
import { markBackedUp } from './reminder-backup.js';
import { normalize } from '../core/migrations.js';
import { label } from '../core/i18n.js';
import { todayISO } from '../core/dates.js';
import { fieldTypes } from '../fields/index.js';
import { getSchema } from '../model.js';
import { download } from './download.js';

export function exportBackup() {
  markBackedUp();
  commit();
  download(`sigmadaynote-${todayISO()}.json`, JSON.stringify(state, null, 2), 'application/json');
}

export async function readBackup(file) {
  return normalize(JSON.parse(await file.text()));
}

// Apostrof przed = + - @ chroni przed wykonaniem formuły po otwarciu w Excelu.
export function csvCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function exportCsv(schemaId) {
  const schema = getSchema(schemaId);
  const rows = [schema.fields.map((f) => label(f))];
  for (const r of state.records.filter((x) => x.schemaId === schemaId)) {
    rows.push(schema.fields.map((f) => {
      const raw = r.values[f.id];
      // Liczby i daty w formie surowej, listy jako nazwy opcji.
      return f.type === 'select' ? fieldTypes.get('select').format(f, raw) : raw;
    }));
  }
  const csv = rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
  download(`${label(schema).replace(/[\\/:*?"<>|]/g, '_')}-${todayISO()}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
}
