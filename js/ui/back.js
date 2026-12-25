// Przycisk "wstecz" (Android, przeglądarka) cofa o jeden krok WEWNĄTRZ aplikacji.
// Każdy poziom (inna zakładka, otwarta baza, okno, podstrona okna) ma wpis w historii.
// Dopiero "wstecz" na ekranie głównym zamyka aplikację.

let depthOf = () => 0;
let stepBack = () => {};
let pushed = 0;
let rewinding = false;

export function syncBack() {
  if (rewinding) return;
  const depth = depthOf();
  while (pushed < depth) history.pushState({ level: ++pushed }, '');
  if (pushed > depth) {
    // Zamknięto coś przyciskiem na ekranie — usuwamy zbędne wpisy z historii.
    const extra = pushed - depth;
    pushed = depth;
    rewinding = true;
    history.go(-extra);
  }
}

export function startBack({ depth, back }) {
  depthOf = depth;
  stepBack = back;
  pushed = history.state?.level || 0;
  window.addEventListener('popstate', () => {
    if (rewinding) rewinding = false;
    else {
      pushed = Math.max(0, pushed - 1);
      stepBack();
    }
    syncBack();
  });
  // Po każdej akcji użytkownika historia dogania to, co widać na ekranie.
  for (const type of ['click', 'keydown', 'change']) window.addEventListener(type, syncBack);
  syncBack();
}
