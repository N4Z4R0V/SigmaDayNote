// Kopia zapasowa JSON i eksport bazy do CSV.

import { state, commit, replaceState } from '../core/store.js';
import { markBackedUp } from './reminder-backup.js';
import { normalize } from '../core/migrations.js';
import { label } from '../core/i18n.js';
import { todayISO } from '../core/dates.js';
import { fieldTypes } from '../fields/index.js';
import { getSchema, getFragment, fragmentRows, usedMedia } from '../model.js';
import { getMedia, putMedia, isImageData } from './media.js';
import { stockNow, forecast } from '../core/forecast.js';
import { download } from './download.js';

// Kopia zawiera dane i obrazy (pole "media").
export async function buildBackup() {
  const media = {};
  for (const id of usedMedia()) {
    const data = await getMedia(id);
    if (data) media[id] = data;
  }
  return JSON.stringify({ ...state, media }, null, 2);
}

export function backedUp() {
  markBackedUp();
  commit();
}

export async function exportBackup() {
  const text = await buildBackup();
  backedUp();
  download(`sigmadaynote-${todayISO()}.json`, text, 'application/json');
}

// Udostępnienie kopii (np. "Zapisz na Dysku"). Przeglądarki nie pozwalają
// udostępniać plików .json, dlatego kopia ma rozszerzenie .txt.
export const canShareBackup = () => !!navigator.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] });

export async function shareBackup() {
  const file = new File([await buildBackup()], `sigmadaynote-${todayISO()}.txt`, { type: 'text/plain' });
  await navigator.share({ files: [file] });
  backedUp();
}

// Zastępuje wszystkie dane zawartością kopii (wynik readBackup).
export async function applyBackup({ data, media }) {
  await restoreMedia(media);
  state.settings = data.settings;
  markBackedUp(); // właśnie wczytana kopia istnieje w pliku
  await replaceState(data);
}

export async function readBackup(file) {
  const json = JSON.parse(await file.text());
  const data = normalize(json);
  const media = Object.entries(json.media || {}).filter(([, value]) => isImageData(value));
  return { data, media };
}

export async function restoreMedia(media) {
  for (const [id, value] of media) await putMedia(id, value);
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
    ...fragments.flatMap((fr) => (fr.kind === 'section' ? fr.fields.map((f) => `${label(fr)}: ${label(f)}`) : [label(fr)]))
  ]];
  for (const r of state.records.filter((x) => x.schemaId === schemaId)) {
    rows.push([
      ...schema.fields.map((f) => cell(f, r.values)),
      ...fragments.flatMap((fr) => {
        const data = fragmentRows(r, fr);
        if (fr.kind === 'section') return fr.fields.map((f) => cell(f, data[0] || {}));
        if (fr.kind === 'stock') return [r.chunkData[fr.id] ? stockNow(r.chunkData[fr.id]) : ''];
        if (fr.kind === 'cycle') return [forecast('cycle', r.chunkData[fr.id])?.date || ''];
        // Obrazów nie da się zapisać w CSV — podajemy ich liczbę.
        if (fr.kind !== 'table') return [(r.chunkData[fr.id] || []).length];
        // Podtabela w jednej komórce: wiersze oddzielone " | ".
        return [data.map((values) => fr.fields.map((f) => cell(f, values) ?? '').join(', ')).join(' | ')];
      })
    ]);
  }
  const csv = rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
  download(`${label(schema).replace(/[\\/:*?"<>|]/g, '_')}-${todayISO()}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
}
