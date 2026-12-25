// Chunk "Powiązania": linki do dowolnych wpisów i przypomnień.

import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { findAny } from '../model.js';
import { icon } from '../ui/icons.js';

export function linksPanel(links) {
  return html`<div class="meta-panel">
    <div class="meta-panel-title"><span>${icon('link')} ${t('links.title')}</span></div>
    ${links.map((id) => {
      const info = findAny(id);
      if (!info) return '';
      return html`<div class="link-chip">
        <button type="button" class="link-btn" data-action="item.open" data-id="${id}">${icon(info.icon)} <b>${info.typeName}</b> → ${info.title}</button>
        <button type="button" class="mini-del" data-action="links.remove" data-id="${id}" aria-label="${t('common.delete')}">${icon('close')}</button>
      </div>`;
    })}
    <button type="button" class="icon-pill-btn full" data-action="links.pick">${icon('add')} ${t('links.add')}</button>
  </div>`;
}
