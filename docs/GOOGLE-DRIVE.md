# Synchronizacja z Dyskiem Google — jednorazowa konfiguracja

Google wymaga, żeby każda aplikacja miała własny identyfikator klienta. Jest darmowy i nie jest tajny.
Robi się to raz, na komputerze, około 10 minut.

1. Wejdź na https://console.cloud.google.com/ i zaloguj się swoim kontem Google.
2. U góry wybierz listę projektów → **Nowy projekt** → nazwa np. `SigmaDayNote` → **Utwórz**.
3. Menu → **Interfejsy API i usługi** → **Biblioteka** → wyszukaj **Google Drive API** → **Włącz**.
4. Menu → **Google Auth Platform** (ekran zgody OAuth) → **Rozpocznij**:
   nazwa aplikacji `SigmaDayNote`, Twój e-mail, odbiorcy **Zewnętrzni**.
5. **Odbiorcy** → **Użytkownicy testowi** → dodaj swój adres Gmail.
6. **Klienci** → **Utwórz klienta** → typ **Aplikacja internetowa**.
   W polu **Autoryzowane źródła JavaScript** dodaj: `https://n4z4r0v.github.io`
   (do pracy lokalnej także `http://localhost:8080`). Przekierowań nie trzeba.
7. Skopiuj **Identyfikator klienta** (kończy się na `.apps.googleusercontent.com`).

Wklej go w aplikacji: **Ustawienia → Dysk Google**. Żeby nie wpisywać go na każdym telefonie,
można go wstawić na stałe do pliku `js/config.js`.

## Jak używać

- **Wyślij na Dysk** — zapisuje dane i zdjęcia. Potem, dopóki trwa połączenie (około godziny), zmiany wysyłają się same.
- **Nowy telefon:** otwórz aplikację → Ustawienia → Dysk Google → **Przywróć z Dysku**.
- Po zamknięciu aplikacji lub po godzinie trzeba znów dotknąć **Wyślij na Dysk**.

Kopia leży w ukrytym folderze aplikacji: nie widać jej na liście plików Dysku, a aplikacja
nie widzi Twoich innych plików. Można ją usunąć w ustawieniach Dysku → **Zarządzaj aplikacjami**.

## Bez konfiguracji

Ustawienia → **Kopia zapasowa → Wyślij kopię** otwiera okno udostępniania telefonu — wybierz „Dysk”.
Na nowym telefonie użyj **Importuj kopię** i wskaż ten plik z Dysku.
