// Offline copy of the app. Built by tools/release.rb: don't edit the published sw.js by hand.
// Each release has its own folder (r22), so a phone can never mix files from two versions.
const CACHE = 'the-s-method-r22';
const CORE = ["./","index.html","r22/styles.css","manifest.webmanifest","r22/app.js","r22/barcode.js","r22/builder.js","r22/chart.js","r22/clean.js","r22/files.js","r22/food.js","r22/foodbank.js","r22/foodcommon.js","r22/foodicons.js","r22/motion.js","r22/nutrition.js","r22/store.js"];
const EXTRA = ["privacy.html","terms.html","library/exercises.json","library/foods.json","programs/return-to-training-4-day.json","programs/index.json","icons/logo-512.png","icons/apple-touch-icon.png","icons/logo-64.png","icons/icon-192.png","icons/logo-180.png","icons/logo-192.png","icons/icon-maskable-512.png","icons/icon-512.png"];
const fresh = u => new Request(u, { cache: 'reload' });

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(CORE.map(fresh)); // all or nothing: the old version stays in charge if one fails
  await self.skipWaiting();
  await Promise.allSettled(EXTRA.map(u => c.add(fresh(u))));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const saved = async (req, opt) => (await caches.open(CACHE)).match(req, opt);

// A page: ask the network, but open the saved copy if it fails or takes too long.
async function page(req) {
  const keep = async () => (await saved(req, { ignoreSearch: true })) || saved('index.html');
  const net = fetch(req).then(r => { if (r.status >= 500) throw new Error(); return r; });
  net.catch(() => {});
  const slow = new Promise(r => setTimeout(r, 3500)).then(keep);
  try { return (await Promise.race([net, slow])) || await net; } catch { return (await keep()) || Response.error(); }
}
// Files of this release never change: use the saved one.
async function own(req) {
  const hit = await saved(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) (await caches.open(CACHE)).put(req, r.clone());
  return r;
}
// Programs, food list, icons: newest first, saved copy when offline. Never a page in place of a file.
async function data(req) {
  try {
    const r = await fetch(req);
    if (r.ok) (await caches.open(CACHE)).put(req, r.clone());
    return r;
  } catch (err) { const hit = await saved(req, { ignoreSearch: true }); if (hit) return hit; throw err; }
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(page(e.request));
  e.respondWith(u.pathname.includes('/r22/') ? own(e.request) : data(e.request));
});
