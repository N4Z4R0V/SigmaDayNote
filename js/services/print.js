// PDF bez dodatkowych bibliotek: budujemy stronę do druku i otwieramy okno drukowania,
// w którym wybiera się "Zapisz jako PDF".

import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { todayISO, formatDate } from '../core/dates.js';
import { getSchema, getFragment, recordTitle, titleField, checklistStats } from '../model.js';
import { getMedia, isImageData } from './media.js';
import { fieldText } from './standard.js';
import { formatMoney } from '../fields/index.js';
import { tableTotals } from '../chunks/custom.js';

const rows = (fields, values) => fields.map((f) => {
  const text = fieldText(f, values);
  return text ? html`<p><b>${label(f)}:</b> <span class="pre">${text}</span></p>` : '';
});

const boxes = (items) => html`<ul>${items.map((i) => html`<li>☐ ${i}</li>`)}</ul>`;

function fragmentBlock(record, id, images) {
  const data = record.chunkData[id];
  if (!data) return '';
  if (id === 'checklist') {
    if (!data.length) return '';
    const stats = checklistStats(data);
    return html`<h3>${t('chunk.checklist.name')}</h3>
      ${boxes(data.map((i) => [i.text, i.qty && `× ${i.qty}`, i.price && formatMoney(Number(i.price))].filter(Boolean).join(' ')))}
      ${stats.hasPrices ? html`<p><b>${t('cl.wholeList')}:</b> ${formatMoney(stats.totalCost)}</p>` : ''}`;
  }
  const fragment = getFragment(id);
  if (!fragment) return '';
  if (fragment.kind === 'section') {
    const body = rows(fragment.fields, data).filter(Boolean);
    return body.length ? html`<h3>${label(fragment)}</h3>${body}` : '';
  }
  if (!Array.isArray(data) || !data.length) return '';
  if (fragment.kind === 'table') {
    return html`<h3>${label(fragment)}</h3>
      <table><thead><tr>${fragment.fields.map((f) => html`<th>${label(f)}</th>`)}</tr></thead>
      <tbody>${data.map((r) => html`<tr>${fragment.fields.map((f) => html`<td>${fieldText(f, r.values)}</td>`)}</tr>`)}</tbody></table>
      ${tableTotals(fragment, data.map((r) => r.values)).map((x) => html`<p><b>Σ ${x.name}:</b> ${x.text}</p>`)}`;
  }
  const pictures = data.filter((item) => images.has(item.media));
  return pictures.length ? html`<h3>${label(fragment)}</h3>
    ${pictures.map((item) => html`<figure><img src="${images.get(item.media)}" alt=""><figcaption>${item.caption || ''}</figcaption></figure>`)}` : '';
}

// tree: { root, records, reminders } — z buildStandard().
export function documentHtml(tree, images) {
  const byId = new Map([...tree.records, ...tree.reminders].map((x) => [x.id, x]));
  const seen = new Set();
  const section = (item, level) => {
    if (seen.has(item.id)) return '';
    seen.add(item.id);
    const inside = (item.chunkData?.contents || []).map((id) => byId.get(id)).filter(Boolean);
    if (!item.schemaId) {
      return html`<h2>${item.title}</h2>${item.subtasks.length ? boxes(item.subtasks.map((s) => s.text)) : ''}
        ${item.quickNotes.map((n) => html`<p>${n.text}</p>`)}`;
    }
    const schema = getSchema(item.schemaId);
    const title = titleField(schema);
    return html`${level ? html`<h2>${recordTitle(item, schema)}</h2>` : html`<h1>${recordTitle(item, schema)}</h1>
        <p class="meta">${label(schema)} · ${formatDate(todayISO())}</p>`}
      ${rows(schema.fields.filter((f) => f !== title), item.values)}
      ${Object.keys(item.chunkData).filter((id) => id !== 'contents' && id !== 'reminders').map((id) => fragmentBlock(item, id, images))}
      ${inside.map((child) => section(child, level + 1))}`;
  };
  return section(tree.root, 0);
}

export async function printTree(tree) {
  const images = new Map();
  for (const item of tree.records.flatMap((r) => Object.values(r.chunkData)).filter(Array.isArray).flat()) {
    if (!item?.media) continue;
    const data = await getMedia(item.media);
    if (data && isImageData(data)) images.set(item.media, data);
  }
  document.getElementById('print')?.remove();
  const page = document.createElement('div');
  page.id = 'print';
  page.innerHTML = documentHtml(tree, images);
  document.body.append(page);
  await Promise.all([...page.querySelectorAll('img')].map((img) => img.decode().catch(() => {})));
  // Tytuł karty przeglądarki staje się domyślną nazwą pliku PDF.
  const before = document.title;
  document.title = recordTitle(tree.root);
  window.addEventListener('afterprint', () => { document.title = before; }, { once: true });
  window.print();
}
