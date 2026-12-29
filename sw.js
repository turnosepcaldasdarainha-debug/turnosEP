/* Service Worker — Turnos EP (v3.5.32) */
const CACHE_NAME = 'turnos-ep-cache-v3-5-39';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './manifest.webmanifest?v=3.5.32',
  './css/app.css',
  './css/app.css?v=3.5.32',
  './js/state.js?v=3.5.32',
  './js/shifts-engine.js?v=3.5.32',
  './js/auth-notifications.js?v=3.5.32',
  './js/drive-sync.js?v=3.5.32',
  './js/pdf-exports.js?v=3.5.32',
  './js/calendar-views.js?v=3.5.32',
  './js/modals-forms.js?v=3.5.32',
  './js/mini-calendars.js?v=3.5.32',
  './js/turnos-reader.js?v=3.5.32',
  './js/hours-engine.js?v=3.5.32',
  './js/hours-readonly.js?v=3.5.32',
  './js/escalador-pc.js?v=3.5.32',
  './js/escala-diaria-readonly.js?v=3.5.32',
  './LogoEPCR.png',
  './LogoEPCR.png?v=3.5.32',
  './LogoEPCR-192.png',
  './LogoEPCR-192.png?v=3.5.32',
  './LogoTurnosEP.png',
  './LogoTurnosEP.png?v=3.5.32'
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
