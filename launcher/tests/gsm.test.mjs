import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { doelApp, gedeeldeLink, herstelActie, herstelWeergave, invoerZichtbaar, manifest, onthoudWeergave, terugActie } from "../gsm-kern.mjs";

const root = new URL("..", import.meta.url);
const apps = JSON.parse(fs.readFileSync(new URL("../../apps/overzicht.json", import.meta.url), "utf8"));
const lees = (naam) => fs.readFileSync(new URL(naam, root), "utf8");

test("manifest hoort bij de app-lijst, met snelkoppelingen en delen naar JobHunter", () => {
  const m = manifest(apps);
  assert.deepEqual(JSON.parse(lees("manifest.webmanifest")), m);
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, "./");
  assert.equal(m.share_target.method, "GET");
  assert.equal(m.share_target.params.url, "url");
  const ids = m.shortcuts.map((s) => s.url);
  assert.deepEqual(ids, [
    "./?app=jobhunter", "./?app=studybuddy", "./?app=sneakpeak",
    "./?app=webshop-projectplanner", "./?app=hey-lola",
  ]);
  for (const s of m.shortcuts) {
    assert.ok(apps.some((a) => a.id === s.url.slice("./?app=".length)), s.url);
    assert.ok(s.short_name.length <= 16);
  }
});

test("iconen zijn echte PNG's en klein genoeg voor een snelle start", () => {
  for (const [naam, sizes] of [["icoon-192.png", 192], ["icoon-512.png", 512]]) {
    const buf = fs.readFileSync(new URL(naam, root));
    assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], naam);
    assert.equal(buf.readUInt32BE(16), sizes, naam);
    assert.equal(buf.readUInt32BE(20), sizes, naam);
    assert.ok(buf.length < 10000, naam);
  }
});

test("gedeelde link is alleen een veilige https-link", () => {
  assert.deepEqual(gedeeldeLink(new URLSearchParams("url=https%3A%2F%2Fvdab.be%2Fvacature%2F1&text=Bediende")), {
    url: "https://vdab.be/vacature/1",
    tekst: "Bediende",
  });
  for (const slecht of ["javascript:alert(1)", "http://voorbeeld.test/x", "http://localhost:3000", "data:text/html,x", ""]) {
    assert.equal(gedeeldeLink(new URLSearchParams({ url: slecht })), null, slecht);
  }
  assert.deepEqual(gedeeldeLink(new URLSearchParams({ text: "Kijk eens https://vdab.be/vacature/2." })), {
    url: "https://vdab.be/vacature/2", tekst: "Kijk eens .",
  });
  assert.equal(gedeeldeLink(new URLSearchParams({ title: "Geen link", text: " alleen tekst" })), null);
});

test("snelkoppeling of gedeelde link bepaalt de app die meteen opent", () => {
  const stand = { adressen: { studybuddy: "https://studie.example/" } };
  assert.equal(doelApp(new URLSearchParams("url=https%3A%2F%2Fvdab.be%2Fvacature%2F1"), apps, stand).id, "jobhunter");
  assert.deepEqual(doelApp(new URLSearchParams("app=studybuddy"), apps, stand), {
    id: "studybuddy", adres: "https://studie.example/", gedeeld: null,
  });
  assert.equal(doelApp(new URLSearchParams("app=jobhunter"), apps, stand).adres, null);
  assert.equal(doelApp(new URLSearchParams("app=onbekend"), apps, stand), null);
  assert.equal(doelApp(new URLSearchParams("app=studybuddy"), apps, { adressen: { studybuddy: "javascript:alert(1)" } }).adres, null);
});

test("terugknop sluit eerst het venster, dan naar Mijn apps, dan pas de app", () => {
  assert.equal(terugActie({ dialoogOpen: true, appActief: true }), "sluit-dialoog");
  assert.equal(terugActie({ dialoogOpen: false, appActief: true }), "naar-mijn-apps");
  assert.equal(terugActie({ dialoogOpen: false, appActief: false }), "sluit-app");
});

test("de huidige plek overleeft een telefoontje, vreemde inhoud wordt genegeerd", () => {
  const opgeslagen = onthoudWeergave({ zoek: "job", scroll: 120.7, app: "app", dialoog: "venster" });
  assert.deepEqual(herstelWeergave(opgeslagen), { zoek: "job", scroll: 121, app: "app", dialoog: "venster" });
  assert.deepEqual(herstelWeergave("{kapot"), null);
  assert.deepEqual(herstelWeergave('{"zoek":42,"scroll":-5}'), { zoek: "", scroll: 0, app: "", dialoog: "" });
  assert.equal(JSON.parse(onthoudWeergave({ zoek: "x".repeat(300) })).zoek.length, 100);
});

test("herstel na een onderbreking brengt de dialoog en terugknop terug", () => {
  assert.deepEqual(herstelActie(null), { toonTerug: false, dialoog: "" });
  assert.deepEqual(herstelActie(herstelWeergave(onthoudWeergave({ zoek: "x", scroll: 40, app: "jobhunter", dialoog: "werk" }))), {
    toonTerug: true, dialoog: "werk",
  });
  assert.deepEqual(herstelActie(herstelWeergave(onthoudWeergave({ zoek: "x", scroll: 40 }))), {
    toonTerug: false, dialoog: "",
  });
});

test("de service worker is network-first en valt terug op de precache", () => {
  const sw = lees("sw.mjs");
  assert.ok(sw.includes("../apps/overzicht.json"), "app-lijst moet geprecacht worden");
  assert.ok(sw.indexOf("fetch(req)") < sw.indexOf("caches.match(sleutel)"), "netwerk vóór cache");
  assert.ok(!sw.includes("uitCache ||"), "geen cache-first");
  const gsm = lees("gsm.mjs");
  assert.ok(gsm.includes("leesStand(localStorage.getItem(SLEUTEL))"), "opslag via kern.mjs");
  assert.ok(gsm.includes("if (!adres) return null;"), "onveilig adres weigeren");
  assert.ok(gsm.includes("caches.match(url)"), "cache terugval voor app-lijst buiten SW-scope");
  assert.ok(gsm.includes("if (appActief) history.pushState"), "geen valse app-stap bij sluiten dialoog");
});

test("het toetsenbord bedekt geen invoerveld", () => {
  assert.deepEqual(invoerZichtbaar({ boven: 100, onder: 200 }, 500), { bedekt: false, verschuif: 0 });
  assert.deepEqual(invoerZichtbaar({ boven: 300, onder: 450 }, 400), { bedekt: true, verschuif: 74 });
  assert.deepEqual(invoerZichtbaar({ boven: 5, onder: 50 }, 400), { bedekt: true, verschuif: -19 });
});

test("de startbestanden blijven klein en bereikbaar via het lokale servertje", () => {
  const shell = ["index.html", "scherm.mjs", "kern.mjs", "gsm.mjs", "gsm-kern.mjs", "manifest.webmanifest", "icoon-192.png", "icoon-512.png"];
  const totaal = shell.reduce((n, f) => n + fs.statSync(new URL(f, root)).size, 0);
  assert.ok(totaal < 100_000, `startshell is ${totaal} bytes`);
  const html = lees("index.html");
  assert.ok(html.includes('rel="manifest"'));
  assert.ok(html.includes("viewport-fit=cover"));
  assert.ok(html.indexOf('src="gsm.mjs"') < html.indexOf('src="scherm.mjs"'));
  const server = lees("start.mjs");
  for (const f of shell) assert.ok(server.includes(`launcher/${f}`), f);
});
