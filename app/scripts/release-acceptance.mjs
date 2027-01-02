// Owner-controlled signed acceptance evidence for the existing Council Windows release route.
// A record is an attestation, not a way to fabricate physical test results.
import { createPublicKey, verify } from "node:crypto";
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
function base64Exact(value, bytes) {
  if(typeof value !== "string" || value.length > 100) return null;
  const decoded = Buffer.from(value,"base64");
  return decoded.length === bytes && decoded.toString("base64") === value ? decoded : null;
}

// Do not accept unsigned JSON, branching keys or a key supplied inside the attestation.
export function readSignedAcceptance(raw, publicKey) {
  if (typeof raw !== "string" || raw.length < 1 || raw.length > 20000) return null;
  try {
    const envelope = JSON.parse(raw);
    if (!ownKeys(envelope,["payload","signature"]) || typeof envelope.payload !== "string") return null;
    const sig = base64Exact(envelope.signature,64), key = base64Exact(publicKey,32);
    if (!sig || !key) return null;
    const der = Buffer.concat([Buffer.from("302a300506032b6570032100","hex"),key]);
    if (!verify(null,Buffer.from(envelope.payload,"utf8"),createPublicKey({key:der,format:"der",type:"spki"}),sig)) return null;
    return JSON.parse(envelope.payload);
  } catch { return null; }
}

export function evidenceVersions(evidence) {
  if (!Array.isArray(evidence?.releases) || evidence.releases.length !== 3 ||
    !evidence.releases.every(r=>ownKeys(r,["tag","sourceSha","releaseId","assets"]) && version(r.tag) && sha(r.sourceSha) && positiveId(r.releaseId)) ||
    new Set(evidence.releases.map(r=>r.releaseId)).size !== 3 ||
    !newer(evidence.releases[1].tag,evidence.releases[0].tag) || !newer(evidence.releases[2].tag,evidence.releases[1].tag)) return null;
  return evidence.releases.map(r=>r.tag);
}

function exactAssets(expected, actual) {
  if (!Array.isArray(actual) || !Array.isArray(expected) || actual.length !== 4 || expected.length !== 4 ||
    !actual.every(a => positiveId(a?.id) && typeof a.name === "string" && digest(a.digest) && a.state === "uploaded") ||
    !expected.every(a => ownKeys(a, ["id","name","digest"]) && positiveId(a.id) && typeof a.name === "string" && digest(a.digest)) ||
    new Set(actual.map(a=>a.id)).size !== 4 || new Set(actual.map(a=>a.name)).size !== 4 ||
    new Set(expected.map(a=>a.id)).size !== 4 ||
    !actual.every(a => expected.some(e => e.id === a.id && e.name === a.name && e.digest === a.digest))) return false;
  const names = actual.map(a=>a.name);
  return names.includes("SHA256SUMS.txt") && names.includes("SHA256SUMS.txt.sig") &&
    names.filter(n=>n.endsWith("-setup.exe")).length === 1 && names.filter(n=>n.endsWith(".msi")).length === 1;
}

// observations are actual GitHub release objects and tag-resolved commits for A, B and C.
export function verifyReleaseAcceptance(raw, ownerKey, candidate, observations, nowMs = Date.now()) {
  const evidence = readSignedAcceptance(raw,ownerKey);
  if (!ownKeys(evidence, ["schemaVersion","decision","appId","platform","reviewedAt","releases","devices"]) ||
    evidence.schemaVersion !== 2 || evidence.decision !== "approved" || evidence.appId !== APP_ID ||
    evidence.platform !== PLATFORM) return reject("Geen geldig ondertekend eigenaarbewijs voor product/platform.");
  const tags = evidenceVersions(evidence);
  if (!tags || tags[2] !== candidate?.tag_name || candidate.draft !== false || candidate.prerelease !== true ||
    !Array.isArray(observations) || observations.length !== 3) return reject("Geen oplopende geteste A→B→C-keten voor deze kandidaat.");
  const ts = Date.parse(evidence.reviewedAt);
  if (typeof evidence.reviewedAt !== "string" || !Number.isFinite(ts) || new Date(ts).toISOString() !== evidence.reviewedAt ||
    !Number.isFinite(nowMs) || ts > nowMs || nowMs - ts > 30 * 86400000) return reject("Acceptatiedatum ontbreekt, is toekomstig of verlopen.");
  for (let i=0;i<3;i++) {
    const e=evidence.releases[i], o=observations[i], r=o?.release;
    if (!r || r.draft !== false || !sha(o?.resolvedCommit) || r.id !== e.releaseId || r.tag_name !== e.tag ||
      r.target_commitish !== e.sourceSha || o.resolvedCommit !== e.sourceSha || !exactAssets(e.assets,r.assets))
      return reject("Een geteste release-identiteit, tagcommit of bestand wijkt af.");
  }
  if (candidate.id !== evidence.releases[2].releaseId || candidate.target_commitish !== evidence.releases[2].sourceSha ||
      !exactAssets(evidence.releases[2].assets,candidate.assets)) return reject("De promotiekandidaat wijkt af van C.");
  if (!Array.isArray(evidence.devices) || evidence.devices.length !== 2 ||
    new Set(evidence.devices.map(d=>d?.kind)).size !== 2 ||
    !evidence.devices.every(d=>ownKeys(d, ["kind","checks"]) && ["desktop","laptop"].includes(d.kind) &&
      ownKeys(d.checks,CHECKS) && CHECKS.every(k=>d.checks[k] === true)))
    return reject("Niet alle fysieke A→B→C-, data- en herstelcontroles zijn goedgekeurd.");
  return {ok:true,reason:""};
}

// REST: environments + deployment-branch-policies. Absent metadata fails closed.
export function verifyOwnerProtectedEnvironment(environment, policies, repo) {
  const owner = typeof repo === "string" && /^BigD2920\/softwarefabriek$/i.test(repo) ? "bigd2920" : null;
  const rules = environment?.protection_rules;
  const required = Array.isArray(rules) ? rules.filter(r=>r?.type==="required_reviewers") : [];
  return Boolean(owner && environment?.name === "owner-release-acceptance" &&
    environment.can_admins_bypass === false && required.length === 1 && required[0].prevent_self_review === true &&
    Array.isArray(required[0].reviewers) && required[0].reviewers.length === 1 &&
    required[0].reviewers[0]?.type === "User" && String(required[0].reviewers[0]?.reviewer?.login).toLowerCase() === owner &&
    environment.deployment_branch_policy?.protected_branches === false &&
    environment.deployment_branch_policy?.custom_branch_policies === true &&
    rules.some(r=>r?.type==="branch_policy") && policies?.total_count === 1 &&
    Array.isArray(policies.branch_policies) && policies.branch_policies.length === 1 &&
    policies.branch_policies[0]?.name === "main" && policies.branch_policies[0]?.type === "branch");
}
