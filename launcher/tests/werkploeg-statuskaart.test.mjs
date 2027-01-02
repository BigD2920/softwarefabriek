import test from "node:test";
import assert from "node:assert/strict";
import { fictiefBeeld } from "../werkploeg-ui/fictieve-fixture.mjs";
import { maakStatuskaart, statuskaartTekst } from "../werkploeg-ui/statuskaart.mjs";

const NOW = 1800000000000;
const beeld = () => fictiefBeeld(NOW);
const rij = (kaart, id) => kaart.rijen.find((r) => r.id === id);

test("statuskaart: elke AI staat er met laptop of pc ernaast", () => {
  const kaart = maakStatuskaart(beeld(), { now: NOW });
  assert.equal(kaart.staat, "demo");
  assert.equal(kaart.rijen.length, 7);
  assert.equal(rij(kaart, "demo-manager-a").toestel, "laptop");
  assert.equal(rij(kaart, "demo-manager-b").toestel, "pc");
  assert.equal(rij(kaart, "demo-ai-e").toestel, "cloud");
  assert.ok(kaart.rijen.every((r) => typeof r.toestel === "string" && r.toestel.length > 0));
  assert.ok(kaart.rijen.every((r) => typeof r.aanbieder === "string" && r.aanbieder.length > 0));
});

test("statuskaart: vers en verouderd bewijs zijn ondubbelzinnig", () => {
  const kaart = maakStatuskaart(beeld(), { now: NOW });
  assert.equal(rij(kaart, "demo-ai-a").bewijs, "vers");
  assert.equal(rij(kaart, "demo-ai-e").bewijs, "verouderd", "180s oude heartbeat is te oud");
  assert.equal(rij(kaart, "demo-ai-e").stand, "stale");
  assert.equal(rij(kaart, "demo-manager-a").stand, "idle");
});

test("statuskaart: dezelfde lijst op elk toestel, zonder bron blijft hij leeg", () => {
  const een = maakStatuskaart(beeld(), { now: NOW }), twee = maakStatuskaart(beeld(), { now: NOW });
  assert.deepEqual(een.rijen, twee.rijen, "twee toestellen zien exact dezelfde regels");
  const leeg = maakStatuskaart(null, { now: NOW });
  assert.equal(leeg.staat, "geen-bron");
  assert.deepEqual(leeg.rijen, []);
  const kapot = maakStatuskaart({ schemaVersion: 1, mode: "local-observed" }, { now: NOW });
  assert.equal(kapot.staat, "ongeldig");
  assert.deepEqual(kapot.rijen, []);
});

test("statuskaart: leesbare tekst", () => {
  const tekst = statuskaartTekst(maakStatuskaart(beeld(), { now: NOW }));
  assert.match(tekst, /^Status \(demo\): 7 AI's/);
  assert.match(tekst, /demo-manager-a — laptop: idle, bewijs vers/);
});

test("statuskaart: een heartbeat in de toekomst geeft nooit vers bewijs", () => {
  const beeld = structuredClone(fictiefBeeld(NOW));
  beeld.workers[0].heartbeatAt = NOW + 30000;
  const kaart = maakStatuskaart(beeld, { now: NOW });
  assert.equal(kaart.staat, "ongeldig", "het contract weigert een toekomstige heartbeat al");
  assert.deepEqual(kaart.rijen, []);
});
