import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyReleaseAcceptance, verifyOwnerProtectedEnvironment } from "./release-acceptance.mjs";
const now = Date.parse("2027-01-02T00:00:00.000Z");
const h = "a".repeat(40);
const candidate = {
  id: 123, tag_name: "v0.2.3", target_commitish: h, prerelease:true, draft:false,
  assets: ["SHA256SUMS.txt","SHA256SUMS.txt.sig","a-setup.exe","a.msi"].map((name,i)=>({name,id:i+1,state:"uploaded",digest:"sha256:"+String(i).repeat(64)}))
};
const checks = Object.fromEntries(["automaticAB","automaticBC","appIdentityPreserved","dataPreserved","settingsPreserved","offlineSafe","interruptedDownloadRecovered","wrongHashRejected","wrongSignerRejected","rollbackRecovered"].map(key=>[key,true]));
const fixture=()=>({schemaVersion:1,decision:"approved",appId:"com.bigd2920.thecouncil",platform:"windows-x64",
  reviewedAt:"2027-01-01T00:00:00.000Z",sourceSha:h,releaseId:123,versions:["v0.2.1","v0.2.2","v0.2.3"],
  assets:candidate.assets.map(({id,name,digest})=>({id,name,digest})),devices:["desktop","laptop"].map(kind=>({kind,checks:{...checks}}))});
const verify=(e,c=candidate,tag=h)=>verifyReleaseAcceptance(JSON.stringify(e),c,tag,now).ok;
test("accepts exact owner evidence, not CI alone",()=>{assert.equal(verify(fixture()),true); for(const input of ["",undefined,"{}","broken"])assert.equal(verifyReleaseAcceptance(input,candidate,h,now).ok,false)});
test("rejects unknown fields or other app/platform, malformed/incomplete evidence",()=>{for(const modify of [e=>e.extra=true,e=>e.appId="jobhunter",e=>e.platform="android",e=>delete e.devices,e=>e.decision="pending"]) {const e=fixture();modify(e);assert.equal(verify(e),false)}});
test("rejects stale/changed release commit, id, digest, manifest, missing digest",()=>{
  assert.equal(verify(fixture(),candidate,"b".repeat(40)),false);
  for(const modify of [c=>c.id++,c=>c.target_commitish="b".repeat(40),c=>c.assets[0].digest="sha256:"+"f".repeat(64),c=>delete c.assets[1].digest,c=>c.assets[2].id++,c=>c.assets.pop()]) {const c=structuredClone(candidate);modify(c);assert.equal(verify(fixture(),c),false)}
});
test("rejects skipped B, non-monotone, wrong C, missing device, false/string/unknown check, old/future evidence",()=>{
  for(const modify of [e=>e.versions.pop(),e=>e.versions[0]=e.versions[1],e=>e.versions[2]="v0.2.4",e=>e.devices.pop(),e=>e.devices[1].kind="desktop",e=>e.devices[1].checks.automaticBC=false,e=>e.devices[1].checks.dataPreserved="true",e=>e.devices[1].checks.extra=true,e=>e.reviewedAt="2026-01-01T00:00:00.000Z",e=>e.reviewedAt="2027-01-03T00:00:00.000Z"]) {const e=fixture();modify(e);assert.equal(verify(e),false)}
});
test("real workflow uses protected owner gate and no automatic publication",()=>{
  const workflow=readFileSync(new URL("../../.github/workflows/release.yml",import.meta.url),"utf8");
  const script=readFileSync(new URL("./promote-stable-release.mjs",import.meta.url),"utf8");
  assert.match(workflow,/environment: owner-release-acceptance/);
  assert.match(workflow,/RELEASE_ACCEPTANCE_EVIDENCE: \$\{\{ secrets\.RELEASE_ACCEPTANCE_EVIDENCE \}\}/);
  assert.doesNotMatch(workflow,/gh release create|gh release edit/);
  assert.match(workflow,/the-council-signed-preview/);
  assert.ok(script.indexOf("acceptance(candidate)") < script.indexOf('"release",\n      "edit"'));
  assert.ok(script.indexOf("acceptance(ghJson") < script.indexOf('"release",\n      "edit"'));
});

test("owner environment cannot be auto-created, team-approved or bypassed",()=>{
  const env = {name:"owner-release-acceptance",can_admins_bypass:false,protection_rules:[{type:"required_reviewers",reviewers:[{type:"User",reviewer:{login:"BigD2920"}}]}]};
  assert.equal(verifyOwnerProtectedEnvironment(env,"BigD2920/softwarefabriek"),true);
  assert.equal(verifyOwnerProtectedEnvironment(env,"other/softwarefabriek"),false);
  for(const modify of [e=>delete e.can_admins_bypass,e=>e.can_admins_bypass=true,e=>e.protection_rules=[],e=>e.protection_rules[0].reviewers[0].type="Team",e=>e.protection_rules[0].reviewers.push({type:"User",reviewer:{login:"worker"}})]) {const e=structuredClone(env);modify(e);assert.equal(verifyOwnerProtectedEnvironment(e,"BigD2920/softwarefabriek"),false)}
});
