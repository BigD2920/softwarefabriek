import test from "node:test";
import assert from "node:assert/strict";
import {UPDATER_ENDPOINTS,UPDATER_KEY_ID,UPDATER_PUBKEY_B64,UPDATER_PROTOCOL,UPDATER_APP_ID,
  vergelijkSemver,valideerUpdateMelding,maakUpdateSessie,controleerNativeUpdate,installeerNativeUpdate,maakUpdaterStatus} from "../web/updater-client.mjs";

const now=1000000, context={appId:UPDATER_APP_ID,platform:"windows-x64",currentVersion:"0.1.0"};
const raw=()=>({protocol:UPDATER_PROTOCOL,...context,status:"candidate",receipt:{...context,version:"0.1.1",
  artifactSha256:"a".repeat(64),manifestSha256:"b".repeat(64),nonce:"c".repeat(64),issuedAt:now-1,expiresAt:now+1000}});
test("no unreviewed key or shared product feed",()=>{
  assert.equal(UPDATER_KEY_ID,null);assert.equal(UPDATER_PUBKEY_B64,null);assert.deepEqual(UPDATER_ENDPOINTS,[]);
});
test("strict safe monotone semver",()=>{
  assert.equal(vergelijkSemver("0.1.0","0.1.1"),1);assert.equal(vergelijkSemver("0.2.0","0.1.9"),-1);
  assert.equal(vergelijkSemver("0.1.1","0.1.1"),0);
  for(const s of ["v0.1.0","01.0.0","1.2.3-beta","2147483648.0.0","9007199254740992.0.0","9007199254740993.0.0"])assert.equal(vergelijkSemver("0.1.0",s),null);
});
test("old response, absent context and false latest rejected; unknown differs from no candidate",()=>{
  assert.equal(valideerUpdateMelding({available:false,currentVersion:"0.1.0",version:"9.0.0",signatureVerified:false},context,now),null);
  assert.equal(valideerUpdateMelding(raw(),null,now),null);
  for(const status of ["unknown","no-candidate"]) {
    const r=valideerUpdateMelding({...raw(),status,receipt:null},context,now);
    assert.equal(r.status,status==="unknown"?"onbekend":"geen-kandidaat-gemeld");
    assert.doesNotMatch(maakUpdaterStatus(r),/nieuwste versie|gegevens blijven ongewijzigd/);
  }
  assert.equal(valideerUpdateMelding({...raw(),status:"no-candidate"},context,now),null);
});
test("candidate binds exact product/platform/current/target/hash/nonce and short expiry; not verified",()=>{
  const candidate=valideerUpdateMelding(raw(),context,now);
  assert.equal(candidate.status,"kandidaat-onbewezen");assert.ok(Object.isFrozen(candidate.receipt));
  for(const modify of [r=>r.appId="council",r=>r.platform="android-arm64",r=>r.currentVersion="0.0.1",
    r=>r.receipt.appId="council",r=>r.receipt.platform="android-arm64",r=>r.receipt.currentVersion="0.0.1",
    r=>r.receipt.version="0.1.0",r=>r.receipt.version="0.0.1",r=>r.receipt.version="9007199254740993.0.0",
    r=>r.receipt.artifactSha256="",r=>r.receipt.manifestSha256="",r=>r.receipt.nonce="whatever",
    r=>r.receipt.issuedAt=now+1,r=>r.receipt.expiresAt=now,r=>r.receipt.expiresAt=now+600000,
    r=>r.signatureVerified=true]){const r=raw();modify(r);assert.equal(valideerUpdateMelding(r,context,now),null);}
});
test("future intent consumes a receipt once and requires exact explicit confirmation; no effect",()=>{
  const s=maakUpdateSessie(context), r=s.lees(raw(),now), receipt=r.receipt;
  const confirm={receipt,actie:"installeer"};
  for(const options of [null,{receipt,bevestiging:true},{receipt,bevestiging:{receipt:{...receipt},actie:"installeer"}},{receipt:{...receipt},bevestiging:confirm}])
    assert.equal(s.bereidVoor(options,now).status,"geweigerd");
  assert.equal(s.bereidVoor({receipt,bevestiging:confirm},receipt.expiresAt).status,"geweigerd");
  assert.deepEqual(s.bereidVoor({receipt,bevestiging:confirm},now),{status:"intentie-onbewezen",effect:"none",receipt});
  assert.equal(s.bereidVoor({receipt,bevestiging:confirm},now).status,"geweigerd");
  const duplicate=s.lees(raw(),now).receipt;
  assert.equal(s.bereidVoor({receipt:duplicate,bevestiging:{receipt:duplicate,actie:"installeer"}},now).status,"geweigerd");
});
test("no native call even for seemingly valid intent, legacy bool, mock success or failure", async ()=>{
  const calls=[], invoke=async (...args)=>{calls.push(args);return {installed:true,restarted:true};};
  const session=maakUpdateSessie(context), receipt=session.lees(raw(),now).receipt;
  const intent=session.bereidVoor({receipt,bevestiging:{receipt,actie:"installeer"}},now);
  assert.equal((await controleerNativeUpdate(invoke)).status,"niet-gekoppeld");
  assert.equal((await installeerNativeUpdate(invoke,{version:"0.1.1",bevestigd:true})).status,"geweigerd");
  assert.deepEqual(await installeerNativeUpdate(invoke,intent),{status:"geweigerd",version:null,restarted:false,effect:"none"});
  assert.deepEqual(calls,[]);
  for(const status of ["actueel","geinstalleerd","fout","uitkomst-onzeker"])assert.doesNotMatch(maakUpdaterStatus({status,version:"0.1.1",restarted:true}),/nieuwste versie|geïnstalleerd|gegevens blijven ongewijzigd/);
});