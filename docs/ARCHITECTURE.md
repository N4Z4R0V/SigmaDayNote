# Architecture and extension points

Flow: a user action (`data-action`) → handler registered with `on()` → change `state` → `commit()` saves and redraws.

All HTML is built with the `html` template tag, which escapes every value. Keep it that way.

## Data model

```json
{
  "version": 2,
  "settings": { "lang": "en", "currency": "PLN", "wide": false },
  "schemas": [{ "id": "fuel", "nameKey": "tpl.fuel", "chunks": { "calendar": true }, "fields": [] }],
  "records": [{ "id": "id_1", "schemaId": "fuel", "values": {}, "links": [], "chunkData": {} }],
  "reminders": [{ "id": "id_2", "title": "", "dueAt": "2027-01-01T12:00", "remindAt": "", "repeat": "none" }],
  "fired": {}
}
```

Template names use `nameKey` (translated); names typed by the user use `name`. Formulas refer to fields by ID.

## Add things

| What | Where |
|---|---|
| Language | new file in `js/locales/`, add it to `LOCALES` in `js/core/i18n.js` |
| Field type | `fieldTypes.register()` in `js/fields/index.js`, key `field.<id>` |
| Chunk | `chunks.register()` in `js/chunks/index.js`, keys `chunk.<id>.name` / `.desc` |
| Screen | view object in `js/views/`, register it in `js/main.js` |
| Notification channel | add a function to `CHANNELS` in `js/services/notifications.js` |
| Icon | add a Material Design path to `PATHS` in `js/ui/icons.js`, use `icon('name')` |
| Style / colour | `css/app.css` (Tailwind: colours in `@theme`, classes built with `@apply`) |
| Change of data shape | raise `DATA_VERSION` and add a step in `js/core/migrations.js` |

After adding a file, list it in `FILES` in `sw.js`. After a change, open `tests.html`.

## Styles

`js/vendor/tailwind.js` is the Tailwind browser build (4.3.5), bundled so the app works offline. `js/ui/styles.js` loads `css/app.css` into it at start. Do not name your own classes like Tailwind utilities (`block`, `capitalize`…), the utility would win.

## Ideas for later

- Per-database chunk settings (e.g. hide priority for medicines).
- User-defined chunks: reusable field sections and sub-tables.
- Automations (`if pills left <= 3, create a reminder`).
- Telegram or server notifications; Capacitor wrapper for an `.apk`.
