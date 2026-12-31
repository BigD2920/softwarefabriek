// Gedragstests voor gsm.mjs en sw.mjs met lichte browser-stubs (geen includes() op brontekst).
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url);
const lees = (naam) => fs.readFileSync(new URL(naam, root), "utf8");
const apps = JSON.parse(fs.readFileSync(new URL("../../apps/overzicht.json", import.meta.url), "utf8"));
const SLEUTEL = "softwarefabriek-launcher-v1";
let volgnummer = 0;

function maakOmgeving({ query = "", adressen = {} } = {}) {
  const open = [];
  const cache = new Map();
  const opslag = new Map();
  const sessie = new Map();
  const knop = { hidden: true, addEventListener() {} };
  const zoek = { value: "", dispatchEvent() {} };
  const melding = { textContent: "" };
  const loc = new URL(`https://fabriek.example/launcher/${query}`);
  const state = { gsm: "mijn-apps" };
  const listen = new Map();

  class Storage {
    constructor(map) { this.map = map; }
    getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
    setItem(k, v) { this.map.set(k, String(v)); }
  }
  if (Object.keys(adressen).length) {
    opslag.set(SLEUTEL, JSON.stringify({ soort: SLEUTEL, adressen, testadressen: {}, tellers: {}, wacht: [], volgorde: [], laatst: [] }));
  }
  const stelAdresIn = (id, adres) => {
    const stand = JSON.parse(opslag.get(SLEUTEL) ?? JSON.stringify({ soort: SLEUTEL, adressen: {}, testadressen: {}, tellers: {}, wacht: [], volgorde: [], laatst: [] }));
    stand.adressen[id] = adres;
    opslag.set(SLEUTEL, JSON.stringify(stand));
  };

  let netwerk = async () => new Response(JSON.stringify(apps), { status: 200 });
  const document = {
    getElementById: (id) => ({ "gsm-terug": knop, zoek, melding })[id] ?? null,
    querySelector: () => null,
    addEventListener: (t, f) => listen.set(`doc:${t}`, f),
    activeElement: null,
    visibilityState: "visible",
  };
  const history = {
    state,
    replaceState(s, _t, u) { Object.assign(state, s); if (u) loc.href = new URL(u, loc).href; },
    pushState(s) { Object.assign(state, s); },
    back() {},
  };
  const window = {
    open: (...a) => { open.push(a); return { gesloten: false }; },
    fetch: (...a) => netwerk(...a),
    addEventListener: (t, f) => listen.set(`win:${t}`, f),
    location: loc, history, document,
    localStorage: new Storage(opslag), sessionStorage: new Storage(sessie),
    scrollY: 0, scrollTo() {}, scrollBy() {}, innerHeight: 800, visualViewport: null,
  };
  const caches = {
    open: async () => ({
      put: async (k, v) => cache.set(String(k), await v.text()),
    }),
    match: async (k) => cache.has(String(k)) ? new Response(cache.get(String(k)), { status: 200 }) : null,
  };
  const navigator = {};
  Object.assign(globalThis, {
    window, document, location: loc, history, localStorage: window.localStorage,
    sessionStorage: window.sessionStorage, caches,
    requestAnimationFrame: (f) => f(), Event,
  });
  Object.defineProperty(globalThis, "navigator", { value: navigator, configurable: true, writable: true });
  return {
    open, cache, listen, loc, knop, melding, stelAdresIn,
    zetNetwerk: (f) => { netwerk = f; },
    laad: async () => {
      const code = lees("gsm.mjs")
        .replace("./kern.mjs", new URL("../kern.mjs", import.meta.url).href)
        .replace("./gsm-kern.mjs", new URL("../gsm-kern.mjs", import.meta.url).href)
        + `\n// ${++volgnummer}\n`;
      return import(`data:text/javascript;charset=utf-8,${encodeURIComponent(code)}`);
    },
  };
}

test("Android-deelactie met link in text opent JobHunter met vacaturelink", async () => {
  const omg = maakOmgeving({ query: "?text=Kijk%20https%3A%2F%2Fvdab.be%2Fvacature%2F2" });
  await omg.laad();
  omg.stelAdresIn("jobhunter", "https://job.example/"); // nieuw adres ná het laden ingesteld
  await window.fetch("../apps/overzicht.json");
  assert.equal(omg.open.length, 1);
  assert.equal(omg.open[0][0], "https://job.example/?vacaturelink=https%3A%2F%2Fvdab.be%2Fvacature%2F2");
});

test("gedeelde link wordt niet aan andere apps geplakt en stand wordt vers gelezen", async () => {
  const omg = maakOmgeving({ query: "?url=https%3A%2F%2Fvdab.be%2Fvacature%2F3" });
  await omg.laad();
  await window.fetch("../apps/overzicht.json");
  assert.equal(omg.open.length, 0, "zonder adres voor JobHunter opent niets");
  window.open("https://studie.example/");
  assert.equal(omg.open.at(-1)[0], "https://studie.example/");
  omg.stelAdresIn("jobhunter", "https://nieuw.example/");
  window.open("https://nieuw.example/");
  assert.equal(omg.open.at(-1)[0], "https://nieuw.example/?vacaturelink=https%3A%2F%2Fvdab.be%2Fvacature%2F3");
  window.open("https://studie.example/");
  assert.equal(omg.open.at(-1)[0], "https://studie.example/");
});

test("met de launcher-hook opent een app in het kader in plaats van een nieuw tabblad", async () => {
  const omg = maakOmgeving();
  await omg.laad();
  await window.fetch("../apps/overzicht.json");
  omg.stelAdresIn("studybuddy", "https://studie.example/");
  const calls = [];
  window.sfOpenApp = (x) => { calls.push(x); return true; };
  window.open("https://studie.example/", "_blank", "noopener,noreferrer");
  assert.equal(omg.open.length, 0, "geen nieuw tabblad");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].adres, "https://studie.example/");
  assert.equal(calls[0].app.id, "studybuddy");
  assert.equal(calls[0].test, false);

  // Test-adres gaat als test door, zodat het kader eigen opslag gebruikt.
  localStorage.setItem(SLEUTEL, JSON.stringify({ soort: SLEUTEL, adressen: { studybuddy: "https://studie.example/" }, testadressen: { studybuddy: "https://proef.example/" } }));
  window.open("https://proef.example/", "_blank", "noopener,noreferrer");
  assert.equal(calls.at(-1).test, true);
  assert.equal(calls.at(-1).adres, "https://proef.example/");

  // Weigert de hook, dan opent de app gewoon in een nieuw tabblad.
  window.sfOpenApp = () => false;
  window.open("https://studie.example/", "_blank", "noopener,noreferrer");
  assert.equal(omg.open.at(-1)[0], "https://studie.example/");
  delete window.sfOpenApp;
});

test("geslaagde fetch vernieuwt de cache; bij offline komt de app-lijst terug", async () => {
  const omg = maakOmgeving();
  await omg.laad();
  const res = await window.fetch("../apps/overzicht.json");
  assert.equal(res.status, 200);
  assert.equal(JSON.parse(omg.cache.get("../apps/overzicht.json")).length, apps.length);
  omg.zetNetwerk(() => Promise.reject(new Error("geen netwerk")));
  const terug = await window.fetch("../apps/overzicht.json");
  assert.deepEqual(await terug.json(), apps);
});

test("service worker is network-first, schrijft bij en valt terug op de cache", async () => {
  const handlers = new Map();
  const cache = new Map();
  const loc = new URL("https://fabriek.example/launcher/sw.mjs");
  const self = {
    location: loc,
    registration: { scope: "https://fabriek.example/launcher/" },
    addEventListener: (t, f) => handlers.set(t, f),
    skipWaiting: () => {},
    clients: { claim: () => {} },
  };
  const caches = {
    open: async () => ({
      add: async (u) => cache.set(String(u), "precache"),
      put: async (k, v) => cache.set(String(k), await v.text()),
    }),
    keys: async () => [...cache.keys()],
    delete: async (k) => cache.delete(k),
    match: async (k) => cache.has(String(k)) ? new Response(cache.get(String(k)), { status: 200 }) : null,
  };
  const wacht = [];
  let online = true;
  Object.assign(globalThis, {
    self, caches,
    fetch: async () => {
      if (!online) throw new Error("geen netwerk");
      return new Response("vers", { status: 200 });
    },
  });
  const code = lees("sw.mjs") + `\n// ${++volgnummer}\n`;
  await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(code)}`);
  await handlers.get("install")({ waitUntil: (p) => wacht.push(p) });
  await Promise.all(wacht);
  assert.ok(cache.has("https://fabriek.example/apps/overzicht.json"), "app-lijst buiten scope is geprecacht");

  const sleutel = "https://fabriek.example/launcher/index.html";
  wacht.length = 0;
  let antwoord;
  handlers.get("fetch")({
    request: { method: "GET", url: sleutel, mode: "navigate" },
    respondWith: (p) => { antwoord = p; },
  });
  assert.equal(await (await antwoord).text(), "vers");
  await Promise.all(wacht);
  assert.equal(cache.get(sleutel), "vers");

  online = false;
  handlers.get("fetch")({
    request: { method: "GET", url: sleutel, mode: "navigate" },
    respondWith: (p) => { antwoord = p; },
  });
  assert.equal(await (await antwoord).text(), "vers", "terugval op cache");
});
