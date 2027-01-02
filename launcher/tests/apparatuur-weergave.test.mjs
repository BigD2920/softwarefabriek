import test from "node:test";
import assert from "node:assert/strict";
import { APPARATUUR_SOORT, leesApparatuur } from "../apparatuur/kern.mjs";
import { maakApparatuurBeeld, apparatuurTekst, standLabel } from "../apparatuur/weergave.mjs";

// Fictional aliases and timestamps; no device, sensor or network is touched.
const D = "device-" + "a".repeat(32), P = "device-" + "b".repeat(32);
const NOW = 1800000000000;
const ctx = (patch = {}) => ({ source: "local-verified", deviceId: D, pairedPeerId: P, now: NOW, proofAt: NOW - 100, minRevision: 2, expectedRevision: 3, authenticatedRaw: null, ...patch });
const row = (kind, patch = {}) => ({
  kind, installed: "yes", capability: "unknown", permission: "unknown", scope: "unknown", activity: "unknown",
  capture: ["display", "microphone", "camera"].includes(kind) ? "unknown" : "not-applicable", observedAt: NOW - 200, evidence: "inventory", peerId: null, ...patch,
});
const fixture = () => ({
  soort: APPARATUUR_SOORT, schemaVersion: 1, deviceId: D, revision: 3, asOf: NOW - 150,
  resources: [
    row("display", { capability: "supported", permission: "granted", scope: "local", activity: "active", capture: "on", evidence: "effective" }),
    row("input", { capability: "supported", permission: "not-required", scope: "local", activity: "inactive", evidence: "effective" }),
    row("audio"),
    row("microphone", { installed: "unknown", capability: "unknown", permission: "denied", activity: "blocked", evidence: "permission" }),
    row("connection", { capability: "supported", permission: "not-required", scope: "shared", activity: "active", evidence: "effective", peerId: P }),
  ],
  metrics: [{ kind: "ramPct", value: 41.5, observedAt: NOW - 200 }, { kind: "cpuTempC", value: null, observedAt: null }],
});
const lees = (x = fixture(), c = ctx()) => { const raw = JSON.stringify(x); return leesApparatuur(raw, { ...c, authenticatedRaw: raw }); };
const rij = (beeld, kind) => beeld.rijen.find((r) => r.kind === kind);
const meter = (beeld, kind) => beeld.meters.find((m) => m.kind === kind);

test("Apparatuur-weergave: verse projectie toont online en geweigerd, nooit bediening", () => {
  const beeld = maakApparatuurBeeld(lees());
  assert.equal(beeld.staat, "online");
  assert.equal(beeld.bediening, false);
  assert.equal(beeld.toestel, "dit toestel");
  assert.equal(rij(beeld, "display").stand, "online");
  assert.match(rij(beeld, "display").detail, /actief/);
  assert.match(rij(beeld, "display").detail, /wordt opgenomen/);
  assert.equal(rij(beeld, "input").stand, "online");
  assert.equal(rij(beeld, "microphone").stand, "geweigerd");
  assert.match(rij(beeld, "microphone").detail, /geweigerd/);
  assert.equal(rij(beeld, "connection").detail.includes("gedeeld met het andere toestel"), true);
  assert.equal(meter(beeld, "ramPct").waarde, 41.5);
  assert.equal(meter(beeld, "ramPct").label, "online");
  assert.equal(meter(beeld, "cpuTempC").waarde, null);
  assert.equal(meter(beeld, "cpuTempC").label, "onbekend");
});

test("Apparatuur-weergave: verouderd bewijs wordt nooit online genoemd", () => {
  const beeld = maakApparatuurBeeld(lees(fixture(), ctx({ now: NOW + 180000, proofAt: NOW - 100 })));
  assert.equal(beeld.staat, "verouderd");
  for (const r of beeld.rijen) assert.equal(r.stand, "verouderd");
  assert.equal(beeld.live, false);
  assert.match(beeld.toelichting, /te oud/);
});

test("Apparatuur-weergave: zonder bron blijft alles onbekend en is er geen bediening", () => {
  for (const leeg of [maakApparatuurBeeld(null), maakApparatuurBeeld(undefined), maakApparatuurBeeld({})]) {
    assert.equal(leeg.staat, "onbekend");
    assert.equal(leeg.bediening, false);
    assert.equal(leeg.toestel, "onbekend");
    assert.equal(leeg.rijen.length, 6);
    assert.ok(leeg.rijen.every((r) => r.stand === "onbekend" && r.label === "onbekend"));
    assert.ok(leeg.meters.every((m) => m.waarde === null && m.label === "onbekend"));
  }
});

test("Apparatuur-weergave: voorbeeldwaarden zijn duidelijk demo, geen live meting", () => {
  const beeld = maakApparatuurBeeld(lees(fixture(), ctx({ source: "synthetic" })));
  assert.equal(beeld.staat, "demo");
  assert.equal(beeld.live, false);
  assert.ok(beeld.rijen.every((r) => r.stand === "demo"));
  assert.match(beeld.toelichting, /voorbeeld/i);
});

test("Apparatuur-weergave: alleen geïnstalleerd of alleen mogelijk is nooit online", () => {
  const beeld = maakApparatuurBeeld(lees());
  const audio = rij(beeld, "audio");
  assert.equal(audio.stand, "onbekend", "inventory-bewijs mag nooit online zijn");
  assert.match(audio.detail, /alleen geïnstalleerd/);
  const mogelijk = maakApparatuurBeeld(lees(fixture(), ctx()));
  assert.ok(mogelijk.rijen.every((r) => r.stand !== "online" || ["display", "input", "connection"].includes(r.kind)));
  assert.equal(standLabel("toString"), "onbekend");
  assert.equal(standLabel("__proto__"), "onbekend");
});

test("Apparatuur-weergave: leesbare tekst en labels", () => {
  const tekst = apparatuurTekst(maakApparatuurBeeld(lees(), { nu: NOW }));
  assert.match(tekst, /^Apparatuur \(online\)/);
  assert.match(tekst, /Scherm: online/);
  assert.match(tekst, /RAM: 41\.5%/);
  assert.equal(standLabel("iets-anders"), "onbekend");
  assert.equal(standLabel("geweigerd"), "geweigerd");
});
