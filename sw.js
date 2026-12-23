/* Service Worker — Turnos EP (v3.5.9) */
const CACHE_NAME = 'turnos-ep-cache-v3-6-6';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './manifest.webmanifest?v=3.5.8',
  './css/app.css',
  './js/core-utils.js?v=1.0.0',
  './js/state.js?v=3.5.9',
  './js/shifts-engine.js?v=3.5.8',
  './js/auth-notifications.js?v=3.5.8',
  './js/permissions.js?v=3.5.9',
  './js/patch-permissions.js?v=3.5.9',
  './js/drive-sync.js?v=3.5.8',
  './js/pdf-exports.js?v=3.5.8',
  './js/calendar-views.js?v=3.5.8',
  './js/modals-forms.js?v=3.5.8',
  './js/mini-calendars.js?v=3.5.8',
  './js/turnos-reader.js?v=3.5.8',
  './js/hours-engine.js?v=3.5.8',
  './js/hours-readonly.js?v=3.5.8',
  './js/escalador-pc.js?v=3.5.8',
  './LogoEPCR.png',
  './LogoEPCR.png?v=3.5.8',
  './LogoEPCR-192.png',
  './LogoEPCR-192.png?v=3.5.8',
  './LogoTurnosEP.png',
  './LogoTurnosEP.png?v=3.5.8'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    ).then(() => self.skipWaiting())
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
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => null);
        }
        return networkRes;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return (await caches.match('./index.html', { ignoreSearch: true })) || Response.error();
        }
        return Response.error();
      })
  );
});
