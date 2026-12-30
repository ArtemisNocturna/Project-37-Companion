// Project 37 companion: zorgt dat de app ook zonder internet opent.
// Bij een nieuwe versie van de app: VERSIE ophogen.
const VERSIE = "p37-companion-2.0.2";
const BESTANDEN = [
  "./",
  "index.html",
  "app.css",
  "app.js",
  "stats.js",
  "jszip.min.js",
  "carriere.js",
  "kampioenschap.js",
  "spec2.js",
  "spec3.js",
  "foto.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/app-192.png",
  "icons/app-512.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSIE).then((c) => c.addAll(BESTANDEN)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      // Alleen eigen oude versies weggooien, niet die van de dev-companion
      Promise.all(keys.filter((k) => k !== VERSIE && k.startsWith("p37-companion-")
        && !k.startsWith("p37-companion-dev-")).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Eerst online proberen (dan krijg je updates), anders de bewaarde versie.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // De dev-companion (map /dev/) regelt zijn eigen bestanden
  if (new URL(event.request.url).pathname.includes("/dev/")) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && new URL(event.request.url).origin === location.origin) {
          const copy = response.clone();
          caches.open(VERSIE).then((c) => c.put(event.request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request, { ignoreSearch: true }).then(
          (hit) => hit || caches.match("index.html")
        )
      )
  );
});
