// Startowe fragmenty. Użytkownik może je zmieniać, usuwać i tworzyć własne.
//   kind 'section' - grupa pól
//   kind 'table'   - podtabela: wiersze z własnymi kolumnami i formułami

const field = (id, type, key, extra = {}) => ({ id, type, nameKey: `tpl.${key}`, ...extra });

export function defaultFragments() {
  return [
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
