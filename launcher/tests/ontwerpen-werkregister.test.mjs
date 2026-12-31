import test from "node:test";
import assert from "node:assert/strict";
import {maakWerkregister,werkregisterStap,voorstelIdentiteit} from "../ontwerpen/werkregister.mjs";
import {planOntwerproute} from "../ontwerpen/router.mjs";
const now="2026-12-31T12:00:00Z",later="2026-12-31T12:01:00Z",end="2026-12-31T12:02:00Z",refresh="2026-12-31T12:03:00Z";
const pkg="a".repeat(64),taskHash="b".repeat(64),output="c".repeat(64),bench="d".repeat(64);
const workerId="worker";
function choice(agentId,family,routeId,poolId,maxUnits=2){return {agentId,family,routeId,poolId,maxUnits};}
const gen=choice("generator","family-a","generate","shared"),critic=choice("reviewer","family-b","critique","shared");
function proposal(taskId="ticket-1"){return {state:"voorstel",taskId,capability:"ui-mockup",packageHash:pkg,choice:{...gen},critic:{...critic},
  reservations:[{poolId:"shared",taskId,units:4}],requiresAtomicRecheck:true,requiresExplicitAuthorizedRoute:true};}
const bindings=[{routeId:"generate",agentId:"generator",family:"family-a",capabilities:["ui-mockup"],maxUnits:2},
  {routeId:"critique",agentId:"reviewer",family:"family-b",capabilities:["ui-critique"],maxUnits:2}];
const pool=(opts={})=>({poolId:"shared",unit:"requests",proofRef:"pool-proof",observedAt:now,remaining:8,reviewReserve:2,hardFreeStop:false,bindings,...opts});
function step(s,c){return werkregisterStap(s,{workerId,expectedRevision:s.revision,now,...c});}
function ok(s,c){const r=step(s,c);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.requiresDurablePersist,true);return r.state;}
function initial(p=pool()){const r=maakWerkregister(workerId,now);assert.equal(r.ok,true);return ok(r.state,{action:"pool",pool:p});}
function reserve(s,p=proposal(),leaseId="lease-1",opts={}){return step(s,{action:"reserve",taskId:p.taskId,taskHash,packageHash:pkg,proposal:p,
  proposalIdentity:voorstelIdentiteit(p),leaseId,leaseUntil:end,...opts});}
function ref(s,taskId="ticket-1"){const t=s.tickets.find(t=>t.taskId===taskId);const a=t.attempts.at(-1);return {taskId:t.taskId,taskHash:t.taskHash,packageHash:t.packageHash,proposalIdentity:t.proposalIdentity,leaseId:a.leaseId,fence:a.fence};}
function begin(s,opts={}){return step(s,{action:"begin",...ref(s),outgoingSha256:pkg,exactBytesVerified:true,preflightPassed:true,preflightAt:now,routeAndCostRechecked:true,...opts});}
function proof(s,opts={}){const r=ref(s);return {...r,receiptId:"receipt-1",proofRef:"receipt-proof",verifiedAt:later,outcome:"success",
    outputHash:output,costEur:0,billingVerified:true,unitsVerified:true,executionVerified:true,executed:true,
    units:[{poolId:"shared",units:4}],...opts};}
function noEffect(s,opts={}){return proof(s,{outcome:"not-executed",executed:false,consumed:false,billed:false,outputHash:null,units:[{poolId:"shared",units:0}],...opts});}
test("reserve, persist begin then exact success receipt; no duplicate, immutable input",()=>{
  const s=initial(),before=JSON.stringify(s),r=reserve(s);
  assert.equal(r.ok,true);assert.equal(r.next,"persist-reservering");assert.equal(JSON.stringify(s),before);
  let t=r.state;assert.equal(reserve(t,proposal(),"lease-x").ok,false);
  const started=begin(t);assert.equal(started.ok,true);assert.match(started.next,/VOORDAT-effect/);assert.equal(started.providerPermission,false);assert.equal(started.requiresSeparateCriticPreflightReceipt,true);
  t=started.state;assert.equal(begin(t).ok,false);
  const a=step(t,{action:"ack",...ref(t),receipt:proof(t),now:later});
  assert.equal(a.ok,true);assert.equal(a.next,"persist-resultaat-geen-retry");
  const finished=a.state;assert.equal(reserve(finished,proposal(),"lease-2",{now:later,leaseUntil:end}).ok,false);
  assert.equal(step(finished,{action:"ack",...ref(finished),receipt:proof(finished),now:later}).ok,false);
});
test("worker/revision/hash/proposal/identity/lease tampering rejected",()=>{
  const s=initial();
  assert.equal(reserve(s,proposal(),"lease-1",{workerId:"other"}).ok,false);
  assert.equal(reserve(s,proposal(),"lease-1",{expectedRevision:0}).ok,false);
  assert.equal(reserve(s,proposal(),"lease-1",{packageHash:output}).ok,false);
  assert.equal(reserve(s,proposal(),"lease-1",{taskHash:"bad"}).ok,false);
  assert.equal(reserve(s,proposal(),"lease-1",{proposalIdentity:"bad"}).ok,false);
  assert.equal(reserve(s,proposal(),"lease-1",{leaseUntil:now}).ok,false);
  const p=proposal();p.reservations[0].units=3;assert.equal(voorstelIdentiteit(p),null);
  const t=reserve(s).state;assert.equal(begin(t,{taskHash:output}).ok,false);
  assert.equal(begin(t,{leaseId:"other"}).ok,false);assert.equal(begin(t,{fence:999}).ok,false);
});
test("authoritative route/pool binding, reviewer independence, no duplicate pool alias",()=>{
  const s=initial(),p=proposal();p.choice.family="family-b";
  assert.equal(voorstelIdentiteit(p),null);
  const wrong=proposal();wrong.choice.routeId="wrong";assert.equal(reserve(s,wrong).reason,"route-poolbinding");
  assert.equal(step(s,{action:"pool",pool:pool({poolId:"duplicated",proofRef:"different"})}).reason,"pool-alias-dubbel");
});
test("shared pools account aggregate holds and spent; re-observation only after receipt",()=>{
  let s=reserve(initial(pool({remaining:5,reviewReserve:2}))).state;
  assert.equal(reserve(s,proposal("ticket-2"),"lease-2").reason,"agent-of-route-bezet");
  assert.equal(step(s,{action:"pool",pool:pool({remaining:10,observedAt:later,proofRef:"new"}),now:later}).reason,"pool-niet-gereconcilieerd");
  s=begin(s).state;s=ok(s,{action:"ack",...ref(s),receipt:proof(s),now:later});
  assert.equal(reserve(s,proposal("ticket-2"),"lease-2",{now:later}).reason,"quota-ontoereikend");
  assert.equal(step(s,{action:"pool",pool:pool({observedAt:later,proofRef:"new"}),now:later}).reason,"pool-niet-gereconcilieerd");
  s=ok(s,{action:"pool",pool:pool({observedAt:refresh,proofRef:"new",remaining:6}),now:refresh});
  assert.equal(reserve(s,proposal("ticket-2"),"lease-2",{now:refresh,leaseUntil:"2026-12-31T12:05:00Z"}).ok,true);
});
test("unknown hard-free-only pool blocks concurrent/stale usage",()=>{
  const both=initial(pool({remaining:null,reviewReserve:0,hardFreeStop:true}));
  assert.equal(reserve(both).reason,"onbekende-pool-bezet");
  let zero=initial(pool({remaining:null,reviewReserve:0,hardFreeStop:true,bindings:[bindings[0]]}));
  zero=ok(zero,{action:"pool",pool:pool({poolId:"review-pool",bindings:[bindings[1]],proofRef:"review-proof"})});
  function separated(taskId){const p=proposal(taskId);p.critic.poolId="review-pool";p.reservations=[{poolId:"shared",taskId,units:2},{poolId:"review-pool",taskId,units:2}];return p;}
  const r=reserve(zero,separated("ticket-1"));assert.equal(r.ok,true);
  assert.equal(reserve(r.state,separated("ticket-2"),"lease-2").reason,"agent-of-route-bezet");
  assert.equal(step(zero,{action:"pool",pool:pool({remaining:null,hardFreeStop:false,reviewReserve:0})}).ok,false);
});
test("begin must recheck actual outgoing bytes, lease, privacy and route",()=>{
  const s=reserve(initial()).state;
  for(const opts of [{outgoingSha256:output},{exactBytesVerified:false},{preflightPassed:false},{routeAndCostRechecked:false},{now:end},{preflightAt:"2026-12-30T12:00:00Z"}]){
    assert.equal(begin(s,opts).ok,false);
  }
  assert.equal(begin(s).ok,true);
});
test("stale lease/unknown outcome holds pool, rotates fence, no retry without proof",()=>{
  let s=begin(reserve(initial(pool({remaining:4}))).state).state;
  const old=ref(s);assert.equal(step(s,{action:"ack",...old,receipt:proof(s),now:end}).ok,false);
  s=ok(s,{action:"onbekend",...old,now:end});assert.notEqual(ref(s).fence,old.fence);
  assert.equal(reserve(s,proposal(),"lease-2",{now:end,leaseUntil:refresh}).ok,false);
  assert.equal(reserve(s,proposal("ticket-2"),"lease-2",{now:end,leaseUntil:refresh}).ok,false);
  assert.equal(step(s,{action:"reconcile",...old,receipt:proof(s),now:end}).ok,false);
  for(const opts of [{executed:true},{consumed:true},{billed:true},{billingVerified:false},{unitsVerified:false},{executionVerified:false},{costEur:null},{units:[{poolId:"shared",units:1}]},{packageHash:output}]){
    const r=step(s,{action:"reconcile",...ref(s),receipt:noEffect(s,{verifiedAt:end,...opts}),now:end});
    assert.equal(r.ok,false,JSON.stringify(opts));
  }
  s=ok(s,{action:"reconcile",...ref(s),receipt:noEffect(s,{verifiedAt:end}),now:end});
  const retried=reserve(s,proposal(),"lease-2",{now:end,leaseUntil:refresh});assert.equal(retried.ok,true);
  s=retried.state;assert.equal(s.tickets[0].attempts.length,2);
  s=ok(s,{action:"reconcile",...ref(s),receipt:noEffect(s,{receiptId:"receipt-2",proofRef:"proof-2",verifiedAt:end}),now:end});
  assert.equal(reserve(s,proposal(),"lease-3",{now:end,leaseUntil:refresh}).ok,false);
});
test("unknown reconciled success terminal and exact receipt units/id",()=>{
  let s=begin(reserve(initial()).state).state;s=ok(s,{action:"onbekend",...ref(s),now:later});
  assert.equal(step(s,{action:"reconcile",...ref(s),receipt:proof(s,{units:[{poolId:"wrong",units:4}]}),now:later}).ok,false);
  assert.equal(step(s,{action:"reconcile",...ref(s),receipt:proof(s,{units:[{poolId:"shared",units:5}]}),now:later}).ok,false);
  s=ok(s,{action:"reconcile",...ref(s),receipt:proof(s),now:later});
  assert.equal(reserve(s,proposal(),"lease-2",{now:later,leaseUntil:end}).ok,false);
});
test("stale pool observation and duplicate receipt IDs blocked, corrupt register fails closed",()=>{
  const s=initial();assert.equal(reserve(s,proposal(),"lease-z",{now:"2026-12-31T12:16:00Z",leaseUntil:"2026-12-31T12:17:00Z"}).reason,"quota-onbewezen");
  const bad={...s,pools:[null]};assert.equal(step(bad,{action:"pool",pool:pool()}).ok,false);
  assert.equal(step({...s,privateText:"synthetic secret sentinel"},{action:"pool",pool:pool()}).ok,false);
  let done=begin(reserve(s).state).state;done=ok(done,{action:"ack",...ref(done),receipt:proof(done),now:later});
  // re-use exact receipt proof on another task does not pass
  const next=reserve(done,proposal("ticket-2"),"lease-2",{now:later,leaseUntil:end});
  assert.equal(next.ok,true);
  const t=next.state,second=ref(t,"ticket-2");
  const started=step(t,{action:"begin",...second,now:later,outgoingSha256:pkg,exactBytesVerified:true,preflightPassed:true,preflightAt:later,routeAndCostRechecked:true});assert.equal(started.ok,true);
  const forged={...proof(done),...second};
  assert.equal(step(started.state,{action:"ack",...second,receipt:forged,now:later}).ok,false);
});
test("router actual proposal interoperates with journal, no effect or approval in output",()=>{
  const recent=now;
  const rule=(c,capability)=>({agentId:c.agentId,family:c.family,routeId:c.routeId,poolId:c.poolId,role:"worker",
    maxUnitsForTask:c.maxUnits,capabilities:[capability],mode:"verified-automation",available:"available",lastProbe:"ok",
    accountAllowed:true,automationAllowed:true,verifiedAt:recent,accessProofRef:"test-access",busy:false,claimFree:true,
    billing:{incrementalCostMaxEur:0,monthlyCostMaxEur:0,proofRef:"test-billing",verifiedAt:recent},
    evidence:{capability,reviewerFamily:"outside",benchmarkHash:bench,outputHash:output,ref:"test-evidence",observedAt:recent,durationMs:100,
    rubric:{function:4,clarity:4,visual:4,reliability:4,efficiency:4}}});
  const p=planOntwerproute({now,task:{taskId:"ticket-1",capability:"ui-mockup",benchmarkHash:bench,packageHash:pkg,
    extraCostMaxEur:0,monthCostMaxEur:0,attempts:0,previousOutcome:"nieuw"},preflight:{sha256:pkg,classification:"synthetic-only",
    allowlisted:true,privacyPassed:true,injectionPassed:true,rightsPassed:true,exactBytesVerified:true,verifiedAt:now,evidenceRef:"test-scan"},
    worker:{assignedId:workerId,currentId:workerId,schedulerEnabled:true,registerReady:true,mode:"local"},routes:[rule(gen,"ui-mockup"),rule(critic,"ui-critique")],
    pools:[{id:"shared",unit:"requests",remaining:8,verifiedAt:now,proofRef:"test-quota",resetAt:null,reviewReserve:2,reservations:[],hardFreeStop:false}]});
  assert.equal(p.state,"voorstel");
  const r=reserve(initial(),p);assert.equal(r.ok,true);
  assert.equal(r.approved,undefined);assert.equal(r.effect,undefined);
});

test("active and unknown assignments deny cross-role/cross-pool agent or route; own begin unaffected",()=>{
  const alternateGen=choice("generator2","family-c","generate2","shared");
  const alternateCrit=choice("reviewer2","family-d","critique2","shared");
  const otherBindings=[...bindings,{routeId:"generate2",agentId:"generator2",family:"family-c",capabilities:["ui-mockup"],maxUnits:2},
    {routeId:"critique2",agentId:"reviewer2",family:"family-d",capabilities:["ui-critique"],maxUnits:2},
    {routeId:"cross",agentId:"reviewer",family:"family-b",capabilities:["ui-mockup"],maxUnits:2}];
  let s=initial(pool({remaining:20,bindings:otherBindings}));
  // Authority snapshot maps the same agent's alternative route to another pool;
  // even a legitimate separate pool cannot permit a second active assignment.
  s=ok(s,{action:"pool",pool:pool({poolId:"other",proofRef:"other-proof",remaining:20,bindings:[{routeId:"cross-other",agentId:"generator",family:"family-a",capabilities:["ui-critique"],maxUnits:2}]})});
  s=reserve(s).state;
  assert.equal(reserve(s,proposal("ticket-2"),"lease-2").reason,"agent-of-route-bezet");
  const cross=proposal("ticket-2");cross.choice={...alternateGen};cross.critic=choice("generator","family-a","cross-other","other");cross.reservations=[{poolId:"shared",taskId:cross.taskId,units:2},{poolId:"other",taskId:cross.taskId,units:2}];
  assert.equal(reserve(s,cross,"lease-2").reason,"agent-of-route-bezet");
  const reverse=proposal("ticket-2");reverse.choice=choice("reviewer","family-b","cross","shared");reverse.critic={...alternateCrit};
  assert.equal(reserve(s,reverse,"lease-2").reason,"agent-of-route-bezet");
  const routeReplay=proposal("ticket-2");routeReplay.choice={...alternateGen,routeId:"generate"};routeReplay.critic={...alternateCrit};
  assert.equal(reserve(s,routeReplay,"lease-2").reason,"agent-of-route-bezet");
  const different=proposal("ticket-2");different.choice={...alternateGen};different.critic={...alternateCrit};
  assert.equal(reserve(s,different,"lease-2").ok,true);
  s=begin(s).state;assert.equal(reserve(s,cross,"lease-2").reason,"agent-of-route-bezet");
  s=ok(s,{action:"onbekend",...ref(s),now:later});
  assert.equal(reserve(s,cross,"lease-2",{now:later}).reason,"agent-of-route-bezet");
  assert.equal(reserve(s,different,"lease-2",{now:later}).ok,true);
});

test("distinct concurrent agents still cannot oversubscribe shared known or unknown quotas",()=>{
  const secondGen=choice("generator2","family-c","generate2","shared"),secondCrit=choice("reviewer2","family-d","critique2","shared");
  const extraGen={routeId:"generate2",agentId:"generator2",family:"family-c",capabilities:["ui-mockup"],maxUnits:2};
  const extraCrit={routeId:"critique2",agentId:"reviewer2",family:"family-d",capabilities:["ui-critique"],maxUnits:2};
  const known=reserve(initial(pool({remaining:6,bindings:[...bindings,extraGen,extraCrit]}))).state;
  const p=proposal("ticket-2");p.choice=secondGen;p.critic=secondCrit;
  assert.equal(reserve(known,p,"lease-2").reason,"quota-ontoereikend");
  let unknown=initial(pool({remaining:null,reviewReserve:0,hardFreeStop:true,bindings:[bindings[0],extraGen]}));
  unknown=ok(unknown,{action:"pool",pool:pool({poolId:"review-pool",bindings:[bindings[1],extraCrit],proofRef:"review-proof"})});
  const first=proposal();first.critic.poolId="review-pool";first.reservations=[{poolId:"shared",taskId:first.taskId,units:2},{poolId:"review-pool",taskId:first.taskId,units:2}];
  unknown=reserve(unknown,first).state;
  p.critic={...secondCrit,poolId:"review-pool"};p.reservations=[{poolId:"shared",taskId:p.taskId,units:2},{poolId:"review-pool",taskId:p.taskId,units:2}];
  assert.equal(reserve(unknown,p,"lease-2").reason,"onbekende-pool-bezet");
});
