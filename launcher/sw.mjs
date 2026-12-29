// Service worker: de launcher start ook zonder netwerk meteen op (gsm-gevoel, < 2 s).
const CACHE = "softwarefabriek-gsm-v1";
const SHELL = [
  "./", "./index.html", "./scherm.mjs", "./kern.mjs", "./gsm.mjs", "./gsm-kern.mjs",
  "./manifest.webmanifest", "./icoon-192.png", "./icoon-512.png", "../apps/overzicht.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new URL(u, self.registration.scope)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then((res) => {
        if (res.ok) {
          const kopie = res.clone();
          caches.open(CACHE).then((c) => c.put(new URL("./index.html", self.registration.scope), kopie));
        }
        return res;
      }).catch(() => caches.match(new URL("./index.html", self.registration.scope)))
    );
    return;
  }
  const isLijst = new URL(req.url).pathname.endsWith("/apps/overzicht.json");
  event.respondWith(
    isLijst
      ? fetch(req).then((res) => {
          if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopie)); }
          return res;
        }).catch(() => caches.match(req))
      : caches.match(req).then((uitCache) => uitCache || fetch(req).then((res) => {
          if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopie)); }
          return res;
        }))
  );
});
