// ENGLISH APP service worker: uygulama ve veriler telefondaki önbellekten anında açılır (internet olmasa ya da çok zayıf olsa da).
// İnternet varsa dosyalar arka planda yenilenir; yeni sürüm (V değişince) kurulunca sayfa kendini yeniler.
const V = 'english-app-v27';
const PAGES = 'english-app-pages';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png', 'data/vocab.json', 'data/lessons.json', 'data/quiz.json', 'data/docs.json', 'data/shadow.json', 'data/examples.json'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== PAGES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Yanıtın kopyası hemen alınır (sonradan alınırsa gövde tükenmiş olur ve kayıt başarısız olur).
const keep = (name, key, res) => {
  if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(name).then(c => c.put(key, copy)).catch(() => {}); }
  return res;
};
const offlinePage = () => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;padding:24px"><h2>İnternet yok</h2><p>Uygulama bu cihaza henüz kaydedilmemiş. İnternet varken bir kez açman yeterli; sonra internetsiz de açılır.</p></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    // ders sayfaları, dokümanlar, sesler: önce önbellek, yoksa indir ve sakla
    if (/\/(pages|docs|lib|audio)\//.test(url.pathname)) {
      e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => keep(PAGES, req, r))));
      return;
    }
    // uygulama sayfası: her zaman önbellekteki ana sayfa (adres #... ile yönlenir)
    if (req.mode === 'navigate') {
      const home = self.registration.scope;
      e.respondWith((async () => {
        const hit = (await caches.match(home)) || (await caches.match('index.html'));
        const net = fetch(home, { cache: 'no-cache' }).then(r => keep(V, home, r));
        if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
        return net.catch(offlinePage);
      })());
      return;
    }
    // uygulama dosyaları ve veriler: önce önbellek (anında açılır), arka planda internetten yenile
    e.respondWith((async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      const net = fetch(url.href, { cache: 'no-cache' }).then(r => keep(V, url.href, r));
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })());
    return;
  }

  // yazı tipleri: önce önbellek; çeviri gibi diğer internet istekleri olduğu gibi geçer
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => keep(V, req, r))));
  }
});
