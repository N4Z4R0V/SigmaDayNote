// Jeden punkt obsługi zdarzeń zamiast onclick="..." w HTML.
// Element z data-action="nazwa" wywołuje funkcję zarejestrowaną przez on('nazwa', fn).
// Parametry przekazujemy w data-*, np. data-id="abc" -> el.dataset.id.

const handlers = new Map();

export function on(name, fn) {
  if (handlers.has(name)) throw new Error(`Duplicate action: ${name}`);
  handlers.set(name, fn);
}

function dispatch(attr, event) {
  const el = event.target.closest?.(`[data-${attr}]`);
  if (!el) return false;
  const fn = handlers.get(el.getAttribute(`data-${attr}`));
  if (!fn) return false;
  fn(el, event);
  return true;
}

export function startActions(root = document) {
  root.addEventListener('click', (e) => dispatch('action', e));
  root.addEventListener('input', (e) => dispatch('input', e));
  root.addEventListener('change', (e) => dispatch('change', e));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.target.matches('[data-enter]')) {
      e.preventDefault();
      dispatch('enter', e);
    }
  });
}
