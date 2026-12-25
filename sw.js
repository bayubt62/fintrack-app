const CACHE_NAME = 'fintrack-shell-v3.6';
const SHELL_ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/core.js',
  './js/auth.js',
  './js/transactions.js',
  './js/portfolio.js',
  './js/history.js',
  './js/pdf.js',
  './pages/dashboard.html',
  './pages/calendar.html',
  './pages/portfolio.html',
  './pages/history.html',
  './fintrack-logo.svg',
  './fintrack-display-logo.svg',
  './Logo_Fintrack.png',
  './Display_Logo.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with cache fallback for same-origin static assets
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
