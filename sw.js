// Service worker: the academy works offline once visited.
// Same-origin GETs go to the network first (so new lessons show up at once) and
// fall back to the cache when offline or after a slow network; every answer
// from the network refreshes the cache. Settings > Offline asks the page to fetch
// every course file, which fills the cache through this same path.
// Other origins (sign-in, cloud sync) are left alone.

const CACHE = 'gibernoot-v6';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/main.js', 'manifest.webmanifest', 'icon.svg',
  'vendor/katex/katex.min.css', 'vendor/katex/katex.min.js', 'vendor/js-yaml.min.js', 'vendor/marked.min.js',
  'vendor/fonts/jersey-10-latin-400-normal.woff2', 'courses/catalog.yaml'];
const SLOW = 8000; // ms before a cached copy is served instead of waiting

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(/\/img\/[^/]+\.(webp|png|jpe?g|svg)$/.test(url.pathname) ? cacheFirst(e, req) : networkFirst(req, req.mode === 'navigate'));
});

// Pictures: the cached copy at once, a fresh one fetched for next time.
async function cacheFirst(e, req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const net = fetch(req).then(res => {
    if (res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  });
  if (!hit) return net;
  e.waitUntil(net.catch(() => {}));
  return hit;
}

async function networkFirst(req, page) {
  const cache = await caches.open(CACHE);
  const key = page ? 'index.html' : req.url.split('#')[0];
  // One dropped request would stop the whole app (every script is a module it
  // imports at start), so a network error is retried once before giving up.
  const net = fetch(req).catch(() => new Promise(ok => setTimeout(ok, 300)).then(() => fetch(req))).then(res => {
    if (res.ok && res.type === 'basic') cache.put(key, res.clone());
    return res;
  });
  const cached = () => cache.match(key, { ignoreSearch: true });
  try {
    return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), SLOW))]);
  } catch {
    const hit = await cached();
    if (hit) { net.catch(() => {}); return hit; }
    return net; // nothing cached: wait for the network (or its error)
  }
}
