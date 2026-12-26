// Testy uruchamiane w przeglądarce: otwórz tests.html.
// Nie dotykają Twoich danych.

import { evaluate, toDisplay, fromDisplay } from './core/formula.js';
import { shiftDate, diffDays, addDays, shiftMinutes, minutesBetween } from './core/dates.js';
import { html } from './core/dom.js';
import { LOCALES, setLang, t } from './core/i18n.js';
import { normalize } from './core/migrations.js';
import { defaultSchemas } from './data/templates.js';
import { buildIcs } from './services/ics.js';
import { csvCell } from './services/backup.js';
import { applyFormulas, checklistStats, toggleDone, removeItem, removeSchema, searchItems, fold, activeFragmentIds, fieldNumber, allReminders, datedItems, removeFragment } from './model.js';
import { defaultFragments } from './data/fragments.js';
import { usedMedia, restoreDefaults } from './model.js';
import { matchesFilter, emptyFilter } from './core/filter.js';
import { isImageData } from './services/media.js';
import { emptyData, forecast, stockNow, useStock, refillStock, completeCycle } from './core/forecast.js';
import { replaceStateForTests, state } from './core/store.js';
import { hasIcon } from './ui/icons.js';
import { chunks } from './chunks/index.js';
import { buildStandard, buildFromStandard, addTree, defaultPick } from './services/standard.js';

const results = [];
const test = (name, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  results.push({ ok, line: `${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` — got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`}` });
};
const values = { a: '2', b: '3' };
const look = (id) => values[id];

test('formula: precedence', evaluate('{a} + {b} * 4', look), 14);
test('formula: brackets and unary minus', evaluate('-({a} + {b}) * 2', look), -10);
test('formula: division by zero is 0', evaluate('{a} / 0', look), 0);
test('formula: code is rejected', evaluate('alert(1)', look), null);
test('formula: unknown field', evaluate('{zzz} + 1', look), null);
test('formula: unfinished', evaluate('{a} +', look), null);
const fields = [{ id: 'f1', name: 'Price' }];
test('formula: names round trip', fromDisplay(toDisplay('{f1} * 2', fields, (f) => f.name), fields, (f) => f.name), '{f1} * 2');

const schema = { fields: [{ id: 'x', type: 'number' }, { id: 'y', type: 'formula', formula: '{z} + 1' }, { id: 'z', type: 'formula', formula: '{x} * 2' }] };
const v = { x: '5' };
applyFormulas(schema, v);
test('formula: may use a later formula', [v.y, v.z], [11, 10]);
const loop = { fields: [{ id: 'p', type: 'formula', formula: '{q}' }, { id: 'q', type: 'formula', formula: '{p}' }] };
const lv = {};
applyFormulas(loop, lv);
test('formula: cycle gives no value', [lv.p, lv.q], [null, null]);

test('dates: end of month', shiftDate('2027-01-31T10:00', 'monthly'), '2027-02-28T10:00');
test('dates: anchor day returns', shiftDate('2027-02-28', 'monthly', 31), '2027-03-31');
test('dates: leap day yearly', shiftDate('2028-02-29', 'yearly'), '2029-02-28');
test('dates: diff across DST', diffDays('2027-03-29', '2027-03-27'), 2);
test('dates: add days across year', addDays('2026-12-31', 1), '2027-01-01');

const rem = { done: false, repeat: 'weekly', dueAt: '2027-01-01T08:00', remindAt: '', subtasks: [{ done: true }] };
toggleDone(rem);
test('repeat: moves and stays open', [rem.dueAt, rem.done, rem.subtasks[0].done], ['2027-01-08T08:00', false, false]);

test('checklist totals', checklistStats([{ price: '2', qty: '3', done: true }, { price: '1', qty: '', done: false }]), { total: 2, done: 1, hasPrices: true, totalCost: 7, doneCost: 6 });
test('html is escaped', String(html`<b title="${'"x'}">${'<img>'}</b>`), '<b title="&quot;x">&lt;img&gt;</b>');
test('csv: formula injection', csvCell('=1+1'), '"\'=1+1"');
test('csv: negative number kept', csvCell('-5'), '"-5"');
test('ics: repeat and alarm', /RRULE:FREQ=DAILY[\s\S]*TRIGGER:-PT60M/.test(buildIcs('A, b', { dueAt: '2027-01-02T10:00', remindAt: '2027-01-02T09:00', repeat: 'daily' })), true);

let rejected = false;
try { normalize({ hello: 1 }); } catch { rejected = true; }
test('import: rejects other files', rejected, true);

const enKeys = Object.keys(LOCALES.en.strings).sort();
for (const [code, locale] of Object.entries(LOCALES)) {
  test(`i18n: ${code} has the same keys as en`, Object.keys(locale.strings).sort(), enKeys);
}
const tplKeys = [...defaultSchemas(), ...defaultFragments()].flatMap((s) => [s, ...s.fields, ...s.fields.flatMap((f) => f.options || [])]).map((x) => x.nameKey).filter(Boolean);
test('i18n: template keys exist', tplKeys.filter((k) => !LOCALES.en.strings[k]), []);
setLang('pl');
test('i18n: Polish plurals', [t('db.count', { count: 1 }), t('db.count', { count: 3 }), t('db.count', { count: 5 })], ['1 wpis', '3 wpisy', '5 wpisów']);
setLang('uk');
test('i18n: Ukrainian plurals', [t('db.count', { count: 21 }), t('db.count', { count: 22 })], ['21 запис', '22 записи']);

setLang('en');
const old = normalize({ version: 1, schemas: [{ id: 's', icon: '⛽', fields: [] }, { id: 'u', icon: '?', fields: [] }], records: [], reminders: [] });
test('migration: emoji icons become Material names', [old.schemas[0].icon, old.schemas[1].icon], ['local_gas_station', 'inventory_2']);
test('migration: old data gets starter fragments', [old.version, old.fragments.length, old.schemas[0].fragments], [6, 8, []]);
test('icons: templates and chunks exist', [...defaultSchemas(), ...chunks.all()].map((x) => x.icon).filter((n) => !hasIcon(n)), []);

// Stan tylko w pamięci — nic nie jest zapisywane.
replaceStateForTests({
  version: 3, schemas: defaultSchemas(), reminders: [{ id: 'm', title: 'Żółw — karma', links: ['r2'] }],
  records: [
    { id: 'r1', schemaId: 'notes', values: { title: 'Alpha' } },
    { id: 'r2', schemaId: 'shopping', values: { title: 'Weekend' }, chunkData: { checklist: [{ text: 'Rye bread' }] } },
    { id: 'r3', schemaId: 'notes', values: { title: 'Omega' }, links: ['r2'] }
  ]
});
const ids = (q) => searchItems(q).map((x) => x.id);
test('search: checklist text and database name', [ids('bread'), ids('shopping rye'), ids('rye omega')], [['r2'], ['r2'], []]);
test('search: ignores case and Polish accents', [ids('zolw KARMA'), fold('Ї й')], [['m'], 'ї й']);
const snap = () => [state.records.map((r) => r.id), state.reminders.map((r) => r.links), state.records.at(-1).links, state.schemas.length];
const before = snap();
const undoItem = removeItem('r2');
test('delete: removes item and links to it', snap(), [['r1', 'r3'], [[]], [], 6]);
undoItem();
test('undo: item returns to its place with links', snap(), before);
const undoDb = removeSchema('notes');
undoDb();
test('undo: database returns with entries', snap(), before);

// Fragmenty: sekcja i podtabela w bazie, przypomnienie dołączone do jednego wpisu.
replaceStateForTests({
  version: 5, schemas: [{ id: 'svc', name: 'Service', chunks: {}, fragments: ['fr_parts'], fields: [{ id: 'title', type: 'text', isTitle: true }] }],
  fragments: defaultFragments(), reminders: [],
  records: [{
    id: 'a', schemaId: 'svc', values: { title: 'Toyota' }, fragments: ['reminders', 'fr_payment'],
    chunkData: {
      reminders: { done: false, dueAt: '2027-01-05T10:00' },
      fr_parts: [{ id: '1', values: { t_part: 'Oil filter', t_sum: 40 } }, { id: '2', values: { t_part: 'Plug', t_sum: 15 } }],
      fr_payment: { p_amount: '99', p_due: '2027-02-01' }
    }
  }]
});
const car = state.records[0];
test('fragments: database and entry fragments together', activeFragmentIds(car), ['fr_parts', 'reminders', 'fr_payment']);
test('fragments: sub-table column is summed', [fieldNumber(car, 't_sum'), fieldNumber(car, 'p_amount')], [55, 99]);
test('fragments: plugged reminder reaches the lists', [allReminders().length, datedItems()[0]?.date], [1, '2027-01-05']);
test('search: text inside a sub-table', searchItems('oil').map((x) => x.id), ['a']);
const undoFragment = removeFragment('fr_parts');
test('fragments: delete removes data everywhere', [state.fragments.length, state.schemas[0].fragments, car.chunkData.fr_parts], [7, [], undefined]);
undoFragment();
test('fragments: undo brings it back', [state.fragments.length, state.schemas[0].fragments, state.records[0].chunkData.fr_parts.length], [8, ['fr_parts'], 2]);

// Zdjęcia i rysunki
const v3 = normalize({ version: 3, schemas: [], records: [], reminders: [], fragments: [{ id: 'mine', kind: 'table', fields: [] }] });
test('migration: photo and drawing fragments are added', v3.fragments.map((f) => f.id), ['mine', 'fr_photos', 'fr_drawing', 'fr_stock', 'fr_cycle', 'fr_history']);
car.chunkData.fr_photos = [{ id: 'p', media: 'm1', caption: 'Broken mirror' }];
test('media: used images are collected', [...usedMedia([car])], ['m1']);
test('search: photo caption', searchItems('mirror').map((x) => x.id), ['a']);
test('media: only image data is accepted', [isImageData('data:image/png;base64,AAAA'), isImageData('data:text/html;base64,AAAA'), isImageData('javascript:alert(1)')], [true, false, false]);

// Zapas i cykl (stała "dzisiejsza" data, żeby wynik nie zależał od dnia)
const day = '2027-03-10';
const pills = { ...emptyData('stock', day), qty: '20', perDay: '2', dose: '2', pack: '30' };
test('stock: days left and run-out date', [forecast('stock', pills, day).daysLeft, forecast('stock', pills, day).date, forecast('stock', pills, day).level], [10, '2027-03-20', 'ok']);
test('stock: use and refill', [useStock(pills, day).qty, refillStock(pills, day).qty], ['18', '50']);
test('stock: goes down by itself', stockNow({ ...pills, auto: true, since: '2027-03-03' }, day), 6);
test('stock: does not double count after use', stockNow(useStock({ ...pills, auto: true, since: '2027-03-03' }, day), day), 4);
test('stock: empty form has no status', forecast('stock', emptyData('stock', day), day), null);
const oil = { ...emptyData('cycle', day), every: '12', lastDate: '2027-01-31', everyKm: '10000', lastKm: '100000', kmNow: '103800', kmDate: day };
const oilNow = forecast('cycle', oil, day);
test('cycle: the earlier of time and mileage wins', [oilNow.kmLeft, oilNow.date, oilNow.level], [6200, '2027-05-11', 'ok']);
test('cycle: month end is kept', forecast('cycle', { ...emptyData('cycle', day), every: '1', lastDate: '2027-01-31' }, day).date, '2027-02-28');
test('cycle: overdue by mileage', forecast('cycle', { ...oil, kmNow: '111000' }, day).level, 'over');
const doneOil = completeCycle(oil, day);
test('cycle: done moves the next term and keeps history', [doneOil.lastDate, doneOil.lastKm, doneOil.history.length], [day, '103800', 1]);

test('dates: day before keeps the hour across DST', shiftMinutes('2027-03-29T18:00', -1440), '2027-03-28T18:00');
test('dates: hour before crosses midnight', shiftMinutes('2027-01-01T00:30', -60), '2026-12-31T23:30');
test('dates: distance between deadlines', minutesBetween('2027-01-01T18:00', '2027-01-04T18:00'), 4320);

// Filtry
const facts = { source: 'notes', date: '2027-03-12', priority: 'P1', done: false, links: true, photo: false, repeat: false, notify: false, checklist: false };
const pass = (f, x = facts) => matchesFilter({ ...emptyFilter(), ...f }, x, day);
test('filter: empty passes everything', pass({}), true);
test('filter: period', [pass({ period: 'today' }), pass({ period: 'next3' }), pass({ period: 'overdue' }), pass({ period: 'nodate' })], [false, true, false, false]);
test('filter: own date range', [pass({ period: 'custom', from: '2027-03-12', to: '2027-03-12' }), pass({ period: 'custom', from: '2027-03-13' })], [true, false]);
test('filter: overdue skips done', pass({ period: 'overdue' }, { ...facts, date: '2027-03-01', done: true }), false);
test('filter: groups combine', [pass({ sources: ['notes'], prios: ['P1'], flags: ['links'] }), pass({ sources: ['fuel'] }), pass({ flags: ['links', 'photo'] }), pass({ status: 'done' })], [true, false, false, false]);

// Przywracanie domyślnych
replaceStateForTests({ version: 6, settings: {}, records: [{ id: 'x', schemaId: 'notes', values: { title: 'keep' } }], reminders: [],
  schemas: [{ id: 'notes', name: 'Changed', fields: [], fragments: ['mine'] }, { id: 'own', name: 'Own', fields: [] }],
  fragments: [{ id: 'mine', kind: 'section', name: 'Mine', fields: [] }] });
const undoDefaults = restoreDefaults();
const notes = state.schemas.find((s) => s.id === 'notes');
test('defaults: built-in is reset, own stays, deleted come back', [notes.name, notes.fragments, state.schemas.length, state.fragments.some((f) => f.id === 'mine'), state.records.length],
  [undefined, ['mine'], defaultSchemas().length + 1, true, 1]);
undoDefaults();
test('defaults: undo', [state.schemas.length, state.schemas[0].name], [2, 'Changed']);

// Karty strategiczne
const upgraded = normalize({ version: 5, schemas: [{ id: 'own', fields: [] }], fragments: [], records: [], reminders: [] });
test('migration: card database and history are added', [upgraded.schemas.map((s) => s.id), upgraded.fragments.map((f) => f.id)], [['own', 'card'], ['fr_history']]);
replaceStateForTests({
  version: 6, schemas: defaultSchemas(), fragments: defaultFragments(), reminders: [{ id: 'm1', title: 'Call', links: [] }],
  records: [{ id: 'c1', schemaId: 'card', values: { title: 'ACME' }, chunkData: { contents: ['m1'] } }]
});
const undoInside = removeItem('m1');
test('card: deleted item leaves the card', state.records[0].chunkData.contents, []);
undoInside();
test('card: undo puts it back inside', state.records[0].chunkData.contents, ['m1']);

// Projekty standardowe
replaceStateForTests({
  version: 6, schemas: defaultSchemas(), fragments: defaultFragments(), reminders: [{ id: 'step', title: 'Weld frame', links: [], dueAt: '2027-01-02T10:00', done: true }],
  records: [{ id: 'job', schemaId: 'card', values: { title: 'Jan Kowalski', card_phone: '600', card_note: 'Frame 3x4' },
    chunkData: { contents: ['step'], fr_history: [{ id: 'h', values: {} }], fr_parts: [{ id: 'p', done: true, values: { t_part: 'Pipe' } }] }, fragments: ['fr_parts'] }]
});
const tree = buildStandard('job', 'Canopy 3x4', defaultPick(state.records[0]));
test('standard: client data is left out', [tree.root.values.title, tree.root.values.card_phone, tree.root.values.card_note, Object.keys(tree.root.chunkData).sort()],
  ['Canopy 3x4', undefined, 'Frame 3x4', ['contents', 'fr_parts']]);
test('standard: inner steps are copied clean', [tree.reminders[0].title, tree.reminders[0].dueAt, tree.reminders[0].done, tree.root.chunkData.contents[0] === tree.reminders[0].id],
  ['Weld frame', '', false, true]);
test('standard: original is untouched', [state.records[0].values.card_phone, state.reminders[0].done, state.records[0].chunkData.fr_parts[0].done], ['600', true, true]);
addTree(tree);
test('standard: template steps are not tasks', allReminders().map((r) => r.id), ['step']);
const next = buildFromStandard(tree.root.id);
test('standard: new client copy is a normal entry', [next.root.standard, next.reminders[0].part, next.root.values.card_note], [undefined, undefined, 'Frame 3x4']);
removeItem(tree.root.id);
test('standard: deleting removes its own parts only', [state.records.map((r) => r.id), state.reminders.map((r) => r.id)], [['job'], ['step']]);

const failed = results.filter((r) => !r.ok).length;
document.getElementById('out').textContent = `${results.length - failed} passed, ${failed} failed\n\n${results.map((r) => r.line).join('\n')}`;
document.title = failed ? 'FAIL' : 'PASS';
