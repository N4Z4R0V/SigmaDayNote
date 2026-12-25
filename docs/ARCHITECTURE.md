# Architecture and extension points

Flow: a user action (`data-action`) → handler registered with `on()` → change `state` → `commit()` saves and redraws.

All HTML is built with the `html` template tag, which escapes every value. Keep it that way.

## Data model

```json
{
  "version": 5,
  "fragments": [{ "id": "fr_parts", "kind": "table", "fields": [] }],
  "settings": { "lang": "en", "currency": "PLN", "wide": false },
  "schemas": [{ "id": "fuel", "nameKey": "tpl.fuel", "chunks": { "calendar": true }, "fields": [] }],
  "records": [{ "id": "id_1", "schemaId": "fuel", "values": {}, "links": [], "chunkData": {} }],
  "reminders": [{ "id": "id_2", "title": "", "dueAt": "2027-01-01T12:00", "remindAt": "", "repeat": "none" }],
  "fired": {}
}
```

Template names use `nameKey` (translated); names typed by the user use `name`. Formulas refer to fields by ID.

## Fragments

A database is a type of note. A fragment is a block plugged into it:

- built-in behaviour (`js/chunks/index.js`): checklist, reminders, calendar, links;
- user-defined (`state.fragments`): a **section** (group of fields), a **sub-table** (rows with columns and formulas), **photos**, **drawings**, a **supply** (run-out forecast) or a **cycle** (next date by time or mileage; calculations in `js/core/forecast.js`).

Images are kept in a separate IndexedDB (`js/services/media.js`); entries hold only their ids, backups include them in `media`, unused ones are removed at start.

`schema.chunks` and `schema.fragments` apply to every entry of a database, `record.fragments` to one entry only. `activeFragmentIds()` in `js/model.js` joins them. Fragment data lives in `record.chunkData[fragmentId]`.
`schema.chunkConfig[chunkId][part] = false` hides a part of a built-in fragment.

The system Back button is handled in `js/ui/back.js`; a view or modal with inner levels reports them through `depth()` and `back()` / `onBack()`.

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

- More fragment kinds (audio, files, map).
- Automations (`if pills left <= 3, create a reminder`).
- Telegram or server notifications; Capacitor wrapper for an `.apk`.
