import test from "node:test";
import assert from "node:assert/strict";
import {createHash,createPrivateKey,sign} from "node:crypto";
import {encodeReleaseManifest,assessRelease,verifyReleaseArtifact} from "../updates/contract.mjs";

// PUBLIC RFC 8032 section 7.1 test vector #1, NOT a secret/key for deployment.
// No key generation, environment/keychain access, signing service or real data.
const publicKeyBase64=Buffer.from("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a","hex").toString("base64");
const fixtureKey=createPrivateKey({key:Buffer.from("302e020100300506032b657004220420"+"9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60","hex"),format:"der",type:"pkcs8"});
const signature=b=>sign(null,b,fixtureKey).toString("base64");
const sha=b=>createHash("sha256").update(b).digest("hex");
const now=Date.parse("2027-01-03T00:00:00Z");
const NSIS=Buffer.from("synthetic-nsis");const MSI=Buffer.from("synthetic-msi");const APK=Buffer.from("synthetic-apk");
const signer="a".repeat(64), floorHash="b".repeat(64);
function manifest(){return {schemaVersion:1,domain:"softwarefabriek-release-v1",repository:"BigD2920/softwarefabriek",app:"softwarefabriek",packageId:"com.bigd2920.softwarefabriek",channel:"stable",version:"0.2.0",sequence:2,tag:"softwarefabriek-v0.2.0",sourceCommit:"c".repeat(40),issuedAt:"2027-01-02T00:00:00Z",expiresAt:"2027-01-15T00:00:00Z",artifacts:[
  {platform:"windows",arch:"x64",kind:"nsis",name:"softwarefabriek-0.2.0-windows-x64-nsis.exe",bytes:NSIS.length,sha256:sha(NSIS),androidSignerSha256:null,androidVersionCode:null},
  {platform:"windows",arch:"x64",kind:"msi",name:"softwarefabriek-0.2.0-windows-x64-msi.msi",bytes:MSI.length,sha256:sha(MSI),androidSignerSha256:null,androidVersionCode:null},
  {platform:"android",arch:"arm64",kind:"apk",name:"softwarefabriek-0.2.0-android-arm64.apk",bytes:APK.length,sha256:sha(APK),androidSignerSha256:signer,androidVersionCode:2}
]};}
function state(){return {app:"softwarefabriek",packageId:"com.bigd2920.softwarefabriek",channel:"stable",platform:"windows",arch:"x64",kind:"nsis",installation:"verified-stable",installedVersion:"0.1.0",installedSequence:1,floorVersion:"0.1.0",floorSequence:1,floorManifestSha256:floorHash,lastCheckedAt:now-1000,androidSignerSha256:null,androidVersionCode:null,floorAndroidVersionCode:null};}
const check=(m=manifest(),s=state(),t=now,key=publicKeyBase64)=>{const b=encodeReleaseManifest(m);assert.ok(b);return assessRelease(b,signature(b),{publicKeyBase64:key,state:s,now:t});};
const blocked=(x,reason)=>{assert.equal(x.status,"blocked");assert.equal(x.installAuthorized,false);if(reason)assert.equal(x.reason,reason);};
const android=()=>({...state(),platform:"android",arch:"arm64",kind:"apk",androidSignerSha256:signer,androidVersionCode:1,floorAndroidVersionCode:1});
test("real Ed25519 published test vector and exact NSIS bytes: candidate only",()=>{
  assert.equal(signature(Buffer.alloc(0)),"5VZDAMNgrHKQhuLMgG6CioSHfx645dl02HPgZSJJAVVfuIIVkKM7rMYeOXAc+bRr0lv18FlbviRlUUFDjnoQCw==");
  const c=check();assert.equal(c.status,"candidate");assert.equal(c.installAuthorized,false);assert.equal(c.artifact.name,manifest().artifacts[0].name);
  assert.equal(c.nextFloor.floorManifestSha256,sha(encodeReleaseManifest(manifest())));assert.equal(c.nextFloor.floorSequence,2);assert.ok(Object.isFrozen(c)&&Object.isFrozen(c.artifact)&&Object.isFrozen(c.nextFloor));
  assert.ok(verifyReleaseArtifact(NSIS,c.artifact));assert.equal(verifyReleaseArtifact(MSI,c.artifact),false);assert.equal(verifyReleaseArtifact(Buffer.from("synthetic-nsiS"),c.artifact),false);assert.equal(verifyReleaseArtifact(Buffer.concat([NSIS,Buffer.alloc(1)]),c.artifact),false);
});
test("exact installed package family MSI selected, Android stable certificate/version continuity",()=>{
  const m=check(manifest(),{...state(),kind:"msi"});assert.equal(m.artifact.kind,"msi");assert.ok(verifyReleaseArtifact(MSI,m.artifact));
  const a=check(manifest(),android());assert.equal(a.artifact.kind,"apk");assert.ok(verifyReleaseArtifact(APK,a.artifact));
  blocked(check(manifest(),{...android(),androidSignerSha256:"d".repeat(64)}),"android-continuity");
  blocked(check(manifest(),{...android(),androidVersionCode:2,floorAndroidVersionCode:2}),"android-continuity");
  blocked(check(manifest(),{...android(),floorAndroidVersionCode:2}),"trusted-state");
  blocked(check(manifest(),{...android(),floorSequence:2,floorVersion:"0.1.1",floorAndroidVersionCode:1}),"trusted-state");
  blocked(check(manifest(),{...android(),installation:"debug-preview"}),"trusted-state");
});
test("unsigned, corrupted, wrong pin, noncanonical base64 and oversized manifest denied",()=>{
  const b=encodeReleaseManifest(manifest()),sig=signature(b),o={publicKeyBase64,state:state(),now};
  const changed=Buffer.from(b);changed[9]^=1;blocked(assessRelease(changed,sig,o),"signature");
  blocked(assessRelease(b,"",o),"signature");blocked(assessRelease(b,sig+"\n",o),"signature");
  blocked(assessRelease(b,sig,{...o,publicKeyBase64:Buffer.alloc(32,5).toString("base64")}),"signature");
  blocked(assessRelease(Buffer.alloc(32769),sig,o),"manifest");blocked(assessRelease(b,sig,null));
});
test("signed malformed, duplicate keys, alternate key order, whitespace, invalid UTF8, path/mime confusion denied",()=>{
  const o={publicKeyBase64,state:state(),now};const b=encodeReleaseManifest(manifest());
  for(const raw of [Buffer.from('{"schemaVersion":1,'+b.toString().slice(1)),Buffer.from(" "+b.toString()),Buffer.concat([b,Buffer.from("\n")]),Buffer.concat([b,Buffer.from([255])]),Buffer.from(JSON.stringify({...manifest(),unknown:"extra"})),Buffer.from(JSON.stringify({...manifest(),schemaVersion:2})),Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(manifest()).reverse())))])blocked(assessRelease(raw,signature(raw),o),"manifest");
  for(const edit of [m=>m.artifacts[0].name="../setup.exe",m=>m.artifacts[0].name="https://evil.invalid/setup.exe",m=>m.artifacts[0].kind=["nsis"],m=>m.artifacts[0].bytes=0,m=>m.artifacts[0].bytes=400*1024*1024+1,m=>m.artifacts[0].sha256=m.artifacts[1].sha256,m=>m.artifacts.reverse(),m=>m.artifacts.pop(),m=>m.artifacts[0].androidSignerSha256=signer,m=>m.artifacts[2].androidVersionCode=2100000001,m=>m.app=["softwarefabriek"],m=>m.app="__proto__",m=>m.tag="latest",m=>m.repository="other/repo",m=>m.domain="other",m=>m.channel="preview",m=>m.version="00.2.0",m=>m.version="0.2.0-alpha",m=>m.sourceCommit="0".repeat(40),m=>m.sequence=0,m=>m.sequence=2.1]){const m=manifest();edit(m);assert.equal(encodeReleaseManifest(m),null);const raw=Buffer.from(JSON.stringify(m));blocked(assessRelease(raw,signature(raw),o),"manifest");}
});
test("valid JobHunter release cannot update Softwarefabriek and vice versa",()=>{
  const m=manifest();m.app="jobhunter";m.packageId="com.bigd2920.jobhunter";m.tag="jobhunter-v"+m.version;for(const a of m.artifacts)a.name=a.name.replace("softwarefabriek-","jobhunter-");
  blocked(check(m),"identity");assert.equal(check(m,{...state(),app:m.app,packageId:m.packageId}).status,"candidate");
  blocked(check(manifest(),{...state(),app:"jobhunter",packageId:"com.bigd2920.jobhunter"}),"identity");
});
test("no rollback, freeze/replay, same-version promotion or clock rollback",()=>{
  const m=manifest(),b=encodeReleaseManifest(m);const s={...state(),floorSequence:2,floorVersion:"0.2.0",floorManifestSha256:sha(b)};
  blocked(check(m,s),"already-seen");blocked(check(m,{...s,floorManifestSha256:"e".repeat(64)}),"rollback-or-replay");
  blocked(check({...m,sequence:3},s),"rollback-or-replay");blocked(check({...m,sequence:1}),"rollback-or-replay");
  const newer=manifest();newer.version="0.10.0";newer.tag="softwarefabriek-v0.10.0";newer.sequence=3;for(const a of newer.artifacts)a.name=a.name.replace("0.2.0","0.10.0");assert.equal(check(newer,s).status,"candidate");
  blocked(check(m,{...s,floorSequence:0}),"trusted-state");blocked(check(m,{...state(),floorVersion:"0.0.9"}),"trusted-state");
  blocked(check(m,{...state(),floorSequence:2,floorVersion:"0.1.0"}),"trusted-state");
  blocked(check(m,state(),now-1001),"trusted-state");blocked(check(m,{...state(),lastCheckedAt:now+1}),"trusted-state");
});
test("time validity, strict UTC calendar, max 30-day lease and no expired release",()=>{
  blocked(check(manifest(),{...state(),lastCheckedAt:1},Date.parse("2027-01-01T23:59:59Z")),"time");
  blocked(check(manifest(),state(),Date.parse("2027-01-15T00:00:00Z")),"time");
  for(const edit of [m=>m.issuedAt="2027-02-30T00:00:00Z",m=>m.expiresAt="2027-01-15T00:00:00+00:00",m=>m.expiresAt=m.issuedAt,m=>m.expiresAt="2027-03-01T00:00:00Z"]){const m=manifest();edit(m);assert.equal(encodeReleaseManifest(m),null);}
});
test("no mutable or cross-platform fallback, no network/installation authority",()=>{
  for(const s of [{...state(),kind:"apk"},{...state(),arch:"arm64"},{...state(),installation:"unsigned-preview"},{...state(),packageId:"other.id"},{...state(),channel:"test"},{...state(),floorSequence:1,floorManifestSha256:"unknown"},{...state(),extra:true}])blocked(check(manifest(),s),"trusted-state");
  const c=check();assert.throws(()=>{c.artifact.name="arbitrary.exe";},TypeError);assert.equal(c.installAuthorized,false);
  assert.equal(verifyReleaseArtifact(NSIS,{...c.artifact,unexpected:true}),false);assert.equal(verifyReleaseArtifact(new Uint8Array(NSIS),c.artifact),false);
});
