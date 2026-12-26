/* Kaushal Vastralaya - advanced service worker */
const VERSION = 'v15';
const CACHE = 'kv-store-' + VERSION;       // app files
const IMAGES = 'kv-img-' + VERSION;        // product photos
const VENDOR = 'kv-vendor-' + VERSION;     // Firebase SDK, fonts
const MAX_IMAGES = 60;
const TIMEOUT = 4000;                      // slow net par cache dikhao

const SHELL = [
  './', './index.html', './admin.html', './shop.css', './admin.css', './orders.css',
  './shop.js', './orders.js', './admin.js', './admin-tools.js', './features.js',
  './app-info.js', './firebase-config.js', './developer.jpg', './logo.svg', './manifest.json'
];

const OFFLINE_HTML = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<body style="font-family:sans-serif;text-align:center;padding:60px 20px"><h2>Internet nahi hai</h2>' +
  '<p>Connection check karke dobara try karein.</p><button onclick="location.reload()">Retry</button>';

// Ek file missing ho to bhi install fail na ho
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

// Sirf shopping app ke purane cache hatao, kisi aur app ke nahi
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keep = [CACHE, IMAGES, VENDOR];
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => /^kv-(store|img|vendor)-/.test(k) && !keep.includes(k)).map(k => caches.delete(k)));
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

async function save(name, req, res) {
  if (!res || !(res.ok || res.type === 'opaque')) return;
  try {
    const c = await caches.open(name);
    await c.put(req, res);
    if (name === IMAGES) {
      const keys = await c.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map(k => c.delete(k)));
    }
  } catch (_) { /* storage full */ }
}

// Pehle internet (naya code), fail ya slow ho to cache
function networkFirst(e, fallback) {
  const req = e.request;
  const network = (async () => {
    const res = (await e.preloadResponse) || await fetch(req);
    if (res.ok) e.waitUntil(save(CACHE, req, res.clone()));
    return res;
  })();
  e.waitUntil(network.catch(() => {}));
  const cached = async () => (await caches.match(req, { ignoreSearch: req.mode === 'navigate' })) || (fallback && fallback());
  return new Promise((resolve, reject) => {
    const timer = setTimeout(async () => { const c = await cached(); if (c) resolve(c); }, TIMEOUT);
    network.then(r => { clearTimeout(timer); resolve(r); })
      .catch(async err => { clearTimeout(timer); const c = await cached(); c ? resolve(c) : reject(err); });
  });
}

// Pehle cache (tez), peeche se update
function cacheFirst(e, name) {
  return caches.match(e.request).then(hit => {
    const network = fetch(e.request).then(res => { e.waitUntil(save(name, e.request, res.clone())); return res; });
    if (hit) { e.waitUntil(network.catch(() => {})); return hit; }
    return network;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(e, async () => (await caches.match('./index.html')) ||
      new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
    return;
  }
  // Firebase SDK aur fonts
  if ((url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) ||
      url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(e, VENDOR));
    return;
  }
  // Product photos (UPI QR kabhi cache nahi)
  if (req.destination === 'image' && url.hostname !== 'api.qrserver.com') {
    e.respondWith(cacheFirst(e, IMAGES));
    return;
  }
  // App ki apni JS/CSS files. Database aur login requests chhodi jaati hain.
  if (url.origin === self.location.origin) e.respondWith(networkFirst(e));
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'CLEAR_CACHE') e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^kv-(store|img|vendor)-/.test(n)).map(n => caches.delete(n)))));
});

// Push tabhi chalega jab server se bheja jaye
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Kaushal Vastralaya', {
    body: d.body || '', icon: './logo.svg', badge: './logo.svg', tag: d.tag, data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url === target) || list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(target);
  }));
});
