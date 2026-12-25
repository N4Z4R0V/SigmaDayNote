// Testy uruchamiane w przeglądarce: otwórz tests.html.
// Nie dotykają Twoich danych.

import { evaluate, toDisplay, fromDisplay } from './core/formula.js';
import { shiftDate, diffDays, addDays } from './core/dates.js';
import { html } from './core/dom.js';
import { LOCALES, setLang, t } from './core/i18n.js';
import { normalize } from './core/migrations.js';
import { defaultSchemas } from './data/templates.js';
import { buildIcs } from './services/ics.js';
import { csvCell } from './services/backup.js';
import { applyFormulas, checklistStats, toggleDone } from './model.js';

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
const tplKeys = defaultSchemas().flatMap((s) => [s, ...s.fields, ...s.fields.flatMap((f) => f.options || [])]).map((x) => x.nameKey).filter(Boolean);
test('i18n: template keys exist', tplKeys.filter((k) => !LOCALES.en.strings[k]), []);
setLang('pl');
test('i18n: Polish plurals', [t('db.count', { count: 1 }), t('db.count', { count: 3 }), t('db.count', { count: 5 })], ['1 wpis', '3 wpisy', '5 wpisów']);
setLang('uk');
test('i18n: Ukrainian plurals', [t('db.count', { count: 21 }), t('db.count', { count: 22 })], ['21 запис', '22 записи']);

const failed = results.filter((r) => !r.ok).length;
document.getElementById('out').textContent = `${results.length - failed} passed, ${failed} failed\n\n${results.map((r) => r.line).join('\n')}`;
document.title = failed ? 'FAIL' : 'PASS';
