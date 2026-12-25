// Przykładowe dane (przycisk w Ustawieniach). Tworzone w aktualnym języku.

import { t } from '../core/i18n.js';
import { todayISO, addDays } from '../core/dates.js';

export function addSampleData(state) {
  if (state.records.some((r) => r.id.startsWith('sample_'))) return false;
  const today = todayISO();
  const has = (id) => state.schemas.some((s) => s.id === id);
  const record = (id, schemaId, values, extra = {}) => {
    if (has(schemaId)) state.records.push({ id, schemaId, values, links: [], chunkData: {}, ...extra });
  };

  record('sample_note', 'notes', { title: t('sample.noteTitle'), cat: 'car', body: t('sample.noteBody') });
  record('sample_shop', 'shopping', { title: t('sample.shopTitle'), store: 'lidl', date: today }, {
    chunkData: {
      checklist: [
        { id: 'sample_c1', text: t('sample.milk'), qty: '2', price: '4.2', done: true },
        { id: 'sample_c2', text: t('sample.bread'), qty: '1', price: '5.5', done: false },
        { id: 'sample_c3', text: t('sample.apples'), qty: '2', price: '4.5', done: false }
      ]
    }
  });
  record('sample_fuel', 'fuel', { f_car: t('sample.car'), f_date: today, f_odo: '180000', f_liters: '30', f_price: '6', f_total: 180 }, { links: ['sample_note'] });
  record('sample_work', 'work', { title: 'shift', date: today, hours: '8', rate: '35', overtime: '2', total_pay: 385 });
  record('sample_med', 'meds', { title: t('sample.medName'), dose: t('sample.medDose'), stock: '24' }, {
    chunkData: {
      reminders: { done: false, priority: 'P2', dueAt: `${today}T21:00`, remindAt: `${today}T09:00`, repeat: 'daily', subtasks: [], quickNotes: [] }
    }
  });

  state.reminders.push({
    id: 'sample_rem', title: t('sample.reminder'), done: false, priority: 'P1',
    dueAt: `${addDays(today, 14)}T18:00`, remindAt: `${addDays(today, 1)}T09:00`, repeat: 'yearly',
    subtasks: [{ text: t('sample.subtask'), done: false }], quickNotes: [],
    links: state.records.some((r) => r.id === 'sample_note') ? ['sample_note'] : []
  });
  return true;
}
