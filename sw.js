/* Service Worker — Turnos EP (v9.14.11) */
const CACHE_NAME = 'turnos-ep-cache-v9-14-12';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './manifest.webmanifest?v=9.14.11',
  './css/app.css',
  './js/state.js?v=9.14.11',
  './js/shifts-engine.js?v=9.14.11',
  './js/auth-notifications.js?v=9.14.11',
  './js/drive-sync.js?v=9.14.11',
  './js/pdf-exports.js?v=9.14.11',
  './js/calendar-views.js?v=9.14.11',
  './js/modals-forms.js?v=9.14.11',
  './js/mini-calendars.js?v=9.14.11',
  './js/turnos-reader.js?v=9.14.11',
  './js/hours-engine.js?v=9.14.11',
  './js/hours-readonly.js?v=9.14.11',
  './js/escalador-pc.js?v=9.14.11',
  './LogoEPCR.png',
  './LogoEPCR.png?v=9.14.11',
  './LogoEPCR-192.png',
  './LogoEPCR-192.png?v=9.14.11',
  './LogoTurnosEP.png',
  './LogoTurnosEP.png?v=9.14.11'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca interceptar pedidos para Google Apps Script / APIs externas
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-first para HTML e scripts locais, com fallback para cache offline
  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
