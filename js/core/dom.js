// Bezpieczne budowanie HTML.
// Każda wartość wstawiona w html`...` jest automatycznie "uciekana" (escape),
// więc tekst wpisany przez użytkownika nigdy nie zostanie wykonany jako kod.

class SafeHtml {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

function render(value) {
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  if (value === null || value === undefined || value === false) return '';
  return escapeHtml(value);
}

// Tylko dla stałych z kodu (np. ikony SVG) — nigdy dla tekstu od użytkownika.
export const raw = (value) => new SafeHtml(value);

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += render(v) + strings[i + 1]; });
  return new SafeHtml(out);
}

export const $ = (selector, root = document) => root.querySelector(selector);
