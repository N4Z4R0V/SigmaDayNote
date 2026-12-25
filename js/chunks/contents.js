// Chunk "Zawartość": wpis staje się teczką (kartą CRM). W środku są inne wpisy,
// przypomnienia i formularze z baz. record.chunkData.contents = lista identyfikatorów.

import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { formatDate, todayISO } from '../core/dates.js';
import { findAny, itemFacts } from '../model.js';
import { icon } from '../ui/icons.js';

export function contentsPanel(ids) {
  const items = ids.map((id) => ({ info: findAny(id), facts: itemFacts(id) })).filter((x) => x.info && x.facts);
  const open = items.filter((x) => x.info.kind === 'reminder' && !x.facts.done).length;
  const next = items.filter((x) => !x.facts.done && x.facts.date >= todayISO()).map((x) => x.facts.date).sort()[0];

  return html`<div class="meta-panel">
    <div class="meta-panel-title"><span>${icon('folder_copy')} ${t('chunk.contents.name')} (${items.length})</span></div>
    ${open || next ? html`<div class="card-badges mb-2">
      ${open ? html`<span class="mini-badge chk">${icon('notifications')} ${t('contents.open')}: ${open}</span>` : ''}
      ${next ? html`<span class="mini-badge formula">${icon('hourglass_empty')} ${t('contents.next')}: ${formatDate(next)}</span>` : ''}
    </div>` : ''}
    ${items.map(({ info, facts }) => html`<div class="link-chip">
      <button type="button" class="link-btn flex-1" data-action="contents.open" data-id="${info.id}">
        ${icon(facts.done ? 'check' : info.icon)} <b class="${facts.done ? 'struck' : ''}">${info.title}</b>
        <span class="note-date block">${info.typeName}${facts.date ? ` · ${formatDate(facts.date)}` : ''}</span>
      </button>
      <button type="button" class="mini-del" data-action="contents.remove" data-id="${info.id}" aria-label="${t('common.delete')}">${icon('close')}</button>
    </div>`)}
    ${!items.length ? html`<div class="hint mb-2">${t('contents.empty')}</div>` : ''}
    <div class="grid-2">
      <button type="button" class="icon-pill-btn accent" data-action="contents.new">${icon('add')} ${t('contents.new')}</button>
      <button type="button" class="icon-pill-btn" data-action="contents.pick">${icon('link')} ${t('contents.attach')}</button>
    </div>
  </div>`;
}
