// Owner-controlled acceptance evidence for the existing Council Windows release route.
// A record is an attestation, not a way to fabricate physical test results.
export const APP_ID = "com.bigd2920.thecouncil";
export const PLATFORM = "windows-x64";
const CHECKS = Object.freeze(["automaticAB", "automaticBC", "appIdentityPreserved", "dataPreserved", "settingsPreserved", "offlineSafe", "interruptedDownloadRecovered", "wrongHashRejected", "wrongSignerRejected", "rollbackRecovered"]);
const ownKeys = (x, keys) => x !== null && typeof x === "object" && !Array.isArray(x) &&
  Object.keys(x).sort().join("|") === [...keys].sort().join("|");
const sha = x => typeof x === "string" && /^[0-9a-f]{40}$/.test(x);
const digest = x => typeof x === "string" && /^sha256:[0-9a-f]{64}$/.test(x);
const version = x => typeof x === "string" && /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(x) &&
  x.slice(1).split(".").every(n => Number.isSafeInteger(Number(n)));
const newer = (a,b) => {
  const x = a.slice(1).split(".").map(Number), y = b.slice(1).split(".").map(Number);
  for (let i=0;i<3;i++) if (x[i]!==y[i]) return x[i]>y[i];
  return false;
};
const positiveId = n => Number.isSafeInteger(n) && n > 0;
const reject = reason => ({ok:false, reason});

export function verifyReleaseAcceptance(raw, candidate, resolvedCommit, nowMs = Date.now()) {
  if (typeof raw !== "string" || raw.length < 1 || raw.length > 20000) return reject("Geen geldige eigenaar-acceptatie voor fysieke updates.");
  let evidence;
  try { evidence = JSON.parse(raw); } catch { return reject("Acceptatierecord is geen geldige JSON."); }
  if (!ownKeys(evidence, ["schemaVersion","decision","appId","platform","reviewedAt","sourceSha","releaseId","versions","assets","devices"]) ||
    evidence.schemaVersion !== 1 || evidence.decision !== "approved" || evidence.appId !== APP_ID ||
    evidence.platform !== PLATFORM) return reject("Verkeerd acceptatiecontract, product of platform.");
  if (!sha(resolvedCommit) || !sha(evidence.sourceSha) || evidence.sourceSha !== resolvedCommit ||
    candidate?.target_commitish !== resolvedCommit || !positiveId(candidate?.id) || evidence.releaseId !== candidate.id)
    return reject("Exacte release-identiteit of broncommit wijkt af.");
  const ts = Date.parse(evidence.reviewedAt);
  if (typeof evidence.reviewedAt !== "string" || !Number.isFinite(ts) || new Date(ts).toISOString() !== evidence.reviewedAt ||
    !Number.isFinite(nowMs) || ts > nowMs || nowMs - ts > 30 * 86400000) return reject("Acceptatiedatum ontbreekt, is toekomstig of verlopen.");
  if (!Array.isArray(evidence.versions) || evidence.versions.length !== 3 ||
    !evidence.versions.every(version) || !newer(evidence.versions[1], evidence.versions[0]) ||
    !newer(evidence.versions[2], evidence.versions[1]) || evidence.versions[2] !== candidate.tag_name)
    return reject("Geen oplopende geteste A→B→C-keten voor deze kandidaat.");
  const assets = candidate.assets;
  if (!Array.isArray(assets) || !Array.isArray(evidence.assets) || assets.length !== 4 || evidence.assets.length !== 4 ||
    !assets.every(a => positiveId(a?.id) && typeof a.name === "string" && digest(a.digest) && a.state === "uploaded") ||
    !evidence.assets.every(a => ownKeys(a, ["id","name","digest"]) && positiveId(a.id) && typeof a.name === "string" && digest(a.digest)) ||
    new Set(assets.map(a=>a.id)).size !== 4 || new Set(assets.map(a=>a.name)).size !== 4 ||
    new Set(evidence.assets.map(a=>a.id)).size !== 4 ||
    !assets.every(a => evidence.assets.some(e => e.id === a.id && e.name === a.name && e.digest === a.digest)))
    return reject("Geen exact overeenkomend bewijs voor alle vier releasebestanden.");
  const names = assets.map(a=>a.name);
  if (!names.includes("SHA256SUMS.txt") || !names.includes("SHA256SUMS.txt.sig") ||
    names.filter(n=>n.endsWith("-setup.exe")).length !== 1 || names.filter(n=>n.endsWith(".msi")).length !== 1)
    return reject("Verwachte ondertekende Windows-releasebestanden ontbreken.");
  if (!Array.isArray(evidence.devices) || evidence.devices.length !== 2 ||
    new Set(evidence.devices.map(d=>d?.kind)).size !== 2 ||
    !evidence.devices.every(d=>ownKeys(d, ["kind","checks"]) && ["desktop","laptop"].includes(d.kind) &&
      ownKeys(d.checks,CHECKS) && CHECKS.every(k=>d.checks[k] === true)))
    return reject("Niet alle fysieke A→B→C-, data- en herstelcontroles zijn goedgekeurd.");
  return {ok:true,reason:""};
}

// The evidence secret is configured by the owner, not checked into a branch.
// Do not accept an auto-created (unprotected) GitHub environment.
export function verifyOwnerProtectedEnvironment(environment, repo) {
  const owner = typeof repo === "string" && /^BigD2920\/softwarefabriek$/i.test(repo) ? "bigd2920" : null;
  const rules = environment?.protection_rules;
  return Boolean(owner && environment?.name === "owner-release-acceptance" &&
    environment.can_admins_bypass === false && Array.isArray(rules) &&
    rules.some(rule => rule?.type === "required_reviewers" && Array.isArray(rule.reviewers) &&
      rule.reviewers.length === 1 && rule.reviewers[0]?.type === "User" &&
      String(rule.reviewers[0]?.reviewer?.login).toLowerCase() === owner));
}
