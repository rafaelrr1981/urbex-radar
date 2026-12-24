// Urbex radar: funciona sin conexión y recibe lo que se manda desde «Compartir» de Android. Sube la versión en cada cambio
const C = 'urbex-radar-v1', COMPARTIDO = 'urbex-radar-compartido';
const FILES = ['./', './index.html', './app.js', './github.js', './medios.js', './base.js', './leaflet/leaflet.js', './leaflet/leaflet.css', './archivo.woff2', './icon.svg', './icon-192.png', './manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('urbex-radar-v') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));

async function recibe(req) {
  const f = await req.formData(), c = await caches.open(COMPARTIDO), id = Date.now().toString(36);
  const arch = f.getAll('archivos').filter(x => x && x.size);
  await Promise.all(arch.map((x, i) => c.put(`./compartido/${id}/${i}`, new Response(x, { headers: { 'content-type': x.type || 'application/octet-stream', 'x-nombre': encodeURIComponent(x.name || '') } }))));
  // La ficha se guarda al final: si algo falla antes, no queda un envío a medias
  await c.put(`./compartido/${id}/datos`, Response.json({ titulo: f.get('titulo') || '', texto: f.get('texto') || '', url: f.get('url') || '', n: arch.length }));
  return Response.redirect('./index.html?compartido=' + id, 303);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/compartir')) {
    e.respondWith(recibe(e.request).catch(() => Response.redirect('./index.html?compartido=error', 303)));
    return;
  }
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(u.pathname.endsWith('/index.html') ? './index.html' : e.request, k)).catch(() => {}); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
