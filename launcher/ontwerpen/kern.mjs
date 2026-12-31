// Zuivere D1-contracten voor de ontwerpbibliotheek. Geen DOM, opslag, netwerk of productieacties.
export const SLEUTEL = "softwarefabriek-ontwerpen-v1";
export const EXPORT_SOORT = "softwarefabriek-ontwerpen-export-v1";
export const LIMIET = Object.freeze({ json: 256 * 1024, entries: 250, versie: 10000, id: 64, opmerking: 500, reden: 200, pixels: 4096, png: 2 * 1024 * 1024 });
const SELECTIES = ["selected-reference", "not-selected", "archived"];
const KEUZES = ["bewaren", "meer-zoals-dit", "verfijnen", "afwijzen", "uitgesteld"];
const DIMENSIES = ["helderheid", "stijl", "gemak"];
const WIJZIGBAAR = ["favoriet", "scores", "keuze", "opmerking", "afwijzingsreden"];
const IDENTITEIT = ["appId", "candidateId", "version", "assetSha256"];
const BASIS_VELDEN = [...IDENTITEIT, "favoriet", "scores", "keuze"];
const LOKALE_VELDEN = [...BASIS_VELDEN, "opmerking", "afwijzingsreden"];
const HEADERS = ["soort", "schemaVersion", "entries"];

const record = waarde => waarde !== null && typeof waarde === "object" && (Object.getPrototypeOf(waarde) === Object.prototype || Object.getPrototypeOf(waarde) === null);
const eigen = (o, k) => Object.hasOwn(o, k);
const alleen = (o, velden) => record(o) && Object.keys(o).every(k => velden.includes(k));
const exact = (o, velden) => alleen(o, velden) && velden.every(k => eigen(o, k));
const id = t => typeof t === "string" && t.length <= LIMIET.id && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t);
const versie = n => Number.isInteger(n) && n > 0 && n <= LIMIET.versie;
const hash = t => typeof t === "string" && /^[a-f0-9]{64}$/.test(t);
const dimensie = n => Number.isInteger(n) && n > 0 && n <= LIMIET.pixels;
const tekst = (t, max) => typeof t === "string" && t.length <= max && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(t);
const modellabel = t => t === null || (typeof t === "string" && t.length <= 128 && t.trim() === t && /^[\p{L}\p{N} ._-]+$/u.test(t));
const datum = t => t === null || (typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) &&
  Number.isFinite(Date.parse(t)) && new Date(t).toISOString().slice(0, 10) === t);
const sleutel = x => [x.appId, x.candidateId, x.version].join(":");
const zelfdeHash = (a, b) => a.assetSha256 === b.assetSha256;

function parse(inhoud) {
  if (typeof inhoud !== "string" || inhoud.length > LIMIET.json || new TextEncoder().encode(inhoud).length > LIMIET.json) return null;
  try { return JSON.parse(inhoud); } catch { return null; }
}

function indexRegel(o) {
  if (!exact(o, ["candidateId", "roundId", "version", "manifest", "selectionStatus"]) ||
      !id(o.candidateId) || !id(o.roundId) || !versie(o.version) || !SELECTIES.includes(o.selectionStatus) ||
      o.manifest !== o.candidateId + "/v" + o.version + "/manifest.json") return null;
  return { candidateId: o.candidateId, roundId: o.roundId, version: o.version, manifest: o.manifest, selectionStatus: o.selectionStatus };
}

/** Valideert één per-app index volledig; geen gedeeltelijke catalogus bij ongeldige invoer. */
export function leesIndex(inhoud, appId) {
  const bron = parse(inhoud);
  if (!id(appId) || !exact(bron, ["schemaVersion", "appId", "entries"]) || bron.schemaVersion !== 1 ||
      bron.appId !== appId || !Array.isArray(bron.entries) || bron.entries.length > LIMIET.entries) return null;
  const gezien = new Set();
  const entries = [];
  for (const ruw of bron.entries) {
    const regel = indexRegel(ruw);
    if (!regel) return null;
    const k = [regel.candidateId, regel.version].join(":");
    if (gezien.has(k)) return null;
    gezien.add(k);
    entries.push(regel);
  }
  return { schemaVersion: 1, appId, entries };
}

/** Alleen de D1-pilot: gekozen, statische referentie-PNG, geen uitvoerbare demo of bouwgoedkeuring.
 *  Leest een veilige, kleine projectie. Privacy/teststatus = gerapporteerde metadata, geen eigen testbewijs.
 *  SHA-256 van de echte bytes wordt afzonderlijk gecontroleerd met controleerReferentieBytes.
 */
function leesStatisch(inhoud, appId, indexItem, selectionStatus) {
  const verwacht = indexRegel(indexItem);
  const m = parse(inhoud);
  if (!id(appId) || !verwacht || verwacht.selectionStatus !== selectionStatus || !record(m) ||
      m.schemaVersion !== 1 || m.appId !== appId || m.candidateId !== verwacht.candidateId ||
      m.roundId !== verwacht.roundId || m.version !== verwacht.version || m.selectionStatus !== verwacht.selectionStatus ||
      m.kind !== "static-mockup" || m.status !== "te-beoordelen" || !record(m.review) || m.review.privacy !== "passed" ||
      m.review.functional !== "not-tested" || !record(m.approval) || m.approval.state !== "not-approved-for-build" ||
      !record(m.assets) || !record(m.provenance) || !hash(m.provenance.sourceSha256) ||
      !id(m.generatorId) || !datum(m.createdAt) || !modellabel(m.model)) return null;
  if (m.parentVersion !== null && (!versie(m.parentVersion) || m.parentVersion >= m.version)) return null;
  const a = m.assets.reference;
  if (!record(a) || a.path !== "reference.png" || a.mediaType !== "image/png" || !hash(a.sha256) ||
      !dimensie(a.width) || !dimensie(a.height) || !Array.isArray(a.panels) || a.panels.length < 1 ||
      a.panels.length > 2 || new Set(a.panels).size !== a.panels.length ||
      !a.panels.every(p => p === "mobile" || p === "desktop")) return null;
  return {
    appId, candidateId: verwacht.candidateId, roundId: verwacht.roundId, version: verwacht.version,
    parentVersion: m.parentVersion, manifestPath: verwacht.manifest,
    assetSha256: a.sha256, assetPath: verwacht.candidateId + "/v" + verwacht.version + "/reference.png",
    width: a.width, height: a.height, panels: [...a.panels], mediaType: "image/png",
    generatorId: m.generatorId, model: m.model, createdAt: m.createdAt,
    sourceSha256: m.provenance.sourceSha256, referenceOnly: true, functional: "not-tested"
  };
}

/** De bestaande referentie-route blijft gekozen-only; kandidaten worden apart getoond, nooit automatisch geselecteerd. */
export const leesReferentie = (inhoud, appId, indexItem) => leesStatisch(inhoud, appId, indexItem, "selected-reference");
export const leesKandidaat = (inhoud, appId, indexItem) => leesStatisch(inhoud, appId, indexItem, "not-selected");

const PNG = [137, 80, 78, 71, 13, 10, 26, 10];

/** Alleen de exacte bytes, header, afmetingen en hash: geen beeld-/privacy-/decoder-test. */
export async function controleerReferentieBytes(bytes, ref) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 33 || bytes.length > LIMIET.png ||
      !record(ref) || ref.mediaType !== "image/png" || !hash(ref.assetSha256) ||
      !dimensie(ref.width) || !dimensie(ref.height)) return false;
  if (!PNG.every((b, i) => bytes[i] === b)) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452 ||
      view.getUint32(16) !== ref.width || view.getUint32(20) !== ref.height) return false;
  try {
    const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
    return Array.from(digest, b => b.toString(16).padStart(2, "0")).join("") === ref.assetSha256;
  } catch { return false; }
}

const geldigeIdentiteit = o => record(o) && id(o.appId) && id(o.candidateId) && versie(o.version) && hash(o.assetSha256);
const score = n => n === null || (Number.isInteger(n) && n >= 1 && n <= 5);
const scores = o => exact(o, DIMENSIES) && DIMENSIES.every(d => score(o[d]));
const keuze = t => t === null || KEUZES.includes(t);

function voorkeurRegel(o, lokaal) {
  if (!exact(o, lokaal ? LOKALE_VELDEN : BASIS_VELDEN) || !geldigeIdentiteit(o) ||
      typeof o.favoriet !== "boolean" || !scores(o.scores) || !keuze(o.keuze) ||
      (lokaal && (!tekst(o.opmerking, LIMIET.opmerking) || !tekst(o.afwijzingsreden, LIMIET.reden)))) return null;
  return {
    appId: o.appId, candidateId: o.candidateId, version: o.version, assetSha256: o.assetSha256,
    favoriet: o.favoriet, scores: { ...o.scores }, keuze: o.keuze,
    opmerking: lokaal ? o.opmerking : "", afwijzingsreden: lokaal ? o.afwijzingsreden : ""
  };
}

function localiseer(soort, bron) {
  const lokaal = soort === SLEUTEL;
  if (!exact(bron, HEADERS) || bron.soort !== soort || bron.schemaVersion !== 1 ||
      !Array.isArray(bron.entries) || bron.entries.length > LIMIET.entries) return null;
  const entries = [];
  const gezien = new Set();
  for (const o of bron.entries) {
    const regel = voorkeurRegel(o, lokaal);
    if (!regel || gezien.has(sleutel(regel))) return null;
    gezien.add(sleutel(regel));
    entries.push(regel);
  }
  const stand = { soort: SLEUTEL, schemaVersion: 1, entries };
  return binnenLimiet(stand) ? stand : null;
}

function binnenLimiet(stand) {
  return new TextEncoder().encode(JSON.stringify(stand)).length <= LIMIET.json;
}

export const legeVoorkeuren = () => ({ soort: SLEUTEL, schemaVersion: 1, entries: [] });

/** Lezen uit de eigen localStorage-sleutel; geen toegang tot ander app-geheugen. */
export const leesVoorkeuren = inhoud => localiseer(SLEUTEL, parse(inhoud));

/** Retourneert uitsluitend een voorkeur die bij deze exacte beeldversie en SHA hoort. */
export function voorkeurVoor(stand, ref) {
  const schoon = localiseer(SLEUTEL, stand);
  if (!schoon || !geldigeIdentiteit(ref)) return null;
  return schoon.entries.find(r => sleutel(r) === sleutel(ref) && zelfdeHash(r, ref)) ?? null;
}

function nieuwRecord(ref) {
  return {
    appId: ref.appId, candidateId: ref.candidateId, version: ref.version, assetSha256: ref.assetSha256,
    favoriet: false, scores: { helderheid: null, stijl: null, gemak: null }, keuze: null,
    opmerking: "", afwijzingsreden: ""
  };
}

/** Onveranderlijke lokale wijziging; null bij ongeldige wijziging, limiet of hergebruikte versie-id.
 *  Geen approval/deploy-veld: dat blijft een aparte menselijke goedkeuringsstroom.
 */
export function zetVoorkeur(stand, ref, wijziging) {
  const schoon = localiseer(SLEUTEL, stand);
  if (!schoon || !geldigeIdentiteit(ref) || !alleen(wijziging, WIJZIGBAAR)) return null;
  if (eigen(wijziging, "scores") && !alleen(wijziging.scores, DIMENSIES)) return null;
  const index = schoon.entries.findIndex(r => sleutel(r) === sleutel(ref));
  const oud = index < 0 ? nieuwRecord(ref) : schoon.entries[index];
  if (!zelfdeHash(oud, ref)) return null;
  const nieuw = voorkeurRegel({ ...oud, ...wijziging, scores: { ...oud.scores, ...wijziging.scores } }, true);
  if (!nieuw) return null;
  if (index < 0) schoon.entries.push(nieuw); else schoon.entries[index] = nieuw;
  return schoon.entries.length <= LIMIET.entries && binnenLimiet(schoon) ? schoon : null;
}

/** Expliciete lokale verwijdering voor exact deze versie/hash, nooit een publicatie. */
export function wisVoorkeur(stand, ref) {
  const schoon = localiseer(SLEUTEL, stand);
  if (!schoon || !geldigeIdentiteit(ref)) return null;
  return { ...schoon, entries: schoon.entries.filter(r => sleutel(r) !== sleutel(ref) || !zelfdeHash(r, ref)) };
}

/** Bewaar alleen gestructureerde voorkeuren; vrije tekst blijft standaard ALTIJD lokaal. */
export function exporteerVoorkeuren(stand) {
  const schoon = localiseer(SLEUTEL, stand);
  if (!schoon) return null;
  const entries = schoon.entries.map(({ opmerking, afwijzingsreden, ...r }) => r);
  const uitvoer = { soort: EXPORT_SOORT, schemaVersion: 1, entries };
  return binnenLimiet(uitvoer) ? JSON.stringify(uitvoer) : null;
}

/** Gecontroleerd aanvullen; lokale keuzes winnen, hele import geweigerd bij ongeldige gegevens.
 *  Bekende combinatie van kandidaat/versie met andere hash wordt geweigerd in plaats van stil overschreven.
 *  Import start geen taak of melding. De UI moet de gebruiker vóór het lezen laten kiezen.
 */
export function importeerVoorkeuren(stand, inhoud) {
  const schoon = localiseer(SLEUTEL, stand);
  const importStand = localiseer(EXPORT_SOORT, parse(inhoud));
  if (!schoon || !importStand) return null;
  const bestaand = new Map(schoon.entries.map(r => [sleutel(r), r]));
  for (const r of importStand.entries) {
    const oud = bestaand.get(sleutel(r));
    if (oud && !zelfdeHash(oud, r)) return null;
    if (!oud) { schoon.entries.push(r); bestaand.set(sleutel(r), r); }
  }
  return schoon.entries.length <= LIMIET.entries && binnenLimiet(schoon) ? schoon : null;
}
