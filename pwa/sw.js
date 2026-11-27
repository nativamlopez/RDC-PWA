/* =========================================================
   RDC · Service worker
   - Precarga toda la app para que funcione sin conexión
   - Al publicar cambios, suba VERSION para que los usuarios
     reciban el aviso "Nueva versión disponible"
   ========================================================= */
const VERSION = "1.2.0-pwa.2";
const CACHE = `rdc-${VERSION}`;

const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./js/calc.js",
  "./js/xlsx.js",
  "./js/store.js",
  "./js/export.js",
  "./js/app.js",
  "./fonts/public-sans-latin-wght-normal.woff2",
  "./fonts/public-sans-latin-ext-wght-normal.woff2",
  "./img/nativa.webp",
  "./img/buckdi-logo.webp",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-192.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("rdc-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// La página pide activar la versión nueva cuando el usuario toca "Actualizar"
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navegación: siempre la app en caché (funciona sin conexión)
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = (await cache.match("./index.html")) || (await cache.match("./"));
        if (hit) return hit;
        try {
          return await fetch(req);
        } catch (e) {
          return new Response("Sin conexión", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
      })()
    );
    return;
  }

  // Recursos: caché primero, red como respaldo (y se guarda para la próxima)
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === "basic") cache.put(req, res.clone());
        return res;
      } catch (e) {
        return new Response("", { status: 504 });
      }
    })()
  );
});
