import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { SLEUTEL, ALGEMEEN, adresVan, brugAdres, gebruikt, leesAlgemeenBestand, leesStand, legeStand, maakAlgemeenBestand, schoonAlgemeen, sorteer, veiligAdres, zetAlgemeen } from "../kern.mjs";

const apps = JSON.parse(fs.readFileSync(new URL("../../apps/overzicht.json", import.meta.url), "utf8"));

test("alleen veilige adressen mogen openen", () => {
  assert.equal(veiligAdres(" https://voorbeeld.test/app "), "https://voorbeeld.test/app");
  assert.equal(veiligAdres("http://localhost:3000"), "http://localhost:3000/");
  for (const slecht of ["", null, "voorbeeld", "javascript:alert(1)", "data:text/html,x", "file:///c:/x", "http://voorbeeld.test", "http://localhost.voorbeeld.test", "https://naam:wacht@voorbeeld.test"]) {
    assert.equal(veiligAdres(slecht), null, String(slecht));
  }
});

test("een kapot of vreemd bestand verandert niets", () => {
  for (const slecht of ["", "{", "[]", "null", '{"adressen":{"x":"https://a.test"}}']) assert.equal(leesStand(slecht), null);
  const s = leesStand(JSON.stringify({ soort: SLEUTEL, adressen: { goed: "https://a.test", slecht: "javascript:1", "../x": "https://b.test" }, laatst: ["goed", 5, "<b>"] }));
  assert.deepEqual(s.adressen, { goed: "https://a.test/" });
  assert.deepEqual(s.laatst, ["goed", 5]);
});

test("bewaren en opnieuw lezen geeft hetzelfde", () => {
  const stand = gebruikt({ ...legeStand(), adressen: { studybuddy: "https://a.test/" } }, "studybuddy");
  assert.deepEqual(leesStand(JSON.stringify(stand)), stand);
});

test("eigen adres gaat voor, laatst gebruikt staat eerst", () => {
  const app = { id: "a", start: "http://localhost:3000" };
  assert.equal(adresVan(app, legeStand()), "http://localhost:3000/");
  assert.equal(adresVan(app, { ...legeStand(), adressen: { a: "https://b.test/" } }), "https://b.test/");
  assert.equal(adresVan({ id: "b" }, legeStand()), null);
  assert.equal(sorteer(apps, gebruikt(legeStand(), "tradebot"))[0].id, "tradebot");
  assert.equal(sorteer(apps, legeStand())[0].voorrang, 1);
});

test("algemene instellingen hebben veilige standaardwaarden, ook voor een oude stand", () => {
  assert.deepEqual(legeStand().algemeen, { thema: "systeem", taal: "nl", tekstgrootte: 100, minderBeweging: false, meldingen: true, stem: false });
  const oud = leesStand('{"soort":"softwarefabriek-launcher-v1","adressen":{"studybuddy":"https://a.test/"}}');
  assert.deepEqual(oud.algemeen, ALGEMEEN);
});

test("onbekende of kapotte algemene waarden veranderen niets", () => {
  const basis = { ...legeStand(), algemeen: { ...ALGEMEEN, thema: "donker", tekstgrootte: 112 } };
  assert.deepEqual(zetAlgemeen(basis, { thema: "paars", tekstgrootte: 999, stem: "ja", taal: null, extra: 1 }).algemeen, basis.algemeen);
  assert.deepEqual(zetAlgemeen(basis, { thema: "licht" }).algemeen, { ...basis.algemeen, thema: "licht" });
  assert.deepEqual(zetAlgemeen(legeStand(), null).algemeen, ALGEMEEN);
  const rommel = leesStand(JSON.stringify({ soort: SLEUTEL, algemeen: { thema: "neon", taal: "fr", tekstgrootte: -5, minderBeweging: "ja", meldingen: 0, stem: "nee" } }));
  assert.deepEqual(rommel.algemeen, ALGEMEEN);
  assert.deepEqual(schoonAlgemeen({ thema: "donker", tekstgrootte: 125 }), { ...ALGEMEEN, thema: "donker", tekstgrootte: 125 });
});

test("brugadres geeft alleen onschuldige algemene instellingen mee in het fragment", () => {
  const g = { thema: "donker", taal: "en", tekstgrootte: 112, minderBeweging: true, meldingen: false, stem: true };
  const adres = brugAdres("https://voorbeeld.test/app", g);
  const url = new URL(adres);
  assert.equal(url.origin + url.pathname, "https://voorbeeld.test/app");
  const q = new URLSearchParams(url.hash.slice(1));
  assert.equal(q.get("sf-versie"), "1");
  assert.equal(q.get("sf-thema"), "donker");
  assert.equal(q.get("sf-taal"), "en");
  assert.equal(q.get("sf-tekst"), "112");
  assert.equal(q.get("sf-beweging"), "1");
  assert.equal(q.get("sf-meldingen"), "0");
  assert.equal(q.get("sf-stem"), "1");
  assert.deepEqual([...q.keys()].sort(), ["sf-beweging", "sf-meldingen", "sf-stem", "sf-taal", "sf-tekst", "sf-thema", "sf-versie"].sort());
});

test("brugadres laat een eigen fragment staan en weigert een onveilig adres", () => {
  assert.equal(brugAdres("https://voorbeeld.test/app#vandaag", ALGEMEEN), "https://voorbeeld.test/app#vandaag");
  assert.equal(brugAdres("javascript:alert(1)", ALGEMEEN), null);
  assert.equal(brugAdres("", ALGEMEEN), null);
  assert.equal(brugAdres("http://localhost:3000", ALGEMEEN).startsWith("http://localhost:3000/#sf-versie=1"), true);
});

test("back-upbestand van algemene instellingen: alleen wat klopt, de rest verandert niets", () => {
  const g = { thema: "licht", taal: "nl", tekstgrootte: 90, minderBeweging: true, meldingen: true, stem: false };
  assert.deepEqual(leesAlgemeenBestand(maakAlgemeenBestand(g)), g);
  for (const slecht of ["", "{", "[]", "null", '{"soort":"iets-anders","algemeen":{}}', '{"soort":"softwarefabriek-instellingen"}', '{"soort":"softwarefabriek-instellingen","algemeen":[]}']) {
    assert.equal(leesAlgemeenBestand(slecht), null, slecht);
  }
  const huidig = { ...g, thema: "donker" };
  const half = leesAlgemeenBestand('{"soort":"softwarefabriek-instellingen","algemeen":{"thema":"paars","tekstgrootte":125,"stem":"ja","sleutel":"geheim"}}', huidig);
  assert.deepEqual(half, { ...huidig, tekstgrootte: 125 });
});
