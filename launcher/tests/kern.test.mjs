import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { SLEUTEL, adresVan, gebruikt, leesStand, legeStand, sorteer, veiligAdres } from "../kern.mjs";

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
