import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  SLEUTEL, EXPORT_SOORT, LIMIET, leesIndex, leesReferentie, controleerReferentieBytes,
  legeVoorkeuren, leesVoorkeuren, voorkeurVoor, zetVoorkeur, wisVoorkeur,
  exporteerVoorkeuren, importeerVoorkeuren
} from "../ontwerpen/kern.mjs";

const hash = "a".repeat(64);
const andereHash = "b".repeat(64);
const app = "voorbeeld-app";
const item = (extra = {}) => ({ candidateId: "ronde-een", roundId: "ronde-01", version: 1,
  manifest: "ronde-een/v1/manifest.json", selectionStatus: "selected-reference", ...extra });
const index = (entries = [item()], extra = {}) => JSON.stringify({ schemaVersion: 1, appId: app, entries, ...extra });
const manifest = (extra = {}) => ({
  schemaVersion: 1, appId: app, candidateId: "ronde-een", version: 1, roundId: "ronde-01",
  parentVersion: null, generatorId: "voorbeeld-visual", model: null, createdAt: "2026-12-31",
  kind: "static-mockup", selectionStatus: "selected-reference", status: "te-beoordelen",
  assets: { reference: { path: "reference.png", sha256: hash, mediaType: "image/png", width: 100, height: 200, panels: ["mobile", "desktop"] } },
  provenance: { sourceSha256: andereHash }, review: { privacy: "passed", functional: "not-tested" },
  approval: { state: "not-approved-for-build" }, ...extra
});
const leesManifest = bron => leesReferentie(JSON.stringify(bron), app, item());
const ref = (extra = {}) => ({ appId: app, candidateId: "ronde-een", version: 1, assetSha256: hash, ...extra });

test("index valideert schema, exacte app en relatieve versie-paden", () => {
  assert.deepEqual(leesIndex(index(), app), { schemaVersion: 1, appId: app, entries: [item()] });
  assert.equal(leesIndex(index(), "andere-app"), null);
  assert.equal(leesIndex(index([], { schemaVersion: 2 }), app), null);
  assert.equal(leesIndex(index([], { appId: "https://voorbeeld.test" }), app), null);
  assert.equal(leesIndex(index([], { approval: "approved" }), app), null);
  assert.equal(leesIndex(index([item({ version: 0 })]), app), null);
  assert.equal(leesIndex(index([item({ version: NaN })]), app), null);
  assert.equal(leesIndex(index([item({ version: LIMIET.versie + 1 })]), app), null);
});

test("index weigert URL, padontsnapping, encoding, ongeldige IDs en vreemde velden", () => {
  for (const pad of ["../manifest.json", "/manifest.json", "https://voorbeeld.test/manifest.json",
    "ronde-een/v1/../manifest.json", "ronde-een%2fv1/manifest.json", "ronde-een\\v1\\manifest.json",
    "ronde-een/v1/manifest.json?token=nep", "ronde-een/v1/manifest.json#blok", "ronde-een/v2/manifest.json"]) {
    assert.equal(leesIndex(index([item({ manifest: pad })]), app), null, pad);
  }
  for (const candidateId of ["", "UPPER", "-voor", "achter-", "dubbel--streep", "__proto__", "a/../b", "één", "a".repeat(65)]) {
    assert.equal(leesIndex(index([item({ candidateId, manifest: candidateId + "/v1/manifest.json" })]), app), null);
  }
  assert.equal(leesIndex(index([item({ url: "https://voorbeeld.test" })]), app), null);
  assert.equal(leesIndex(index([item({ selectionStatus: "approved-for-build" })]), app), null);
  assert.equal({}.polluted, undefined);
});

test("index ondersteunt verschillende onveranderlijke versies, nooit dubbele versie", () => {
  const v2 = item({ version: 2, manifest: "ronde-een/v2/manifest.json", selectionStatus: "archived" });
  assert.equal(leesIndex(index([item(), v2]), app).entries.length, 2);
  assert.equal(leesIndex(index([item(), item({ selectionStatus: "archived" })]), app), null);
  assert.deepEqual(leesIndex(index([]), app).entries, []);
  assert.equal(leesIndex(index([item({ selectionStatus: "not-selected" })]), app).entries[0].selectionStatus, "not-selected");
});

test("JSON is begrensd en malformed index levert niets op", () => {
  for (const ruw of ["", "{", "null", "[]", "{}", null, 12]) assert.equal(leesIndex(ruw, app), null);
  assert.equal(leesIndex(index([], { padding: "é".repeat(LIMIET.json / 2) }), app), null);
  assert.equal(leesIndex(index(Array.from({ length: LIMIET.entries + 1 }, (_, i) =>
    item({ candidateId: "k-" + i, manifest: "k-" + i + "/v1/manifest.json" }))), app), null);
});

test("manifest projecteert alleen een onveranderlijke, onbevoegde statische referentie", () => {
  const resultaat = leesManifest(manifest({ selectionFeedback: "niet in de projectie", gevaar: "<script>nep</script>" }));
  assert.deepEqual(resultaat, {
    appId: app, candidateId: "ronde-een", roundId: "ronde-01", version: 1, parentVersion: null,
    manifestPath: "ronde-een/v1/manifest.json", assetSha256: hash, assetPath: "ronde-een/v1/reference.png",
    width: 100, height: 200, panels: ["mobile", "desktop"], mediaType: "image/png",
    generatorId: "voorbeeld-visual", model: null, createdAt: "2026-12-31", sourceSha256: andereHash,
    referenceOnly: true, functional: "not-tested"
  });
  assert.equal(resultaat.approval, undefined);
  assert.equal(resultaat.gevaar, undefined);
  assert.equal(leesReferentie(JSON.stringify(manifest()), app, item({ selectionStatus: "archived" })), null);
  assert.equal(leesReferentie(JSON.stringify(manifest()), app, item({ selectionStatus: "not-selected" })), null);
});

test("manifest weigert mismatch, niet-gekozen of actieve/bouwgoedgekeurde inhoud", () => {
  for (const verandering of [
    { appId: "ander" }, { candidateId: "ander" }, { roundId: "ander" }, { version: 2 }, { schemaVersion: 2 },
    { selectionStatus: "archived" }, { status: "approved-for-build" }, { status: "klaar" }, { status: undefined }, { kind: "interactive-demo" }, { kind: "motion-demo" },
    { approval: { state: "approved-for-build" } }, { review: { privacy: "pending", functional: "not-tested" } },
    { review: { privacy: "passed", functional: "passed" } }, { createdAt: "2026-02-31" },
    { generatorId: "https://voorbeeld.test"}, { model: "x".repeat(129) },
    { model: "https://voorbeeld.test/model" }, { model: "a@voorbeeld.test" }, { model: "<b>model</b>" },
    { model: "model:naam" }, { model: "model/naam" }, { model: "model\nnaam" }, { model: "" }, { model: " " },
    { parentVersion: 1 }, { parentVersion: -1 }, { provenance: { sourceSha256: "onbekend" } }
  ]) assert.equal(leesManifest(manifest(verandering)), null, JSON.stringify(verandering));
  assert.equal(leesManifest(manifest({ createdAt: null, model: "generieke visual 1.0" })).createdAt, null);
  assert.equal(leesManifest(manifest({ model: "Model_1.2-bèta" })).model, "Model_1.2-bèta");
  assert.equal(leesManifest(null), null);
});

test("manifest weigert andere bestandsformaten, paden, afmetingen, hashes en panelen", () => {
  const basis = manifest().assets.reference;
  for (const wijziging of [
    { path: "../reference.png" }, { path: "https://voorbeeld.test/reference.png" }, { path: "reference.svg" },
    { path: "reference.png?raw=1" }, { mediaType: "image/svg+xml" }, { mediaType: "text/html" },
    { width: 0 }, { width: 1.5 }, { height: LIMIET.pixels + 1 }, { sha256: "A".repeat(64) },
    { sha256: null }, { panels: [] }, { panels: ["mobile", "mobile"] }, { panels: ["video"] }
  ]) assert.equal(leesManifest(manifest({ assets: { reference: { ...basis, ...wijziging } } })), null, JSON.stringify(wijziging));
});

// Synthetische bytefixture: alleen PNG-signatuur/IHDR; geen echte afbeelding of decoderclaim.
function headerBytes(w = 1, h = 2) {
  const b = Buffer.alloc(33);
  Buffer.from([137,80,78,71,13,10,26,10]).copy(b);
  b.writeUInt32BE(13, 8); b.write("IHDR", 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return b;
}
const sha = bytes => createHash("sha256").update(bytes).digest("hex");

test("controle van geselecteerde bytes: hash, signatuur, header, afmetingen en omvang", async () => {
  const b = headerBytes();
  const r = { mediaType: "image/png", width: 1, height: 2, assetSha256: sha(b) };
  assert.equal(await controleerReferentieBytes(b, r), true);
  assert.equal(await controleerReferentieBytes(b, { ...r, assetSha256: andereHash }), false);
  assert.equal(await controleerReferentieBytes(b, { ...r, width: 2 }), false);
  assert.equal(await controleerReferentieBytes(b, { ...r, mediaType: "image/svg+xml" }), false);
  const vervalst = Buffer.from(b); vervalst[0] = 0;
  assert.equal(await controleerReferentieBytes(vervalst, { ...r, assetSha256: sha(vervalst) }), false);
  const kapot = Buffer.from(b); kapot.writeUInt32BE(12, 8);
  assert.equal(await controleerReferentieBytes(kapot, { ...r, assetSha256: sha(kapot) }), false);
  assert.equal(await controleerReferentieBytes(b.subarray(0, 32), r), false);
  assert.equal(await controleerReferentieBytes(new Uint8Array(LIMIET.png + 1), r), false);
  assert.equal(await controleerReferentieBytes("not-bytes", r), false);
});

test("ratings, favoriet en feedback blijven onveranderlijk lokaal per app/versie/hash", () => {
  const leeg = legeVoorkeuren();
  const eerste = zetVoorkeur(leeg, ref(), { favoriet: true, scores: { stijl: 5 }, opmerking: "synthetische notitie" });
  assert.deepEqual(leeg.entries, []);
  assert.equal(voorkeurVoor(eerste, ref()).scores.stijl, 5);
  assert.equal(voorkeurVoor(eerste, ref()).scores.helderheid, null);
  const tweede = zetVoorkeur(eerste, ref(), { scores: { gemak: 4 }, keuze: "verfijnen" });
  assert.deepEqual(voorkeurVoor(tweede, ref()).scores, { helderheid: null, stijl: 5, gemak: 4 });
  assert.equal(voorkeurVoor(eerste, ref()).scores.gemak, null);
  const nieuw = zetVoorkeur(tweede, ref({ version: 2 }), { favoriet: false });
  assert.equal(nieuw.entries.length, 2);
  const ander = zetVoorkeur(nieuw, ref({ appId: "andere-app" }), { favoriet: true });
  assert.equal(ander.entries.length, 3);
  assert.deepEqual(leesVoorkeuren(JSON.stringify(ander)), ander);
  assert.equal(voorkeurVoor(ander, ref({ assetSha256: andereHash })), null);
  assert.equal(zetVoorkeur(ander, ref({ assetSha256: andereHash }), { favoriet: true }), null);
  assert.equal(wisVoorkeur(ander, ref({ assetSha256: andereHash })).entries.length, 3);
  assert.equal(wisVoorkeur(ander, ref()).entries.length, 2);
});

test("ongeldige voorkeur, approval, HTML-uitvoering of veldinjectie kan geen state muteren", () => {
  const leeg = legeVoorkeuren();
  for (const patch of [
    { scores: { stijl: 0 } }, { scores: { stijl: 6 } }, { scores: { stijl: "5" } }, { scores: { stijl: 4.5 } },
    { scores: { ander: 5 } }, { scores: null }, { scores: [] }, { favoriet: "true" },
    { keuze: "approved-for-build" }, { approval: "approved" }, { deploy: true },
    { appId: "ander" }, { opmerking: "a".repeat(LIMIET.opmerking + 1) },
    { afwijzingsreden: "a".repeat(LIMIET.reden + 1) }, { opmerking: "nep\x00geheim" },
    JSON.parse('{"__proto__":{"polluted":true}}'), null, []
  ]) assert.equal(zetVoorkeur(leeg, ref(), patch), null, JSON.stringify(patch));
  assert.equal(zetVoorkeur(leeg, ref({ appId: "../app" }), { favoriet: true }), null);
  assert.equal(zetVoorkeur(leeg, ref({ assetSha256: "nep" }), { favoriet: true }), null);
  assert.equal({}.polluted, undefined);
  assert.deepEqual(leeg.entries, []);
  // Vrije tekst is lokale tekstdata, geen URL of gerenderd HTML.
  assert.equal(voorkeurVoor(zetVoorkeur(leeg, ref(), { opmerking: "<b>tekst</b>" }), ref()).opmerking, "<b>tekst</b>");
});

test("lokale state wordt strikt gelezen en onbekende velden, dubbels of verkeerde sleutel worden geweigerd", () => {
  const geldig = zetVoorkeur(legeVoorkeuren(), ref(), {});
  const r = geldig.entries[0];
  for (const stand of [
    null, {}, { ...geldig, soort: "andere-app-state" }, { ...geldig, schemaVersion: 2 },
    { ...geldig, approval: true }, { ...geldig, entries: [{ ...r, extra: 1 }] },
    { ...geldig, entries: [r, r] }, { ...geldig, entries: [r, { ...r, assetSha256: andereHash }] },
    { ...geldig, entries: [{ ...r, scores: { stijl: 5 } }] }
  ]) assert.equal(leesVoorkeuren(JSON.stringify(stand)), null);
  assert.equal(leesVoorkeuren("geen JSON"), null);
  assert.equal(legeVoorkeuren().soort, SLEUTEL);
});

test("export bevat uitsluitend gestructureerde voorkeuren; lokale notities en URLs gaan niet mee", () => {
  const x = zetVoorkeur(legeVoorkeuren(), ref(), {
    favoriet: true, scores: { stijl: 4 }, keuze: "afwijzen",
    opmerking: "https://voorbeeld.test/privé?token=synthetisch", afwijzingsreden: "geheime neptekst"
  });
  const json = exporteerVoorkeuren(x);
  assert.equal(JSON.parse(json).soort, EXPORT_SOORT);
  for (const verboden of ["token", "geheime", "opmerking", "afwijzingsreden", "https://", "approval"]) assert(!json.includes(verboden));
  assert.equal(leesVoorkeuren(json), null);
  const y = importeerVoorkeuren(legeVoorkeuren(), json);
  const voorkeur = voorkeurVoor(y, ref());
  assert.equal(voorkeur.scores.stijl, 4);
  assert.equal(voorkeur.keuze, "afwijzen");
  assert.equal(voorkeur.opmerking, "");
});

test("import vult aan, lokale voorkeur wint, herimport heeft geen bijwerkingen, mismatch weigert alles", () => {
  const x = zetVoorkeur(legeVoorkeuren(), ref(), { favoriet: true, opmerking: "lokaal" });
  let y = zetVoorkeur(legeVoorkeuren(), ref(), { favoriet: false });
  y = zetVoorkeur(y, ref({ candidateId: "nieuw" }), { scores: { helderheid: 5 } });
  const geëxporteerd = exporteerVoorkeuren(y);
  const z = importeerVoorkeuren(x, geëxporteerd);
  assert.equal(z.entries.length, 2);
  assert.equal(voorkeurVoor(z, ref()).favoriet, true);
  assert.equal(voorkeurVoor(z, ref()).opmerking, "lokaal");
  assert.equal(voorkeurVoor(z, ref({ candidateId: "nieuw" })).scores.helderheid, 5);
  assert.deepEqual(importeerVoorkeuren(z, geëxporteerd), z);
  const fout = { ...JSON.parse(geëxporteerd), entries: [JSON.parse(geëxporteerd).entries[1], { ...JSON.parse(geëxporteerd).entries[0], assetSha256: andereHash }] };
  assert.equal(importeerVoorkeuren(x, JSON.stringify(fout)), null);
  assert.equal(x.entries.length, 1);
  assert.equal(importeerVoorkeuren(x, JSON.stringify(x)), null);
  assert.equal(importeerVoorkeuren(x, "{"), null);
  assert.equal(importeerVoorkeuren(x, JSON.stringify({ ...JSON.parse(geëxporteerd), entries: [JSON.parse(geëxporteerd).entries[0], { ...JSON.parse(geëxporteerd).entries[1], opmerking: "niet toegestaan" }] })), null);
});

test("entry- en UTF-8-bytebudget stopt onbeperkte voorkeurengroei en import", () => {
  const r = zetVoorkeur(legeVoorkeuren(), ref(), {}).entries[0];
  const max = { soort: SLEUTEL, schemaVersion: 1, entries: Array.from({ length: LIMIET.entries }, (_, i) => ({ ...r, candidateId: "keuze-" + i })) };
  assert.equal(leesVoorkeuren(JSON.stringify(max)).entries.length, LIMIET.entries);
  assert.equal(zetVoorkeur(max, ref(), {}), null);
  const meer = zetVoorkeur(legeVoorkeuren(), ref(), {});
  assert.equal(importeerVoorkeuren(max, exporteerVoorkeuren(meer)), null);
  const groot = { ...max, entries: max.entries.map(x => ({ ...x, opmerking: "é".repeat(LIMIET.opmerking), afwijzingsreden: "é".repeat(LIMIET.reden) })) };
  assert.equal(leesVoorkeuren(JSON.stringify(groot)), null);
  assert.equal(exporteerVoorkeuren(groot), null);
});
