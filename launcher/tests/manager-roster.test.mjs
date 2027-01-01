import test from "node:test";
import assert from "node:assert/strict";
import {maakWerkploegRegister,GRENS,leesManagerGeschiktheid} from "../werkploeg/kern.mjs";
import {planManagerRoster} from "../werkploeg/manager-roster.mjs";
const now=Date.parse("2026-12-31T18:10:00Z");
const h=n=>Number(n).toString(16).padStart(64,"0");
const ids=["nominal-a","nominal-b","interim-a","interim-b","interim-c"];
const fixture=()=>({observedAt:now,devices:ids.map((x,i)=>({id:"device-"+x,kind:"desktop",inventoryAt:now,inventoryProof:h(i+1),heartbeatAt:now,heartbeatProof:h(i+10),routeKind:"orchestrator-local",routeId:"route-"+x,routeAt:now,routeProof:h(i+20)})),
  workers:ids.map((x,i)=>({id:x,deviceId:"device-"+x,family:"family-"+x,poolId:"pool-"+x,roles:["manager"],projectIds:["softwarefabriek"],capabilities:["manage","plan","review","dispatch"].map((skill,j)=>({skill,status:"passed",evidenceCount:2,score:80,verifiedAt:now,evidenceHash:h(40+i*4+j)})),inventoryAt:now,inventoryProof:h(i+80),heartbeatAt:now,heartbeatProof:h(i+90),activity:"idle",activeTaskId:null})),
  pools:ids.map((x,i)=>({id:"pool-"+x,unit:"dispatch-ticket",status:"available",observedAt:now,proof:h(i+100),remainingUnits:50,remainingPct:80,resetAt:null,hardFreeStop:true,extraCostMaxEur:0})),tasks:[],managerSeats:[{seat:1,workerId:"interim-a"},{seat:2,workerId:"interim-b"}]});
const policy=()=>({revision:7,observedAt:now,preferred:[{seat:1,workerId:"nominal-a"},{seat:2,workerId:"nominal-b"}],scores:ids.slice(2).map((workerId,i)=>({workerId,score:95-i,independentReviews:3,completedWorkAndIdeas:false,observedAt:now,proof:h(200+i)}))});
const build=(f=fixture())=>maakWerkploegRegister("coordinator-x",f,now);
function plan(r,p=policy(),at=now,delta={}){const raw=JSON.stringify(p);return planManagerRoster(r,raw,{coordinatorId:"coordinator-x",expectedRegisterRevision:r.revision,expectedPolicyRevision:p.revision,authenticatedPolicyRaw:raw,authorized:true,...delta},at);}
const worker=(f,x)=>f.workers.find(w=>w.id===x);
const pool=(f,x)=>f.pools.find(p=>p.id==="pool-"+x);
const unavailable=(f,x)=>{const w=worker(f,x);w.heartbeatAt=null;w.heartbeatProof=null;w.activity="unknown";};
test("preferred restored only as proposal, actual interim assignment remains unchanged",()=>{
  const r=build(),before=JSON.stringify(r),v=plan(r);assert.equal(v.effect,"none");
  assert.deepEqual(v.seats.map(s=>[s.seat,s.preferredWorkerId,s.assignedWorkerId,s.proposedWorkerId]),[[1,"nominal-a","interim-a","nominal-a"],[2,"nominal-b","interim-b","nominal-b"]]);
  assert.equal(v.expectedRegisterRevision,0);assert.equal(v.expectedPolicyRevision,7);assert.equal(JSON.stringify(r),before);
});
test("nominal unavailable remains explicit, confirmed assigned interim retained",()=>{
  const f=fixture();unavailable(f,"nominal-a");unavailable(f,"nominal-b");const v=plan(build(f));
  assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["interim-a","interim-b"]);
  assert(v.seats.every(s=>s.preferredEvidence.status==="unknown"&&s.assignedEvidence.status==="available"));
});
test("vacancy uses distinct ranked evidenced candidates, close-score completed work and ideas",()=>{
  const f=fixture();f.managerSeats.forEach(s=>s.workerId=null);unavailable(f,"nominal-a");unavailable(f,"nominal-b");
  const p=policy();p.scores[1].completedWorkAndIdeas=true;p.scores[2].independentReviews=1;
  const v=plan(build(f),p);assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["interim-b","interim-a"]);
  p.scores[0].independentReviews=1;assert.deepEqual(plan(build(f),p).seats.map(s=>s.proposedWorkerId),["interim-b",null]);
});
test("shared pool not double-selected, distinct family preferred where choice exists",()=>{
  const f=fixture();f.managerSeats.forEach(s=>s.workerId=null);unavailable(f,"nominal-a");unavailable(f,"nominal-b");
  worker(f,"interim-b").poolId="pool-interim-a";worker(f,"interim-c").family="family-other";
  const v=plan(build(f));assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["interim-a","interim-c"]);
});
test("quota reset cannot make old evidence ready, actual exhausted stays blocked",()=>{
  const f=fixture();const p=pool(f,"nominal-a");p.resetAt=now+1000;
  let r=build(f);assert.equal(plan(r).seats[0].preferredEvidence.quotaResetAt,now+1000);
  let v=plan(r,policy(),now+1001);assert.equal(v.seats[0].preferredEvidence.status,"unknown");assert.equal(v.seats[0].preferredEvidence.quotaStatus,"unknown");assert.equal(v.seats[0].proposedWorkerId,"interim-a");
  p.status="exhausted";p.remainingUnits=0;r=build(f);v=plan(r);assert.equal(v.seats[0].preferredEvidence.status,"blocked");
  assert.equal(v.seats[0].preferredEvidence.quotaStatus,"exhausted");
});
test("unproven route, stale heartbeat or missing proof never eligible; IDs only",()=>{
  const f=fixture();f.devices[0].routeKind="manual-only";f.devices[0].routeAt=now-GRENS.heartbeat-1;
  const r=build(f);assert.equal(plan(r).seats[0].preferredEvidence.status,"unknown");
  const v=leesManagerGeschiktheid(r,now+GRENS.heartbeat+1);assert(v.workers.every(w=>!w.eligible&&w.status==="unknown"));
  const out=JSON.stringify(plan(r));for(const k of ["routeProof","heartbeatProof","evidenceHash","remainingPct","coordinatorId"])assert(!out.includes(k));
});
test("bound policy bytes/revisions, unique seat assignment and proof, forged policy refused",()=>{
  const r=build(),p=policy();assert.equal(plan(r,p,now,{authorized:false}),null);assert.equal(plan(r,p,now,{expectedRegisterRevision:1}),null);
  assert.equal(plan(r,p,now,{expectedPolicyRevision:8}),null);assert.equal(plan(r,p,now,{authenticatedPolicyRaw:"{}"}),null);
  p.preferred[1].workerId=p.preferred[0].workerId;assert.equal(plan(r,p),null);
  const q=policy();q.scores[1].proof=q.scores[0].proof;assert.equal(plan(r,q),null);
  const z=policy();z.scores[0].score="100";assert.equal(plan(r,z),null);
  const raw=JSON.stringify(policy()).replace('{"revision":7','{"revision":7,"revision":7');
  assert.equal(planManagerRoster(r,raw,{coordinatorId:"coordinator-x",expectedRegisterRevision:0,expectedPolicyRevision:7,authenticatedPolicyRaw:raw,authorized:true},now),null);
});
test("an eligible nominal manager returns from the opposite seat without disappearing",()=>{
  const f=fixture();f.managerSeats[1].workerId="nominal-a";unavailable(f,"nominal-b");
  const v=plan(build(f));assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["nominal-a","interim-a"]);
  assert.deepEqual(v.seats.map(s=>s.assignedWorkerId),["interim-a","nominal-a"]);assert.equal(v.effect,"none");
  assert.equal(v.seats[0].reason,"preferred-eligible");assert.equal(v.seats[1].reason,"interim-candidate");
});
test("crossed eligible nominal incumbents are proposed back in their preferred seats",()=>{
  const f=fixture();f.managerSeats[0].workerId="nominal-b";f.managerSeats[1].workerId="nominal-a";
  const v=plan(build(f));assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["nominal-a","nominal-b"]);
  assert(v.seats.every(s=>s.reason==="preferred-eligible"));
});
test("an unavailable crossed nominal incumbent is not moved, and no pool is reserved twice",()=>{
  const f=fixture();f.managerSeats[0].workerId="nominal-b";f.managerSeats[1].workerId="nominal-a";
  unavailable(f,"nominal-a");worker(f,"interim-a").poolId="pool-nominal-b";
  const v=plan(build(f));assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["interim-b","nominal-b"]);
});
test("displaced independently reviewed incumbent fills otherwise vacant opposite seat",()=>{
  const f=fixture();f.managerSeats[1].workerId="nominal-a";for(const x of ["nominal-b","interim-b","interim-c"])unavailable(f,x);
  const v=plan(build(f));assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["nominal-a","interim-a"]);
  assert.deepEqual(v.seats.map(s=>s.assignedWorkerId),["interim-a","nominal-a"]);assert.equal(v.effect,"none");
  assert.equal(v.seats[1].reason,"interim-candidate");
});
test("unreviewed displaced incumbent cannot change seat; preserve two eligible actual assignments",()=>{
  const f=fixture();f.managerSeats[1].workerId="nominal-a";for(const x of ["nominal-b","interim-b","interim-c"])unavailable(f,x);
  const p=policy();p.scores[0].independentReviews=1;
  const v=plan(build(f),p);assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["interim-a","nominal-a"]);
  assert(v.seats.every(s=>s.reason==="assigned-eligible"));
  assert.equal(v.effect,"none");
  unavailable(f,"interim-a");assert.deepEqual(plan(build(f),p).seats.map(s=>s.proposedWorkerId),["nominal-a",null]);
});
test("preferred pool conflict must not reduce count of two verified incumbents",()=>{
  const f=fixture();unavailable(f,"nominal-b");unavailable(f,"interim-c");
  worker(f,"nominal-a").poolId="pool-interim-b";
  // With the preference's pool consumed, the displaced incumbent cannot fill the other seat without peer-review evidence.
  const p=policy();p.scores[0].independentReviews=0;
  const v=plan(build(f),p);assert.deepEqual(v.seats.map(s=>s.proposedWorkerId),["interim-a","interim-b"]);
});
