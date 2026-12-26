// Edytor wpisu i przypomnienia. Pracuje na kopii ("draft"),
// którą zapisujemy dopiero po kliknięciu "Zapisz".

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, label } from '../core/i18n.js';
import { state, commit } from '../core/store.js';
import { todayISO, addDays, nowISO, shiftMinutes, minutesBetween } from '../core/dates.js';
import { toDisplay } from '../core/formula.js';
import { fieldTypes, formulaKey } from '../fields/index.js';
import { customPanel, tableTotals } from '../chunks/custom.js';
import { openFragmentBuilder } from './fragment-builder.js';
import { isMediaKind, mediaViewer } from '../chunks/media.js';
import { putMedia, getMedia, shrinkImage } from '../services/media.js';
import { drawingView, startDrawing, drawingData, drawingChanged } from './drawing.js';
import { FORECAST_KINDS, emptyData, forecast, stockNow, useStock, refillStock, setAuto, completeCycle } from '../core/forecast.js';
import { statusText } from '../chunks/forecast.js';
import { chunks } from '../chunks/index.js';
import { linksPanel } from '../chunks/links.js';
import { reminderPanel, signalIsLate } from '../chunks/reminders.js';
import { uid, clone, getSchema, getFragment, activeFragmentIds, getRecord, getReminder, recordTitle, applyFormulas, removeItem, findAny, isTemplateItem } from '../model.js';
import { downloadIcs, canExportIcs } from '../services/ics.js';
import { parts, defaultPick, buildStandard, buildFromStandard, addTree } from '../services/standard.js';
import { printTree } from '../services/print.js';
import { openModal, refresh, closeModal, requestClose, canLeave, onModalClose } from './modal.js';
import { ask } from './picker.js';
import { toast } from './toast.js';
import { icon } from './icons.js';

let draft = null;
onModalClose(() => { draft = null; });

const isDirty = () => !!draft && JSON.stringify(draft.data) !== draft.snapshot;
const currentReminder = () => (draft.kind === 'reminder' ? draft.data : draft.data.chunkData.reminders);

// picking: false | 'links' | 'fragment' | 'media' | 'draw' — podstrona okna.
// media: { frag, id } wskazuje oglądany lub edytowany obraz.
const mediaItem = () => draft.data.chunkData[draft.media.frag]?.find((x) => x.id === draft.media.id);

// Wyjście z płótna: wracamy do obrazu (przy edycji) albo do formularza.
function closeCanvas() {
  draft.picking = draft.media.id ? 'media' : false;
  refresh();
}
function show() {
  // trail: karty, z których tu weszliśmy — po zamknięciu wracamy do ostatniej.
  const trail = draft.trail || [];
  openModal(view, {
    after: trail.length ? () => openItem(trail.at(-1), { trail: trail.slice(0, -1) }) : null,
    // Niezapisany rysunek też się liczy przy zamykaniu okna.
    isDirty: () => isDirty() || (draft?.picking === 'draw' && drawingChanged()),
    depth: () => trail.length + (draft?.picking ? (draft.picking === 'draw' && draft.media.id ? 2 : 1) : 0),
    onBack: () => {
      if (!draft?.picking) return false;
      if (draft.picking === 'draw') {
        if (!drawingChanged()) closeCanvas();
        else ask(t('confirm.discard')).then((ok) => { if (ok) closeCanvas(); });
        return true;
      }
      draft.picking = false;
      refresh();
      return true;
    }
  });
}

function start(next) {
  draft = { ...next, picking: false, snapshot: JSON.stringify(next.data) };
  show();
}

// Początkowe dane fragmentu we wpisie (jeśli jeszcze ich nie ma).
function initFragment(data, schema, id, date = '') {
  if (data.chunkData[id] !== undefined) return;
  const chunk = chunks.get(id);
  if (chunk) {
    if (chunk.init) data.chunkData[id] = chunk.init(schema, date);
    return;
  }
  const fragment = getFragment(id);
  if (!fragment) return;
  if (FORECAST_KINDS.includes(fragment.kind)) data.chunkData[id] = emptyData(fragment.kind);
  else data.chunkData[id] = fragment.kind === 'section' ? defaults(fragment.fields, date) : [];
}

function defaults(fields, date = '') {
  const values = {};
  for (const f of fields) {
    // Daty w sekcjach i wierszach zostają puste — nie każda gwarancja zaczyna się dziś
    // (chyba że pole ma "today", jak w historii kontaktów).
    const value = f.type === 'date' && !f.today ? undefined : fieldTypes.get(f.type)?.defaultValue?.(date, f);
    if (value !== undefined) values[f.id] = value;
  }
  applyFormulas({ fields }, values);
  return values;
}

export function openReminder(id = null, { date = '', title = '', linkId = null, trail = [], adopt = null } = {}) {
  const existing = id && getReminder(id);
  start({
    kind: 'reminder',
    id: existing ? id : null,
    trail,
    adopt,
    data: existing ? clone(existing) : {
      title, done: false, priority: 'P2', dueAt: date ? `${date}T12:00` : `${todayISO()}T18:00`,
      remindAt: '', repeat: 'none', subtasks: [], quickNotes: [], links: linkId ? [linkId] : []
    }
  });
}

export function openRecord(schemaId, id = null, { date = '', trail = [], adopt = null } = {}) {
  const schema = getSchema(schemaId);
  if (!schema) return;
  const existing = id && getRecord(id);
  const data = existing ? clone(existing) : { schemaId, values: {}, links: [], chunkData: {}, fragments: [] };
  data.fragments ||= [];
  if (!existing) {
    for (const f of schema.fields) {
      const value = fieldTypes.get(f.type)?.defaultValue?.(date, f);
      if (value !== undefined) data.values[f.id] = value;
    }
  }
  for (const fragmentId of activeFragmentIds(data, schema)) initFragment(data, schema, fragmentId, date);
  applyFormulas(schema, data.values);
  start({ kind: 'record', id: existing ? id : null, schemaId, data, trail, adopt });
}

export function openItem(id, options = {}) {
  const info = findAny(id);
  if (!info) return;
  if (info.kind === 'reminder') openReminder(id, options);
  else openRecord(getRecord(id).schemaId, id, options);
}

// ---------- Rysowanie ----------

// Przyciski zawsze widoczne na dole okna (wygodne na telefonie).
const footer = () => html`<div class="sheet-footer">
  <button type="button" class="btn btn-primary" data-action="editor.save">${t('common.save')}</button>
  <button type="button" class="btn btn-secondary" data-action="modal.close">${t('common.cancel')}</button>
  ${draft.id ? html`<button type="button" class="btn btn-danger" data-action="editor.delete" aria-label="${t('common.delete')}">${icon('delete')}</button>` : ''}
</div>`;

// Panel jednego fragmentu; dołączony tylko do tego wpisu można odpiąć.
function fragmentPanel(schema, id) {
  const chunk = chunks.get(id);
  const fragment = chunk ? null : getFragment(id);
  const body = chunk ? chunk.panel?.(draft, schema.chunkConfig?.[id]) : fragment && customPanel(draft, fragment);
  const own = draft.data.fragments.includes(id) && !schema.chunks[id] && !schema.fragments?.includes(id);
  if (!own) return body;
  const name = chunk ? t(`chunk.${id}.name`) : label(fragment);
  return html`${body}<button type="button" class="unplug" data-action="fragment.unplug" data-id="${id}">${icon('close')} ${t('fragment.unplug', { name })}</button>`;
}

function view() {
  if (draft.picking === 'links') return pickerView('links');
  if (draft.picking === 'contents') return pickerView('contents');
  if (draft.picking === 'new') return newInside();
  if (draft.picking === 'standard') return standardView();
  if (draft.picking === 'fragment') return fragmentPicker();
  if (draft.picking === 'media') return mediaViewer(mediaItem(), getFragment(draft.media.frag).kind);
  if (draft.picking === 'draw') return drawingView();
  if (draft.kind === 'reminder') {
    return html`
      <div class="modal-title">${icon('notifications')} ${t(draft.id ? 'rem.editTitle' : 'rem.newTitle')}</div>
      <div class="modal-sub">${t('rem.subtitle')}</div>
      <div class="form-group">
        <label class="form-label" for="remTitle">${t('rem.what')}</label>
        <input class="form-input" id="remTitle" value="${draft.data.title}" placeholder="${t('rem.whatHint')}" data-input="rem.title">
      </div>
      ${reminderPanel(draft.data)}
      ${linksPanel(draft.data.links)}
      ${footer()}`;
  }

  const schema = getSchema(draft.schemaId);
  const active = activeFragmentIds(draft.data, schema);
  const names = active.map((id) => (chunks.get(id) ? { icon: chunks.get(id).icon, name: t(`chunk.${id}.name`) }
    : getFragment(id) && { icon: getFragment(id).icon, name: label(getFragment(id)) })).filter(Boolean);
  const fields = schema.fields.map((f) => fieldTypes.get(f.type)?.input(f, draft.data.values[f.id]));

  return html`
    <div class="modal-title">${icon(schema.icon)} ${t(draft.id ? 'record.edit' : 'record.new')}: ${label(schema)}</div>
    <div class="modal-sub row">${names.length ? names.map((x) => html`<span class="inline-item">${icon(x.icon)} ${x.name}</span>`) : t('record.dataOnly')}</div>
    ${draft.data.standard ? html`<div class="status-box ok">${icon('save')} ${t('std.badge')}
      <button type="button" class="btn btn-primary mt-2" data-action="standard.use" data-id="${draft.id}">${icon('add')} ${t('std.use')}</button>
    </div>` : ''}
    ${fields}
    ${schema.fields.filter((f) => f.type === 'formula').map((f) =>
      html`<div class="hint">${icon('calculate')} ${label(f)} = ${toDisplay(f.formula, schema.fields, label)}</div>`)}
    ${active.map((id) => fragmentPanel(schema, id))}
    <div class="form-group">
      <button type="button" class="icon-pill-btn accent full" data-action="fragment.pick">${icon('extension')} ${t('fragment.plug')}</button>
    </div>
    <div class="form-group">
      <button type="button" class="icon-pill-btn full" data-action="standard.open">${icon('file_download')} ${t('std.button')}</button>
    </div>
    ${!active.includes('reminders') && draft.id ? html`<div class="form-group">
      <button type="button" class="icon-pill-btn full" data-action="editor.spawnReminder">${icon('notifications')} ${t('record.spawnReminder')}</button>
    </div>` : ''}
    ${footer()}`;
}

function newInside() {
  return html`
    <div class="modal-title">${icon('add')} ${t('contents.new')}</div>
    <div class="modal-sub">${t('contents.newHint')}</div>
    <div class="action-grid">
      <button type="button" class="action-tile featured" data-action="contents.create" data-id="">
        <span class="big-icon">${icon('notifications')}</span>${t('common.reminder')}
      </button>
      ${state.schemas.map((s) => html`<button type="button" class="action-tile" data-action="contents.create" data-id="${s.id}">
        <span class="big-icon">${icon(s.icon)}</span>${label(s)}
      </button>`)}
    </div>
    <button type="button" class="btn btn-secondary" data-action="links.back">${icon('arrow_back')} ${t('common.back')}</button>`;
}

function standardView() {
  const { name, picked } = draft.std;
  return html`
    <div class="modal-title">${icon('file_download')} ${t('std.title')}</div>
    <div class="modal-sub">${t('std.hint')}</div>
    <div class="form-group">
      <label class="form-label" for="stdName">${t('std.name')}</label>
      <input class="form-input" id="stdName" value="${name}" placeholder="${t('std.nameHint')}" data-input="standard.name">
    </div>
    <div class="form-group">
      <span class="form-label">${t('std.include')}</span>
      ${parts(draft.data).map((p) => html`<label class="chunk-toggle">
        <span class="name">${icon(p.icon)} ${p.name}</span>
        <input type="checkbox" ${picked.includes(p.key) ? 'checked' : ''} data-change="standard.part" data-key="${p.key}">
      </label>`)}
    </div>
    <button type="button" class="btn btn-primary" data-action="standard.pdf">${icon('file_download')} ${t('std.pdf')}</button>
    ${draft.data.standard ? '' : html`<button type="button" class="btn btn-secondary" data-action="standard.save">${icon('save')} ${t('std.save')}</button>`}
    <button type="button" class="btn btn-secondary" data-action="links.back">${icon('arrow_back')} ${t('common.back')}</button>`;
}

// target: 'links' (powiązanie) albo 'contents' (włożenie do karty).
function pickerView(target) {
  const list = target === 'links' ? draft.data.links : draft.data.chunkData.contents;
  const taken = new Set([draft.id, ...list]);
  const items = [...state.records, ...state.reminders].filter((x) => !taken.has(x.id) && !isTemplateItem(x)).map((x) => findAny(x.id)).filter(Boolean);
  return html`
    <div class="modal-title">${icon('link')} ${t(target === 'links' ? 'links.add' : 'contents.attach')}</div>
    <div class="modal-sub">${t('links.pickHint')}</div>
    <div class="content" style="padding:0 0 14px">
      ${items.length ? items.map((it) => html`<div class="card" data-action="${target}.attach" data-id="${it.id}">
        <div class="big-icon">${icon(it.icon)}</div>
        <div class="card-body"><div class="card-title">${it.title}</div><div class="hint">${it.typeName}</div></div>
      </div>`) : html`<div class="empty-box">${t('links.none')}</div>`}
    </div>
    <button type="button" class="btn btn-secondary" data-action="links.back">${icon('arrow_back')} ${t('common.back')}</button>`;
}

function fragmentPicker() {
  const schema = getSchema(draft.schemaId);
  const active = new Set(activeFragmentIds(draft.data, schema));
  const choices = [
    ...chunks.all().map((c) => ({ id: c.id, icon: c.icon, name: t(`chunk.${c.id}.name`), hint: t(`chunk.${c.id}.desc`) })),
    ...state.fragments.map((f) => ({ id: f.id, icon: f.icon, name: label(f), hint: t(`fragment.${f.kind}`) }))
  ].filter((x) => !active.has(x.id));

  return html`
    <div class="modal-title">${icon('extension')} ${t('fragment.plug')}</div>
    <div class="modal-sub">${t('fragment.plugHint')}</div>
    <div class="content px-0 mb-3">
      ${choices.map((x) => html`<div class="card" data-action="fragment.attach" data-id="${x.id}">
        <div class="big-icon">${icon(x.icon)}</div>
        <div class="card-body"><div class="card-title">${x.name}</div><div class="hint">${x.hint}</div></div>
      </div>`)}
    </div>
    <button type="button" class="btn btn-primary" data-action="fragment.create">${icon('add')} ${t('fragment.newTitle')}</button>
    <button type="button" class="btn btn-secondary" data-action="links.back">${icon('arrow_back')} ${t('common.back')}</button>`;
}

function attachFragment(id) {
  draft.data.fragments.push(id);
  initFragment(draft.data, getSchema(draft.schemaId), id);
  draft.picking = false;
}

// ---------- Akcje ----------

on('modal.close', requestClose);
on('item.open', (el) => { canLeave().then((ok) => { if (ok) openItem(el.dataset.id); }); });

on('record.field', (el) => {
  const { field, frag, row } = el.dataset;
  const fragment = frag ? getFragment(frag) : null;
  const rows = fragment?.kind === 'table' ? draft.data.chunkData[frag] : null;
  const values = !fragment ? draft.data.values : rows ? rows.find((r) => r.id === row).values : draft.data.chunkData[frag];
  values[field] = el.type === 'checkbox' ? el.checked : el.value;

  // Formuły liczą się na żywo; podmieniamy tylko wyniki, więc fokus zostaje.
  const fields = fragment ? fragment.fields : getSchema(draft.schemaId).fields;
  applyFormulas({ fields }, values);
  for (const f of fields.filter((x) => x.type === 'formula')) {
    const out = document.querySelector(`[data-formula="${CSS.escape(formulaKey(f, { frag, row }))}"]`);
    const value = values[f.id];
    if (out) out.textContent = value === null ? '—' : fieldTypes.get('formula').format(f, value);
  }
  if (!rows) return;
  for (const total of tableTotals(fragment, rows.map((r) => r.values))) {
    const out = document.querySelector(`[data-total="${CSS.escape(`${frag}|${total.id}`)}"]`);
    if (out) out.textContent = total.text;
  }
});

on('table.add', (el) => {
  const fragment = getFragment(el.dataset.frag);
  draft.data.chunkData[fragment.id].push({ id: uid(), done: false, values: defaults(fragment.fields) });
  refresh();
});
on('table.check', (el) => {
  draft.data.chunkData[el.dataset.frag].find((r) => r.id === el.dataset.row).done = el.checked;
  refresh();
});
on('table.remove', (el) => {
  const { frag, row } = el.dataset;
  const rows = draft.data.chunkData[frag];
  const index = rows.findIndex((r) => r.id === row);
  const [removed] = rows.splice(index, 1);
  const source = draft;
  refresh();
  // Cofnięcie działa tylko, dopóki ten formularz jest otwarty (wiersze nie są jeszcze zapisane).
  toast(t('common.deleted'), { onUndo: () => { if (draft === source) { rows.splice(index, 0, removed); refresh(); } } });
});

// ---------- Zdjęcia i rysunki ----------

on('media.add', async (el) => {
  const source = draft;
  const list = source.data.chunkData[el.dataset.frag];
  const files = [...el.files];
  el.value = '';
  for (const file of files) {
    try {
      const id = uid();
      await putMedia(id, await shrinkImage(file));
      list.push({ id: uid(), media: id, caption: '' });
    } catch (err) {
      console.error(err);
      toast(t('media.error'));
    }
    if (draft !== source) return; // okno zamknięte w trakcie
  }
  if (!source.picking) refresh();
});
on('media.open', (el) => {
  draft.media = { frag: el.dataset.frag, id: el.dataset.id };
  draft.picking = 'media';
  refresh();
});
on('media.caption', (el) => { mediaItem().caption = el.value; });
on('media.remove', () => {
  const list = draft.data.chunkData[draft.media.frag];
  const index = list.findIndex((x) => x.id === draft.media.id);
  const [removed] = list.splice(index, 1);
  const source = draft;
  draft.picking = false;
  refresh();
  toast(t('common.deleted'), { onUndo: () => { if (draft === source) { list.splice(index, 0, removed); refresh(); } } });
});
async function openCanvas(item) {
  const image = item ? await getMedia(item.media) : null;
  draft.picking = 'draw';
  refresh();
  startDrawing(image);
}
on('media.draw', (el) => { draft.media = { frag: el.dataset.frag, id: null }; openCanvas(null); });
on('media.edit', () => openCanvas(mediaItem()));
on('draw.cancel', () => { if (!drawingChanged()) closeCanvas();
        else ask(t('confirm.discard')).then((ok) => { if (ok) closeCanvas(); }); });
on('draw.save', async () => {
  const source = draft;
  if (!source.media.id && !drawingChanged()) return closeCanvas(); // pusta kartka
  try {
    const id = uid();
    await putMedia(id, drawingData());
    if (draft !== source) return;
    // Nowy obraz dostaje nowy identyfikator, więc "Anuluj" wpisu zostawia stary rysunek.
    if (source.media.id) mediaItem().media = id;
    else source.data.chunkData[source.media.frag].push({ id: uid(), media: id, caption: '' });
    closeCanvas();
  } catch (err) {
    console.error(err);
    toast(t('media.error'));
  }
});

// ---------- Zapas i Cykl ----------

function changeForecast(frag, change) {
  draft.data.chunkData[frag] = change(draft.data.chunkData[frag]);
  refresh();
}
on('forecast.use', (el) => changeForecast(el.dataset.frag, useStock));
on('forecast.refill', (el) => {
  if (!(Number(draft.data.chunkData[el.dataset.frag].pack) > 0)) return toast(t('stock.needPack'));
  changeForecast(el.dataset.frag, refillStock);
});
on('forecast.done', (el) => changeForecast(el.dataset.frag, completeCycle));
on('forecast.auto', (el) => changeForecast(el.dataset.frag, (data) => setAuto(data, el.checked)));
on('forecast.set', (el) => {
  const { frag, key } = el.dataset;
  const data = draft.data.chunkData[frag];
  // Nowe zużycie dzienne nie może przeliczyć minionych dni.
  if (key === 'perDay' && data.auto && data.qty !== '') {
    data.qty = String(stockNow(data));
    data.since = todayISO();
    const qtyInput = document.getElementById(`fc_${frag}_qty`);
    if (qtyInput) qtyInput.value = data.qty;
  }
  data[key] = el.value;
  if (key === 'qty') data.since = todayISO();
  if (key === 'kmNow') data.kmDate = todayISO();
  // Odświeżamy tylko opis stanu, żeby nie zabrać kursora z pola.
  const box = document.querySelector(`[data-status="${CSS.escape(frag)}"]`);
  const { kind } = getFragment(frag);
  if (!box) return;
  box.textContent = statusText(kind, data);
  box.className = `status-box ${forecast(kind, data)?.level || ''}`;
});

on('fragment.pick', () => { draft.picking = 'fragment'; refresh(); });
on('fragment.attach', (el) => { attachFragment(el.dataset.id); refresh(); });
on('fragment.unplug', (el) => {
  draft.data.fragments = draft.data.fragments.filter((x) => x !== el.dataset.id);
  delete draft.data.chunkData[el.dataset.id];
  refresh();
});
on('fragment.create', () => {
  const source = draft;
  openFragmentBuilder(null, {
    onDone: (savedId) => {
      draft = source;
      if (savedId) attachFragment(savedId);
      show();
    }
  });
});

on('rem.title', (el) => { draft.data.title = el.value; });
// Zmiana terminu przesuwa powiadomienie razem z nim (zachowuje "ile wcześniej").
const previousDue = new WeakMap();
function moveDue(rem, next) {
  const before = rem.dueAt || previousDue.get(rem);
  rem.dueAt = next;
  delete rem.anchorDay;
  if (!next) { if (before) previousDue.set(rem, before); return; }
  previousDue.delete(rem);
  if (!before || !rem.remindAt) return;
  rem.remindAt = shiftMinutes(rem.remindAt, minutesBetween(before, next));
  delete rem.remindAnchorDay;
}

on('rem.set', (el) => {
  const rem = currentReminder();
  const key = el.dataset.key;
  if (key === 'dueAt') {
    moveDue(rem, el.value);
    // Nie przerysowujemy okna, żeby nie przerwać wpisywania daty.
    const signal = document.getElementById('remSignal');
    if (signal) { signal.value = rem.remindAt || ''; signal.max = rem.dueAt; }
  } else rem[key] = el.type === 'checkbox' ? el.checked : el.value;
  const warning = document.querySelector('[data-signal-late]');
  if (warning) warning.hidden = !signalIsLate(rem);
  if (signalIsLate(rem) === false && (key === 'dueAt' || key === 'remindAt')) markLead(rem);
  if (key === 'dueAt' || key === 'repeat') delete rem.anchorDay;
  if (key === 'remindAt' || key === 'repeat') delete rem.remindAnchorDay;
  const ics = document.querySelector('[data-action="rem.ics"]');
  if (ics) ics.disabled = !canExportIcs(rem);
});
on('rem.priority', (el) => { currentReminder().priority = el.dataset.value; refresh(); });
// Po ręcznej zmianie dat odświeżamy tylko stan przycisków "ile wcześniej".
function markLead(rem) {
  for (const button of document.querySelectorAll('[data-action="rem.lead"]')) {
    const at = rem.dueAt ? shiftMinutes(rem.dueAt, -Number(button.dataset.minutes)) : '';
    button.disabled = !at || at < nowISO();
    button.classList.toggle('active', !!at && rem.remindAt === at);
  }
}
on('rem.quickDue', (el) => {
  moveDue(currentReminder(), `${addDays(todayISO(), Number(el.dataset.days))}T18:00`);
  refresh();
});
on('rem.lead', (el) => {
  const rem = currentReminder();
  rem.remindAt = shiftMinutes(rem.dueAt, -Number(el.dataset.minutes));
  delete rem.remindAnchorDay;
  refresh();
});
on('rem.ics', () => {
  const title = draft.kind === 'reminder' ? draft.data.title : recordTitle(draft.data);
  downloadIcs(title || t('common.reminder'), currentReminder());
});

// Dodawanie z pola tekstowego: czyści pole i zostawia w nim kursor.
function addFromInput(inputId, add) {
  const input = document.getElementById(inputId);
  const text = input?.value.trim();
  if (!text) return;
  add(text);
  input.value = '';
  refresh();
  document.getElementById(inputId)?.focus();
}
on('sub.add', () => addFromInput('newSub', (text) => currentReminder().subtasks.push({ text, done: false })));
on('sub.toggle', (el) => { currentReminder().subtasks[el.dataset.index].done = el.checked; refresh(); });
on('sub.remove', (el) => { currentReminder().subtasks.splice(el.dataset.index, 1); refresh(); });
on('note.add', () => addFromInput('newNote', (text) => currentReminder().quickNotes.push({ text, createdAt: todayISO() })));
on('note.remove', (el) => { currentReminder().quickNotes.splice(el.dataset.index, 1); refresh(); });

on('links.pick', () => { draft.picking = 'links'; refresh(); });
on('links.back', () => { draft.picking = false; refresh(); });
on('links.attach', (el) => { draft.data.links.push(el.dataset.id); draft.picking = false; refresh(); });
on('links.remove', (el) => { draft.data.links = draft.data.links.filter((l) => l !== el.dataset.id); refresh(); });

// Checklista w zapisanym wpisie zapisuje się od razu (wygodne w sklepie).
function changeChecklist(change) {
  draft.data.chunkData.checklist = change(draft.data.chunkData.checklist);
  // Świeżo dołączona, jeszcze niezapisana checklista czeka na "Zapisz".
  const record = draft.id && getRecord(draft.id);
  const saved = record && activeFragmentIds(record).includes('checklist') ? record : null;
  if (saved) {
    saved.chunkData.checklist = clone(draft.data.chunkData.checklist);
    const snapshot = JSON.parse(draft.snapshot);
    snapshot.chunkData.checklist = saved.chunkData.checklist;
    draft.snapshot = JSON.stringify(snapshot);
    commit();
  }
  refresh();
}
on('cl.add', () => {
  const [text, qty, price] = ['clText', 'clQty', 'clPrice'].map((id) => document.getElementById(id));
  if (!text.value.trim()) return;
  const item = { id: uid(), text: text.value.trim(), qty: qty.value, price: price.value, done: false };
  text.value = qty.value = price.value = '';
  changeChecklist((list) => [...list, item]);
  document.getElementById('clText')?.focus();
});
on('cl.toggle', (el) => changeChecklist((list) => list.map((i) => (i.id === el.dataset.id ? { ...i, done: !i.done } : i))));
// Usuwa pozycje i pokazuje "Cofnij" (działa też po zamknięciu okna zapisanego wpisu).
function removeFromChecklist(match) {
  const removed = draft.data.chunkData.checklist.map((item, index) => ({ item, index })).filter((x) => match(x.item));
  if (!removed.length) return;
  const source = draft;
  const putBack = (list) => {
    const next = [...list];
    removed.forEach(({ item, index }) => { if (!next.some((i) => i.id === item.id)) next.splice(index, 0, clone(item)); });
    return next;
  };
  changeChecklist((list) => list.filter((i) => !match(i)));
  toast(t('common.deleted'), {
    onUndo: () => {
      if (draft === source || (source.id && draft?.id === source.id)) return changeChecklist(putBack);
      const saved = source.id && getRecord(source.id);
      if (!saved) return;
      saved.chunkData.checklist = putBack(saved.chunkData.checklist);
      commit();
    }
  });
}
on('cl.remove', (el) => removeFromChecklist((i) => i.id === el.dataset.id));
on('cl.reset', () => changeChecklist((list) => list.map((i) => ({ ...i, done: false }))));
on('cl.clear', () => removeFromChecklist((i) => i.done));

// Zapisuje formularz (bez zamykania). Zwraca identyfikator albo null, gdy czegoś brakuje.
function saveDraft() {
  const list = draft.kind === 'reminder' ? state.reminders : state.records;
  const fail = (key) => { toast(t(key)); return null; };
  if (draft.kind === 'reminder' && !draft.data.title.trim()) return fail('rem.needTitle');
  const rem = currentReminder();
  if (rem && signalIsLate(rem)) return fail('rem.signalLate');
  if (draft.kind === 'record') applyFormulas(getSchema(draft.schemaId), draft.data.values);
  // Zmiana definicji fragmentu mogła dodać formuły — przeliczamy przed zapisem.
  if (draft.kind === 'record') {
    for (const fragment of state.fragments) {
      const data = draft.data.chunkData[fragment.id];
      if (data && fragment.fields.length) (fragment.kind === 'table' ? data.map((r) => r.values) : [data]).forEach((v) => applyFormulas(fragment, v));
    }
  }
  const index = list.findIndex((x) => x.id === draft.id);
  if (index >= 0) list[index] = draft.data;
  else {
    draft.id = uid();
    draft.data.id = draft.id;
    list.unshift(draft.data);
    // Utworzone z karty — od razu wkładamy do środka.
    const card = draft.adopt && getRecord(draft.adopt);
    if (card) {
      (card.chunkData.contents ||= []).push(draft.id);
      if (card.standard || card.part) draft.data.part = true;
    }
  }
  draft.snapshot = JSON.stringify(draft.data);
  return draft.id;
}

on('editor.save', () => {
  if (!saveDraft()) return;
  closeModal();
  commit();
});

// ---------- Zawartość karty ----------
// Przed wejściem głębiej zapisujemy kartę, żeby nic nie przepadło.

function leaveCard(open) {
  const cardId = saveDraft();
  if (!cardId) return;
  const trail = [...(draft.trail || []), cardId];
  commit();
  open(trail);
}
on('contents.open', (el) => leaveCard((trail) => openItem(el.dataset.id, { trail })));
on('contents.new', () => { draft.picking = 'new'; refresh(); });
on('contents.create', (el) => leaveCard((trail) => {
  const options = { trail, adopt: trail.at(-1) };
  if (el.dataset.id) openRecord(el.dataset.id, null, options);
  else openReminder(null, options);
}));
on('contents.pick', () => { draft.picking = 'contents'; refresh(); });
on('contents.attach', (el) => { draft.data.chunkData.contents.push(el.dataset.id); draft.picking = false; refresh(); });
on('contents.remove', (el) => {
  draft.data.chunkData.contents = draft.data.chunkData.contents.filter((x) => x !== el.dataset.id);
  refresh();
});

// ---------- Projekt standardowy i PDF ----------

on('standard.open', () => {
  if (!saveDraft()) return;
  commit();
  const ready = draft.data.standard;
  draft.std = {
    name: ready ? recordTitle(draft.data) : '',
    picked: ready ? parts(draft.data).map((p) => p.key) : defaultPick(draft.data)
  };
  draft.picking = 'standard';
  refresh();
});
on('standard.name', (el) => { draft.std.name = el.value; });
on('standard.part', (el) => {
  const { key } = el.dataset;
  draft.std.picked = el.checked ? [...draft.std.picked, key] : draft.std.picked.filter((x) => x !== key);
});
function standardTree() {
  const name = draft.std.name.trim();
  if (!name) { toast(t('std.needName')); return null; }
  return buildStandard(draft.id, name, draft.std.picked);
}
on('standard.pdf', () => {
  const tree = standardTree();
  if (tree) printTree(tree).catch((err) => { console.error(err); toast(t('std.error')); });
});
on('standard.save', () => {
  const tree = standardTree();
  if (!tree) return;
  addTree(tree);
  commit();
  draft.picking = false;
  refresh();
  toast(t('std.saved'));
});
on('standard.use', async (el) => {
  if (!(await canLeave())) return;
  const id = addTree(buildFromStandard(el.dataset.id));
  commit();
  closeModal();
  openItem(id);
  toast(t('std.created'));
});

on('editor.delete', () => {
  const restore = removeItem(draft.id);
  closeModal();
  commit();
  toast(t('common.deleted'), { onUndo: () => { restore(); commit(); } });
});

on('editor.spawnReminder', async () => {
  if (!(await canLeave())) return;
  const record = getRecord(draft.id);
  openReminder(null, { title: `${label(getSchema(record.schemaId))}: ${recordTitle(record)}`, linkId: record.id });
});
