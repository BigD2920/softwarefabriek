// D1 server-side pilot. Geen HTTP-route, sessie, netwerk, writes of productiegoedkeuring.
// Bron van de pinset: uitsluitend de 13 gekozen referenties op #630
// f32c18873763fdca1fbd387f3fedaa8af30ccec5. Wijzigingen (ook metadata) vereisen nieuwe review.
import { constants } from "node:fs";
import { lstat, open, realpath } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { leesIndex, leesReferentie, leesKandidaat, controleerReferentieBytes, LIMIET } from "./kern.mjs";
import { KANDIDAAT_PINS, MAX_KANDIDATEN_PER_APP } from "./kandidaat-pins.mjs";

export const JOBHUNTER_CATALOGUS_PAD = "docs/design/templates/jobhunter";
const INDEX_HASH = "f3fb1ba2cdd19e00092d1375028acfcf3d379088996b9ec1cc99f6a1a038ff46";
const PILOT = Object.freeze([
  ["r01-04-folio", "061cc6aaaf6149f38755f7af5ca09ef7119833d2c0d16456693cdcdeb9a6abc5", "8fe582fc87dfe1a27edee552a536ede6172cabf64c047c0395c2a1ceef218e90", 516, 1160],
  ["r01-05-terminal", "86a5e6f972237dbf6d6515f267f98c8a287bc8512b11613832155729d9fa43b9", "2a00f92d236cd80635f8d93adb0c82e53952b5f0cc50ae5e0f97a8e8134d0395", 545, 1160],
  ["r01-07-nordic", "47fca3e83ea4f0d5d90c23febeee3a963e35a641301d424fc77b586783b4b988", "2988cf5bb7dc448f1ac0799ce63ea2e4e72c7c58bc6b16dee3cf50de9a6b1813", 500, 1145],
  ["r01-08-focus", "e9d88e6d701b85999feb8f17e8e99f7e66d2b82b5a358a77870d1a0d9d7b1db4", "ec0f70df39c183f47ec26ecfc53d75277cf7f593b11fa7e992845bb034607995", 500, 1145],
  ["r01-09-zine", "16258461a400d05829706bb3c162f9978caf8e4d644ca53d2433c044244ba4a5", "faf55ceef5c2298796223170ea1ce61c0276458575390e6fbf4fa8395a9cf0e9", 500, 1145],
  ["r01-11-scandinavian", "31532ab29fefdfe567997c0511ed7628a0cadb91efacb9bd1bdaf9742a192e27", "d6a3dea4b3491beb8cebc462a2e0cce88f4064785d4c84f703958ec37ef2d1db", 385, 944],
  ["r01-14-lolas-studio", "ac9b26e35810f900a0fa065d79cd876c88c8d1c965ac0b6ffbc8130e61e673a1", "e67b0562ddf24845895f2f054e2bbc9c2ad1810d5fa8013c81dae86a0f12b485", 385, 944],
  ["r01-15-signal", "ea03cebc538cd4e441345d7ff8b516980458aa40ccf2081fa07117190dca9df0", "6b8610b702645b44624f9f6fc8a8a7f21498544073c52b64c1ac9e0b161d37c1", 512, 1024],
  ["r01-17-lolas-lounge", "5ed5dcdd23b0dca2cc961cb1c211cad046b0fe2fe17173162e7b9a799f7200ca", "6e666b46627763788380b337bfaf33e4c09665da9db37c53bb690617eb40def0", 512, 1024],
  ["r02-01-folio-focus", "9cad7681694c5c2350668c535850b6e7c3a033903422ed9a3cc1b952d88c8ff7", "ee15200b109a33d50f822de0f5e5b258614b09165b7bbf5e07329baf1f410c69", 1673, 940],
  ["r02-02-signal-terminal", "ec7a82c51e77685492f42a5575238d2a962f5196614569b8ea7ca36d3d855660", "5d506528055ef15eec11ddaa64821a51aba1b958c97ebf023fecde310034353c", 1673, 940],
  ["r02-03-nordic-lola", "7a86cf7102834db8be94ea7f4e54ec1eadbddbc0188a29b96464897ed9888c84", "f3782cdc2cbbc655231d79422e4e63785bdaada66a12a63fbcd2f95327966505", 1717, 916],
  ["r02-04-lounge-ink", "3d7ba75f7e80595a9a66a09c57e0c9d81c350273c04873ec094a893e36847971", "8c8e3d7f11e26967ee1c8994a9a6a5c88371974b0bcc475ff9e56eb09cb8ae63", 1672, 941]
].map(regel => Object.freeze(regel)));
const JSON_TYPE = "application/json; charset=utf-8";
const PNG_TYPE = "image/png";
const HASH = bytes => createHash("sha256").update(bytes).digest("hex");

// De server kan de code gebruiken zonder filesystempaden of technische foutdetails aan clients te geven.
export class AssetregisterFout extends Error {
  constructor(code) {
    super("Ontwerpbestanden niet beschikbaar.");
    this.name = "AssetregisterFout";
    this.code = code;
  }
}
function weiger(code) { throw new AssetregisterFout(code); }

// config is uitsluitend door de server zelf in te stellen, NOOIT door HTTP-input.
// Relatief cataloguspad: geen puntsegmenten, absolute paden, URL's, escapes of Windows-separators.
// Een andere vertrouwde cataloguslocatie is handig voor tests/snapshot; bytes blijven exact gepind.
function catalogusDelen(pad) {
  if (typeof pad !== "string" || pad.length === 0 || pad.length > 240) weiger("CONFIG");
  const delen = pad.split("/");
  if (!delen.every(d => /^[a-z0-9][a-z0-9-]*$/.test(d))) weiger("CONFIG");
  return delen;
}
const isRegulier = s => s.isFile() && !s.isSymbolicLink() && s.nlink === 1n;
const isMap = s => s.isDirectory() && !s.isSymbolicLink();
const isZelfde = (a, b) => a.dev === b.dev && a.ino === b.ino &&
  a.size === b.size && a.mode === b.mode && a.nlink === b.nlink &&
  a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;

// Geen glob/readdir. Controleer elke voorouder binnen de expliciet vertrouwde root,
// en realpath tegen aliasing, junctions of ontsnappen. Faalt ook bij ontbrekende mappen.
async function controleerPad(projectRoot, delen) {
  const parent = await lstat(projectRoot, { bigint: true });
  if (!isMap(parent) || await realpath(projectRoot) !== projectRoot) weiger("PAD");
  let huidig = projectRoot;
  for (const deel of delen.slice(0, -1)) {
    huidig = join(huidig, deel);
    if (!isMap(await lstat(huidig, { bigint: true })) || await realpath(huidig) !== huidig) weiger("PAD");
  }
  huidig = join(huidig, delen.at(-1));
  const stat = await lstat(huidig, { bigint: true });
  if (!isRegulier(stat) || await realpath(huidig) !== huidig) weiger("PAD");
  return { pad: huidig, stat };
}

// Lees op een geopend descriptor, begrens vóór allocatie, nooit fs.readFile op een verzoekpad.
// O_NOFOLLOW waar ondersteund; O_NONBLOCK voorkomt vastlopen op een omgewisselde FIFO op POSIX.
// Controleer vóór en na lezen stat + naam opnieuw. Portable Node heeft geen openat per mapcomponent:
// daarom is de ROOT ALLEEN een vertrouwde lokale repository die niet door een aanvaller te wijzigen is.
// Zelfs bij een race levert een bestand alleen bytes op als de vastgelegde SHA-256 klopt.
async function leesGepind(projectRoot, delen, sha256, limiet) {
  const { pad, stat } = await controleerPad(projectRoot, delen);
  if (stat.size < 1n || stat.size > BigInt(limiet)) weiger("GROOTTE");
  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
  const handle = await open(pad, flags);
  try {
    const voor = await handle.stat({ bigint: true });
    if (!isRegulier(voor) || !isZelfde(stat, voor)) weiger("PAD");
    const bytes = Buffer.alloc(Number(voor.size));
    let offset = 0;
    while (offset < bytes.length) {
      const gelezen = await handle.read(bytes, offset, bytes.length - offset, offset);
      if (gelezen.bytesRead === 0) weiger("INTEGRITEIT");
      offset += gelezen.bytesRead;
    }
    const extra = await handle.read(Buffer.alloc(1), 0, 1, bytes.length);
    const na = await handle.stat({ bigint: true });
    const opnieuw = await controleerPad(projectRoot, delen);
    if (extra.bytesRead !== 0 || !isZelfde(voor, na) || !isZelfde(voor, opnieuw.stat)) weiger("INTEGRITEIT");
    if (HASH(bytes) !== sha256) weiger("INTEGRITEIT");
    return bytes;
  } finally {
    await handle.close();
  }
}

/**
 * Bouw één gevalideerde, begrensde, alleen-lezen byte-snapshot vóór een toekomstige
 * server hem kan mounten. Geen gedeeltelijke resultaten: alle 27 bestanden moeten slagen.
 * De snapshot bewaart uitsluitend de goedgekeurde referentiebytes, niet de bestandenpaden.
 * De caller moet zelf methoden, host, URL-routing, MIME en HTTP-fouten afhandelen.
 * zoek() accepteert uitsluitend letterlijke, per-catalogus relatieve paden. Geef geen gedecodeerde
 * of genormaliseerde requestpath door: een route moet zulke aliassen al weigeren.
 * Opnieuw laden vereist een nieuw register; na snapshot-opbouw geven schijfwijzigingen geen nieuwe bytes.
 */
export async function maakJobHunterAssetregister(opties = {}) {
  if (!opties || typeof opties !== "object" || Array.isArray(opties) ||
      Object.keys(opties).some(naam => naam !== "projectRoot" && naam !== "catalogusPad")) weiger("CONFIG");
  const { projectRoot, catalogusPad = JOBHUNTER_CATALOGUS_PAD } = opties;
  if (typeof projectRoot !== "string" || !isAbsolute(projectRoot) || resolve(projectRoot) !== projectRoot) weiger("CONFIG");
  const catalogus = catalogusDelen(catalogusPad);
  const bestanden = new Map();
  async function lees(relatief, sha256, type, limiet) {
    const bytes = await leesGepind(projectRoot, [...catalogus, ...relatief.split("/")], sha256, limiet);
    bestanden.set(relatief, { mediaType: type, sha256, bytes });
    return bytes;
  }
  try {
    const indexBytes = await lees("index.json", INDEX_HASH, JSON_TYPE, LIMIET.json);
    const index = leesIndex(indexBytes.toString("utf8"), "jobhunter");
    if (!index || index.entries.length !== PILOT.length) weiger("METADATA");
    for (const [candidateId, manifestSha, pngSha, width, height] of PILOT) {
      const item = index.entries.find(r => r.candidateId === candidateId && r.version === 1);
      const manifestPad = candidateId + "/v1/manifest.json";
      const pngPad = candidateId + "/v1/reference.png";
      if (!item || item.selectionStatus !== "selected-reference" || item.manifest !== manifestPad) weiger("METADATA");
      const manifestBytes = await lees(manifestPad, manifestSha, JSON_TYPE, LIMIET.json);
      const ref = leesReferentie(manifestBytes.toString("utf8"), "jobhunter", item);
      if (!ref || ref.assetPath !== pngPad || ref.assetSha256 !== pngSha ||
          ref.mediaType !== PNG_TYPE || ref.width !== width || ref.height !== height) weiger("METADATA");
      const png = await lees(pngPad, pngSha, PNG_TYPE, LIMIET.png);
      if (!await controleerReferentieBytes(png, ref)) weiger("INTEGRITEIT");
    }
  } catch (error) {
    // De fout mag geen absolute bestandsnamen, OS-meldingen of privé-inhoud lekken.
    if (error instanceof AssetregisterFout) throw error;
    weiger("BESTAND");
  }
  return Object.freeze({
    appId: "jobhunter",
    paths: Object.freeze([...bestanden.keys()]),
    zoek(relatief) {
      if (typeof relatief !== "string" || !bestanden.has(relatief)) return null;
      const { mediaType, sha256, bytes } = bestanden.get(relatief);
      return Object.freeze({ mediaType, sha256, bytes: Buffer.from(bytes) });
    }
  });
}

/**
 * Exact #656 + #669 unselected candidate batches, separate from the selected #630 pilot.
 * App and optional repository path are trusted server configuration, never request input.
 * All configured batches for an app are accepted together or nothing; no directory scan, arbitrary
 * manifest, external references, approval, lifecycle write, or HTTP is performed.
 */
export async function maakKandidaatAssetregister(opties = {}) {
  if (!opties || typeof opties !== "object" || Array.isArray(opties) ||
      Object.keys(opties).some(naam => !["projectRoot","appId","catalogusPad"].includes(naam))) weiger("CONFIG");
  const { projectRoot, appId } = opties;
  if (typeof appId !== "string" || !Object.hasOwn(KANDIDAAT_PINS, appId) ||
      typeof projectRoot !== "string" || !isAbsolute(projectRoot) || resolve(projectRoot) !== projectRoot) weiger("CONFIG");
  const pins = KANDIDAAT_PINS[appId];
  if (!Number.isInteger(pins.count) || pins.count < 1 || pins.count > MAX_KANDIDATEN_PER_APP ||
      !Array.isArray(pins.batches) || pins.batches.length < 1 || pins.batches.length > MAX_KANDIDATEN_PER_APP) weiger("CONFIG");
  const catalogus = catalogusDelen(opties.catalogusPad ?? "docs/design/templates/" + appId);
  const bestanden = new Map(), indexPaths = [], ids = new Set(), hashes = new Set();
  async function lees(relatief, sha256, type, limiet) {
    if (bestanden.has(relatief)) weiger("METADATA");
    const bytes = await leesGepind(projectRoot, [...catalogus, ...relatief.split("/")], sha256, limiet);
    bestanden.set(relatief, { mediaType: type, sha256, bytes });
    return bytes;
  }
  try {
    for (const batch of pins.batches) {
      if (!/^candidate-index-r[0-9]{2}\.json$/.test(batch.indexName) || !Array.isArray(batch.rows) || batch.rows.length < 1) weiger("METADATA");
      const indexBytes = await lees(batch.indexName, batch.indexHash, JSON_TYPE, LIMIET.json);
      const index = leesIndex(indexBytes.toString("utf8"), appId);
      if (!index || index.entries.length !== batch.rows.length) weiger("METADATA");
      indexPaths.push(batch.indexName);
      for (const [candidateId, manifestSha, pngSha, width, height] of batch.rows) {
        if (ids.has(candidateId) || hashes.has(pngSha) || ids.size >= MAX_KANDIDATEN_PER_APP) weiger("METADATA");
        const item = index.entries.find(r => r.candidateId === candidateId && r.version === 1);
        const manifestPad = candidateId + "/v1/manifest.json";
        const pngPad = candidateId + "/v1/reference.png";
        if (!item || item.selectionStatus !== "not-selected" || item.manifest !== manifestPad) weiger("METADATA");
        const manifestBytes = await lees(manifestPad, manifestSha, JSON_TYPE, LIMIET.json);
        const ref = leesKandidaat(manifestBytes.toString("utf8"), appId, item);
        if (!ref || ref.assetPath !== pngPad || ref.assetSha256 !== pngSha ||
            ref.mediaType !== PNG_TYPE || ref.width !== width || ref.height !== height) weiger("METADATA");
        const png = await lees(pngPad, pngSha, PNG_TYPE, LIMIET.png);
        if (!await controleerReferentieBytes(png, ref)) weiger("INTEGRITEIT");
        ids.add(candidateId);hashes.add(pngSha);
      }
    }
    if (ids.size !== pins.count || bestanden.size !== indexPaths.length + 2 * pins.count) weiger("METADATA");
  } catch (error) {
    if (error instanceof AssetregisterFout) throw error;
    weiger("BESTAND");
  }
  return Object.freeze({
    appId,
    selectionStatus: "not-selected",
    candidateCount: pins.count,
    indexPaths: Object.freeze(indexPaths),
    paths: Object.freeze([...bestanden.keys()]),
    zoek(relatief) {
      if (typeof relatief !== "string" || !bestanden.has(relatief)) return null;
      const { mediaType, sha256, bytes } = bestanden.get(relatief);
      return Object.freeze({ mediaType, sha256, bytes: Buffer.from(bytes) });
    }
  });
}
