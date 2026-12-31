import test from "node:test";
import assert from "node:assert/strict";
import {APPARATUUR_SOORT,MAX_BRON_BYTES,MAX_VERSHEID_MS,leesApparatuur} from "../apparatuur/kern.mjs";

// Fictional aliases/timestamps and injected trust-context fixtures only.
// No device or sensor observation, no real authorization or IPC.
const D="device-"+"a".repeat(32),P="device-"+"b".repeat(32),X="device-"+"c".repeat(32);
const NOW=1800000000000;
const ctx=(patch={})=>({source:"local-verified",deviceId:D,pairedPeerId:P,now:NOW,proofAt:NOW-100,minRevision:2,expectedRevision:3,authenticatedRaw:null,...patch});
const row=(kind,patch={})=>({kind,installed:"yes",capability:"unknown",permission:"unknown",scope:"unknown",activity:"unknown",
 capture:["display","microphone","camera"].includes(kind)?"unknown":"not-applicable",observedAt:NOW-200,evidence:"inventory",peerId:null,...patch});
const metric=(kind,value,observedAt=NOW-200)=>({kind,value,observedAt});
const fixture=()=>({soort:APPARATUUR_SOORT,schemaVersion:1,deviceId:D,revision:3,asOf:NOW-150,
 resources:[
  row("display",{capability:"supported",permission:"granted",scope:"local",activity:"inactive",capture:"off",evidence:"effective"}),
  row("input",{capability:"supported",permission:"not-required",scope:"shared",activity:"active",evidence:"effective",peerId:P}),
  row("audio"),
  row("microphone",{capability:"supported",permission:"granted",scope:"local",activity:"active",capture:"on",evidence:"effective"}),
  row("camera",{installed:"unknown",capability:"unknown",permission:"denied",activity:"blocked",evidence:"permission"}),
  row("connection",{capability:"supported",permission:"not-required",scope:"shared",activity:"active",evidence:"effective",peerId:P})
 ],
 metrics:[metric("ramPct",41.5),metric("diskPct",76),metric("gpuTempC",61),metric("cpuTempC",null,null)]});
// Normal schema cases bind exact fixture bytes to the injected synthetic proof
// so a bad shape cannot pass just because an unrelated byte check fails first.
const read=(x=fixture(),c=ctx())=>{const raw=JSON.stringify(x);return leesApparatuur(raw,{...c,authenticatedRaw:raw});};
const res=(result,k)=>result.resources.find(x=>x.kind===k);
const met=(result,k)=>result.metrics.find(x=>x.kind===k);
function unknown(result){
 assert.equal(result.staat,"unknown");assert.equal(result.live,false);assert.equal(result.bedieningBeschikbaar,false);
 assert.ok(result.resources.every(r=>r.activity==="unknown"&&r.installed==="unknown"&&r.capability==="unknown"&&r.permission==="unknown"&&["unknown","not-applicable"].includes(r.capture)));
 assert.ok(result.metrics.every(m=>m.value===null));
}
test("fresh trusted context projection keeps presence, permission, actual activity and capture separate; no identifiers or effects",()=>{
 const r=read();assert.equal(r.staat,"observed");assert.equal(r.source,"local-verified");assert.equal(r.device,"this-device");
 assert.equal(r.live,true);assert.equal(r.bedieningBeschikbaar,false);assert.equal(r.resources.length,6);assert.equal(r.metrics.length,6);
 assert.equal(res(r,"display").capture,"off");assert.equal(res(r,"input").scope,"shared");assert.equal(res(r,"input").activity,"active");
 assert.equal(res(r,"audio").installed,"yes");assert.equal(res(r,"audio").bewijs,"inventory");assert.equal(res(r,"audio").capability,"unknown");assert.equal(res(r,"audio").activity,"unknown");
 assert.equal(res(r,"microphone").capture,"on");assert.equal(res(r,"camera").permission,"denied");assert.equal(res(r,"camera").activity,"blocked");assert.equal(res(r,"camera").capture,"unknown");
 assert.equal(met(r,"ramPct").value,41.5);assert.equal(met(r,"gpuTempC").unit,"°C");assert.equal(met(r,"gpuTempC").value,61);
 assert.equal(met(r,"cpuTempC").versheid,"unknown");assert.equal(met(r,"cpuTempC").value,null);
 for(const id of [D,P,X])assert.ok(!JSON.stringify(r).includes(id));
 assert.doesNotMatch(JSON.stringify(r),/deviceId|peerId|proofAt|hostname|token|ipAddress/);
});
test("fresh inventory/permission only is observed but never active/live or shareable",()=>{
 const x=fixture();x.resources=[row("audio"),row("camera",{installed:"unknown",capability:"unknown",permission:"denied",activity:"blocked",evidence:"permission"}),row("microphone",{installed:"unknown",capability:"supported",evidence:"capability"})];x.metrics=[];
 const r=read(x);assert.equal(r.staat,"observed");assert.equal(r.live,false);assert.equal(r.bedieningBeschikbaar,false);
 assert.equal(res(r,"audio").installed,"yes");assert.equal(res(r,"audio").activity,"unknown");assert.equal(res(r,"audio").scope,"unknown");
 assert.equal(res(r,"camera").activity,"blocked");assert.equal(res(r,"camera").capture,"unknown");
 assert.equal(res(r,"microphone").installed,"unknown");assert.equal(res(r,"microphone").capability,"supported");assert.equal(res(r,"microphone").activity,"unknown");assert.equal(res(r,"microphone").capture,"unknown");
});
test("synthetic presentation never leaks fixture active/capture or numeric values into live fields",()=>{
 const r=read(fixture(),ctx({source:"synthetic"}));
 assert.equal(r.staat,"demo");assert.equal(r.device,"demo");assert.equal(r.live,false);assert.equal(r.bedieningBeschikbaar,false);
 assert.equal(res(r,"microphone").activity,"unknown");assert.equal(res(r,"microphone").capture,"unknown");
 assert.equal(res(r,"microphone").versheid,"demo");assert.equal(res(r,"microphone").demo.capture,"on");
 assert.equal(met(r,"gpuTempC").value,null);assert.equal(met(r,"gpuTempC").demo.value,61);
 assert.ok(!JSON.stringify(r).includes(D));assert.ok(!JSON.stringify(r).includes(P));
});
test("no trusted context, wrong device, source strings in payload, unknown peer or stale revision fail closed",()=>{
 unknown(leesApparatuur(JSON.stringify(fixture()),null));
 unknown(leesApparatuur(JSON.stringify(fixture()),{}));
 unknown(read(fixture(),ctx({deviceId:X})));
 unknown(read(fixture(),ctx({pairedPeerId:null})));
 unknown(read(fixture(),ctx({pairedPeerId:X})));
 unknown(read(fixture(),ctx({minRevision:3}))); // equal revision never reaccepted
 unknown(read(fixture(),ctx({minRevision:4})));
 unknown(read(fixture(),ctx({expectedRevision:4})));
 unknown(read({...fixture(),source:"local-verified"}));
 unknown(read(fixture(),ctx({source:"local"})));
 unknown(read(fixture(),ctx({source:"peer-verified",pairedPeerId:null})));
 unknown(read(fixture(),ctx({proofAt:NOW-300})));
 unknown(read(fixture(),ctx({proofAt:NOW+1})));
});
test("remote verified peer remains distinct from this device and exact opposite peer; never controls",()=>{
 const x=fixture();x.deviceId=P;
 for(const r of x.resources)if(r.scope==="shared")r.peerId=D;
 const projected=read(x,ctx({source:"peer-verified",deviceId:P,pairedPeerId:D}));
 assert.equal(projected.device,"paired-peer");assert.equal(projected.source,"peer-verified");
 assert.equal(res(projected,"connection").activity,"active");assert.equal(projected.bedieningBeschikbaar,false);
 assert.ok(!JSON.stringify(projected).includes(P));assert.ok(!JSON.stringify(projected).includes(D));
 x.resources.find(r=>r.kind==="connection").peerId=X;
 unknown(read(x,ctx({source:"peer-verified",deviceId:P,pairedPeerId:D})));
});
test("stale source suppresses all effective activity, capture, install, metrics while retaining observation time",()=>{
 const x=fixture();x.asOf=NOW-MAX_VERSHEID_MS-1;
 for(const r of x.resources)r.observedAt=x.asOf;
 for(const m of x.metrics)if(m.value!==null)m.observedAt=x.asOf;
 const r=read(x,ctx({proofAt:x.asOf}));
 assert.equal(r.staat,"stale");assert.equal(r.asOf,x.asOf);assert.equal(r.live,false);assert.equal(r.bedieningBeschikbaar,false);
 assert.ok(r.resources.every(v=>v.versheid==="stale"&&v.activity==="unknown"&&v.installed==="unknown"));
 assert.ok(r.metrics.every(v=>v.versheid==="stale"&&v.value===null));
});
test("one stale sensor/metric within fresh snapshot degrades independently, never masquerades as fresh",()=>{
 const x=fixture(),old=NOW-MAX_VERSHEID_MS-1;
 x.resources.find(r=>r.kind==="microphone").observedAt=old;
 x.metrics.find(m=>m.kind==="gpuTempC").observedAt=old;
 const r=read(x);
 assert.equal(r.staat,"observed");assert.equal(res(r,"microphone").versheid,"stale");
 assert.equal(res(r,"microphone").capture,"unknown");assert.equal(res(r,"microphone").activity,"unknown");
 assert.equal(res(r,"microphone").observedAt,old);assert.equal(res(r,"display").capture,"off");
 assert.equal(met(r,"gpuTempC").versheid,"stale");assert.equal(met(r,"gpuTempC").value,null);assert.equal(met(r,"gpuTempC").observedAt,old);
 assert.equal(met(r,"ramPct").value,41.5);
});
test("null/empty/malformed inputs and absent source measurements explicitly unknown",()=>{
 for(const bad of [null,"","{","[]"," ".repeat(MAX_BRON_BYTES+1)])unknown(leesApparatuur(bad,ctx({authenticatedRaw:bad})));
 const x=fixture();x.resources=[];x.metrics=[];
 const r=read(x);assert.equal(r.staat,"unknown");assert.equal(r.live,false);assert.equal(r.asOf,x.asOf);
 assert.ok(r.metrics.every(m=>m.value===null));assert.ok(r.resources.every(v=>v.versheid==="unknown"));
});
test("duplicate categories/metrics, private fields, invalid/future timestamps and unsafe metric bounds fail closed",()=>{
 for(const mutate of [
  x=>x.resources.push(x.resources[0]),x=>x.resources[1]=x.resources[0],x=>x.metrics.push(x.metrics[0]),x=>x.metrics[1]=x.metrics[0],
  x=>x.resources[0].hostname="fictional-private",x=>x.metrics[0].path="C:/fictional",
  x=>x.ipAddress="fictional",x=>x.asOf=NOW+1,x=>x.revision=-1,
  x=>x.resources[0].observedAt=NOW+1,x=>x.metrics[0].observedAt=NOW+1,
  x=>x.metrics[0].value=101,x=>x.metrics[2].value=999,x=>x.metrics[0].value="41%",
  x=>x.metrics[0].value=null,x=>x.resources[0].kind="unknown-sensor",
  x=>x.metrics[0].kind=["ramPct"],x=>x.metrics[0].kind={kind:"ramPct"},
  x=>x.resources[0].peerId=P,x=>x.resources[0].evidence="invented"
 ]){const x=fixture();mutate(x);unknown(read(x));}
});
test("contradictory capture/activity, missing permission or evidence never parsed as active",()=>{
 for(const mutate of [
  x=>{x.resources[3].permission="denied";},
  x=>{x.resources[3].permission="not-required";},
  x=>{x.resources[3].capability="unknown";},
  x=>{x.resources[3].installed="no";},
  x=>{x.resources[3].activity="inactive";},
  x=>{x.resources[3].evidence="inventory";},
  x=>{x.resources[3].scope="unknown";},
  x=>{x.resources[2].activity="active";},
  x=>{x.resources[2].capability="supported";}, // inventory alone cannot support capability
  x=>{x.resources[4].installed="yes";}, // permission alone cannot confirm installation
  x=>{x.resources[1].activity="active";x.resources[1].permission="unknown";},
  x=>{x.resources[1].peerId=null;},
  x=>{x.resources[4].capture="off";}, // permission proof is not an effective off receipt
  x=>{x.resources[0].activity="blocked";x.resources[0].permission="granted";}
 ]){const x=fixture();mutate(x);unknown(read(x));}
});

test("exact authenticated compact payload and strict exclusive revision prevent changed bytes or same-revision equivocation",()=>{
 const x=fixture(),raw=JSON.stringify(x),bound=ctx({authenticatedRaw:raw});
 assert.equal(leesApparatuur(raw,bound).staat,"observed");
 const altered=structuredClone(x);altered.metrics[0].value=99;
 const changed=JSON.stringify(altered);
 unknown(leesApparatuur(changed,bound)); // exact evidence bytes do not match
 unknown(leesApparatuur(changed,ctx({authenticatedRaw:changed,minRevision:3}))); // even newly bound same revision must not replace prior
 unknown(leesApparatuur(raw,ctx({authenticatedRaw:raw,minRevision:3}))); // unchanged replay also refused
 altered.revision=4;const newer=JSON.stringify(altered);
 unknown(leesApparatuur(newer,ctx({authenticatedRaw:newer,minRevision:2,expectedRevision:3}))); // mismatch authenticated envelope
 assert.equal(met(leesApparatuur(newer,ctx({authenticatedRaw:newer,minRevision:3,expectedRevision:4})),"ramPct").value,99);
 x.revision=0;const first=JSON.stringify(x);
 assert.equal(leesApparatuur(first,ctx({authenticatedRaw:first,minRevision:-1,expectedRevision:0})).staat,"observed");
 unknown(leesApparatuur(first,ctx({authenticatedRaw:first,minRevision:0,expectedRevision:0})));
});
test("duplicate object keys at top/nested levels and noncompact wire encoding rejected even when bytes explicitly bound",()=>{
 const raw=JSON.stringify(fixture());
 for(const altered of [
   raw.replace('"revision":3','"revision":3,"revision":3'),
   raw.replace('"value":41.5','"value":0,"value":41.5'),
   raw.replace('"kind":"ramPct"','"kind":"cpuPct","kind":"ramPct"'),
   ' '+raw,raw+'\n',raw.replace('"value":76','"value":76.0')
 ])unknown(leesApparatuur(altered,ctx({authenticatedRaw:altered})));
});
