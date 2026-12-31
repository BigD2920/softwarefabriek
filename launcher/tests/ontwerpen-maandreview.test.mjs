import test from "node:test";
import assert from "node:assert/strict";
import {
  SLEUTEL, EXPORT_SOORT, TIJDZONE, LEASE_MS, maandSleutel, laatsteVoltooideMaand,
  maakMaandregister, leesMaandregister, planMaandreview, reserveerMaandreview,
  markeerReconciliatie, bevestigMaandreview, exporteerMaandreviews, leesMaandreviewExport, importeerMaandreviewExport
} from "../ontwerpen/maandreview.mjs";

const tijd = iso => Date.parse(iso);
const lid = "ledger-" + "0".repeat(32);
const wid = "worker-" + "1".repeat(32);
const ander = "worker-" + "2".repeat(32);
const rid = n => "res-" + n.toString(16).padStart(32, "0");
const H = "a".repeat(64), P = "b".repeat(64), R = "c".repeat(64);
const start = tijd("2026-01-03T08:00:00Z");
const basisNu = tijd("2026-03-01T10:00:00Z");
const maak = (extra = {}) => maakMaandregister({ ledgerId: lid, workerId: wid, eersteMaand: "2026-01", createdAt: start, ...extra });
const ctx = (r, extra = {}) => ({ ledgerId: lid, workerId: wid, enabled: true, expectedRevision: r.revision, ...extra });
const ack = (id = rid(1), extra = {}) => ({ reservationId: id, outcome: "klaar", reportSha256: H,
  delivery: "niet-verstuurd", deliveryProofSha256: null, reconcileProofSha256: null, ...extra });
const lees = r => leesMaandregister(JSON.stringify(r), lid, wid, r.revision);
const reserve = (r = maak(), n = 1, now = basisNu) => reserveerMaandreview(r, ctx(r), now, rid(n));
const klaar = (r = reserve(), a = ack(), now = basisNu + 1) => bevestigMaandreview(r, ctx(r), now, a);

test("vorige VOLLEDIGE maand op Brusselse winter-/zomer-/jaargrens, geen vroegtijdige review", () => {
  assert.equal(TIJDZONE, "Europe/Brussels");
  const cases = [
    ["2026-12-31T17:00:00Z", "2026-11"], // 18u, lopende december nog niet af.
    ["2026-12-31T22:59:59.999Z", "2026-11"],
    ["2026-12-31T23:00:00.000Z", "2026-12"],
    ["2026-06-30T21:59:59.999Z", "2026-05"],
    ["2026-06-30T22:00:00.000Z", "2026-06"],
    ["2026-03-31T22:00:00.000Z", "2026-03"], // na overgang naar zomertijd
    ["2026-10-31T22:59:59.999Z", "2026-09"], // na overgang naar wintertijd
    ["2026-10-31T23:00:00.000Z", "2026-10"],
    ["2028-02-29T22:59:59.999Z", "2028-01"],
    ["2028-02-29T23:00:00.000Z", "2028-02"],
    ["2027-02-28T23:00:00.000Z", "2027-02"]
  ];
  for (const [iso, verwacht] of cases) assert.equal(laatsteVoltooideMaand(tijd(iso)), verwacht, iso);
  assert.equal(maandSleutel("2026-12"), "design-review:2026-12");
  for (const x of ["2026-00", "2026-13", "26-1", "2026-12\n", null, 2]) assert.equal(maandSleutel(x), null);
  for (const x of [NaN, Infinity, null, "2026-12-31T23:00:00Z", tijd("1999-12-30T00:00:00Z")]) assert.equal(laatsteVoltooideMaand(x), null);
});

test("expliciete startmaand en aangewezen worker; geen register bij slechte of privéconfig", () => {
  const r = maak();
  assert.equal(r.soort, SLEUTEL);
  assert.equal(r.mode, "single-worker-local");
  assert.equal(r.revision, 0);
  assert.equal(r.entries.length, 0);
  assert.deepEqual(lees(r), r);
  assert.equal(planMaandreview(r, ctx(r), start).actie, "geen"); // januari is nog in uitvoering
  assert.equal(maak({ eersteMaand: "2026-02" }), null); // toekomst bij aanmaak
  assert.equal(maakMaandregister({}), null);
  for (const x of [null, { workerId: "persoon@voorbeeld.test" }, { workerId: "https://voorbeeld.test" },
    { ledgerId: "ledger-geheim" }, { createdAt: "2026-01-03" }, { eersteMaand: "../2026-01" },
    { firstName: "synthetisch" }, { enabled: true }]) assert.equal(x === null ? maakMaandregister(null) : maak(x), null, JSON.stringify(x));
  assert.equal(leesMaandregister(JSON.stringify(r), lid, ander, 0), null);
  assert.equal(leesMaandregister(JSON.stringify(r), lid, wid, 1), null);
  assert.equal(planMaandreview(null, ctx(r), basisNu).actie, "geblokkeerd");
});

test("één aangewezen worker; scheduler standaard uit en trusted revision verplicht", () => {
  const r = maak();
  for (const c of [null, {}, ctx(r, { workerId: ander }), ctx(r, { ledgerId: "ledger-" + "3".repeat(32) }),
    ctx(r, { enabled: false }), ctx(r, { expectedRevision: 1 }), ctx(r, { secret: "nep" })]) {
    assert.equal(planMaandreview(r, c, basisNu).actie, "geblokkeerd", JSON.stringify(c));
    assert.equal(reserveerMaandreview(r, c, basisNu, rid(1)), null);
  }
  assert.equal(planMaandreview(r, ctx(r), start - 1).actie, "geblokkeerd"); // klok terug
  assert.deepEqual(planMaandreview(r, ctx(r), basisNu), { actie: "reserveren", reden: "oudste-ontbrekende-maand",
    maand: "2026-01", key: "design-review:2026-01" });
});

test("catch-up doet oudste ontbrekende maand, exact één reservation, dan volgende na ack", () => {
  const leeg = maak();
  const r = reserve(leeg);
  assert.equal(leeg.entries.length, 0);
  assert.equal(r.revision, 1);
  assert.equal(r.entries[0].state, "reserved");
  assert.equal(r.entries[0].key, "design-review:2026-01");
  assert.equal(r.entries[0].leaseUntil, basisNu + LEASE_MS);
  assert.equal(reserve(r, 2), null);
  assert.equal(reserveerMaandreview(leeg, ctx(leeg), basisNu, "persoon@voorbeeld.test"), null);
  assert.equal(planMaandreview(r, ctx(r), basisNu).actie, "reconcilieren");
  const a = klaar(r);
  assert.equal(a.revision, 2);
  assert.equal(a.entries[0].state, "acknowledged");
  assert.equal(planMaandreview(a, ctx(a), basisNu + 2).maand, "2026-02");
  assert.equal(reserve(a, 1, basisNu + 2), null); // reservation ID nooit hergebruiken
  const b = reserve(a, 2, basisNu + 2);
  assert.equal(b.entries[1].key, "design-review:2026-02");
  const c = klaar(b, ack(rid(2), { outcome: "leeg" }), basisNu + 3);
  assert.equal(c.entries[1].outcome, "leeg");
  assert.equal(planMaandreview(c, ctx(c), basisNu + 3).actie, "geen");
  assert.equal(planMaandreview(c, ctx(c), tijd("2026-04-01T00:00:00Z")).maand, "2026-03");
});

test("stale revision of klok blokkeert ook een plausibele oude snapshot", () => {
  const oud = maak(), nieuw = reserve(oud), a = klaar(nieuw);
  assert.equal(leesMaandregister(JSON.stringify(oud), lid, wid, a.revision), null);
  assert.equal(planMaandreview(oud, ctx(a), basisNu + 2).actie, "geblokkeerd");
  assert.equal(reserveerMaandreview(oud, ctx(a), basisNu + 2, rid(3)), null);
  assert.equal(planMaandreview(a, ctx(a), basisNu).actie, "geblokkeerd");
  assert.equal(leesMaandregister(JSON.stringify({ ...a, revision: 0 }), lid, wid, 0), null);
  assert.deepEqual(lees(a), a);
});

test("restart in reserved status leidt nooit tot tweede run, ook niet vóór leaseverval", () => {
  const r = lees(reserve());
  assert.equal(r.entries[0].state, "reserved");
  assert.equal(planMaandreview(r, ctx(r), basisNu + 1).actie, "reconcilieren");
  assert.equal(planMaandreview(r, ctx(r), basisNu + LEASE_MS).actie, "reconcilieren");
  assert.equal(reserve(r, 4, basisNu + LEASE_MS + 1), null);
  assert.equal(klaar(r, ack(), basisNu + LEASE_MS), null); // lease exact verstreken
  assert.equal(markeerReconciliatie(r, ctx(r), basisNu + LEASE_MS, rid(2)), null);
  const rec = markeerReconciliatie(r, ctx(r), basisNu + LEASE_MS, rid(1));
  assert.equal(rec.revision, 2);
  assert.equal(rec.entries[0].state, "reconcile");
  assert.equal(rec.entries[0].leaseUntil, r.entries[0].leaseUntil);
  assert.deepEqual(markeerReconciliatie(rec, ctx(rec), basisNu + LEASE_MS + 1, rid(1)), rec);
  assert.equal(klaar(rec, ack(), basisNu + LEASE_MS + 1), null); // verplicht bewijs
  const a = klaar(rec, ack(rid(1), { reconcileProofSha256: R }), basisNu + LEASE_MS + 1);
  assert.equal(a.entries[0].state, "acknowledged");
  assert.equal(a.entries[0].reconcileProofSha256, R);
  assert.equal(a.revision, 3);
  assert.equal(planMaandreview(a, ctx(a), basisNu + LEASE_MS + 1).maand, "2026-02");
});

test("ack houdt één resultaat, exact token en bewijs; herhaalde ack is idempotent", () => {
  const r = reserve();
  const bevestiging = ack(rid(1), { delivery: "verstuurd", deliveryProofSha256: P });
  assert.equal(klaar(r, ack(rid(2))), null);
  assert.equal(klaar(r, { ...bevestiging, deliveryProofSha256: null }), null);
  assert.equal(klaar(r, { ...bevestiging, reportSha256: "onbekend" }), null);
  assert.equal(klaar(r, { ...bevestiging, reconcileProofSha256: R }), null); // eerst markeren
  assert.equal(klaar(r, { ...bevestiging, privateNote: "nep" }), null);
  const a = klaar(r, bevestiging);
  assert.equal(a.entries[0].delivery, "verstuurd");
  assert.equal(a.entries[0].deliveryProofSha256, P);
  assert.deepEqual(klaar(a, bevestiging, basisNu + 2), a);
  assert.equal(klaar(a, { ...bevestiging, reportSha256: R }, basisNu + 2), null);
  assert.equal(klaar(a, { ...bevestiging, delivery: "niet-verstuurd", deliveryProofSha256: null }, basisNu + 2), null);
  assert.equal(markeerReconciliatie(a, ctx(a), basisNu + 2, rid(1)), null);
});

test("onbekende bezorging is geen normale ack; expliciet gereconcilieerd uitstel speelt niets opnieuw af", () => {
  const r = reserve();
  assert.equal(klaar(r, ack(rid(1), { delivery: "onbekend" })), null);
  const rec = markeerReconciliatie(r, ctx(r), basisNu + 1, rid(1));
  assert.equal(klaar(rec, ack(rid(1), { delivery: "onbekend", reconcileProofSha256: R }), basisNu + 2), null);
  const a = klaar(rec, ack(rid(1), { outcome: "uitgesteld", delivery: "onbekend", reconcileProofSha256: R }), basisNu + 2);
  assert.equal(a.entries[0].outcome, "uitgesteld");
  assert.equal(a.entries[0].delivery, "onbekend");
  assert.equal(planMaandreview(a, ctx(a), basisNu + 2).maand, "2026-02");
  assert.equal(reserve(a, 1, basisNu + 2), null);
});

test("strict schema, duplicaat, gat, ongeldige tijd en corrupte state falen gesloten", () => {
  const a = klaar();
  const b = klaar(reserve(a, 2, basisNu + 2), ack(rid(2)), basisNu + 3);
  for (const mutant of [
    { ...b, schemaVersion: 2 }, { ...b, mode: "shared" }, { ...b, privateNote: "nep" },
    { ...b, entries: [b.entries[0], b.entries[0]] },
    { ...b, entries: [b.entries[0], { ...b.entries[1], reservationId: rid(1) }] },
    { ...b, entries: [b.entries[1]] }, // gat
    { ...b, entries: [b.entries[0], { ...b.entries[1], key: "design-review:2026-03", maand: "2026-03" }] },
    { ...b, entries: [b.entries[0], { ...b.entries[1], leaseUntil: basisNu }] },
    { ...b, entries: [b.entries[0], { ...b.entries[1], ackAt: b.entries[1].leaseUntil }] },
    { ...b, entries: [b.entries[0], { ...b.entries[1], state: "reserved" }] },
    { ...b, entries: [b.entries[0], { ...b.entries[1], reportSha256: "secret" }] },
    { ...b, entries: [b.entries[0], { ...b.entries[1], workerId: wid }] },
    { ...b, entries: [b.entries[0], { ...b.entries[1], reservedAt: basisNu - 1 }] },
    { ...b, revision: 1 }
  ]) {
    assert.equal(lees(mutant), null, JSON.stringify(mutant));
    assert.equal(planMaandreview(mutant, ctx(mutant), basisNu + 4).actie, "geblokkeerd");
  }
  for (const x of ["", "null", "[]", "{}", "{", "é".repeat(256 * 1024)]) assert.equal(leesMaandregister(x, lid, wid, 0), null);
});

test("export/import is bewuste alleen-lezen geschiedenis, nooit workerrol, lease of replay", () => {
  const compleet = klaar();
  const pending = reserve(compleet, 2, basisNu + 2);
  const uitvoer = exporteerMaandreviews(pending);
  assert(uitvoer);
  for (const verboden of ["workerId", "reservationId", "leaseUntil", "reconcileProofSha256", "privateNote", wid, rid(1), rid(2)]) assert(!uitvoer.includes(verboden), verboden);
  const importView = leesMaandreviewExport(uitvoer);
  assert.equal(importView.soort, EXPORT_SOORT);
  assert.equal(importView.mode, "read-only");
  assert.equal(importView.entries.length, 1); // pending nog niet als klaar exporteren
  assert.equal(importView.entries[0].reportSha256, H);
  assert.equal(importView.revision, pending.revision);
  assert.deepEqual(leesMaandreviewExport(uitvoer), importView);
  assert.equal(leesMaandregister(uitvoer, lid, wid, pending.revision), null);
  assert.equal(planMaandreview(importView, ctx(pending), basisNu + 3).actie, "geblokkeerd");
  assert.equal(reserveerMaandreview(importView, ctx(pending), basisNu + 3, rid(3)), null);
  assert.equal(bevestigMaandreview(importView, ctx(pending), basisNu + 3, ack(rid(2))), null);
  assert.equal(exporteerMaandreviews(importView), null);
  assert.equal(leesMaandreviewExport(JSON.stringify(pending)), null);
  assert.equal(exporteerMaandreviews(maak()) !== null, true);
});

test("viewerimport is idempotent en weigert een stale of herschreven geschiedenis", () => {
  const x = klaar(), y = klaar(reserve(x, 2, basisNu + 2), ack(rid(2), { outcome: "leeg" }), basisNu + 3);
  const xJson = exporteerMaandreviews(x), yJson = exporteerMaandreviews(y);
  const xView = importeerMaandreviewExport(null, xJson);
  const yView = importeerMaandreviewExport(xView, yJson);
  assert.equal(yView.entries.length, 2);
  assert.deepEqual(importeerMaandreviewExport(yView, yJson), yView);
  assert.equal(importeerMaandreviewExport(yView, xJson), null); // downgrade
  assert.equal(importeerMaandreviewExport({}, yJson), null);
  const vervalst = { ...yView, entries: [{ ...yView.entries[0], reportSha256: P }, yView.entries[1]] };
  assert.equal(importeerMaandreviewExport(xView, JSON.stringify(vervalst)), null);
  const anderLedger = { ...yView, ledgerId: "ledger-" + "7".repeat(32) };
  assert.equal(importeerMaandreviewExport(xView, JSON.stringify(anderLedger)), null);
  assert.equal(importeerMaandreviewExport(yView, JSON.stringify({ ...yView, asOf: yView.asOf + 1 })), null);
  assert.equal(planMaandreview(yView, ctx(y), basisNu + 4).actie, "geblokkeerd");
});

test("tampered export, ongeldige status, dubbele maand en niet-opaque informatie worden geweigerd", () => {
  const o = JSON.parse(exporteerMaandreviews(klaar()));
  const e = o.entries[0];
  for (const f of [
    { ...o, mode: "single-worker-local" }, { ...o, workerId: wid }, { ...o, ledgerId: "persoon@voorbeeld.test" },
    { ...o, asOf: basisNu - 1 }, { ...o, revision: 0 }, { ...o, entries: [e,e] },
    { ...o, entries: [{ ...e, state: "approved-for-build" }] },
    { ...o, entries: [{ ...e, delivery: "onbekend" }] },
    { ...o, entries: [{ ...e, reportSha256: "https://voorbeeld.test" }] },
    { ...o, entries: [{ ...e, key: "design-review:2026-02" }] },
    { ...o, entries: [{ ...e, note: "nep privégegeven" }] }
  ]) assert.equal(leesMaandreviewExport(JSON.stringify(f)), null);
});

test("registergrens vraagt bewuste migratie in plaats van oude maanden weg te gooien", () => {
  const nu = tijd("2026-01-01T12:00:00Z");
  let r = maak({ eersteMaand: "2001-01", createdAt: tijd("2001-01-01T08:00:00Z") });
  for (let i=1;i<=240;i++) {
    r = reserve(r, i, nu + i * 2);
    assert(r);
    r = klaar(r, ack(rid(i), { outcome: "leeg" }), nu + i * 2 + 1);
    assert(r);
  }
  assert.equal(r.entries.length, 240);
  assert.deepEqual(planMaandreview(r, ctx(r), nu + 481),
    { actie: "geblokkeerd", reden: "register-vol", maand: null, key: null });
  assert.equal(reserve(r, 241, nu + 482), null);
  assert.equal(lees(r).entries.length, 240);
});
