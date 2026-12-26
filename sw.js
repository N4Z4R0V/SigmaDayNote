// Praca offline. Strategia: najpierw sieć (zawsze świeża wersja),
// a bez internetu — kopia z pamięci podręcznej.
// Dodajesz nowy plik? Dopisz go do FILES.

const CACHE = 'sigmadaynote-v12';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'js/vendor/tailwind.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/main.js', 'js/model.js', 'js/config.js',
  'js/core/actions.js', 'js/core/dates.js', 'js/core/dom.js', 'js/core/filter.js', 'js/core/formula.js', 'js/core/forecast.js', 'js/core/i18n.js',
  'js/core/migrations.js', 'js/core/registry.js', 'js/core/storage.js', 'js/core/store.js',
  'js/data/sample.js', 'js/data/templates.js', 'js/data/fragments.js',
  'js/fields/index.js',
  'js/chunks/index.js', 'js/chunks/checklist.js', 'js/chunks/contents.js', 'js/chunks/custom.js', 'js/chunks/forecast.js', 'js/chunks/media.js', 'js/chunks/links.js', 'js/chunks/reminders.js',
  'js/ui/add-menu.js', 'js/ui/back.js', 'js/ui/field-editor.js', 'js/ui/fragment-builder.js', 'js/ui/drawing.js', 'js/ui/picker.js', 'js/ui/datepicker.js', 'js/ui/filters.js', 'js/ui/app.js', 'js/ui/builder.js', 'js/ui/editor.js', 'js/ui/icons.js', 'js/ui/modal.js', 'js/ui/styles.js', 'js/ui/toast.js',
  'js/views/calendar.js', 'js/views/databases.js', 'js/views/entries.js', 'js/views/events.js', 'js/views/reminders.js', 'js/views/settings.js',
  'js/services/backup.js', 'js/services/download.js', 'js/services/drive.js', 'js/services/ics.js', 'js/services/notifications.js', 'js/services/media.js', 'js/services/reminder-backup.js', 'js/services/standard.js', 'js/services/print.js',
  'js/locales/en.js', 'js/locales/pl.js', 'js/locales/uk.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sigmadaynote-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || Response.error()))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow('./'))));
});
