// "Chunki" — moduły zachowań włączane osobno dla każdej bazy.
// Nowy chunk: chunks.register({ id, icon, init?, panel?, badges? }) + klucze
// 'chunk.<id>.name' i 'chunk.<id>.desc'. Kreator baz pokaże go automatycznie.
//
// init(schema, prefillDate) - początkowe dane chunka w record.chunkData[id]
// panel(draft, config)      - HTML sekcji w formularzu wpisu
// options                   - części, które można ukryć w ustawieniach bazy
// badges(record, schema)    - plakietki na karcie wpisu

import { createRegistry } from '../core/registry.js';
import { html } from '../core/dom.js';
import { todayISO } from '../core/dates.js';
import { checklistPanel } from './checklist.js';
import { reminderPanel } from './reminders.js';
import { linksPanel } from './links.js';
import { contentsPanel } from './contents.js';
import { checklistStats } from '../model.js';
import { formatMoney } from '../fields/index.js';
import { icon } from '../ui/icons.js';

export const chunks = createRegistry();

chunks.register({
  id: 'checklist',
  icon: 'check_box',
  options: ['qty', 'price'],
  init: () => [],
  panel: (draft, config) => checklistPanel(draft, config),
  badges: (record) => {
    const s = checklistStats(record.chunkData.checklist);
    return html`<span class="mini-badge chk">${icon('check_box')} ${s.done}/${s.total}</span>
      ${s.hasPrices ? html`<span class="mini-badge formula">${icon('shopping_cart')} ${formatMoney(s.doneCost)} / ${formatMoney(s.totalCost)}</span>` : ''}`;
  }
});

chunks.register({
  id: 'reminders',
  icon: 'notifications',
  options: ['priority', 'repeat', 'signal', 'subtasks', 'notes'],
  init: (schema, prefillDate) => ({
    done: false, priority: 'P3', dueAt: `${prefillDate || todayISO()}T12:00`, remindAt: '', repeat: 'none',
    subtasks: [], quickNotes: [], ...schema.reminderDefaults
  }),
  panel: (draft, config) => reminderPanel(draft.data.chunkData.reminders, config)
});

// Chunk kalendarza nie ma własnego panelu: datedItems() w model.js
// pokazuje daty takich baz w Kalendarzu i Wydarzeniach.
chunks.register({ id: 'calendar', icon: 'calendar_month' });

chunks.register({
  id: 'contents',
  icon: 'folder_copy',
  init: () => [],
  panel: (draft) => contentsPanel(draft.data.chunkData.contents),
  badges: (record) => (record.chunkData.contents?.length
    ? html`<span class="mini-badge link">${icon('folder_copy')} ${record.chunkData.contents.length}</span>` : '')
});

chunks.register({
  id: 'links',
  icon: 'link',
  panel: (draft) => linksPanel(draft.data.links),
  badges: (record) => (record.links.length ? html`<span class="mini-badge link">${icon('link')} ${record.links.length}</span>` : '')
});
