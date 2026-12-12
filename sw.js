/* Service Worker — Turnos EP (v9.9.45) */
const CACHE_NAME = 'turnos-ep-cache-v9-9-45';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './manifest.webmanifest?v=9.9.45',
  './css/app.css',
  './js/state.js?v=9.9.45',
  './js/shifts-engine.js?v=9.9.45',
  './js/auth-notifications.js?v=9.9.45',
  './js/drive-sync.js?v=9.9.45',
  './js/pdf-exports.js?v=9.9.45',
  './js/calendar-views.js?v=9.9.45',
  './js/modals-forms.js?v=9.9.45',
  './js/mini-calendars.js?v=9.9.45',
  './1000101809.png',
  './1000101809.png?v=9.9.45',
  './icon-512.png',
  './icon-512.png?v=9.9.45',
  './TurnosEP_LogoTransparente.png',
  './TurnosEP_Logo2.jpg'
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
