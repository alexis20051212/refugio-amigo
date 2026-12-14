// ============ Service worker de Refugio Amigo (v2: funciona sin internet) ============
// Estrategias:
// - Archivos estáticos (CSS, JS, fuentes, íconos): caché primero y se actualizan en segundo plano.
// - Páginas (inicio, perfil): internet primero; sin conexión se muestra la última copia guardada.
// - Datos (/api): internet primero; sin conexión se responde con la última copia guardada.
// - Lo que se ESCRIBE sin conexión no pasa por aquí: lo guarda sinconexion.js y lo envía después.
// Las copias de páginas y datos se borran al cerrar sesión.
const ESTATICOS = "refugio-estaticos-v6";
const PAGINAS = "refugio-paginas";
const DATOS = "refugio-datos";
const CACHES_VALIDAS = [ESTATICOS, PAGINAS, DATOS];
const PAGINAS_GUARDABLES = ["/", "/perfil", "/admin"];
const ESPERA_MS = 6000;

const ARCHIVOS = [
  "/offline",
  "/manifest.webmanifest",
  "/static/css/styles.css",
  "/static/js/tema.js", "/static/js/comun.js", "/static/js/sinconexion.js", "/static/js/app.js",
  "/static/js/audio.js", "/static/js/juegos.js", "/static/js/juegos-mas.js", "/static/js/cuidado.js", "/static/js/jardin.js", "/static/js/rueda.js", "/static/js/media.js", "/static/js/pwa.js",
  "/static/js/perfil.js", "/static/js/password.js", "/static/js/admin.js", "/static/js/offline.js",
  "/static/vendor/chart.umd.js",
  "/static/fonts/nunito-latin-wght-normal.woff2", "/static/fonts/nunito-latin-ext-wght-normal.woff2",
  "/static/fonts/quicksand-latin-wght-normal.woff2", "/static/fonts/quicksand-latin-ext-wght-normal.woff2",
  "/static/icons/icono-192.png", "/static/icons/icono-512.png", "/static/img/logo-128.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(ESTATICOS).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => !CACHES_VALIDAS.includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Si internet tarda demasiado, se usa la copia guardada
function conTiempo(promesa, ms) {
  return new Promise((ok, mal) => {
    const t = setTimeout(() => mal(new Error("tiempo")), ms);
    promesa.then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); mal(err); });
  });
}

const sinConexionJSON = () => new Response(
  JSON.stringify({ error: "Sin conexión. Se mostrará cuando vuelva internet.", sinConexion: true }),
  { status: 503, headers: { "Content-Type": "application/json" } }
);

async function paginas(req, url) {
  const clave = url.pathname;                       // sin ?parámetros
  try {
    const r = await conTiempo(fetch(req), ESPERA_MS);
    const final = new URL(r.url || req.url);
    if (r.ok && !r.redirected && PAGINAS_GUARDABLES.includes(final.pathname)) {
      (await caches.open(PAGINAS)).put(clave, r.clone());
    }
    if (r.redirected && final.pathname === "/login") await caches.delete(PAGINAS);   // la sesión terminó
    return r;
  } catch {
    return (await caches.match(clave, { cacheName: PAGINAS })) || caches.match("/offline");
  }
}

async function datos(req) {
  const cache = await caches.open(DATOS);
  try {
    const r = await conTiempo(fetch(req), ESPERA_MS);
    if (r.ok) cache.put(req, r.clone());
    return r;
  } catch {
    return (await cache.match(req)) || sinConexionJSON();
  }
}

async function estaticos(req) {
  const cache = await caches.open(ESTATICOS);
  const exacto = await cache.match(req);             // misma versión (?v=...) ya guardada
  if (exacto) return exacto;
  try {
    const r = await fetch(req);
    if (r.ok) cache.put(req, r.clone());
    return r;
  } catch {
    // Sin internet: cualquier versión guardada de ese archivo
    return (await cache.match(req, { ignoreSearch: true })) || Response.error();
  }
}

async function fotos(req) {
  const cache = await caches.open(DATOS);
  const guardada = await cache.match(req);
  if (guardada) return guardada;
  const r = await fetch(req);
  if (r.ok) cache.put(req, r.clone());
  return r;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/emociones/exportar") || url.pathname === "/api/auth/csrf") return;

  if (req.mode === "navigate") return e.respondWith(paginas(req, url));
  if (url.pathname.startsWith("/api/")) return e.respondWith(datos(req));
  if (url.pathname.startsWith("/foto/")) return e.respondWith(fotos(req).catch(() => new Response("", { status: 504 })));
  if (url.pathname.startsWith("/static/")) return e.respondWith(estaticos(req));
});

self.addEventListener("message", e => {
  if (e.data?.tipo === "limpiar") e.waitUntil(Promise.all([caches.delete(PAGINAS), caches.delete(DATOS)]));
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
