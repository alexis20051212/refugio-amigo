// ============ Service worker de Refugio Amigo ============
// - Guarda en caché solo archivos públicos (estilos, scripts, íconos y la página sin conexión).
// - NUNCA guarda respuestas de /api ni fotos: son datos personales.
const VERSION = "refugio-v1";
const ARCHIVOS = [
  "/offline",
  "/manifest.webmanifest",
  "/static/css/styles.css",
  "/static/js/tema.js",
  "/static/js/comun.js",
  "/static/js/audio.js",
  "/static/js/offline.js",
  "/static/icons/icono-192.png",
  "/static/icons/icono-512.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/foto/")) return;

  // Páginas: siempre de internet; si no hay conexión, la página sin conexión
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("/offline")));
    return;
  }

  // Archivos estáticos: responde rápido desde la caché y actualiza en segundo plano
  if (url.pathname.startsWith("/static/")) {
    e.respondWith(
      caches.open(VERSION).then(async cache => {
        const guardado = await cache.match(req);
        const red = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => guardado);
        return guardado || red;
      })
    );
  }
});

// Al tocar la notificación del recordatorio, abre la app
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(lista => {
      const abierta = lista.find(c => new URL(c.url).origin === location.origin);
      return abierta ? abierta.focus() : self.clients.openWindow("/");
    })
  );
});
