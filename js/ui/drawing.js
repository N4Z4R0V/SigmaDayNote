// Płótno do rysowania palcem, rysikiem lub myszą.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { icon } from './icons.js';

const COLORS = ['#111827', '#ef4444', '#3b82f6', '#10b981', '#f59e0b'];
const WIDTHS = [4, 10, 24];
const PAPER = '#ffffff';

let canvas = null;
let ctx = null;
let history = []; // obrazy sprzed kolejnych kresek
let pen = { color: COLORS[0], width: WIDTHS[1] };

export const drawingChanged = () => history.length > 0;

export const drawingView = () => html`
  <div class="modal-title">${icon('brush')} ${t('media.drawing')}</div>
  <canvas id="drawCanvas" class="draw-canvas" width="900" height="1200"></canvas>
  <div class="row mb-2">
    ${COLORS.map((c) => html`<button type="button" class="swatch ${pen.color === c ? 'active' : ''}" style="background:${c}" data-action="draw.color" data-value="${c}" aria-label="${c}"></button>`)}
    <button type="button" class="swatch eraser ${pen.color === PAPER ? 'active' : ''}" data-action="draw.color" data-value="${PAPER}" aria-label="${t('media.eraser')}">${icon('backspace')}</button>
  </div>
  <div class="row mb-2">
    ${WIDTHS.map((w) => html`<button type="button" class="pill width ${pen.width === w ? 'active' : ''}" data-action="draw.width" data-value="${w}" aria-label="${w}"><span class="pen-dot" style="width:${w / 2 + 3}px;height:${w / 2 + 3}px"></span></button>`)}
    <button type="button" class="icon-pill-btn ml-auto" data-action="draw.undo" title="${t('common.undo')}" aria-label="${t('common.undo')}">${icon('undo')}</button>
  </div>
  <div class="sheet-footer">
    <button type="button" class="btn btn-primary" data-action="draw.save">${t('common.save')}</button>
    <button type="button" class="btn btn-secondary" data-action="draw.cancel">${t('common.cancel')}</button>
  </div>`;

// Wywołaj po wstawieniu drawingView() do okna. image - wcześniejszy rysunek lub nic.
export function startDrawing(image) {
  canvas = document.getElementById('drawCanvas');
  ctx = canvas.getContext('2d', { willReadFrequently: true });
  history = [];
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (image) {
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.src = image;
  }

  let last = null;
  const point = (e) => {
    const box = canvas.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * canvas.width, y: ((e.clientY - box.top) / box.height) * canvas.height };
  };
  const line = (from, to) => {
    ctx.strokeStyle = pen.color;
    ctx.lineWidth = pen.color === PAPER ? pen.width * 4 : pen.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (history.length > 20) history.shift();
    last = point(e);
    line(last, last);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last || !e.isPrimary) return;
    const next = point(e);
    line(last, next);
    last = next;
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { last = null; });
}

export const drawingData = () => canvas.toDataURL('image/png');

const mark = (el, selector) => {
  el.parentElement.querySelectorAll(selector).forEach((b) => b.classList.toggle('active', b === el));
};
// Nie przerysowujemy okna — płótno straciłoby zawartość.
on('draw.color', (el) => { pen = { ...pen, color: el.dataset.value }; mark(el, '.swatch'); });
on('draw.width', (el) => { pen = { ...pen, width: Number(el.dataset.value) }; mark(el, '.width'); });
on('draw.undo', () => { const image = history.pop(); if (image) ctx.putImageData(image, 0, 0); });
