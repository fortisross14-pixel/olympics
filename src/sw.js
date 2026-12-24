// Keeps the whole game on the device so it opens without internet. Saves are not touched here: they live in IndexedDB.
// The build fills in the version and the file list. Other games share this address, so only our own caches are ever removed.
const MINE = 'world-of-sport-files-', NOW = MINE + '__VERSION__', FILES = __FILES__, HOME = new URL('./', self.location).href;
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(NOW).then((c) => c.addAll(FILES.map((f) => new Request(new URL(f, HOME), { cache: 'no-cache' }))))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith(MINE) && k !== NOW).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const kept = async (url) => (await caches.open(NOW)).match(url);
/** The page itself: the newest from the internet when it answers in time, else the copy on the device. */
async function page(req) {
  const net = fetch(req.url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('bad answer'); return r; });
  try { return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]); } catch { return (await kept(HOME)) ?? net; }
}
self.addEventListener('fetch', (e) => {
  const q = e.request, u = q.url.split(/[?#]/)[0]; if (q.method !== 'GET' || !u.startsWith(HOME)) return;
  if (q.mode === 'navigate') { if (u === HOME || u === HOME + 'index.html') e.respondWith(page(q)); return; }
  e.respondWith(kept(u).then((r) => r ?? fetch(q)));
});
