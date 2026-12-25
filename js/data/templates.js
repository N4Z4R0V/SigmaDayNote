// Startowe szablony baz. Nazwy to klucze tłumaczeń (nameKey),
// więc zmieniają się razem z językiem. Nowy szablon = nowy wpis tutaj.

const field = (id, type, key, extra = {}) => ({ id, type, nameKey: `tpl.${key}`, ...extra });
const opt = (id, key) => ({ id, nameKey: `tpl.${key}` });
const named = (id, name) => ({ id, name });

// Karta strategiczna (CRM): klient, projekt albo cel ze wszystkim w środku.
export const cardSchema = () => ({
  id: 'card', nameKey: 'tpl.card', icon: 'group', color: '#ec4899',
  chunks: { contents: true, calendar: true, links: true },
  fragments: ['fr_history'],
  fields: [
    field('title', 'text', 'cardName'),
    field('card_kind', 'select', 'cardKind', { options: [opt('client', 'client'), opt('project', 'project'), opt('goal', 'goal')] }),
    field('card_status', 'select', 'cardStatus', { options: [opt('new', 'stNew'), opt('active', 'stActive'), opt('waiting', 'stWaiting'), opt('won', 'stWon'), opt('closed', 'stClosed')] }),
    field('card_phone', 'text', 'phone'),
    field('card_email', 'text', 'email'),
    field('card_value', 'money', 'cardValue'),
    field('card_note', 'textarea', 'cardNote')
  ]
});

export function defaultSchemas() {
  return [
    {
      id: 'shopping', nameKey: 'tpl.shopping', icon: 'shopping_cart', color: '#8b5cf6',
      chunks: { checklist: true, reminders: false, calendar: true, links: true },
      fields: [
        field('title', 'text', 'listName'),
        field('store', 'select', 'store', {
          options: [named('lidl', 'Lidl'), named('biedronka', 'Biedronka'), opt('pharmacy', 'pharmacy'), opt('diy', 'diy'), opt('trip', 'trip'), opt('other', 'other')]
        }),
        field('date', 'date', 'date')
      ]
    },
    {
      id: 'fuel', nameKey: 'tpl.fuel', icon: 'local_gas_station', color: '#f97316',
      chunks: { checklist: false, reminders: false, calendar: true, links: true },
      summary: { fieldId: 'f_total', kind: 'expense' },
      fields: [
        field('f_car', 'text', 'car'),
        field('f_date', 'date', 'date'),
        field('f_odo', 'number', 'odometer'),
        field('f_liters', 'number', 'liters'),
        field('f_price', 'money', 'pricePerLiter'),
        field('f_total', 'formula', 'fuelCost', { formula: '{f_liters} * {f_price}', money: true })
      ]
    },
    {
      id: 'meds', nameKey: 'tpl.meds', icon: 'medication', color: '#10b981',
      chunks: { checklist: false, reminders: true, calendar: true, links: false },
      reminderDefaults: { repeat: 'daily' },
      fields: [
        field('title', 'text', 'medicine'),
        field('dose', 'text', 'dose'),
        field('stock', 'number', 'stock')
      ]
    },
    {
      id: 'work', nameKey: 'tpl.work', icon: 'work', color: '#3b82f6',
      chunks: { checklist: false, reminders: false, calendar: true, links: false },
      summary: { fieldId: 'total_pay', kind: 'income' },
      fields: [
        field('title', 'select', 'dayType', { options: [opt('shift', 'shift'), opt('overtime', 'overtimeDay'), opt('vacation', 'vacation'), opt('sick', 'sick')] }),
        field('date', 'date', 'date'),
        field('hours', 'number', 'hours'),
        field('rate', 'money', 'rate'),
        field('overtime', 'number', 'overtimeHours'),
        field('total_pay', 'formula', 'earnings', { formula: '{hours} * {rate} + {overtime} * {rate} * 1.5', money: true })
      ]
    },
    {
      id: 'notes', nameKey: 'tpl.notes', icon: 'description', color: '#f59e0b',
      chunks: { checklist: false, reminders: false, calendar: false, links: true },
      fields: [
        field('title', 'text', 'noteTitle'),
        field('cat', 'select', 'folder', { options: [opt('car', 'car'), opt('home', 'home'), opt('ideas', 'ideas'), opt('work', 'workFolder'), opt('people', 'people')] }),
        field('body', 'textarea', 'body')
      ]
    },
    cardSchema()
  ];
}
