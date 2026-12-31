// Fase 1 sync-contract: uitsluitend niet-gevoelige voorkeuren; geen netwerk, accountlogin of token.
export const SYNC_SOORT = "softwarefabriek-native-profiel-v1";
export const SYNC_STATUS = "niet-gekoppeld";
const APP_IDS = ["hey-lola", "the-council", "launcher", "jobhunter", "teampulse", "studybuddy", "sneakpeak", "webshop-projectplanner", "tradebot"];
const VELDEN = ["thema", "taal", "tekstgrootte", "minderBeweging", "appVolgorde"];
const record = x => x !== null && typeof x === "object" && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
const exact = (x, keys) => record(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
const hash = x => typeof x === "string" && x.length === 64 && /^[a-f0-9]{64}$/.test(x);
const rev = x => Number.isSafeInteger(x) && x >= 0;
const zelfde = (a,b) => JSON.stringify(a) === JSON.stringify(b);

export function leesVoorkeurProfiel(x) {
  if (!exact(x, VELDEN) || !["systeem","licht","donker"].includes(x.thema) ||
      !["nl","en"].includes(x.taal) || ![90,100,112,125].includes(x.tekstgrootte) ||
      typeof x.minderBeweging !== "boolean" || !Array.isArray(x.appVolgorde) ||
      x.appVolgorde.length > APP_IDS.length || new Set(x.appVolgorde).size !== x.appVolgorde.length ||
      !x.appVolgorde.every(v => APP_IDS.includes(v))) return null;
  return { thema:x.thema, taal:x.taal, tekstgrootte:x.tekstgrootte, minderBeweging:x.minderBeweging, appVolgorde:[...x.appVolgorde] };
}

/** subjectHash is afkomstig van een later geauthenticeerd backend-subject, nooit een e-mail, token of zelfgekozen identiteit. */
export function leesSyncSnapshot(x, verwachtSubjectHash) {
  if (!hash(verwachtSubjectHash) || !exact(x,["soort","schemaVersion","subjectHash","revision","profiel"]) ||
      x.soort !== SYNC_SOORT || x.schemaVersion !== 1 || x.subjectHash !== verwachtSubjectHash || !rev(x.revision)) return null;
  const profiel = leesVoorkeurProfiel(x.profiel);
  return profiel ? { soort:SYNC_SOORT,schemaVersion:1,subjectHash:verwachtSubjectHash,revision:x.revision,profiel } : null;
}

/** Pure drie-weg planning. De toekomstige accountadapter moet server-auth, TLS, scope en atomair CAS bewijzen.
 *  basis = laatste geacknowledgede snapshot, lokaal = gewijzigde voorkeuren bij die revision, remote = actuele serverstaat.
 *  Geen side-effects; ontbrekend/ander account, stale revisie of gelijktijdige wijziging = niet schrijven.
 */
export function planProfielSync(config) {
  if (!exact(config, ["basis","lokaal","remote","verwachtSubjectHash"])) return { actie:"geblokkeerd", reden:"account-of-revisie-onbekend" };
  const { basis, lokaal, remote, verwachtSubjectHash } = config;
  const b = leesSyncSnapshot(basis, verwachtSubjectHash);
  const l = leesSyncSnapshot(lokaal, verwachtSubjectHash);
  const r = leesSyncSnapshot(remote, verwachtSubjectHash);
  if (!b || !l || !r || l.revision !== b.revision || r.revision < b.revision ||
      (r.revision === b.revision && !zelfde(r.profiel,b.profiel))) return { actie:"geblokkeerd", reden:"account-of-revisie-onbekend" };
  const conflicten = [];
  const profiel = {};
  for (const veld of VELDEN) {
    const lokaalAnders = !zelfde(l.profiel[veld],b.profiel[veld]);
    const remoteAnders = !zelfde(r.profiel[veld],b.profiel[veld]);
    if (lokaalAnders && remoteAnders && !zelfde(l.profiel[veld],r.profiel[veld])) conflicten.push(veld);
    profiel[veld] = lokaalAnders ? l.profiel[veld] : r.profiel[veld];
  }
  if (conflicten.length) return { actie:"conflict", velden:conflicten };
  const schoon = leesVoorkeurProfiel(profiel);
  if (zelfde(schoon,r.profiel)) return { actie:"download-of-gelijk", snapshot:r };
  return { actie:"voorstel-cas", verwachtRevision:r.revision, subjectHash:verwachtSubjectHash, profiel:schoon };
}
