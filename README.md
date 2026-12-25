# SigmaDayNote

A personal 4-in-1 organizer: **reminders**, **notes**, **custom databases with formulas** and a **calendar with countdowns**.
Plain HTML and JavaScript, styled with Tailwind CSS (bundled browser build, compiled on the fly). No build step. Installable PWA that works offline.
Icons: Material Design (Apache 2.0). Tailwind CSS: MIT.

**App:** https://n4z4r0v.github.io/SigmaDayNote/

Languages: English (main), Polski, Українська. [Instrukcja po polsku](README.pl.md).

## Privacy

Data stays in your browser (IndexedDB). Nothing is sent to a server. Clearing site data removes it, so export a JSON backup from Settings.

## Run locally

The app uses JavaScript modules, so it must be served over HTTP (opening `index.html` as a file does not work).

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

Then open http://localhost:8080. Tests: http://localhost:8080/tests.html.

## Project layout

| Path | Contents |
|---|---|
| `js/core/` | storage, data versions, i18n, dates, safe formula parser, events |
| `js/fields/` | field types of the database builder |
| `js/chunks/` | behaviour modules: checklist, reminders, calendar, links, card contents (CRM cards) |
| `js/views/` | screens |
| `js/ui/` | app shell, editor, database builder, modal |
| `js/services/` | notifications, backup/CSV, `.ics` export |
| `js/data/` | starter database templates and sample data |
| `js/vendor/` | Tailwind CSS browser build |
| `css/app.css` | all styles, written for Tailwind |
| `js/locales/` | translations |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how to extend it.

## Limits

Notifications fire only while the app is open. For a reliable alarm, export the reminder as `.ics` to your phone calendar.

## Sync

Entries, filters and backups work offline. Google Drive sync needs a one-time OAuth client ID: see [docs/GOOGLE-DRIVE.md](docs/GOOGLE-DRIVE.md) (Polish). Custom databases and fragments live under Settings, "Databases and fragments".
