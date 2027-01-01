import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateKeyPairSync, sign } from "node:crypto";
import { verifyReleaseAcceptance, verifyOwnerProtectedEnvironment } from "./release-acceptance.mjs";
const now = Date.parse("2027-01-02T00:00:00.000Z");
const { privateKey, publicKey } = generateKeyPairSync("ed25519"); // ephemeral test key only
const ownerKey = publicKey.export({format:"der",type:"spki"}).subarray(-32).toString("base64");
const signed = e=>{const payload=JSON.stringify(e);return JSON.stringify({payload,signature:sign(null,Buffer.from(payload),privateKey).toString("base64")})};
const observations = [1,2,3].map(n=>({resolvedCommit:String(n).repeat(40),release:{
  id:n,tag_name:"v0.2."+n,target_commitish:String(n).repeat(40),prerelease:true,draft:false,
  assets:["SHA256SUMS.txt","SHA256SUMS.txt.sig","a-setup.exe","a.msi"].map((name,i)=>({name,id:10*n+i,state:"uploaded",digest:"sha256:"+String(n).repeat(63)+i}))
}}));
const candidate = observations[2].release;
const checks = Object.fromEntries(["automaticAB","automaticBC","appIdentityPreserved","dataPreserved","settingsPreserved","offlineSafe","interruptedDownloadRecovered","wrongHashRejected","wrongSignerRejected","rollbackRecovered"].map(key=>[key,true]));
const fixture=()=>({schemaVersion:2,decision:"approved",appId:"com.bigd2920.thecouncil",platform:"windows-x64",
  reviewedAt:"2027-01-01T00:00:00.000Z",releases:observations.map(o=>({tag:o.release.tag_name,sourceSha:o.resolvedCommit,releaseId:o.release.id,assets:o.release.assets.map(({id,name,digest})=>({id,name,digest}))})),
  devices:["desktop","laptop"].map(kind=>({kind,checks:{...checks}}))});
const verify=(e,c=candidate,o=observations)=>verifyReleaseAcceptance(signed(e),ownerKey,c,o,now).ok;
test("accepts exact owner-signed evidence, not CI alone or forged payload",()=>{
  assert.equal(verify(fixture()),true);
  for(const input of ["",undefined,"{}","broken",JSON.stringify(fixture())]) assert.equal(verifyReleaseAcceptance(input,ownerKey,candidate,observations,now).ok,false);
  const tampered=JSON.parse(signed(fixture())); tampered.payload+=" ";
  assert.equal(verifyReleaseAcceptance(JSON.stringify(tampered),ownerKey,candidate,observations,now).ok,false);
  assert.equal(verifyReleaseAcceptance(signed(fixture()),Buffer.alloc(32).toString("base64"),candidate,observations,now).ok,false);
});
test("rejects unknown fields or other app/platform, malformed/incomplete evidence",()=>{for(const modify of [e=>e.extra=true,e=>e.appId="jobhunter",e=>e.platform="android",e=>delete e.devices,e=>e.decision="pending"]) {const e=fixture();modify(e);assert.equal(verify(e),false)}});
test("rejects changed release ID/tag/commit/asset/digest for ANY transition",()=>{
  for (let n=0;n<3;n++) for(const modify of [o=>o.release.id++,o=>o.release.target_commitish="b".repeat(40),o=>o.resolvedCommit="b".repeat(40),o=>o.release.assets[0].digest="sha256:"+"f".repeat(64),o=>delete o.release.assets[1].digest,o=>o.release.assets[2].id++,o=>o.release.assets.pop(),o=>delete o.release.draft]) {const o=structuredClone(observations);modify(o[n]);assert.equal(verify(fixture(),candidate,o),false)}
  const c=structuredClone(candidate);c.assets[0].digest="sha256:"+"f".repeat(64);assert.equal(verify(fixture(),c),false);
});
test("rejects skipped B, non-monotone, wrong C, missing device, false/string/unknown check, old/future evidence",()=>{
  for(const modify of [e=>e.releases.pop(),e=>e.releases[0].tag=e.releases[1].tag,e=>e.releases[2].tag="v0.2.4",e=>e.devices.pop(),e=>e.devices[1].kind="desktop",e=>e.devices[1].checks.automaticBC=false,e=>e.devices[1].checks.dataPreserved="true",e=>e.devices[1].checks.extra=true,e=>e.reviewedAt="2026-01-01T00:00:00.000Z",e=>e.reviewedAt="2027-01-03T00:00:00.000Z"]) {const e=fixture();modify(e);assert.equal(verify(e),false)}
});
test("real workflow uses protected owner gate and no automatic publication",()=>{
  const workflow=readFileSync(new URL("../../.github/workflows/release.yml",import.meta.url),"utf8");
  const script=readFileSync(new URL("./promote-stable-release.mjs",import.meta.url),"utf8");
  assert.match(workflow,/environment: owner-release-acceptance/);
  assert.match(workflow,/RELEASE_ACCEPTANCE_EVIDENCE: \$\{\{ secrets\.RELEASE_ACCEPTANCE_EVIDENCE \}\}/);
  assert.match(workflow,/RELEASE_ACCEPTANCE_PUBLIC_KEY: \$\{\{ secrets\.RELEASE_ACCEPTANCE_PUBLIC_KEY \}\}/);
  assert.doesNotMatch(workflow,/gh release create|gh release edit/);
  assert.match(workflow,/the-council-signed-preview/);
  // Windows checkout may translate LF to CRLF. Require every marker to exist,
  // then compare their order in BOTH representations.
  for (const source of [script,script.replace(/\r?\n/g,"\r\n")]) {
    const normalized = source.replace(/\r\n/g,"\n");
    const edit = normalized.indexOf('"release",\n      "edit"');
    const before = normalized.indexOf("acceptance(candidate)");
    const immediatelyBefore = normalized.indexOf("acceptance(ghJson");
    assert.ok(edit >= 0 && before >= 0 && immediatelyBefore >= 0 && before < immediatelyBefore && immediatelyBefore < edit);
  }
});
test("owner environment only permits exact main, no self-review or bypass",()=>{
  const env = {name:"owner-release-acceptance",can_admins_bypass:false,
    deployment_branch_policy:{protected_branches:false,custom_branch_policies:true},
    protection_rules:[{type:"branch_policy"},{type:"required_reviewers",prevent_self_review:true,reviewers:[{type:"User",reviewer:{login:"BigD2920"}}]}]};
  const policies={total_count:1,branch_policies:[{name:"main",type:"branch"}]};
  const v=(e=env,p=policies,r="BigD2920/softwarefabriek")=>verifyOwnerProtectedEnvironment(e,p,r);
  assert.equal(v(),true);assert.equal(v(env,policies,"other/softwarefabriek"),false);
  for(const modify of [e=>delete e.can_admins_bypass,e=>e.can_admins_bypass=true,e=>e.protection_rules=[],e=>e.protection_rules[1].prevent_self_review=false,e=>delete e.protection_rules[1].prevent_self_review,e=>e.protection_rules[1].reviewers[0].type="Team",e=>e.protection_rules[1].reviewers.push({type:"User",reviewer:{login:"worker"}}),e=>e.deployment_branch_policy=null,e=>e.deployment_branch_policy.protected_branches=true]) {const e=structuredClone(env);modify(e);assert.equal(v(e),false)}
  for(const modify of [p=>p.total_count=2,p=>p.branch_policies.push({name:"*",type:"branch"}),p=>p.branch_policies[0].name="*",p=>p.branch_policies[0].type="tag",p=>delete p.branch_policies[0].type]){const p=structuredClone(policies);modify(p);assert.equal(v(env,p),false)}
});
