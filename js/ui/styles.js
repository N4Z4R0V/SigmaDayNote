// Tailwind w przeglądarce (js/vendor/tailwind.js) kompiluje tylko style wpisane na stronie,
// więc wczytujemy css/app.css i wstawiamy je jako <style type="text/tailwindcss">.
// Aplikacja pokazuje się dopiero, gdy style są gotowe (bez "mignięcia" bez stylów).

export async function loadStyles() {
  const response = await fetch('css/app.css');
  if (!response.ok) throw new Error('Cannot load styles');
  const style = document.createElement('style');
  style.type = 'text/tailwindcss';
  style.textContent = await response.text();
  document.head.append(style);

  const ready = () => getComputedStyle(document.documentElement).getPropertyValue('--app-ready').trim() === '1';
  for (let i = 0; i < 200 && !ready(); i++) await new Promise((r) => setTimeout(r, 20));
  document.body.classList.add('ready');
}
