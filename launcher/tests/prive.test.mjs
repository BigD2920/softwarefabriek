import assert from "node:assert/strict";
import { test } from "node:test";
import { PRIVE_SLEUTEL, SLEUTEL, alsTegels, leesPrive, leesStand, legePrive, legeStand, maakPriveApp, veiligAdres, verwijderPrive, voegPriveToe } from "../kern.mjs";

test("privé-app accepteert alleen een volledig https-adres", () => {
  const ok = maakPriveApp({ naam: "Mijn app", icoon: "M", adres: "https://voorbeeld.test/pad" }, 1000);
  assert.deepEqual(ok, { id: "prive-rs", naam: "Mijn app", icoon: "M", adres: "https://voorbeeld.test/pad", prive: true });
  for (const slecht of ["http://localhost:3000", "http://voorbeeld.test", "javascript:alert(1)", "file:///C:/app.exe", "", null]) {
    assert.equal(maakPriveApp({ naam: "X", icoon: "X", adres: slecht }, 1000), null, String(slecht));
  }
});

test("privé-app bewaart alleen op toestel: staat niet in stand/uitvoer", () => {
  const app = maakPriveApp({ naam: "Geheime app", icoon: "G", adres: "https://geheim.voorbeeld.test" }, 2000);
  const prive = voegPriveToe(legePrive(), app);
  const stand = legeStand();
  const uitvoer = JSON.stringify(stand);
  assert.equal(uitvoer.includes("Geheime app"), false);
  assert.equal(uitvoer.includes("geheim.voorbeeld.test"), false);
  assert.equal(uitvoer.includes(PRIVE_SLEUTEL), false);
  // stand en prive zijn aparte sleutels
  assert.notEqual(SLEUTEL, PRIVE_SLEUTEL);
  assert.deepEqual(leesStand(uitvoer), stand);
  assert.equal(leesPrive(JSON.stringify(prive)).apps[0].naam, "Geheime app");
});

test("kapotte of vreemde privé-opslag wordt genegeerd", () => {
  for (const slecht of ["", "{", "[]", "null", '{"soort":"andere","apps":[]}']) {
    assert.equal(leesPrive(slecht), null);
  }
  const gemengd = JSON.stringify({ soort: PRIVE_SLEUTEL, apps: [
    { id: "prive-a", naam: "Goed", icoon: "G", adres: "https://goed.test" },
    { id: "slecht", naam: "Slecht", icoon: "S", adres: "https://slecht.test" },
    { id: "prive-b", naam: "Kwaad", icoon: "K", adres: "javascript:alert(1)" },
    null,
  ] });
  const gelezen = leesPrive(gemengd);
  assert.deepEqual(gelezen.apps, [{ id: "prive-a", naam: "Goed", icoon: "G", adres: "https://goed.test/", prive: true }]);
});

test("privé-app toevoegen en verwijderen", () => {
  const a = maakPriveApp({ naam: "Een", icoon: "E", adres: "https://een.test" }, 1);
  const b = maakPriveApp({ naam: "Twee", icoon: "T", adres: "https://twee.test" }, 2);
  let lijst = voegPriveToe(legePrive(), a);
  lijst = voegPriveToe(lijst, b);
  assert.equal(lijst.apps.length, 2);
  lijst = verwijderPrive(lijst, a.id);
  assert.deepEqual(lijst.apps.map((x) => x.naam), ["Twee"]);
});

test("privé-app wordt als tegel getoond met prive-vlag", () => {
  const a = maakPriveApp({ naam: "Voorbeeld", icoon: "V", adres: "https://voorbeeld.test" }, 3);
  const tegels = alsTegels([a]);
  assert.equal(tegels[0].prive, true);
  assert.equal(tegels[0].naam, "Voorbeeld");
  assert.equal(tegels[0].start, "https://voorbeeld.test/");
  assert.equal(tegels[0].stand, "prive");
});
