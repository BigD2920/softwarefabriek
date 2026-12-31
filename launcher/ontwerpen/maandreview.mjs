// D4: pure lokale maandreview-boekhouding. Geen klokaanroep, scheduler, opslag, netwerk of notificatie.
// De aanroeper moet de aangewezen lokale worker authenticeren, exclusief vergrendelen en de returnwaarde
// duurzaam opslaan vóór uitvoering. De actuele revisie moet uit die vertrouwde opslag komen, nooit uit import.
// Deze module bewijst geen atomaire claim tussen toestellen of herstel van een verloren register.
export const SLEUTEL = "softwarefabriek-ontwerpen-maandreview-v1";
export const EXPORT_SOORT = "softwarefabriek-ontwerpen-maandreview-export-v1";
export const TIJDZONE = "Europe/Brussels";
export const LEASE_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 240; // 20 jaar; migreer bewust, nooit stil afkappen.
const MAX_JSON = 256 * 1024;
const OUTCOMES = ["klaar", "leeg", "uitgesteld"];
const DELIVERY = ["niet-verstuurd", "verstuurd", "onbekend"];
const KOP = ["soort", "schemaVersion", "mode", "ledgerId", "workerId", "eersteMaand", "createdAt", "revision", "entries"];
const ENTRY = ["key", "maand", "reservationId", "reservedAt", "leaseUntil", "state", "reconcileAt", "ackAt",
  "outcome", "reportSha256", "delivery", "deliveryProofSha256", "reconcileProofSha256"];
const ACK = ["reservationId", "outcome", "reportSha256", "delivery", "deliveryProofSha256", "reconcileProofSha256"];
const UIT = ["soort", "schemaVersion", "mode", "ledgerId", "eersteMaand", "asOf", "revision", "entries"];
const UIT_ENTRY = ["key", "maand", "outcome", "reportSha256", "delivery", "ackAt"];

const record = x => x !== null && typeof x === "object" && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
const exact = (x, keys) => record(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
const alias = (x, prefix) => typeof x === "string" && x.length === prefix.length + 32 && x.startsWith(prefix) && /^[a-f0-9]{32}$/.test(x.slice(prefix.length));
const ledgerId = x => alias(x, "ledger-");
const workerId = x => alias(x, "worker-");
const reservationId = x => alias(x, "res-");
const hash = x => typeof x === "string" && /^[a-f0-9]{64}$/.test(x) && x.length === 64;
const revisie = x => Number.isSafeInteger(x) && x >= 0 && x <= MAX_ENTRIES * 3;
const tijd = x => Number.isSafeInteger(x) && x >= Date.UTC(2000, 0, 1) && x <= Date.UTC(9999, 11, 31, 23, 59, 59, 999);
const maand = x => typeof x === "string" && /^(?:[2-9][0-9]{3})-(?:0[1-9]|1[0-2])$/.test(x) && x.length === 7;
const ord = x => Number(x.slice(0, 4)) * 12 + Number(x.slice(5, 7)) - 1;
const maandVanOrd = x => {
  const jaar = Math.floor(x / 12);
  return jaar < 2000 || jaar > 9999 ? null : String(jaar) + "-" + String(x % 12 + 1).padStart(2, "0");
};
export const maandSleutel = x => maand(x) ? "design-review:" + x : null;
const volgende = x => maandVanOrd(ord(x) + 1);
const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: TIJDZONE, calendar: "gregory", numberingSystem: "latn", year: "numeric", month: "2-digit" });

function lokaleMaand(now) {
  if (!tijd(now)) return null;
  try {
    const parts = formatter.formatToParts(new Date(now));
    const x = parts.find(p => p.type === "year")?.value + "-" + parts.find(p => p.type === "month")?.value;
    return maand(x) ? x : null;
  } catch { return null; }
}

/** Vorige VOLLEDIG verstreken Brusselse kalendermaand, ook bij zomertijd/jaargrens.
 *  Op de laatste dag om 18u is de lopende maand nog niet af; dit contract activeert geen 18u-schema.
 */
export function laatsteVoltooideMaand(now) {
  const lokaal = lokaleMaand(now);
  return lokaal === null ? null : maandVanOrd(ord(lokaal) - 1);
}

function parse(x) {
  if (typeof x !== "string" || x.length > MAX_JSON || new TextEncoder().encode(x).length > MAX_JSON) return null;
  try { return JSON.parse(x); } catch { return null; }
}
const binnenGrens = x => new TextEncoder().encode(JSON.stringify(x)).length <= MAX_JSON;
const na = (a, b) => tijd(a) && a >= b;
const allNull = (e, keys) => keys.every(k => e[k] === null);
const resultaatVelden = ["ackAt", "outcome", "reportSha256", "delivery", "deliveryProofSha256", "reconcileProofSha256"];

function geldigResultaat(e) {
  if (!OUTCOMES.includes(e.outcome) || !hash(e.reportSha256) || !DELIVERY.includes(e.delivery) ||
      (e.delivery === "verstuurd" ? !hash(e.deliveryProofSha256) : e.deliveryProofSha256 !== null)) return false;
  // Onbekende bezorging mag enkel als expliciet gereconcilieerd, uitgesteld resultaat worden afgesloten;
  // nooit opnieuw versturen, ook niet via import. De hash is een verwijzing naar bewijs, géén verificatie ervan.
  return e.delivery !== "onbekend" || (e.outcome === "uitgesteld" && hash(e.reconcileProofSha256));
}

function geldigeEntry(e, eerst, vorigeTijd) {
  if (!exact(e, ENTRY) || !maand(e.maand) || e.maand !== eerst || e.key !== maandSleutel(e.maand) ||
      !reservationId(e.reservationId) || !na(e.reservedAt, vorigeTijd) ||
      !tijd(e.leaseUntil) || e.leaseUntil !== e.reservedAt + LEASE_MS) return false;
  const voltooid = laatsteVoltooideMaand(e.reservedAt);
  if (!voltooid || ord(e.maand) > ord(voltooid)) return false;
  if (e.state === "reserved") return e.reconcileAt === null && allNull(e, resultaatVelden);
  if (e.state === "reconcile") return na(e.reconcileAt, e.reservedAt) && allNull(e, resultaatVelden);
  if (e.state !== "acknowledged" || !geldigResultaat(e) || !na(e.ackAt, e.reservedAt)) return false;
  if (e.reconcileAt === null) return e.ackAt < e.leaseUntil && e.reconcileProofSha256 === null;
  return na(e.reconcileAt, e.reservedAt) && na(e.ackAt, e.reconcileAt) && hash(e.reconcileProofSha256);
}

function schoonRegister(o) {
  if (!exact(o, KOP) || o.soort !== SLEUTEL || o.schemaVersion !== 1 || o.mode !== "single-worker-local" ||
      !ledgerId(o.ledgerId) || !workerId(o.workerId) || !maand(o.eersteMaand) || !tijd(o.createdAt) ||
      !revisie(o.revision) || !Array.isArray(o.entries) || o.entries.length > MAX_ENTRIES) return null;
  const lokaal = lokaleMaand(o.createdAt);
  if (!lokaal || ord(o.eersteMaand) > ord(lokaal)) return null;
  let verwacht = o.eersteMaand, vorig = o.createdAt, aantalMutaties = 0;
  const ids = new Set(), entries = [];
  for (const [i, e] of o.entries.entries()) {
    if (!geldigeEntry(e, verwacht, vorig) || ids.has(e.reservationId) ||
        (e.state !== "acknowledged" && i !== o.entries.length - 1)) return null;
    ids.add(e.reservationId);
    entries.push({ ...e });
    aantalMutaties += 1 + Number(e.reconcileAt !== null) + Number(e.ackAt !== null);
    verwacht = volgende(e.maand);
    vorig = e.ackAt ?? e.reconcileAt ?? e.reservedAt;
  }
  const schoon = { ...o, entries };
  return aantalMutaties === o.revision && binnenGrens(schoon) ? schoon : null;
}

/** Alleen na expliciete keuze van één worker door eigenaar; geen automatisch herstel van een ontbrekend register.
 *  Alias is een willekeurige lokale ID (32 hex), geen account of persoonsnaam. De module maakt geen ID aan.
 */
export function maakMaandregister(config) {
  if (!exact(config, ["ledgerId", "workerId", "eersteMaand", "createdAt"])) return null;
  return schoonRegister({ ...config, soort: SLEUTEL, schemaVersion: 1, mode: "single-worker-local", revision: 0, entries: [] });
}

/** Alleen lezen uit vertrouwde lokale opslag van dezelfde aangewezen worker; niet gebruiken voor import. */
export function leesMaandregister(inhoud, verwachtLedger, verwachtWorker, verwachteRevisie) {
  const r = schoonRegister(parse(inhoud));
  return r && r.ledgerId === verwachtLedger && r.workerId === verwachtWorker && r.revision === verwachteRevisie ? r : null;
}

function bevoegd(r, context, now) {
  const actueel = lokaleMaand(now);
  if (!r || !actueel || !exact(context, ["ledgerId", "workerId", "enabled", "expectedRevision"]) ||
      context.enabled !== true || context.ledgerId !== r.ledgerId || context.workerId !== r.workerId || context.expectedRevision !== r.revision) return false;
  const e = r.entries.at(-1);
  return now >= (e?.ackAt ?? e?.reconcileAt ?? e?.reservedAt ?? r.createdAt);
}

const uitkomst = (actie, reden, m = null) => ({ actie, reden, maand: m, key: maandSleutel(m) });

/** Beslis alleen: oudste ontbrekende afgesloten maand. Hangende reservatie gaat ALTIJD eerst naar reconciliatie.
 *  De planner reserveert zelf niets en stuurt geen notificatie. Andere toestellen blijven geblokkeerd.
 */
export function planMaandreview(register, context, now) {
  const r = schoonRegister(register);
  if (!bevoegd(r, context, now)) return uitkomst("geblokkeerd", "register-worker-of-klok");
  const e = r.entries.at(-1);
  if (e && e.state !== "acknowledged") return uitkomst("reconcilieren", "uitkomst-onzeker", e.maand);
  const recent = laatsteVoltooideMaand(now);
  const eerst = e ? volgende(e.maand) : r.eersteMaand;
  if (!recent || !eerst || ord(eerst) > ord(recent)) return uitkomst("geen", "geen-afgesloten-maand");
  if (r.entries.length >= MAX_ENTRIES) return uitkomst("geblokkeerd", "register-vol");
  return uitkomst("reserveren", "oudste-ontbrekende-maand", eerst);
}

/** Eerst duurzaam opslaan, dan pas uitvoering buiten deze module. Geen hergebruik van reservationId. */
export function reserveerMaandreview(register, context, now, id) {
  const r = schoonRegister(register);
  const plan = planMaandreview(r, context, now);
  if (plan.actie !== "reserveren" || !reservationId(id) || r.entries.some(e => e.reservationId === id) || !tijd(now + LEASE_MS)) return null;
  const e = { key: plan.key, maand: plan.maand, reservationId: id, reservedAt: now, leaseUntil: now + LEASE_MS,
    state: "reserved", reconcileAt: null, ackAt: null, outcome: null, reportSha256: null, delivery: null,
    deliveryProofSha256: null, reconcileProofSha256: null };
  return schoonRegister({ ...r, revision: r.revision + 1, entries: [...r.entries, e] });
}

/** Crash, timeout, herstart of twijfel: markeer dezelfde reservatie; lease wordt nooit verlengd/heruitgegeven. */
export function markeerReconciliatie(register, context, now, id) {
  const r = schoonRegister(register);
  if (!bevoegd(r, context, now)) return null;
  const e = r.entries.at(-1);
  if (!e || e.reservationId !== id || e.state === "acknowledged") return null;
  if (e.state === "reconcile") return r;
  return schoonRegister({ ...r, revision: r.revision + 1, entries: [...r.entries.slice(0, -1), { ...e, state: "reconcile", reconcileAt: now }] });
}

/** Ack alleen exacte reservatie, met resultaat-/bezorgbewijs. Geen nieuwe poging of bericht sturen.
 *  Direct ack vereist onverlopen lease. Na reconciliatie is een expliciete bewijs-hash verplicht.
 *  Identieke terminal ack is idempotent, tegenstrijdige ack faalt gesloten.
 */
export function bevestigMaandreview(register, context, now, ack) {
  const r = schoonRegister(register);
  if (!bevoegd(r, context, now) || !exact(ack, ACK) || !reservationId(ack.reservationId) || !geldigResultaat(ack)) return null;
  const e = r.entries.at(-1);
  if (!e || e.reservationId !== ack.reservationId) return null;
  if (e.state === "acknowledged") return ACK.every(k => e[k] === ack[k]) ? r : null;
  if (e.state === "reserved" && (now >= e.leaseUntil || ack.reconcileProofSha256 !== null)) return null;
  if (e.state === "reconcile" && !hash(ack.reconcileProofSha256)) return null;
  return schoonRegister({ ...r, revision: r.revision + 1, entries: [...r.entries.slice(0, -1), { ...e, ...ack, state: "acknowledged", ackAt: now }] });
}

/** Bewuste export voor alleen bekijken. Geen workerrol, lease, reservatie, notities of programmeerbare acties. */
export function exporteerMaandreviews(register) {
  const r = schoonRegister(register);
  if (!r) return null;
  const laatste = r.entries.at(-1);
  const entries = r.entries.filter(e => e.state === "acknowledged").map(e =>
    Object.fromEntries(UIT_ENTRY.map(k => [k, e[k]])));
  const o = { soort: EXPORT_SOORT, schemaVersion: 1, mode: "read-only", ledgerId: r.ledgerId,
    eersteMaand: r.eersteMaand, revision: r.revision, asOf: laatste?.ackAt ?? laatste?.reconcileAt ?? laatste?.reservedAt ?? r.createdAt, entries };
  return binnenGrens(o) ? JSON.stringify(o) : null;
}

/** Geïmporteerde geschiedenis is alleen-lezen, niet omzetten naar een gezaghebbend register. */
function schoonExport(o) {
  if (!exact(o, UIT) || o.soort !== EXPORT_SOORT || o.schemaVersion !== 1 || o.mode !== "read-only" ||
      !ledgerId(o.ledgerId) || !maand(o.eersteMaand) || !tijd(o.asOf) || !revisie(o.revision) || !Array.isArray(o.entries) || o.entries.length > MAX_ENTRIES) return null;
  const lokaal = lokaleMaand(o.asOf);
  if (!lokaal || ord(o.eersteMaand) > ord(lokaal)) return null;
  let verwacht = o.eersteMaand, vorigeAck = 0;
  for (const e of o.entries) {
    if (!exact(e, UIT_ENTRY) || !maand(e.maand) || e.maand !== verwacht || e.key !== maandSleutel(e.maand) ||
        !OUTCOMES.includes(e.outcome) || !DELIVERY.includes(e.delivery) ||
        (e.delivery === "onbekend" && e.outcome !== "uitgesteld") || !hash(e.reportSha256) ||
        !na(e.ackAt, vorigeAck) || e.ackAt > o.asOf ||
        !laatsteVoltooideMaand(e.ackAt) || ord(e.maand) > ord(laatsteVoltooideMaand(e.ackAt))) return null;
    verwacht = volgende(e.maand);
    vorigeAck = e.ackAt;
  }
  return o.revision >= o.entries.length * 2 && o.revision <= o.entries.length * 3 + 2 ? o : null;
}

export const leesMaandreviewExport = inhoud => schoonExport(parse(inhoud));

/** Bewust aanvullen in alleen-lezen weergave: geen downgrade, stil wisselen van ledger of herschrijven historie. */
export function importeerMaandreviewExport(huidig, inhoud) {
  const nieuw = leesMaandreviewExport(inhoud);
  if (!nieuw) return null;
  if (huidig === null) return nieuw; // expliciet eerste import (geen workerconfiguratie)
  const oud = schoonExport(huidig);
  if (!oud || oud.ledgerId !== nieuw.ledgerId || oud.eersteMaand !== nieuw.eersteMaand ||
      nieuw.revision < oud.revision || nieuw.asOf < oud.asOf || nieuw.entries.length < oud.entries.length ||
      !oud.entries.every((e, i) => UIT_ENTRY.every(k => e[k] === nieuw.entries[i][k]))) return null;
  if (nieuw.revision === oud.revision && (nieuw.asOf !== oud.asOf || nieuw.entries.length !== oud.entries.length)) return null;
  return nieuw;
}
