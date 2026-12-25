// "Chunki" — moduły zachowań włączane osobno dla każdej bazy.
// Nowy chunk: chunks.register({ id, icon, init?, panel?, badges? }) + klucze
// 'chunk.<id>.name' i 'chunk.<id>.desc'. Kreator baz pokaże go automatycznie.
//
// init(schema, prefillDate) - początkowe dane chunka w record.chunkData[id]
// panel(draft)              - HTML sekcji w formularzu wpisu
// badges(record, schema)    - plakietki na karcie wpisu

import { createRegistry } from '../core/registry.js';
import { html } from '../core/dom.js';
import { todayISO } from '../core/dates.js';
import { checklistPanel } from './checklist.js';
import { reminderPanel } from './reminders.js';
import { linksPanel } from './links.js';
import { checklistStats } from '../model.js';
import { formatMoney } from '../fields/index.js';
import { icon } from '../ui/icons.js';

export const chunks = createRegistry();

chunks.register({
  id: 'checklist',
  icon: 'check_box',
  init: () => [],
  panel: (draft) => checklistPanel(draft),
  badges: (record) => {
    const s = checklistStats(record.chunkData.checklist);
    return html`<span class="mini-badge chk">${icon('check_box')} ${s.done}/${s.total}</span>
      ${s.hasPrices ? html`<span class="mini-badge formula">${icon('shopping_cart')} ${formatMoney(s.doneCost)} / ${formatMoney(s.totalCost)}</span>` : ''}`;
  }
});

chunks.register({
  id: 'reminders',
  icon: 'notifications',
  init: (schema, prefillDate) => ({
    done: false, priority: 'P3', dueAt: `${prefillDate || todayISO()}T12:00`, remindAt: '', repeat: 'none',
    subtasks: [], quickNotes: [], ...schema.reminderDefaults
  }),
  panel: (draft) => reminderPanel(draft.data.chunkData.reminders)
});

// Chunk kalendarza nie ma własnego panelu: datedItems() w model.js
// pokazuje daty takich baz w Kalendarzu i Wydarzeniach.
chunks.register({ id: 'calendar', icon: 'calendar_month' });

chunks.register({
  id: 'links',
  icon: 'link',
  panel: (draft) => linksPanel(draft.data.links),
  badges: (record) => (record.links.length ? html`<span class="mini-badge link">${icon('link')} ${record.links.length}</span>` : '')
});
