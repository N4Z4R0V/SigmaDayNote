// Fragmenty z obrazami: "photo" (aparat, galeria) i "drawing" (rysunki).
// Dane: record.chunkData[id] = [{ id, media, caption }]

import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { icon } from '../ui/icons.js';

export const isMediaKind = (kind) => kind === 'photo' || kind === 'drawing';

const picker = (fragment, capture, iconName, key) => html`<label class="icon-pill-btn flex-1">
  ${icon(iconName)} ${t(key)}
  <input type="file" accept="image/*" ${capture ? 'capture="environment"' : 'multiple'} data-change="media.add" data-frag="${fragment.id}" hidden>
</label>`;

export function mediaPanel(draft, fragment) {
  const items = draft.data.chunkData[fragment.id] || [];
  return html`<div class="meta-panel">
    <div class="meta-panel-title"><span class="inline-item">${icon(fragment.icon)} ${label(fragment)}</span></div>
    ${items.length ? html`<div class="media-grid">${items.map((item) => html`<button type="button" class="media-item" data-action="media.open" data-frag="${fragment.id}" data-id="${item.id}">
      <img data-media="${item.media}" alt="${item.caption}">
      ${item.caption ? html`<span>${item.caption}</span>` : ''}
    </button>`)}</div>` : ''}
    <div class="row">
      ${fragment.kind === 'drawing'
    ? html`<button type="button" class="icon-pill-btn full" data-action="media.draw" data-frag="${fragment.id}">${icon('brush')} ${t('media.newDrawing')}</button>`
    : html`${picker(fragment, true, 'photo_camera', 'media.camera')}${picker(fragment, false, 'photo_library', 'media.gallery')}`}
    </div>
  </div>`;
}

export function mediaViewer(item, kind) {
  return html`
    <img class="media-full" data-media="${item.media}" alt="${item.caption}">
    <div class="form-group">
      <label class="form-label" for="mediaCaption">${t('media.caption')}</label>
      <input class="form-input" id="mediaCaption" value="${item.caption}" data-input="media.caption">
    </div>
    ${kind === 'drawing' ? html`<button type="button" class="btn btn-primary mb-2" data-action="media.edit">${icon('brush')} ${t('media.editDrawing')}</button>` : ''}
    <button type="button" class="btn btn-secondary" data-action="links.back">${icon('arrow_back')} ${t('common.back')}</button>
    <button type="button" class="btn btn-danger" data-action="media.remove">${icon('delete')} ${t('common.delete')}</button>`;
}

export function mediaBadges(record, fragment) {
  const items = record.chunkData[fragment.id] || [];
  if (!items.length) return '';
  return html`${items.slice(0, 3).map((item) => html`<img class="thumb" data-media="${item.media}" alt="${item.caption}">`)}
    ${items.length > 3 ? html`<span class="mini-badge">+${items.length - 3}</span>` : ''}`;
}
