// ENGLISH APP service worker: uygulama kabuğu ve veriler önbellekte, ders sayfaları açıldıkça önbelleğe alınır.
const V = 'english-app-v13';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'data/vocab.json', 'data/lessons.json', 'data/quiz.json', 'data/docs.json', 'data/shadow.json', 'data/examples.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'english-app-pages').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/\/(pages|docs|lib|audio)\//.test(url.pathname)) {
    // ders sayfaları: önce önbellek, yoksa indir ve sakla
    e.respondWith(caches.open('english-app-pages').then(async c => { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }));
    return;
  }
  if (url.origin === location.origin) {
    // uygulama dosyaları: önce ağ (güncel kalsın), internet yoksa önbellek
    e.respondWith(fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' })).then(r => { if (r.ok) caches.open(V).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  // fontlar
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { caches.open(V).then(c => c.put(e.request, res.clone())); return res; })));
});
