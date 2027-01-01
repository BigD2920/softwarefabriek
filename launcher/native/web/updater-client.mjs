// Voorlopige read-only updatercontractgrens (#672/#673). Geen native effect.
// Een syntactisch geldig publiek sleutelbestand, een gedeeld Council-endpoint
// of een signatureVerified-boolean is geen eigenaar-goedgekeurde trust root.
// De native host moet verificatie, productbinding, duurzame eenmalige receipts,
// bytes/hash, toestemming en herstel afdwingen voordat IPC mag worden ingeschakeld.
export const UPDATER_KEY_ID = null;
export const UPDATER_PUBKEY_B64 = null;
export const UPDATER_ENDPOINTS = Object.freeze([]);
export const UPDATER_PROTOCOL = "softwarefabriek.updater-candidate.v1";
export const UPDATER_APP_ID = "com.bigd2920.softwarefabriek";
const platforms = new Set(["windows-x64", "windows-arm64", "android-arm64"]);
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const exact = (v, keys) => v !== null && typeof v === "object" && !Array.isArray(v) &&
  Object.keys(v).length === keys.length && keys.every(k=>Object.hasOwn(v,k));
const hash = v => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const nonce = v => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const safeTime = v => Number.isSafeInteger(v) && v >= 0;
const validContext = c => exact(c, ["appId","platform","currentVersion"]) &&
  c.appId === UPDATER_APP_ID && platforms.has(c.platform) && Boolean(leesSemver(c.currentVersion));
function leesSemver(raw) {
  if (typeof raw !== "string" || raw.length > 32) return null;
  const m = SEMVER_RE.exec(raw);
  if (!m) return null;
  const numbers = m.slice(1).map(Number);
  return numbers.every(n => Number.isSafeInteger(n) && n <= 2147483647) ? numbers : null;
}
export function vergelijkSemver(huidig, doel) {
  const a = leesSemver(huidig), b = leesSemver(doel);
  if (!a || !b) return null;
  for (let i=0;i<3;i++) {
    if (b[i] > a[i]) return 1;
    if (b[i] < a[i]) return -1;
  }
  return 0;
}
const resultaat = (status, currentVersion = null, version = null) =>
  Object.freeze({status, currentVersion, version, notes:""});
const receiptKeys = ["appId","platform","currentVersion","version","artifactSha256","manifestSha256","nonce","issuedAt","expiresAt"];
function geldigeReceipt(receipt, context, nowMs) {
  return exact(receipt, receiptKeys) && validContext(context) && safeTime(nowMs) &&
    receipt.appId === context.appId && receipt.platform === context.platform &&
    receipt.currentVersion === context.currentVersion &&
    vergelijkSemver(context.currentVersion,receipt.version) === 1 &&
    hash(receipt.artifactSha256) && hash(receipt.manifestSha256) && nonce(receipt.nonce) &&
    safeTime(receipt.issuedAt) && safeTime(receipt.expiresAt) &&
    receipt.issuedAt <= nowMs && nowMs < receipt.expiresAt &&
    receipt.expiresAt > receipt.issuedAt && receipt.expiresAt - receipt.issuedAt <= 5*60*1000;
}

/** Pure vormcontrole; zelfs correcte host-achtige metadata is hier GEEN trustbewijs. */
export function valideerUpdateMelding(raw, verwacht, nowMs = Date.now()) {
  if (!validContext(verwacht) || !exact(raw, ["protocol","appId","platform","currentVersion","status","receipt"]) ||
      raw.protocol !== UPDATER_PROTOCOL || raw.appId !== verwacht.appId ||
      raw.platform !== verwacht.platform || raw.currentVersion !== verwacht.currentVersion) return null;
  if (raw.status === "unknown" && raw.receipt === null) return resultaat("onbekend", verwacht.currentVersion);
  if (raw.status === "no-candidate" && raw.receipt === null) return resultaat("geen-kandidaat-gemeld", verwacht.currentVersion);
  if (raw.status !== "candidate" || !geldigeReceipt(raw.receipt,verwacht,nowMs)) return null;
  return Object.freeze({...resultaat("kandidaat-onbewezen",verwacht.currentVersion,raw.receipt.version),
    receipt:Object.freeze({...raw.receipt})});
}

/**
 * Voorbereidingscontract voor toekomstige reviewed native host, ALLEEN lokaal.
 * Een bevestiging moet exact dezelfde receipt uit dezelfde sessie dragen;
 * een losse versie of bool is geen toestemming. Een nonce wordt lokaal hoogstens
 * één keer gebruikt (max. 128, daarna stop). Dit is geen duurzame hostreplaybarrière.
 * Resultaat is alleen intentie, effect:none; nergens wordt IPC of installatie gestart.
 */
export function maakUpdateSessie(verwacht) {
  const context = validContext(verwacht) ? Object.freeze({...verwacht}) : null;
  const uitgegeven = new WeakSet(), gebruikt = new Set();
  return Object.freeze({
    lees(raw, nowMs = Date.now()) {
      const r = valideerUpdateMelding(raw,context,nowMs);
      if (r?.receipt) uitgegeven.add(r.receipt);
      return r ?? resultaat("onbewezen");
    },
    bereidVoor(opties, nowMs = Date.now()) {
      if (!exact(opties,["receipt","bevestiging"])) return Object.freeze({status:"geweigerd",effect:"none"});
      const {receipt,bevestiging} = opties;
      if (!context || !receipt || !uitgegeven.has(receipt) ||
          !exact(bevestiging,["receipt","actie"]) || bevestiging.receipt !== receipt ||
          bevestiging.actie !== "installeer" || !geldigeReceipt(receipt,context,nowMs) ||
          gebruikt.has(receipt.nonce) || gebruikt.size >= 128)
        return Object.freeze({status:"geweigerd",effect:"none"});
      gebruikt.add(receipt.nonce);
      return Object.freeze({status:"intentie-onbewezen",effect:"none",receipt});
    }
  });
}

/** Default-off: geen bewezen productfeed of reviewed native capability. */
export async function controleerNativeUpdate(_invoke) {
  return resultaat("niet-gekoppeld");
}
export async function installeerNativeUpdate(_invoke, _opties = {}) {
  // Ook een syntactisch perfecte fixture of intentie geeft geen IPC-bevoegdheid.
  return Object.freeze({status:"geweigerd",version:null,restarted:false,effect:"none"});
}
export function maakUpdaterStatus(r) {
  switch (r?.status) {
    case "niet-gekoppeld": return "Automatische updater is nog niet veilig gekoppeld op dit toestel.";
    case "geen-kandidaat-gemeld": return "Geen kandidaat gemeld; actualiteit is niet bewezen.";
    case "kandidaat-onbewezen": return "Een kandidaat is gemeld; controle door een vertrouwde native host is nog nodig.";
    case "intentie-onbewezen": return "Installatie-intentie voorbereid; geen update gestart.";
    case "geweigerd": return "Update niet gestart: veilige native koppeling en exacte gebruikersbevestiging vereist.";
    case "uitkomst-onzeker": return "Update-uitkomst onzeker. Eerst de echte appversie en gegevens controleren; niet automatisch opnieuw proberen.";
    default: return "Updatestatus onbekend; geen actuele versie of gegevensbehoud bevestigd.";
  }
}
