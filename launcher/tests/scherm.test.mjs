// Laadt scherm.mjs echt, met een heel kleine nep-pagina. Zo zijn de knoppen te testen zonder browser.
import assert from "node:assert/strict";
import { test } from "node:test";

const SLEUTEL = "softwarefabriek-launcher-v1";
const APPS = [
  { id: "een", naam: "Een", groep: "g", wat: "eerste", stand: "in gebruik", voorrang: 1, start: "http://localhost:3000" },
  { id: "twee", naam: "Twee", groep: "g", wat: "tweede", stand: "in gebruik", voorrang: 2 },
  { id: "drie", naam: "Drie", groep: "g", wat: "derde", stand: "plan", voorrang: 3 },
];

class El {
  constructor(soort) {
    Object.assign(this, { soort, className: "", textContent: "", value: "", hidden: false, open: false, kinderen: [], attributen: {} });
  }
  append(...k) { this.kinderen.push(...k); }
  replaceChildren(...k) { this.kinderen = k; }
  setAttribute(naam, waarde) { this.attributen[naam] = waarde; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  focus() { document.activeElement = this; }
}

const alle = (el) => [el, ...el.kinderen.flatMap(alle)];
const tekstVan = (el) => alle(el).map((e) => e.textContent).join("");

let nummer = 0;
async function start(bewaard, apps = APPS) {
  const opIds = new Map();
  const opslag = new Map(bewaard ? [[SLEUTEL, JSON.stringify({ soort: SLEUTEL, ...bewaard })]] : []);
  const geopend = [];
  globalThis.document = {
    activeElement: null,
    getElementById: (id) => opIds.get(id) ?? opIds.set(id, new El("div")).get(id),
    createElement: (soort) => new El(soort),
  };
  globalThis.window = { open: (url) => geopend.push(url) };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => opslag.get(k) ?? null, setItem: (k, v) => opslag.set(k, v) } });
  globalThis.fetch = async () => ({ ok: true, json: async () => structuredClone(apps) });
  await import(`../scherm.mjs?${++nummer}`);

  const $ = (id) => document.getElementById(id);
  const tegels = () => $("tegels").kinderen;
  const tegel = (naam) => tegels().find((li) => alle(li).some((e) => e.className === "naam" && e.textContent === naam));
  const knop = (naam, label) => alle(tegel(naam)).find((e) => e.soort === "button" && (e.textContent === label || e.attributen["aria-label"] === label));
  return {
    $,
    geopend,
    knop,
    volgorde: () => tegels().map((li) => alle(li).find((e) => e.className === "naam").textContent),
    bewaard: () => JSON.parse(opslag.get(SLEUTEL) ?? "null"),
    tekst: (id) => tekstVan($(id)),
    bewaar(adres) {
      $("adres").value = adres;
      let tegengehouden = false;
      $("bewaar").onclick({ preventDefault: () => (tegengehouden = true) });
      if (!tegengehouden) $("venster").close();
      return !tegengehouden;
    },
  };
}

test("Testen opent het bewaarde test-adres, zonder venster en zonder teller", async () => {
  const s = await start({ testadressen: { een: "https://proef.test/" } });
  s.knop("Een", "Testen").onclick();
  assert.deepEqual(s.geopend, ["https://proef.test/"]);
  assert.equal(s.$("venster").open, false);
  assert.equal(s.bewaard().tellers?.een, undefined);
});

test("Testen zonder test-adres zegt dat er geen is, vraagt het, en opent niets", async () => {
  const s = await start();
  s.knop("Een", "Testen").onclick();
  assert.deepEqual(s.geopend, []);
  assert.equal(s.$("venster").open, true);
  assert.match(s.tekst("uitleg"), /Nog geen testversie/);
});

test("een test-adres is later te wijzigen via Eraan werken", async () => {
  const s = await start({ testadressen: { een: "https://proef.test/" } });
  s.knop("Een", "Eraan werken").onclick();
  s.$("testwijzig").onclick();
  assert.equal(s.$("werk").open, false);
  assert.equal(s.$("adres").value, "https://proef.test/");
  assert.equal(s.bewaar("https://nieuw.test"), true);
  s.knop("Een", "Testen").onclick();
  assert.deepEqual(s.geopend, ["https://nieuw.test/"]);
});

test("een onveilig test-adres wordt niet bewaard en niet geopend", async () => {
  const s = await start({ testadressen: { een: "javascript:alert(1)", twee: "http://vreemd.test" } });
  s.knop("Een", "Testen").onclick();
  s.knop("Twee", "Testen").onclick();
  assert.equal(s.bewaar("http://vreemd.test"), false);
  assert.deepEqual(s.geopend, []);
});

test("een test-adres is te wissen, ook als de app geen gewoon adres heeft", async () => {
  const s = await start({ testadressen: { twee: "https://proef.test/" } });
  s.knop("Twee", "Eraan werken").onclick();
  s.$("testwijzig").onclick();
  assert.equal(s.bewaar(""), true);
  assert.deepEqual(s.bewaard().testadressen, {});
});

test("omlaag verandert meteen het scherm", async () => {
  const s = await start({ volgorde: ["een", "twee", "drie"] });
  s.knop("Een", "Tegel Een omlaag").onclick();
  assert.deepEqual(s.volgorde(), ["Twee", "Een", "Drie"]);
});

test("omhoog en omlaag werken zonder bewaarde volgorde", async () => {
  const s = await start();
  s.knop("Drie", "Tegel Drie omhoog").onclick();
  assert.deepEqual(s.volgorde(), ["Een", "Drie", "Twee"]);
  assert.deepEqual(s.bewaard().volgorde, ["een", "drie", "twee"]);
});

test("een nieuwe app, niet in de bewaarde volgorde, is te verplaatsen", async () => {
  const s = await start({ volgorde: ["twee", "een"] });
  s.knop("Drie", "Tegel Drie omhoog").onclick();
  assert.deepEqual(s.volgorde(), ["Twee", "Drie", "Een"]);
});

test("tijdens zoeken springt een tegel over verborgen apps heen", async () => {
  const s = await start();
  s.$("zoek").value = "de"; // tweede en derde
  s.$("zoek").oninput();
  s.knop("Drie", "Tegel Drie omhoog").onclick();
  assert.deepEqual(s.volgorde(), ["Drie", "Twee"]);
});

test("na verplaatsen blijft de toetsenbordfocus op dezelfde knop", async () => {
  const s = await start();
  s.knop("Een", "Tegel Een omlaag").onclick();
  assert.equal(document.activeElement, s.knop("Een", "Tegel Een omlaag"));
});

test("Wacht op jou noemt apps zonder adres, geen plannen, hoogstens drie", async () => {
  const s = await start();
  assert.equal(s.$("wacht").hidden, false);
  assert.match(s.tekst("wacht"), /Twee: adres invullen/);
  assert.doesNotMatch(s.tekst("wacht"), /Een:|Drie:/);
  const vol = await start({ wacht: [{ app: "een", tekst: "a" }, { app: "een", tekst: "b" }, { app: "een", tekst: "c" }] });
  assert.doesNotMatch(vol.tekst("wacht"), /adres invullen/);
});

test("Wacht op jou verdwijnt als alles is ingevuld", async () => {
  const s = await start({ adressen: { twee: "https://twee.test/" } });
  assert.equal(s.$("wacht").hidden, true);
});

test("oude opgeslagen gegevens blijven werken en blijven bewaard", async () => {
  const s = await start({ adressen: { twee: "https://twee.test/" }, laatst: ["twee"] });
  assert.deepEqual(s.volgorde(), ["Twee", "Een", "Drie"]);
  s.knop("Twee", "Tegel Twee omlaag").onclick();
  assert.deepEqual(s.bewaard().adressen, { twee: "https://twee.test/" });
  assert.deepEqual(s.bewaard().laatst, ["twee"]);
  assert.equal(s.bewaard().soort, SLEUTEL);
});

test("in Eraan werken is een onveilige link niet aanklikbaar", async () => {
  const s = await start(null, [{ ...APPS[0], code: "http://vreemd.test", taken: "https://taken.test/" }]);
  s.knop("Een", "Eraan werken").onclick();
  assert.deepEqual(alle(s.$("werklinks")).filter((e) => e.soort === "a").map((e) => e.href), ["https://taken.test/"]);
});
