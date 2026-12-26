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

## Karty strategiczne (CRM)

„+” → „Karty strategiczne”: klient, projekt lub cel w jednym miejscu. Karta ma dane kontaktowe, status, historię kontaktów i „Zawartość karty” — przypomnienia, wpisy i formularze z dowolnej bazy. „Nowy w karcie” tworzy je od razu w środku, „Dodaj istniejący” wkłada to, co już masz. Zawartość można też dołączyć jako fragment do każdego innego wpisu.

## Projekty standardowe i PDF

W zapisanym wpisie kliknij „Projekt standardowy / PDF”, nazwij konstrukcję i zaznacz, co ma wejść (dane klienta są domyślnie odznaczone). „Zrób PDF” otwiera drukowanie — wybierz „Zapisz jako PDF”. „Zapisz jako standard” zachowuje wzór, z którego pod „+” utworzysz kartę dla kolejnego klienta.

## Bazy i fragmenty

Baza to rodzaj notatki (np. Tankowanie). Fragment to klocek, który do niej podłączasz: wbudowany (checklista, przypomnienie, kalendarz, powiązania) albo własny — sekcja pól, podtabela z formułami, zdjęcia, rysunki, „Zapas” (kiedy się skończy) lub „Cykl” (następny termin co X czasu lub km). Własne bazy i fragmenty tworzysz w Ustawienia → „Bazy i fragmenty” (tam też przywrócisz domyślne). Wszystkie notatki są w zakładce „Wpisy”, a zakładki mają wspólny pasek filtrów. Kopię można trzymać na Dysku Google — zobacz [docs/GOOGLE-DRIVE.md](docs/GOOGLE-DRIVE.md). W każdym wpisie możesz też dodać fragment tylko do niego.

Lupa w nagłówku przeszukuje wszystkie wpisy. Po usunięciu pojawia się na kilka sekund przycisk „Cofnij”. Po 30 dniach bez kopii aplikacja o niej przypomni.

Dane są tylko w Twojej przeglądarce. Telefon i komputer mają osobne dane — przenosisz je przez ⚙️ → eksport / import kopii.

## Jak rozbudowywać

Zobacz [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
