// Startowe fragmenty. Użytkownik może je zmieniać, usuwać i tworzyć własne.
//   kind 'section' - grupa pól
//   kind 'table'   - podtabela: wiersze z własnymi kolumnami i formułami
//   kind 'photo'   - zdjęcia z aparatu lub galerii
//   kind 'drawing' - rysunki

const field = (id, type, key, extra = {}) => ({ id, type, nameKey: `tpl.${key}`, ...extra });

export const mediaFragments = () => [
  { id: 'fr_photos', kind: 'photo', nameKey: 'tpl.photos', icon: 'photo_camera', fields: [] },
  { id: 'fr_drawing', kind: 'drawing', nameKey: 'tpl.drawing', icon: 'brush', fields: [] }
];

export const forecastFragments = () => [
  { id: 'fr_stock', kind: 'stock', nameKey: 'tpl.supply', icon: 'inventory_2', fields: [] },
  { id: 'fr_cycle', kind: 'cycle', nameKey: 'tpl.cycle', icon: 'repeat', fields: [] }
];

// Historia kontaktów do kart (CRM).
export const historyFragments = () => [{
  id: 'fr_history', kind: 'table', nameKey: 'tpl.history', icon: 'schedule', checkable: false,
  fields: [
    field('h_date', 'date', 'date', { today: true }),
    field('h_type', 'select', 'contactType', { options: ['call', 'meeting', 'message', 'note'].map((id) => ({ id, nameKey: `tpl.${id}` })) }),
    field('h_text', 'text', 'whatHappened')
  ]
}];

export function defaultFragments() {
  return [
    ...forecastFragments(),
    ...mediaFragments(),
    ...historyFragments(),
    {
      id: 'fr_contact', kind: 'section', nameKey: 'tpl.contact', icon: 'group',
      fields: [field('c_name', 'text', 'person'), field('c_phone', 'text', 'phone'), field('c_email', 'text', 'email')]
    },
    {
      id: 'fr_payment', kind: 'section', nameKey: 'tpl.payment', icon: 'credit_card',
      fields: [field('p_amount', 'money', 'amount'), field('p_due', 'date', 'payUntil'), field('p_paid', 'checkbox', 'paid')]
    },
    {
      id: 'fr_parts', kind: 'table', nameKey: 'tpl.parts', icon: 'directions_car', checkable: false,
      fields: [
        field('t_part', 'text', 'part'), field('t_qty', 'number', 'qty'), field('t_price', 'money', 'price'),
        field('t_sum', 'formula', 'sum', { formula: '{t_qty} * {t_price}', money: true }),
        field('t_warranty', 'date', 'warranty')
      ]
    }
  ];
}
