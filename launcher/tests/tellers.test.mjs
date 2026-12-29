import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { SLEUTEL, adresVan, leesStand, legeStand, sorteer, testAdresVan, tellerVan, verhoogTeller, verplaatsVolgorde, wachtpuntenVan, voegWachtPunt, wisWachtpuntenVan } from "../kern.mjs";

const apps = JSON.parse(fs.readFileSync(new URL("../../apps/overzicht.json", import.meta.url), "utf8"));

test("teller van een onbekende app is 0", () => {
  assert.equal(tellerVan(legeStand(), "tradebot"), 0);
});

test("verhoogTeller verhoogt de teller en laat de rest onveranderd", () => {
  const stand = verhoogTeller(verhoogTeller(legeStand(), "tradebot"), "tradebot");
  assert.equal(tellerVan(stand, "tradebot"), 2);
  assert.equal(tellerVan(stand, "studybuddy"), 0);
  assert.deepEqual(stand.laatst, []);
  assert.equal(stand.soort, SLEUTEL);
  const rond = leesStand(JSON.stringify(stand));
  assert.equal(tellerVan(rond, "tradebot"), 2);
});

test("verhoogTeller werkt op bestaande opgeslagen tellers", () => {
  const stand = leesStand(JSON.stringify({ soort: SLEUTEL, tellers: { tradebot: 3 } }));
  const nieuw = verhoogTeller(stand, "tradebot");
  assert.equal(tellerVan(nieuw, "tradebot"), 4);
  assert.equal(tellerVan(stand, "tradebot"), 3);
});

test("ongeldige tellers vallen weg bij lezen", () => {
  const s = leesStand(JSON.stringify({ soort: SLEUTEL, tellers: { tradebot: "2", studybuddy: -1, jobhunter: 2.5, "!x": 3, goed: 4 } }));
  assert.deepEqual(s.tellers, { goed: 4 });
});

test("oude stand zonder nieuwe sleutels blijft werken", () => {
  const s = leesStand('{"soort":"softwarefabriek-launcher-v1","adressen":{"studybuddy":"https://a.test/"},"laatst":["studybuddy"]}');
  assert.deepEqual(s.adressen, { studybuddy: "https://a.test/" });
  assert.deepEqual(s.testadressen, {});
  assert.deepEqual(s.tellers, {});
  assert.deepEqual(s.wacht, []);
  assert.deepEqual(s.volgorde, []);
  assert.deepEqual(s.laatst, ["studybuddy"]);
});

test("wacht-punten worden opgeslagen en ongeldige vallen weg", () => {
  const stand = voegWachtPunt(legeStand(), "tradebot", "Klaar met testen");
  assert.deepEqual(wachtpuntenVan(stand), [{ app: "tradebot", tekst: "Klaar met testen" }]);
  assert.deepEqual(wachtpuntenVan(legeStand()), []);
  assert.deepEqual(voegWachtPunt(legeStand(), "tradebot", "   "), legeStand());
  const s = leesStand(JSON.stringify({ soort: SLEUTEL, wacht: [
    { app: "tradebot", tekst: "eerste" },
    { app: 5, tekst: "tweede" },
    { app: "tradebot", tekst: "" },
    { tekst: "derde" },
    { app: "tradebot", tekst: "   " },
    { app: "studio", tekst: "vierde" },
    { app: "niet-bestaande", tekst: "vijfde" }
  ] }));
  assert.deepEqual(wachtpuntenVan(s), [
    { app: "tradebot", tekst: "eerste" },
    { app: "studio", tekst: "vierde" },
    { app: "niet-bestaande", tekst: "vijfde" }
  ]);
});

test("wisWachtpuntenVan verwijdert de punten van één app", () => {
  const stand = voegWachtPunt(voegWachtPunt(legeStand(), "tradebot", "a"), "studybuddy", "b");
  const nieuw = wisWachtpuntenVan(stand, "tradebot");
  assert.deepEqual(wachtpuntenVan(nieuw), [{ app: "studybuddy", tekst: "b" }]);
  assert.deepEqual(wachtpuntenVan(stand), [
    { app: "tradebot", tekst: "a" },
    { app: "studybuddy", tekst: "b" }
  ]);
});

test("test-adres is apart van het gewone adres en nooit hetzelfde", () => {
  const app = { id: "tradebot", start: "http://localhost:3000" };
  let stand = leesStand(JSON.stringify({ soort: SLEUTEL, adressen: { tradebot: "https://a.test/" }, testadressen: { tradebot: "https://b.test/" } }));
  assert.equal(testAdresVan(app, stand), "https://b.test/");
  assert.equal(adresVan(app, stand), "https://a.test/");
  stand = leesStand(JSON.stringify({ soort: SLEUTEL, adressen: { tradebot: "https://a.test/" }, testadressen: { tradebot: "https://a.test/" } }));
  assert.equal(testAdresVan(app, stand), null);
  assert.equal(testAdresVan(app, legeStand()), null);
  assert.equal(testAdresVan({ id: "onbekend" }, stand), null);
});

test("sorteer houdt vast aan de bewaarde volgorde en voegt de rest toe", () => {
  const stand = leesStand(JSON.stringify({ soort: SLEUTEL, volgorde: ["tradebot", "studybuddy"], laatst: ["tradebot"] }));
  const ids = sorteer(apps, stand).map((a) => a.id);
  assert.equal(ids[0], "tradebot");
  assert.equal(ids[1], "studybuddy");
  // hey-lola (voorrang 1) sorteert vóór launcher (voorrang 2), dus launcher staat op index 3
  assert.equal(ids.indexOf("launcher"), 3);
  const onbekend = leesStand(JSON.stringify({ soort: SLEUTEL, volgorde: ["niet-bestaande", "tradebot"] }));
  assert.deepEqual(sorteer(apps, onbekend).map((a) => a.id)[0], "tradebot");
});

test("verplaatsVolgorde schuift een app omhoog en omlaag", () => {
  const basis = sorteer(apps, legeStand()).map((a) => a.id);
  const i = basis.indexOf("tradebot");
  const omlaag = verplaatsVolgorde(apps, legeStand(), "tradebot", 1);
  assert.equal(omlaag[i + 1], "tradebot");
  assert.equal(omlaag[i], basis[i + 1]);
  const omhoog = verplaatsVolgorde(apps, legeStand(), "tradebot", -1);
  assert.equal(omhoog[i - 1], "tradebot");
});

test("verplaatsVolgorde verandert niets aan de rand van de lijst", () => {
  const basis = sorteer(apps, legeStand()).map((a) => a.id);
  assert.deepEqual(verplaatsVolgorde(apps, legeStand(), basis[0], -1), basis);
  assert.deepEqual(verplaatsVolgorde(apps, legeStand(), basis[basis.length - 1], 1), basis);
});

test("verplaatsVolgorde start bij de volledige lijst als de app nog niet in de volgorde staat", () => {
  const stand = leesStand(JSON.stringify({ soort: SLEUTEL, volgorde: ["tradebot", "studybuddy"] }));
  const volg = verplaatsVolgorde(apps, stand, "launcher", -1);
  assert.ok(volg.includes("launcher"));
  assert.equal(volg.indexOf("launcher"), 2);
});
