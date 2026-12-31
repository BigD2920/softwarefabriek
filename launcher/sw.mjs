// Service worker: netwerk eerst, cache als terugval. Geen oude code voor altijd.
const CACHE = "softwarefabriek-gsm-v1";
// ../apps/overzicht.json ligt buiten scope (/launcher/): wordt bij install geprecacht,
// en bij offline gelezen door gsm.mjs uit caches.match (fetch-events buiten scope komen niet aan).
const SHELL = [
  "./", "./index.html", "./scherm.mjs", "./kern.mjs", "./gsm.mjs", "./gsm-kern.mjs",
  "./brug.mjs", "./kader.mjs", "./studio-brug.js", "./studio-brug-nep.js",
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
  const sleutel = req.mode === "navigate" ? new URL("./index.html", self.registration.scope) : req;
  event.respondWith(
    fetch(req).then((res) => {
      if (res.ok) {
        const kopie = res.clone(); // vóór het wachten op caches.open, anders is de body al gelezen
        caches.open(CACHE).then((c) => c.put(sleutel, kopie)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(sleutel))
  );
});
