# SigmaDayNote — instrukcja

**Aplikacja:** https://n4z4r0v.github.io/SigmaDayNote/

## Telefon (Android)

1. Otwórz adres aplikacji w Chrome.
2. Menu ⋮ → **Dodaj do ekranu głównego** / **Zainstaluj aplikację**.
3. Język: ⚙️ → **Language** → Polski.

## Komputer (praca nad kodem)

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

Otwórz http://localhost:8080 (testy: http://localhost:8080/tests.html). Zatrzymanie: `Ctrl+C`.

## Publikacja zmian

```powershell
git add -A
git commit -m "Opis zmiany"
git push
```

Po minucie lub dwóch nowa wersja jest na GitHub Pages.

## Dane

Lupa w nagłówku przeszukuje wszystkie wpisy. Po usunięciu pojawia się na kilka sekund przycisk „Cofnij”. Po 30 dniach bez kopii aplikacja o niej przypomni.

Dane są tylko w Twojej przeglądarce. Telefon i komputer mają osobne dane — przenosisz je przez ⚙️ → eksport / import kopii.

## Jak rozbudowywać

Zobacz [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
