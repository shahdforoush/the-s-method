// Offline copy of the app. Built by tools/release.rb: don't edit the published sw.js by hand.
// Each release has its own folder (r32), so a phone can never mix files from two versions.
const CACHE = 'the-s-method-r32';
const CORE = ["./","index.html","r32/styles.css","manifest.webmanifest","r32/app.js","r32/barcode.js","r32/builder.js","r32/chart.js","r32/clean.js","r32/files.js","r32/food.js","r32/foodbank.js","r32/foodcommon.js","r32/foodicons.js","r32/motion.js","r32/nutrition.js","r32/store.js","r32/warmups.js"];
const EXTRA = ["privacy.html","terms.html","programs/essentials-4-day.json","programs/essentials-2-day.json","programs/essentials-3-day.json","programs/essentials.json","programs/foundations.json","programs/foundations-3-day.json","programs/foundations-5-day.json","programs/foundations-4-day.json","programs/return-to-training-4-day.json","programs/index.json","icons/logo-512.png","icons/apple-touch-icon.png","icons/logo-64.png","icons/icon-192.png","icons/logo-180.png","icons/logo-192.png","icons/icon-maskable-512.png","icons/icon-512.png"];
const DATA = 'the-s-method-lists';   // food and exercise lists: named by content, kept across releases
const LISTS = ["library/foods.725e24dd.json","library/foods-common.e96b4bfa.json","library/exercises.6bbb4ea9.json"];
const ROOT = new URL('./', self.location).pathname;
const fresh = u => new Request(u, { cache: 'reload' });

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(CORE.map(fresh)); // all or nothing: the old version stays in charge if one fails
  // The page must belong to this release. GitHub can hand out the previous one for a few minutes.
  for (const u of ['./', 'index.html']) if (!(await (await c.match(u)).text()).includes('r32/app.js')) { await caches.delete(CACHE); throw new Error('page not updated yet'); }
  await self.skipWaiting();
  const d = await caches.open(DATA);
  await Promise.allSettled(LISTS.map(async u => (await d.match(u)) || d.add(u)));
  await Promise.allSettled(EXTRA.map(u => c.add(fresh(u))));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE && k !== DATA) await caches.delete(k);
  const d = await caches.open(DATA), keep = LISTS.map(u => new URL(u, self.location).pathname);
  for (const r of await d.keys()) if (!keep.includes(new URL(r.url).pathname)) await d.delete(r);
  await self.clients.claim();
})()));

const saved = async (req, opt) => (await caches.open(CACHE)).match(req, opt);

// The app opens from the saved copy at once. New releases arrive in the background through this file.
// Other pages (privacy, terms, coach) come from the network, with the saved copy when that fails.
async function page(req) {
  const path = new URL(req.url).pathname;
  if (path === ROOT || path === ROOT + 'index.html') { const hit = await saved('index.html'); if (hit) return hit; }
  try { return await fetch(req); } catch { return (await saved(req, { ignoreSearch: true })) || (await saved('index.html')) || Response.error(); }
}
async function listFile(req) {
  const c = await caches.open(DATA), hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req); if (r.ok) c.put(req, r.clone());
  return r;
}
// Files of this release never change: use the saved one.
async function own(req) {
  const hit = await saved(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) (await caches.open(CACHE)).put(req, r.clone());
  return r;
}
// Programs and icons: newest first, or the saved copy when offline or slow. Never a page in place of a file.
async function data(req) {
  const hit = await saved(req, { ignoreSearch: true });
  const net = fetch(req).then(async r => { if (r.ok) (await caches.open(CACHE)).put(req, r.clone()); return r; });
  if (!hit) return net;
  return Promise.race([net.then(r => (r.ok ? r : hit), () => hit), new Promise(r => setTimeout(r, 1500, hit))]);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(page(e.request));
  if (LISTS.some(l => u.pathname === ROOT + l)) return e.respondWith(listFile(e.request));
  e.respondWith(u.pathname.includes('/r32/') ? own(e.request) : data(e.request));
});
