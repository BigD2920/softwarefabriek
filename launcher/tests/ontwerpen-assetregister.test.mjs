import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, realpath, writeFile, readFile, symlink, link, cp, lstat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { maakJobHunterAssetregister, JOBHUNTER_CATALOGUS_PAD, AssetregisterFout } from "../ontwerpen/assetregister.mjs";

const ids = ["r01-04-folio","r01-05-terminal","r01-07-nordic","r01-08-focus","r01-09-zine","r01-11-scandinavian","r01-14-lolas-studio","r01-15-signal","r01-17-lolas-lounge","r02-01-folio-focus","r02-02-signal-terminal","r02-03-nordic-lola","r02-04-lounge-ink"];
const indexFixture = JSON.stringify({
  schemaVersion: 1, appId: "jobhunter", entries: ids.map(candidateId => ({
    candidateId, roundId: candidateId.startsWith("r01") ? "ronde-01" : "ronde-02", version: 1,
    manifest: candidateId + "/v1/manifest.json", selectionStatus: "selected-reference"
  }))
}, null, 2) + "\n";
// Exact eerste gepinde publieke manifest uit #630; de test-PNG blijft bewust fictief.
const manifestFixture = "{\n  \"schemaVersion\": 1,\n  \"appId\": \"jobhunter\",\n  \"roundId\": \"ronde-01\",\n  \"candidateId\": \"r01-04-folio\",\n  \"version\": 1,\n  \"parentVersion\": null,\n  \"baseCommit\": null,\n  \"promptHash\": null,\n  \"fixtureHash\": null,\n  \"generatorId\": \"google-ai-studio\",\n  \"model\": \"gemini-nano-banana-3\",\n  \"createdAt\": \"2026-12-31\",\n  \"kind\": \"static-mockup\",\n  \"assets\": {\n    \"reference\": {\n      \"path\": \"reference.png\",\n      \"sha256\": \"8fe582fc87dfe1a27edee552a536ede6172cabf64c047c0395c2a1ceef218e90\",\n      \"mediaType\": \"image/png\",\n      \"width\": 516,\n      \"height\": 1160,\n      \"panels\": [\n        \"mobile\"\n      ]\n    },\n    \"mobile\": null,\n    \"desktop\": null,\n    \"tokens\": null\n  },\n  \"review\": {\n    \"privacy\": \"passed\",\n    \"accessibility\": \"pending\",\n    \"functional\": \"not-tested\",\n    \"independent\": \"pending\",\n    \"privacyEvidence\": \"Visuele controle geselecteerd origineel paneel: uitsluitend fictieve vacatures en generieke ontwerpvoorbeelden, geen echte accountgegevens, geheime sleutels, trackerlinks of persoonsgegevens.\"\n  },\n  \"provenance\": {\n    \"origin\": \"synthetic-gen-image\",\n    \"licence\": \"not-declared\",\n    \"transform\": \"pixel-preserving-panel-extraction\",\n    \"sourceName\": \"JobHunter concepten ronde 01 – optie 04 Folio\",\n    \"sourceSha256\": \"7e2129004edfedc61033d062c3b2b88819566498766d7c9e80c3cd266b6ae90a\",\n    \"missingMetadataReason\": \"Bronbeeld uit conceptwedstrijd, geen exacte vastgelegde bronprompt-/fixturehash of basiscommit. Kosten niet gemeten; geen betaalactie uitgevoerd. Gebruiker gaf toestemming de gekozen beelden in eigen repo te bewaren. Geen licentieclaim.\",\n    \"sourceCrop\": \"516x1160+1630+320\",\n    \"providerMethod\": \"Google AI Studio browser, Nano Banana 3 (2K), Gemini Hydrogen conceptbrief\"\n  },\n  \"cost\": {\n    \"maxEur\": 0,\n    \"actualEur\": null\n  },\n  \"selectionStatus\": \"selected-reference\",\n  \"selectionFeedback\": \"Warm papier, dossiers en typografie aantrekkelijk.\",\n  \"status\": \"te-beoordelen\",\n  \"approval\": {\n    \"state\": \"not-approved-for-build\"\n  }\n}\n";
const rel = "r01-04-folio/v1";
const jsonLimiet = 256 * 1024;
const pngLimiet = 2 * 1024 * 1024;
const hash = b => createHash("sha256").update(b).digest("hex");
async function tmp(t) {
  const basis = await realpath(await mkdtemp(join(tmpdir(), "jh-assetregister-")));
  t.after(() => rm(basis, { recursive: true, force: true }));
  return basis;
}
async function fixture(t, { index = true, manifest = false } = {}) {
  const root = await tmp(t);
  const catalogus = join(root, "catalogus");
  await mkdir(join(catalogus, rel), { recursive: true });
  if (index) await writeFile(join(catalogus, "index.json"), indexFixture);
  if (manifest) await writeFile(join(catalogus, rel, "manifest.json"), manifestFixture);
  return { root, catalogus, opties: { projectRoot: root, catalogusPad: "catalogus" } };
}
const fout = (hoofdcode, extra) => error => {
  assert(error instanceof AssetregisterFout);
  assert.equal(error.message, "Ontwerpbestanden niet beschikbaar.");
  if (hoofdcode) assert.equal(error.code, hoofdcode);
  if (extra) assert(!error.message.includes(extra));
  return true;
};
async function maakLink(t, bron, doel, type) {
  try { await symlink(bron, doel, type); }
  catch (error) {
    if (process.platform === "win32" && ["EPERM", "EACCES", "ENOSYS"].includes(error.code)) {
      t.skip("Windows-symlinkprivilege ontbreekt in deze testomgeving");
      return false;
    }
    throw error;
  }
  return true;
}

test("weigert ongeldige serverconfiguratie en niet-canonieke cataloguspaden", async () => {
  for (const opties of [null, [], {}, { projectRoot: "relative" }, { projectRoot: resolve(".") + "/.." },
    { projectRoot: resolve("."), eenExtraOptie: true }]) {
    await assert.rejects(maakJobHunterAssetregister(opties), fout("CONFIG"));
  }
  for (const pad of ["", "/", "../catalogus", "catalogus/../catalogus", "./catalogus", "docs//catalogus",
    "docs/catalogus/", "https://example.invalid", "C:\\catalogus", "catalogus\\sub", "%2e%2e",
    "catalogus?x=1", "catalogus#x", "catalogus/.. ", "catalogus\x00"]) {
    await assert.rejects(maakJobHunterAssetregister({ projectRoot: resolve("."), catalogusPad: pad }), fout("CONFIG"), pad);
  }
});
test("catalogus of eerste manifest ontbreekt: geen gedeeltelijk resultaat en geen padlek", async t => {
  const { root, opties } = await fixture(t);
  await assert.rejects(maakJobHunterAssetregister(opties), fout("BESTAND", root));
  await assert.rejects(maakJobHunterAssetregister({ ...opties, catalogusPad: "niet-bestaand" }), fout("BESTAND", root));
});
test("index met toegevoegde referentie of veranderde selectie wordt geweigerd", async t => {
  const { catalogus, opties } = await fixture(t);
  const index = JSON.parse(indexFixture);
  index.entries.push({ candidateId: "extra", roundId: "ronde-03", version: 1, manifest: "extra/v1/manifest.json", selectionStatus: "selected-reference" });
  await writeFile(join(catalogus, "index.json"), JSON.stringify(index));
  await assert.rejects(maakJobHunterAssetregister(opties), fout("INTEGRITEIT"));
  index.entries.pop();
  index.entries[0].selectionStatus = "not-selected";
  index.entries[0].manifest = "../index.json";
  await writeFile(join(catalogus, "index.json"), JSON.stringify(index));
  await assert.rejects(maakJobHunterAssetregister(opties), fout("INTEGRITEIT"));
});
test("lege en oversized index worden vóór verwerking geweigerd", async t => {
  const { catalogus, opties } = await fixture(t);
  for (const inhoud of ["", Buffer.alloc(jsonLimiet + 1)]) {
    await writeFile(join(catalogus, "index.json"), inhoud);
    await assert.rejects(maakJobHunterAssetregister(opties), fout("GROOTTE"));
  }
});
test("een map als index of hardlink naar identieke index wordt afgewezen", async t => {
  const { root, catalogus, opties } = await fixture(t, { index: false });
  await mkdir(join(catalogus, "index.json"));
  await assert.rejects(maakJobHunterAssetregister(opties), fout("PAD"));
  await rm(join(catalogus, "index.json"), { recursive: true });
  const buiten = join(root, "andere-index.json");
  await writeFile(buiten, indexFixture);
  await link(buiten, join(catalogus, "index.json"));
  await assert.rejects(maakJobHunterAssetregister(opties), fout("PAD"));
});
test("een symlink naar identieke index wordt afgewezen", async t => {
  const { root, catalogus, opties } = await fixture(t, { index: false });
  const target = join(root, "andere-index.json");
  await writeFile(target, indexFixture);
  if (!await maakLink(t, target, join(catalogus, "index.json"), "file")) return;
  await assert.rejects(maakJobHunterAssetregister(opties), fout("PAD"));
});
test("symlink van catalogusmap en projectroot afgewezen", async t => {
  const { root, catalogus } = await fixture(t);
  const alias = join(root, "alias");
  if (!await maakLink(t, catalogus, alias, "dir")) return;
  await assert.rejects(maakJobHunterAssetregister({ projectRoot: root, catalogusPad: "alias" }), fout("PAD"));
  await assert.rejects(maakJobHunterAssetregister({ projectRoot: alias, catalogusPad: "catalogus" }), fout("PAD"));
});
test("zelfs byte-identieke manifest symlink en kandidaatmap-symlink afgewezen", async t => {
  const { root, catalogus, opties } = await fixture(t);
  const target = join(root, "manifest.json");
  await writeFile(target, manifestFixture);
  if (!await maakLink(t, target, join(catalogus, rel, "manifest.json"), "file")) return;
  await assert.rejects(maakJobHunterAssetregister(opties), fout("PAD"));
  const buiten = join(root, "kandidaat");
  await mkdir(join(buiten, "v1"), { recursive: true });
  await writeFile(join(buiten, "v1", "manifest.json"), manifestFixture);
  await rm(join(catalogus, "r01-04-folio"), { recursive: true });
  if (!await maakLink(t, buiten, join(catalogus, "r01-04-folio"), "dir")) return;
  await assert.rejects(maakJobHunterAssetregister(opties), fout("PAD"));
});
test("manifest: geen wijziging van assetpad, status, goedkeuring, hash of vrije extra metadata", async t => {
  const { catalogus, opties } = await fixture(t);
  const manifest = JSON.parse(manifestFixture);
  for (const wijziging of [
    { assets: { ...manifest.assets, reference: { ...manifest.assets.reference, path: "../../private.png" } } },
    { status: "goedgekeurd" }, { approval: { state: "approved-for-build" } },
    { provenance: { ...manifest.provenance, sourceName: "https://example.invalid" } },
    { assets: { ...manifest.assets, reference: { ...manifest.assets.reference, sha256: "a".repeat(64) } } },
    { model: "gewijzigd" }
  ]) {
    await writeFile(join(catalogus, rel, "manifest.json"), JSON.stringify({ ...manifest, ...wijziging }));
    await assert.rejects(maakJobHunterAssetregister(opties), fout("INTEGRITEIT"));
  }
});
test("pinned manifest, fictieve PNG: verkeerde hash of oversized bytes afgewezen", async t => {
  const { catalogus, opties } = await fixture(t, { manifest: true });
  const png = join(catalogus, rel, "reference.png");
  const header = Buffer.alloc(33);
  Buffer.from([137,80,78,71,13,10,26,10]).copy(header);
  header.writeUInt32BE(13, 8);
  header.write("IHDR", 12);
  header.writeUInt32BE(516, 16);
  header.writeUInt32BE(1160, 20);
  await writeFile(png, header);
  await assert.rejects(maakJobHunterAssetregister(opties), fout("INTEGRITEIT"));
  await writeFile(png, Buffer.alloc(pngLimiet + 1));
  await assert.rejects(maakJobHunterAssetregister(opties), fout("GROOTTE"));
});
test("pinned manifest en afbeelding via een symlink: weigeren vóór lezen", async t => {
  const { root, catalogus, opties } = await fixture(t, { manifest: true });
  const target = join(root, "fake.png");
  await writeFile(target, Buffer.alloc(33));
  if (!await maakLink(t, target, join(catalogus, rel, "reference.png"), "file")) return;
  await assert.rejects(maakJobHunterAssetregister(opties), fout("PAD"));
});

// De catalogus zit in aparte afhankelijkheid #630. Na die merge test de gewone repo-suite
// ook de echte bytes. Een maintainer mag voor deze test expliciet een lokale, geverifieerde
// #630-snapshot opgeven (geen internet, geen download, geen impliciete data-opvraging).
async function echteCatalogus(t) {
  const root = process.env.JOBHUNTER_TEST_CATALOGUS_ROOT ||
    fileURLToPath(new URL("../../", import.meta.url)).replace(/[\\/]$/, "");
  const catalogusPad = process.env.JOBHUNTER_TEST_CATALOGUS_PAD || JOBHUNTER_CATALOGUS_PAD;
  try { await lstat(join(root, catalogusPad)); }
  catch (error) {
    if (error.code === "ENOENT" && !process.env.JOBHUNTER_TEST_CATALOGUS_ROOT && !process.env.JOBHUNTER_TEST_CATALOGUS_PAD) {
      t.skip("Catalogus #630 nog niet in deze checkout");
      return null;
    }
    throw error;
  }
  return { projectRoot: await realpath(root), catalogusPad };
}
test("echte #630-catalogus: exact 27 paden, integriteit en kopieën; geen overige bestanden/aliassen", async t => {
  const opties = await echteCatalogus(t);
  if (!opties) return;
  const register = await maakJobHunterAssetregister(opties);
  assert(Object.isFrozen(register));
  assert(Object.isFrozen(register.paths));
  assert.equal(register.appId, "jobhunter");
  const verwacht = ["index.json", ...ids.flatMap(id => [id + "/v1/manifest.json", id + "/v1/reference.png"])];
  assert.deepEqual(register.paths, verwacht);
  for (const p of verwacht) {
    const asset = register.zoek(p);
    assert(asset && Object.isFrozen(asset));
    assert.equal(hash(asset.bytes), asset.sha256);
    assert.deepEqual(asset.bytes, await readFile(join(opties.projectRoot, opties.catalogusPad, p)));
    assert.equal(asset.mediaType, p.endsWith(".png") ? "image/png" : "application/json; charset=utf-8");
  }
  for (const p of [null, [], {}, "", "/index.json", "../index.json", "INDEX.json", "%69ndex.json", "index.json?query=x",
    "index.json#fragment", "r01-04-folio/v1/../v1/reference.png", "r01-04-folio\\v1\\reference.png",
    "r01-04-folio/v1/reference.png/", "r01-04-folio/v1/%72eference.png", "r01-04-folio/v2/reference.png",
    "r02-05-zine-editorial/v1/reference.png", "r02-06-afwijsflow/v1/reference.png", "r01-04-folio/v1/",
    "README.md", "validate.mjs", "selection.json", "https://example.invalid/index.json", "__proto__", "constructor"]) {
    assert.equal(register.zoek(p), null, String(p));
  }
  const bytes = register.zoek("index.json").bytes;
  bytes.fill(0);
  assert.notDeepEqual(bytes, register.zoek("index.json").bytes);
});
test("kopie van echte catalogus: nieuwe inhoud op schijf wordt niet blootgesteld na snapshot", async t => {
  const opties = await echteCatalogus(t);
  if (!opties) return;
  const root = await tmp(t);
  await cp(join(opties.projectRoot, opties.catalogusPad), join(root, "catalogus"), { recursive: true });
  const kopie = { projectRoot: root, catalogusPad: "catalogus" };
  const register = await maakJobHunterAssetregister(kopie);
  const p = "r01-04-folio/v1/reference.png";
  const oud = register.zoek(p).bytes;
  await writeFile(join(root, "catalogus", p), "onbekende nieuwe inhoud");
  assert.deepEqual(register.zoek(p).bytes, oud);
  await assert.rejects(maakJobHunterAssetregister(kopie), fout("INTEGRITEIT"));
});
