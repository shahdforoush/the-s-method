// Offline cache for the app shell. Bump VERSION when you deploy changes.
const VERSION = 'the-s-method-v19';
const SHELL = [
  './', 'index.html', 'styles.css?v=19', 'manifest.webmanifest?v=19',
  'js/app.js?v=19', 'js/store.js?v=19', 'js/clean.js?v=19', 'js/chart.js?v=19', 'js/motion.js?v=19',
  'js/food.js?v=19', 'js/foodbank.js?v=19', 'js/foodcommon.js?v=19', 'js/foodicons.js?v=19', 'js/nutrition.js?v=19', 'js/barcode.js?v=19',
  'privacy.html', 'terms.html',
  'programs/return-to-training-4-day.json', 'library/exercises.json', 'library/foods.json',
  'icons/logo-64.png', 'icons/logo-180.png', 'icons/logo-192.png', 'icons/logo-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates arrive), falling back to cache when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
