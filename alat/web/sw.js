// Menyimpan berkas aplikasi saja: halaman, kode, huruf, gambar, model, dan bentuk sirkuit.
// Data (folder data/) dan apa pun dari relay tidak pernah disimpan, jadi angka lama tidak mungkin tampil sebagai live.
const SIMPANAN = 'deltametric-%VERSI%';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('deltametric-') && x !== SIMPANAN).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/data/')) return;
  const simpan = (r) => { if (r.ok) { const s = r.clone(); e.waitUntil(caches.open(SIMPANAN).then((c) => c.put(e.request, s))); } return r; };
  if (/^\/(assets|mobil|merek|sirkuit)\//.test(u.pathname)) e.respondWith(caches.match(e.request).then((a) => a ?? fetch(e.request).then(simpan)));
  else if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(simpan, () => caches.match(e.request).then((a) => a ?? caches.match('/')).then((a) => a ?? Response.error())));
});
