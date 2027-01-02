// Pure offline, fail-closed signed release contract. No I/O, network, install,
// scheduling, real key management or native bridge. Host inputs MUST be trusted.
import { createHash, createPublicKey, verify } from "node:crypto";

const REPO="BigD2920/softwarefabriek";
const DOMAIN="softwarefabriek-release-v1";
const APP=Object.freeze({"softwarefabriek":"com.bigd2920.softwarefabriek","jobhunter":"com.bigd2920.jobhunter"});
const SLOTS=Object.freeze(["windows:x64:nsis","windows:x64:msi","android:arm64:apk"]);
const MAX_MANIFEST=32*1024,MAX_INSTALLER=400*1024*1024,MAX_LIFETIME=30*24*60*60*1000;
const HASH=/^[a-f0-9]{64}$/, COMMIT=/^[a-f0-9]{40}$/;
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const uint=x=>Number.isSafeInteger(x)&&x>=1;
const sha=b=>createHash("sha256").update(b).digest("hex");
const isHash=x=>typeof x==="string"&&HASH.test(x);
const version=x=>typeof x==="string"&&/^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$/.test(x)?x.split(".").map(Number):null;
function cmp(a,b){const x=version(a),y=version(b);if(!x||!y)throw Error();for(let i=0;i<3;i++){if(x[i]!==y[i])return Math.sign(x[i]-y[i]);}return 0;}
function date(x){if(typeof x!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x))return null;const t=Date.parse(x);return Number.isSafeInteger(t)&&new Date(t).toISOString()===x.replace("Z",".000Z")?t:null;}
const slot=x=>[x.platform,x.arch,x.kind].every(v=>typeof v==="string")?[x.platform,x.arch,x.kind].join(":"):"";
const suffix=Object.freeze({"windows:x64:nsis":"windows-x64-nsis.exe","windows:x64:msi":"windows-x64-msi.msi","android:arm64:apk":"android-arm64.apk"});
function b64(x,n){if(typeof x!=="string"||x.length!==Math.ceil(n/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(x))return null;const b=Buffer.from(x,"base64");return b.length===n&&b.toString("base64")===x?b:null;}

// Exact schema and canonical field/array order; duplicate JSON keys, invisible
// characters, noncanonical numbers/escapes, extra fields or trailing bytes fail.
export function encodeReleaseManifest(input){
  try{
    if(!exact(input,["schemaVersion","domain","repository","app","packageId","channel","version","sequence","tag","sourceCommit","issuedAt","expiresAt","artifacts"])||
      input.schemaVersion!==1||input.domain!==DOMAIN||input.repository!==REPO||
      typeof input.app!=="string"||!Object.hasOwn(APP,input.app)||input.packageId!==APP[input.app]||input.channel!=="stable"||
      !version(input.version)||!uint(input.sequence)||input.tag!==input.app+"-v"+input.version||
      typeof input.sourceCommit!=="string"||!COMMIT.test(input.sourceCommit)||/^0+$/.test(input.sourceCommit)||
      !Array.isArray(input.artifacts)||input.artifacts.length!==SLOTS.length)return null;
    const issued=date(input.issuedAt),expires=date(input.expiresAt);
    if(issued===null||expires===null||expires<=issued||expires-issued>MAX_LIFETIME)return null;
    const artifacts=[];
    for(const [i,a] of input.artifacts.entries()){
      if(!exact(a,["platform","arch","kind","name","bytes","sha256","androidSignerSha256","androidVersionCode"])||
        slot(a)!==SLOTS[i]||a.name!==input.app+"-"+input.version+"-"+suffix[SLOTS[i]]||
        !uint(a.bytes)||a.bytes>MAX_INSTALLER||!isHash(a.sha256))return null;
      if(a.platform==="android"){
        if(!isHash(a.androidSignerSha256)||!uint(a.androidVersionCode)||a.androidVersionCode>2100000000)return null;
      }else if(a.androidSignerSha256!==null||a.androidVersionCode!==null)return null;
      artifacts.push({platform:a.platform,arch:a.arch,kind:a.kind,name:a.name,bytes:a.bytes,sha256:a.sha256,androidSignerSha256:a.androidSignerSha256,androidVersionCode:a.androidVersionCode});
    }
    if(new Set(artifacts.map(a=>a.sha256)).size!==artifacts.length)return null;
    const out=Buffer.from(JSON.stringify({schemaVersion:1,domain:DOMAIN,repository:REPO,app:input.app,packageId:input.packageId,channel:"stable",
      version:input.version,sequence:input.sequence,tag:input.tag,sourceCommit:input.sourceCommit,issuedAt:input.issuedAt,expiresAt:input.expiresAt,artifacts}),"utf8");
    return out.length<=MAX_MANIFEST?out:null;
  }catch{return null;}
}
function trustedState(s){
  if(!exact(s,["app","packageId","channel","platform","arch","kind","installation","installedVersion","installedSequence","floorVersion","floorSequence","floorManifestSha256","lastCheckedAt","androidSignerSha256","androidVersionCode","floorAndroidVersionCode"])||
    typeof s.app!=="string"||!Object.hasOwn(APP,s.app)||s.packageId!==APP[s.app]||s.channel!=="stable"||!SLOTS.includes(slot(s))||
    s.installation!=="verified-stable"||!version(s.installedVersion)||!version(s.floorVersion)||
    !uint(s.installedSequence)||!uint(s.floorSequence)||s.floorSequence<s.installedSequence||
    cmp(s.floorVersion,s.installedVersion)<0||(s.floorSequence===s.installedSequence?s.floorVersion!==s.installedVersion:cmp(s.floorVersion,s.installedVersion)<=0)||
    !isHash(s.floorManifestSha256)||!uint(s.lastCheckedAt))return false;
  return s.platform==="android"?isHash(s.androidSignerSha256)&&uint(s.androidVersionCode)&&s.androidVersionCode<=2100000000&&uint(s.floorAndroidVersionCode)&&s.floorAndroidVersionCode>=s.androidVersionCode&&s.floorAndroidVersionCode<=2100000000&&(s.floorSequence===s.installedSequence?s.floorAndroidVersionCode===s.androidVersionCode:s.floorAndroidVersionCode>s.androidVersionCode):s.androidSignerSha256===null&&s.androidVersionCode===null&&s.floorAndroidVersionCode===null;
}
const denied=reason=>Object.freeze({status:"blocked",reason,installAuthorized:false});
/** The host MUST obtain immutable per-app trusted public pin and durable
 * installed/floor state from a private native trust boundary, never network/UI.
 * now is a trusted UTC millisecond clock with lastCheckedAt rollback protection.
 * A successful candidate is NOT install permission. No error echoes remote data.
 */
export function assessRelease(manifestBytes,signatureBase64,options={}){
  try{
    const {publicKeyBase64,state,now}=options;
    if(!Buffer.isBuffer(manifestBytes)||manifestBytes.length<1||manifestBytes.length>MAX_MANIFEST)return denied("manifest");
    if(!trustedState(state)||!uint(now)||now<state.lastCheckedAt)return denied("trusted-state");
    const pin=b64(publicKeyBase64,32),sig=b64(signatureBase64,64);
    if(!pin||!sig)return denied("signature");
    const key=createPublicKey({key:Buffer.concat([Buffer.from("302a300506032b6570032100","hex"),pin]),format:"der",type:"spki"});
    if(!verify(null,manifestBytes,key,sig))return denied("signature");
    let m;try{m=JSON.parse(manifestBytes.toString("utf8"));}catch{return denied("manifest");}
    const canonical=encodeReleaseManifest(m);
    if(!canonical||!canonical.equals(manifestBytes))return denied("manifest");
    if(m.app!==state.app||m.packageId!==state.packageId||m.channel!==state.channel)return denied("identity");
    if(now<date(m.issuedAt)||now>=date(m.expiresAt))return denied("time");
    const manifestSha256=sha(manifestBytes);
    if(m.sequence===state.floorSequence&&manifestSha256===state.floorManifestSha256)return denied("already-seen");
    if(m.sequence<=state.floorSequence||cmp(m.version,state.floorVersion)<=0||cmp(m.version,state.installedVersion)<=0)return denied("rollback-or-replay");
    const artifact=m.artifacts.find(a=>slot(a)===slot(state));
    if(!artifact)return denied("platform");
    if(state.platform==="android"&&(artifact.androidSignerSha256!==state.androidSignerSha256||artifact.androidVersionCode<=state.floorAndroidVersionCode))return denied("android-continuity");
    return Object.freeze({status:"candidate",installAuthorized:false,app:m.app,packageId:m.packageId,
      version:m.version,sequence:m.sequence,tag:m.tag,sourceCommit:m.sourceCommit,manifestSha256,expiresAt:m.expiresAt,
      artifact:Object.freeze({...artifact}),
      // Host CAS from the exact previous durable record, independently verify
      // trusted state again before use. Never persist from a remote UI.
      nextFloor:Object.freeze({floorSequence:m.sequence,floorVersion:m.version,floorManifestSha256:manifestSha256,lastCheckedAt:now,floorAndroidVersionCode:artifact.androidVersionCode})});
  }catch{return denied("invalid");}
}
/** Exact bytes only; host has to stage these SAME verified bytes in a protected,
 * non-symlink/non-replaceable path, and verify package signer/identity separately.
 * Caller must re-assess signed manifest + fresh state before staging; this hash
 * helper alone grants no authority, downloads nothing, runs nothing.
 */
export function verifyReleaseArtifact(bytes,artifact){
  try{return Buffer.isBuffer(bytes)&&exact(artifact,["platform","arch","kind","name","bytes","sha256","androidSignerSha256","androidVersionCode"])&&SLOTS.includes(slot(artifact))&&
    uint(artifact.bytes)&&artifact.bytes<=MAX_INSTALLER&&bytes.length===artifact.bytes&&isHash(artifact.sha256)&&sha(bytes)===artifact.sha256;}catch{return false;}
}
