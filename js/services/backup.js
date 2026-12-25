// Kopia zapasowa JSON i eksport bazy do CSV.

import { state, commit } from '../core/store.js';
import { markBackedUp } from './reminder-backup.js';
import { normalize } from '../core/migrations.js';
import { label } from '../core/i18n.js';
import { todayISO } from '../core/dates.js';
import { fieldTypes } from '../fields/index.js';
import { getSchema, getFragment, fragmentRows } from '../model.js';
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
  const fragments = (schema.fragments || []).map(getFragment).filter(Boolean);
  // Liczby i daty w formie surowej, listy jako nazwy opcji.
  const cell = (f, values) => (f.type === 'select' ? fieldTypes.get('select').format(f, values[f.id]) : values[f.id]);
  const rows = [[
    ...schema.fields.map((f) => label(f)),
    ...fragments.flatMap((fr) => (fr.kind === 'table' ? [label(fr)] : fr.fields.map((f) => `${label(fr)}: ${label(f)}`)))
  ]];
  for (const r of state.records.filter((x) => x.schemaId === schemaId)) {
    rows.push([
      ...schema.fields.map((f) => cell(f, r.values)),
      ...fragments.flatMap((fr) => {
        const data = fragmentRows(r, fr);
        if (fr.kind === 'section') return fr.fields.map((f) => cell(f, data[0] || {}));
        // Podtabela w jednej komórce: wiersze oddzielone " | ".
        return [data.map((values) => fr.fields.map((f) => cell(f, values) ?? '').join(', ')).join(' | ')];
      })
    ]);
  }
  const csv = rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
  download(`${label(schema).replace(/[\\/:*?"<>|]/g, '_')}-${todayISO()}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
}
