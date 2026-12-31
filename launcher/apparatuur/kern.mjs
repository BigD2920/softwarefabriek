// #676 pure equipment projection. No native sensor, host, IPC, network,
// persistence or action. The future native caller must authenticate source and
// exact paired identity and exact compact wire JSON before constructing the
// separate trusted context. A context object itself is not cryptographic proof.
// Merely putting "verified" in JSON never grants source trust or sensor rights.
export const APPARATUUR_SOORT="softwarefabriek-apparatuur-v1";
export const MAX_BRON_BYTES=32*1024;
export const MAX_VERSHEID_MS=120_000;
const RESOURCE=["display","input","audio","microphone","camera","connection"];
const SENSOR=new Set(["display","microphone","camera"]);
const METRICS=Object.freeze({
  ramPct:{unit:"%",min:0,max:100},diskPct:{unit:"%",min:0,max:100},
  cpuPct:{unit:"%",min:0,max:100},gpuPct:{unit:"%",min:0,max:100},
  cpuTempC:{unit:"°C",min:-50,max:150},gpuTempC:{unit:"°C",min:-50,max:150}
});
const SOURCES=["local-verified","peer-verified","synthetic"];
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const alias=x=>typeof x==="string"&&/^device-[a-f0-9]{32}$/.test(x);
const tijd=x=>Number.isSafeInteger(x)&&x>=0;
const keuze=(x,values)=>values.includes(x);
const geldigCtx=c=>exact(c,["source","deviceId","pairedPeerId","now","proofAt","minRevision","expectedRevision","authenticatedRaw"])&&SOURCES.includes(c.source)&&alias(c.deviceId)&&
 (c.pairedPeerId===null||alias(c.pairedPeerId)&&c.pairedPeerId!==c.deviceId)&&
 (c.source!=="peer-verified"||c.pairedPeerId!==null)&&tijd(c.now)&&tijd(c.proofAt)&&c.proofAt<=c.now&&
 (c.minRevision===-1||tijd(c.minRevision))&&tijd(c.expectedRevision)&&c.expectedRevision>c.minRevision&&
 typeof c.authenticatedRaw==="string"&&c.authenticatedRaw.length<=MAX_BRON_BYTES;
const recent=(at,now)=>tijd(at)&&at<=now&&now-at<=MAX_VERSHEID_MS;
const unknownResource=(kind,versheid="unknown")=>({kind,installed:"unknown",capability:"unknown",permission:"unknown",scope:"unknown",
 activity:"unknown",capture:SENSOR.has(kind)?"unknown":"not-applicable",bewijs:"none",versheid,observedAt:null});
const unknownMetric=(kind,versheid="unknown")=>({kind,unit:METRICS[kind].unit,value:null,versheid,observedAt:null});
function legeProjectie(staat="unknown",source="unavailable",device="unknown"){
 return {schemaVersion:1,staat,source,device,asOf:null,live:false,bedieningBeschikbaar:false,
   resources:RESOURCE.map(k=>unknownResource(k,staat==="stale"?"stale":"unknown")),
   metrics:Object.keys(METRICS).map(k=>unknownMetric(k,staat==="stale"?"stale":"unknown"))};
}
function leesResource(r,c,asOf){
 if(!exact(r,["kind","installed","capability","permission","scope","activity","capture","observedAt","evidence","peerId"])||!RESOURCE.includes(r.kind)||
   !keuze(r.installed,["yes","no","unknown"])||!keuze(r.capability,["supported","not-supported","unknown"])||
   !keuze(r.permission,["granted","denied","not-required","unknown"])||!keuze(r.scope,["local","shared","unknown"])||
   !keuze(r.activity,["active","inactive","blocked","unknown"])||!keuze(r.evidence,["none","inventory","capability","permission","effective"]))return null;
 const sensor=SENSOR.has(r.kind);
 if(sensor?(!keuze(r.capture,["on","off","unknown"])||r.permission==="not-required"):r.capture!=="not-applicable")return null;
 // Sharing can only reference the separately authenticated exact peer.
 // Neither opaque machine ID is ever projected to the view.
 if(r.scope==="shared"?(c.pairedPeerId===null||r.peerId!==c.pairedPeerId||r.evidence!=="effective"||r.activity==="unknown"):r.peerId!==null)return null;
 if(r.evidence==="none"){
   return r.observedAt===null&&r.installed==="unknown"&&r.capability==="unknown"&&r.permission==="unknown"&&
     r.scope==="unknown"&&r.activity==="unknown"&&(!sensor||r.capture==="unknown")?r:null;
 }
 if(!tijd(r.observedAt)||r.observedAt>asOf)return null;
 if(r.evidence==="inventory"){
   // Presence alone is not capability, activity, permission or capture.
   if(r.capability!=="unknown"||r.activity!=="unknown"||r.permission!=="unknown"||r.scope!=="unknown"||(sensor&&r.capture!=="unknown"))return null;
 }else if(r.evidence==="capability"){
   if(r.installed!=="unknown"||!["supported","not-supported"].includes(r.capability)||r.activity!=="unknown"||r.permission!=="unknown"||r.scope!=="unknown"||(sensor&&r.capture!=="unknown"))return null;
 }else if(r.evidence==="permission"){
   if(r.installed!=="unknown"||r.capability!=="unknown"||!["granted","denied","not-required"].includes(r.permission)||!["unknown","blocked"].includes(r.activity)||
     r.activity==="blocked"&&r.permission!=="denied"||(sensor&&r.capture!=="unknown")||r.scope!=="unknown")return null;
 }else{
   if(r.activity==="active"&&(r.installed==="no"||r.capability!=="supported"||r.scope==="unknown"||
     !(r.permission==="granted"||!sensor&&r.permission==="not-required")))return null;
   if(r.activity==="blocked"&&r.permission!=="denied")return null;
   if(r.activity==="inactive"&&r.scope==="unknown")return null;
   // Actual camera/mic/screen capture is distinct from installed/active device.
   // Only effective fresh evidence + explicit granted permission can show on.
   if(sensor&&r.capture==="on"&&(r.activity!=="active"||r.permission!=="granted"||r.scope==="unknown"))return null;
   if(sensor&&r.capture==="off"&&r.scope==="unknown")return null;
 }
 return r;
}
function leesMetriek(m,asOf){
 if(!exact(m,["kind","value","observedAt"])||typeof m.kind!=="string"||!Object.hasOwn(METRICS,m.kind))return null;
 if(m.value===null)return m.observedAt===null?m:null;
 const grens=METRICS[m.kind];
 return typeof m.value==="number"&&Number.isFinite(m.value)&&m.value>=grens.min&&m.value<=grens.max&&tijd(m.observedAt)&&m.observedAt<=asOf?m:null;
}
/** Snapshot is exact bounded JSON. Context is provided only by a separately
 * authenticated future native adapter, not derived from payload/status strings.
 * Adapter supplies the exact authenticated compact bytes and authenticated
 * revision, plus durable exclusive last-accepted revision floor (-1 first).
 * Equal/replayed revisions are rejected; host must maintain floor across
 * restarts and expire already rendered projection without reaccepting evidence.
 * Test fixtures may exercise both branches but prove no actual device trust.
 */
export function leesApparatuur(raw,context){
 if(!geldigCtx(context)||typeof raw!=="string"||raw.length>MAX_BRON_BYTES||raw!==context.authenticatedRaw)return legeProjectie();
 const c=context;
 try{
   if(new TextEncoder().encode(raw).length>MAX_BRON_BYTES)return legeProjectie();
   const x=JSON.parse(raw);
   // Exact compact JSON wire form, not a permissive parse/reconstruction.
   // Roundtrip equality rejects duplicate object keys (even identical), alternate
   // encodings and trailing/leading whitespace before any field projection.
   if(JSON.stringify(x)!==raw)return legeProjectie();
   if(!exact(x,["soort","schemaVersion","deviceId","revision","asOf","resources","metrics"])||
     x.soort!==APPARATUUR_SOORT||x.schemaVersion!==1||x.deviceId!==c.deviceId||
     !tijd(x.revision)||x.revision!==c.expectedRevision||x.revision<=c.minRevision||!tijd(x.asOf)||x.asOf>c.proofAt||
     !Array.isArray(x.resources)||x.resources.length>RESOURCE.length||!Array.isArray(x.metrics)||x.metrics.length>Object.keys(METRICS).length)return legeProjectie();
   const rs=new Map(),ms=new Map();
   for(const v of x.resources){const r=leesResource(v,c,x.asOf);if(!r||rs.has(r.kind))return legeProjectie();rs.set(r.kind,r);}
   for(const v of x.metrics){const m=leesMetriek(v,x.asOf);if(!m||ms.has(m.kind))return legeProjectie();ms.set(m.kind,m);}
   // Synthetic output is expressly separated; cannot be mistaken for live data.
   const demo=c.source==="synthetic",device=demo?"demo":c.source==="local-verified"?"this-device":"paired-peer";
   if(!recent(x.asOf,c.now)||!recent(c.proofAt,c.now)){
     const leeg=legeProjectie(demo?"demo":"stale",c.source,device);
     return {...leeg,asOf:x.asOf};
   }
   const resources=RESOURCE.map(kind=>{
     const r=rs.get(kind);if(!r||r.evidence==="none")return unknownResource(kind,demo?"demo":"unknown");
     if(!recent(r.observedAt,c.now))return {...unknownResource(kind,demo?"demo":"stale"),observedAt:demo?null:r.observedAt};
     const observed={kind,installed:r.installed,capability:r.capability,permission:r.permission,scope:r.scope,
       activity:r.activity,capture:r.capture,bewijs:r.evidence,versheid:"fresh",observedAt:r.observedAt};
     // Synthetic values live only in a clearly non-live separate demo object.
     return demo?{...unknownResource(kind,"demo"),demo:observed}:observed;
   });
   const metrics=Object.keys(METRICS).map(kind=>{
     const m=ms.get(kind);if(!m||m.value===null)return unknownMetric(kind,demo?"demo":"unknown");
     if(!recent(m.observedAt,c.now))return {...unknownMetric(kind,demo?"demo":"stale"),observedAt:demo?null:m.observedAt};
     const observed={kind,unit:METRICS[kind].unit,value:m.value,versheid:"fresh",observedAt:m.observedAt};
     return demo?{...unknownMetric(kind,"demo"),demo:observed}:observed;
   });
   const vers=resources.some(r=>r.versheid==="fresh")||metrics.some(m=>m.versheid==="fresh");
   const oud=resources.some(r=>r.versheid==="stale")||metrics.some(m=>m.versheid==="stale");
   const liveBewijs=resources.some(r=>r.versheid==="fresh"&&r.bewijs==="effective"&&(r.activity!=="unknown"||["on","off"].includes(r.capture)))||metrics.some(m=>m.versheid==="fresh");
   return {schemaVersion:1,staat:demo?"demo":vers?"observed":oud?"stale":"unknown",source:c.source,device,asOf:x.asOf,
     live:!demo&&liveBewijs,bedieningBeschikbaar:false,resources,metrics};
 }catch{return legeProjectie();}
}
