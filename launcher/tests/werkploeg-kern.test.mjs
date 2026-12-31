import test from "node:test";
import assert from "node:assert/strict";
import {
  SLEUTEL,GRENS,maakWerkploegRegister,leesWerkploegRegister,actualiseerWerkploeg,
  planWerkploeg,planVolgende,planManagerPloeg,maakWerkploegBeeld,reserveerDispatch,
  maakPorstokVerzoek,meldPorstokVerstuurd,bevestigStart,verlengDispatch,markeerReconciliatie,bevestigTeruggave,meldReview
} from "../werkploeg/kern.mjs";
import {leesAanbiedersStand} from "../werkploeg/inventaris.mjs";

const NOW=Date.parse("2026-12-31T18:10:00Z");
const h=n=>Number(n).toString(16).padStart(64,"0");
const sha=n=>Number(n).toString(16).padStart(40,"0");
const caps=(skills,score=80,at=NOW)=>skills.map((skill,i)=>({skill,status:"passed",evidenceCount:3,score,verifiedAt:at,evidenceHash:h(i+10)}));
const dev=(id,kind,extra={})=>({id,kind,inventoryAt:NOW,inventoryProof:h(1),heartbeatAt:NOW,heartbeatProof:h(2),
  routeKind:"orchestrator-local",routeId:"route-"+id,routeAt:NOW,routeProof:h(3),...extra});
const worker=(id,deviceId,family,poolId,skills,extra={})=>({id,deviceId,family,poolId,roles:["worker"],projectIds:["softwarefabriek","hey-lola","the-council","launcher","jobhunter","studybuddy","sneakpeak","webshop-projectplanner","tradebot"],capabilities:caps(skills),inventoryAt:NOW,
  inventoryProof:h(4),heartbeatAt:NOW,heartbeatProof:h(5),activity:"idle",activeTaskId:null,...extra});
const pool=(id,extra={})=>({id,unit:"dispatch-ticket",status:"available",observedAt:NOW,proof:h(6),remainingUnits:50,remainingPct:80,resetAt:null,hardFreeStop:true,extraCostMaxEur:0,...extra});
const claim=(id,extra={})=>({ref:"refs/claims/"+id,state:"free",ownerId:null,sha:null,observedAt:NOW,proof:h(7),...extra});
const task=(id,projectId,requiredSkills,extra={})=>({id,projectId,requiredSkills,preferredDeviceId:null,dependsOn:[],priority:50,units:1,scopeHash:h(Number(id)),sourceState:"queued",claim:claim(id),...extra});
const managers=["manage","plan","review","dispatch"];
const fixture=()=>({observedAt:NOW,devices:[dev("laptop","laptop"),dev("huis-pc","desktop"),dev("cloud","cloud"),
  dev("gsm","phone",{inventoryAt:null,inventoryProof:null,heartbeatAt:null,heartbeatProof:null,routeKind:"none",routeId:null,routeAt:null,routeProof:null})],
 workers:[
  worker("coder-laptop","laptop","familie-a","pool-a",["code","tests"],{capabilities:caps(["code","tests"],95)}),
  worker("coder-pc","huis-pc","familie-b","pool-b",["code","tests","review"],{capabilities:caps(["code","tests","review"],80)}),
  worker("shared-laptop","laptop","familie-a","pool-a",["design"],{capabilities:caps(["design"],99)}),
  worker("designer-pc","huis-pc","familie-c","pool-c",["design"],{capabilities:caps(["design"],85)}),
  worker("manager-a","cloud","familie-m","pool-m",managers,{roles:["manager"]}),
  worker("manager-b","huis-pc","familie-n","pool-n",managers,{roles:["manager"]}),
  worker("manager-c","laptop","familie-o","pool-o",managers,{roles:["manager"]})
 ],
 pools:["pool-a","pool-b","pool-c","pool-m","pool-n","pool-o"].map(x=>pool(x)),
 tasks:[task("101","jobhunter",["code","tests"],{priority:100,preferredDeviceId:"laptop"}),
 task("102","softwarefabriek",["design"],{priority:90}),task("103","hey-lola",["code"],{priority:80,dependsOn:["101"]})],
 managerSeats:[{seat:1,workerId:"manager-a"},{seat:2,workerId:"manager-b"}]});
const reg=(f=fixture())=>maakWerkploegRegister("coordinator-1",f,NOW);
const ctx=(r,extra={})=>({coordinatorId:"coordinator-1",expectedRevision:r.revision,authorized:true,...extra});
const snap=r=>structuredClone({observedAt:r.observedAt,devices:r.devices,workers:r.workers,pools:r.pools,tasks:r.tasks,managerSeats:r.managerSeats});
const by=(a,id)=>a.find(x=>x.id===id);
const plan=(r,id,now=NOW)=>planWerkploeg(r,now).find(x=>x.taskId===id);
const up=(r,now,fn)=>{const s=snap(r);s.observedAt=now;fn(s);return actualiseerWerkploeg(r,ctx(r),now,s);};
const held=(r,id="101",who="coder-laptop",at=NOW+1)=>up(r,at,s=>{by(s.tasks,id).claim=claim(id,{state:"held",ownerId:who,sha:sha(20),observedAt:at,proof:h(20)});});
const approval=(r,id="101",who="coder-laptop",at=NOW+1,extra={})=>{const t=by(r.tasks,id),w=by(r.workers,who),d=by(r.devices,w.deviceId);return {taskId:id,projectId:t.projectId,scopeHash:t.scopeHash,workerId:who,deviceId:d.id,routeId:d.routeId,routeProof:d.routeProof,claimSha:t.claim.sha,approvalHash:h(100),leaseId:"lease-1",approvedAt:at,expiresAt:at+GRENS.approval,priorFinishProof:null,resumeCheckpointSha:null,...extra};};
const reserve=(r=held(reg()),id="101",who="coder-laptop",at=NOW+1,extra={})=>reserveerDispatch(r,ctx(r),at,approval(r,id,who,at,extra));
const start=(r=reserve(),id="101",who="coder-laptop",lease="lease-1",at=NOW+2)=>{const prepared=maakPorstokVerzoek(r,ctx(r),at-1,id,lease);const sent=meldPorstokVerstuurd(prepared.register,ctx(prepared.register),at-1,id,lease,h(23));const s=up(sent,at,o=>{const w=by(o.workers,who);w.activity="running";w.activeTaskId=id;w.heartbeatAt=at;w.heartbeatProof=h(21);});return bevestigStart(s,ctx(s),at,id,lease,h(22));};

test("actual evidence, safe public project and unknown phone; UI display has no raw claim, role or proof",()=>{
  const r=reg(), view=maakWerkploegBeeld(r,NOW);
  assert.equal(view.mode,"local-observed");assert.equal(view.schemaVersion,1);
  assert.equal(by(view.devices,"gsm").status,"unknown");
  assert.equal(by(view.devices,"laptop").status,"online");assert.equal(by(view.workers,"coder-laptop").status,"idle");
  assert(view.managers.every(m=>m.status==="available"));
  assert.equal(view.next.workerId,"coder-laptop");
  const dump=JSON.stringify(view);
  for(const key of ["claimSha","approvalHash","leaseId","scopeHash","heartbeatProof","coordinatorId","evidenceHash","routeId","remainingUnits"])assert(!dump.includes(key),key);
  assert.equal(r.soort,SLEUTEL);assert.deepEqual(leesWerkploegRegister(JSON.stringify(r),"coordinator-1",0),r);
  assert.equal(leesWerkploegRegister(JSON.stringify(r),"coordinator-1",1),null);
});

test("no active worker/device from installed-only, stale heartbeat or unbound reported task",()=>{
  let f=fixture(),w=by(f.workers,"coder-laptop"),d=by(f.devices,"laptop");
  d.heartbeatAt=null;d.heartbeatProof=null;w.heartbeatAt=null;w.heartbeatProof=null;w.activity="unknown";
  let r=reg(f),v=maakWerkploegBeeld(r,NOW);
  assert.equal(by(v.devices,"laptop").status,"observed");
  assert.equal(by(v.workers,"coder-laptop").status,"unknown");
  assert.equal(by(v.workers,"coder-laptop").activeTaskId,null);
  assert.equal(plan(r,"101").workerId,"coder-pc");
  f=fixture();w=by(f.workers,"coder-laptop");w.activity="running";w.activeTaskId="101";
  r=reg(f);v=maakWerkploegBeeld(r,NOW);
  assert.equal(by(v.workers,w.id).status,"blocked");
  assert.equal(by(v.workers,w.id).activeTaskId,null);
  assert.equal(maakWerkploegBeeld(r,NOW+GRENS.heartbeat+1).workers.find(x=>x.id===w.id).status,"stale");
});

test("existing GitHub claim + fresh exact heartbeat displays externally assigned work safely",()=>{
  const f=fixture();const w=by(f.workers,"coder-laptop"),t=by(f.tasks,"101");
  w.activity="running";w.activeTaskId="101";
  t.claim=claim("101",{state:"held",ownerId:w.id,sha:sha(20)});
  const r=reg(f),v=maakWerkploegBeeld(r,NOW);
  assert.equal(by(v.workers,w.id).status,"busy");assert.equal(by(v.workers,w.id).activeTaskId,"101");
  assert.equal(by(v.tasks,"101").state,"running");
  assert.equal(plan(r,"101").reden,"extern-werk-gezien");
  assert.equal(plan(r,"102").workerId,"designer-pc"); // same pool external busy, independent pool continues
});

test("two same-skill managers, fallback evidence-only proposal, never automatically fills or promotes",()=>{
  const f=fixture();const a=by(f.workers,"manager-a");a.heartbeatAt=null;a.heartbeatProof=null;a.activity="unknown";
  const r=reg(f),m=planManagerPloeg(r,NOW);
  assert.deepEqual(m.map(x=>[x.seat,x.workerId,x.status,x.fallbackWorkerId]),[[1,"manager-a","blocked","manager-c"],[2,"manager-b","available",null]]);
  assert.equal(r.managerSeats[0].workerId,"manager-a");
  const g=fixture();by(g.workers,"manager-a").capabilities=caps(["manage","plan","review"]); // equal skill missing dispatch
  by(g.workers,"manager-c").capabilities=caps(managers).map(x=>({...x,evidenceCount:1}));
  assert.equal(planManagerPloeg(reg(g),NOW)[0].fallbackWorkerId,null);
});

test("rank only fresh task-specific capability evidence, project preference secondary, unknown quota blocks",()=>{
  const f=fixture();const w=by(f.workers,"coder-laptop");w.capabilities=caps(["code","tests"],99,NOW-GRENS.skill-1);
  const r=reg(f);assert.equal(plan(r,"101").workerId,"coder-pc");assert.equal(plan(r,"101").reden,"ander-toestel-voorstel");
  const g=fixture();by(g.pools,"pool-a").status="exhausted";by(g.pools,"pool-a").remainingPct=0;by(g.pools,"pool-a").remainingUnits=0;
  by(g.pools,"pool-a").resetAt=NOW-1;
  assert.equal(plan(reg(g),"101").workerId,"coder-pc"); // no reset assumption
  const i=fixture();const p=by(i.pools,"pool-a");Object.assign(p,{status:"unknown",observedAt:null,proof:null,remainingUnits:null,remainingPct:null,extraCostMaxEur:null,hardFreeStop:false});
  assert.equal(plan(reg(i),"101").workerId,"coder-pc");
});

test("project membership and explicitly revoked skill block dispatch, not independent projects",()=>{
  const f=fixture();by(f.workers,"coder-laptop").projectIds=["softwarefabriek"];
  assert.equal(plan(reg(f),"101").workerId,"coder-pc");
  const r=reg();const u=up(r,NOW+1,s=>{const c=by(s.workers,"coder-laptop").capabilities[0];c.status="revoked";c.score=null;c.verifiedAt=NOW+1;c.evidenceHash=h(290);});
  assert.equal(plan(u,"101",NOW+1).workerId,"coder-pc");
  assert(!by(maakWerkploegBeeld(u,NOW+1).workers,"coder-laptop").capabilities.some(c=>c.skill==="code"));
  const a=start(), skillRevoked=up(a,NOW+3,s=>{const c=by(s.workers,"coder-laptop").capabilities[0];c.status="revoked";c.score=null;c.verifiedAt=NOW+3;c.evidenceHash=h(291);});
  assert.equal(plan(skillRevoked,"101",NOW+3).reden,"skill-onbewezen");
  const b=up(a,NOW+3,s=>{by(s.workers,"coder-laptop").projectIds=["softwarefabriek"];});
  assert.equal(plan(b,"101",NOW+3).reden,"project-ingetrokken");
  assert.equal(planVolgende(b,NOW+3).taskId,"102");
});

test("reserve requires exact approved route, active authoritative claim and current revision; no automatic commands",()=>{
  const free=reg();assert.equal(reserveerDispatch(free,ctx(free),NOW,approval(free,"101","coder-laptop",NOW)),null);
  const r=held(free);
  for(const x of [{scopeHash:h(999)},{projectId:"softwarefabriek"},{routeProof:h(999)},{claimSha:sha(999)},{workerId:"coder-pc"},{deviceId:"huis-pc"},{routeId:"arbitrary-command"},{approvalHash:"not-proof"},{expiresAt:NOW},{shell:"do-not-run"}]){
    assert.equal(reserveerDispatch(r,ctx(r),NOW+1,approval(r,"101","coder-laptop",NOW+1,x)),null,JSON.stringify(x));
  }
  assert.equal(reserveerDispatch(r,ctx(r,{expectedRevision:0}),NOW+1,approval(r)),null);
  assert.equal(reserveerDispatch(r,ctx(r,{authorized:false}),NOW+1,approval(r)),null);
  const a=reserve(r);assert.equal(a.assignments[0].phase,"reserved");
  assert.equal(a.assignments[0].leaseUntil,NOW+1+GRENS.lease);
  const v=maakWerkploegBeeld(a,NOW+1);assert.equal(by(v.tasks,"101").state,"reserved");assert.equal(by(v.workers,"coder-laptop").status,"blocked");
  assert.equal(by(v.workers,"coder-laptop").activeTaskId,null);
  assert.equal(reserveerDispatch(a,ctx(a),NOW+1,approval(a)),null);
  const prep=maakPorstokVerzoek(a,ctx(a),NOW+1,"101","lease-1"),verzoek=prep.verzoek;
  assert.equal(prep.register.assignments[0].phase,"sending");
  assert.equal(plan(prep.register,"101",NOW+1).actie,"reconcile");
  assert.equal(maakPorstokVerzoek(prep.register,ctx(prep.register),NOW+1,"101","lease-1"),null);
  assert.equal(maakPorstokVerzoek(a,ctx(prep.register),NOW+1,"101","lease-1"),null);
  assert.equal(verzoek.kind,"porstok-dispatch");assert.equal(verzoek.deviceId,"laptop");assert.equal(verzoek.projectId,"jobhunter");assert.equal(verzoek.workerId,"coder-laptop");assert.equal(verzoek.requestId,"lease-1");
  assert.deepEqual(maakPorstokVerzoek(a,ctx(a),NOW+1,"101","lease-1").verzoek,verzoek);
  assert.equal(maakPorstokVerzoek(a,ctx(a),NOW+1,"101","other-lease"),null);
  assert.equal(plan(a,"102",NOW+1).workerId,"designer-pc"); // independent pool not blocked
});

test("Porstok approval expiry caps reservation and exact controlled send window",()=>{
  const r=held(reg()),a=reserve(r,"101","coder-laptop",NOW+1,{expiresAt:NOW+1000});
  assert.equal(a.assignments[0].leaseUntil,NOW+1000);
  assert.equal(maakPorstokVerzoek(a,ctx(a),NOW+1000,"101","lease-1"),null);
  assert.equal(meldPorstokVerstuurd(a,ctx(a),NOW+1000,"101","lease-1",h(23)),null);
  assert.equal(plan(a,"101",NOW+1000).actie,"reconcile");
});
test("manual-only route may propose a worker but cannot reserve an automatic dispatch",()=>{
  const f=fixture();by(f.devices,"laptop").routeKind="manual-only";
  const r=held(reg(f));
  assert.equal(plan(r,"101",NOW+1).reden,"handmatige-start");
  assert.equal(reserve(r),null);
});

test("approved Porstok route and capacity are rechecked before a request is considered sendable",()=>{
  const a=reserve();
  let b=up(a,NOW+2,s=>{const p=by(s.pools,"pool-a");p.remainingUnits=0;p.observedAt=NOW+2;p.proof=h(200);});
  assert.equal(maakPorstokVerzoek(b,ctx(b),NOW+2,"101","lease-1"),null);
  b=up(a,NOW+2,s=>{const d=by(s.devices,"laptop");d.routeProof=h(201);d.routeAt=NOW+2;});
  assert.equal(maakPorstokVerzoek(b,ctx(b),NOW+2,"101","lease-1"),null);
  b=up(a,NOW+2,s=>{const w=by(s.workers,"coder-laptop");w.activity="running";w.activeTaskId="102";w.heartbeatAt=NOW+2;w.heartbeatProof=h(202);});
  assert.equal(maakPorstokVerzoek(b,ctx(b),NOW+2,"101","lease-1"),null);
});
test("start ack requires exact live session heartbeat and claim; same-pool/worker no parallel assignment",()=>{
  const r=reserve();assert.equal(bevestigStart(r,ctx(r),NOW+2,"101","lease-1",h(22)),null);
  assert.equal(meldPorstokVerstuurd(r,ctx(r),NOW+1,"101","lease-1",h(23)),null);
  const prep=maakPorstokVerzoek(r,ctx(r),NOW+1,"101","lease-1");
  const sent=meldPorstokVerstuurd(prep.register,ctx(prep.register),NOW+1,"101","lease-1",h(23));
  assert.equal(by(maakWerkploegBeeld(sent,NOW+1).tasks,"101").state,"sent");
  assert.equal(by(maakWerkploegBeeld(sent,NOW+1).workers,"coder-laptop").activeTaskId,null);
  assert.equal(maakPorstokVerzoek(sent,ctx(sent),NOW+1,"101","lease-1"),null);
  assert.equal(meldPorstokVerstuurd(sent,ctx(sent),NOW+1,"101","lease-1",h(24)),null);
  assert.equal(bevestigStart(sent,ctx(sent),NOW+2,"101","lease-1",h(22)),null);
  const a=start(r);const v=maakWerkploegBeeld(a,NOW+2);
  assert.equal(by(v.workers,"coder-laptop").status,"busy");assert.equal(by(v.workers,"coder-laptop").activeTaskId,"101");
  assert.equal(by(v.tasks,"101").state,"running");
  assert.equal(plan(a,"102",NOW+2).workerId,"designer-pc");
  assert.equal(plan(a,"103",NOW+2).reden,"afhankelijkheid");
  const b=verlengDispatch(a,ctx(a),NOW+3,"101","lease-1",sha(30));
  assert.equal(b.assignments[0].checkpointSha,sha(30));
  assert.equal(maakWerkploegBeeld(b,NOW+3).tasks.find(t=>t.id==="101").checkpointSha,sha(30));
  assert.equal(verlengDispatch(b,ctx(b),NOW+GRENS.heartbeat+10,"101","lease-1"),null);
});

test("expiry, stale heartbeat, revoked route and quota force reconciliation, independent work still proposed",()=>{
  const a=start(),later=NOW+GRENS.lease+10;
  assert.equal(plan(a,"101",later).actie,"reconcile");
  assert.equal(maakWerkploegBeeld(a,later).workers.find(w=>w.id==="coder-laptop").activeTaskId,null);
  let b=up(a,NOW+3,s=>{const d=by(s.devices,"laptop");d.routeKind="none";d.routeId=null;d.routeAt=NOW+3;d.routeProof=h(30);});
  assert.equal(plan(b,"101",NOW+3).reden,"route-onbewezen");
  assert.equal(planVolgende(b,NOW+3).taskId,"102");
  b=up(a,NOW+3,s=>{const p=by(s.pools,"pool-a");p.status="exhausted";p.remainingUnits=0;p.remainingPct=0;p.observedAt=NOW+3;p.proof=h(31);});
  assert.equal(plan(b,"101",NOW+3).reden,"quota-onbewezen");
  assert.equal(reserveerDispatch(b,ctx(b),NOW+3,approval(b,"101","coder-laptop",NOW+3,{leaseId:"lease-other",approvalHash:h(200)})),null);
});

test("failover only after uncertain lease reconciled, existing claim actually free, proof and checkpoint",()=>{
  const a=start(), rec=markeerReconciliatie(a,ctx(a),NOW+3,"101","lease-1");
  assert.equal(rec.assignments[0].phase,"reconcile");
  assert.equal(bevestigTeruggave(rec,ctx(rec),NOW+4,"101","lease-1",h(40),"stopped",sha(40)),null); // claim held
  const fr=up(rec,NOW+4,s=>{
    by(s.tasks,"101").claim=claim("101",{observedAt:NOW+4,proof:h(41)});
    const w=by(s.workers,"coder-laptop");w.activity="limited";w.activeTaskId=null;w.heartbeatAt=NOW+4;w.heartbeatProof=h(42);
    const p=by(s.pools,"pool-a");p.status="exhausted";p.remainingUnits=0;p.remainingPct=0;p.observedAt=NOW+4;p.proof=h(43);
  });
  assert.equal(bevestigTeruggave(fr,ctx(fr),NOW+4,"101","lease-1",h(40),"not-started"),null);
  assert.equal(bevestigTeruggave(fr,ctx(fr),NOW+4,"101","lease-1",h(40),"stopped"),null);
  const freed=bevestigTeruggave(fr,ctx(fr),NOW+4,"101","lease-1",h(40),"stopped",sha(40));
  assert.equal(freed.assignments[0].phase,"returned");
  assert.equal(plan(freed,"101",NOW+4).workerId,"coder-pc");
  const claimed=up(freed,NOW+5,s=>{by(s.tasks,"101").claim=claim("101",{state:"held",ownerId:"coder-pc",sha:sha(41),observedAt:NOW+5,proof:h(44)});});
  assert.equal(reserve(claimed,"101","coder-pc",NOW+5),null); // reused approval+lease
  const staleClaim=up(freed,NOW+5,s=>{by(s.tasks,"101").claim=claim("101",{state:"held",ownerId:"coder-pc",sha:sha(20),observedAt:NOW+5,proof:h(44)});});
  assert.equal(reserve(staleClaim,"101","coder-pc",NOW+5,{leaseId:"lease-2",approvalHash:h(101),priorFinishProof:h(40),resumeCheckpointSha:sha(40)}),null);
  assert.equal(reserve(claimed,"101","coder-pc",NOW+5,{leaseId:"lease-2",approvalHash:h(101)}),null);
  assert.equal(reserve(claimed,"101","coder-pc",NOW+5,{leaseId:"lease-2",approvalHash:h(101),priorFinishProof:h(40),resumeCheckpointSha:sha(99)}),null);
  const b=reserve(claimed,"101","coder-pc",NOW+5,{leaseId:"lease-2",approvalHash:h(101),priorFinishProof:h(40),resumeCheckpointSha:sha(40)});
  assert.equal(b.assignments.length,2);
  assert.equal(b.assignments[1].workerId,"coder-pc");
  const duplicate=structuredClone(b);duplicate.assignments[1].claimSha=duplicate.assignments[0].claimSha;
  assert.equal(leesWerkploegRegister(JSON.stringify(duplicate),"coordinator-1",duplicate.revision),null);
  const truncated=structuredClone(b);truncated.revision=1;
  assert.equal(leesWerkploegRegister(JSON.stringify(truncated),"coordinator-1",1),null);
});

test("completed code checkpoint is only review; choose other family peer, no auto done/merge or second build",()=>{
  const r=start(),a=meldReview(r,ctx(r),NOW+3,"101","lease-1",sha(50),h(51));
  assert.equal(a.assignments[0].phase,"review");
  assert.equal(by(maakWerkploegBeeld(a,NOW+3).tasks,"101").state,"review");
  assert.equal(plan(a,"101",NOW+3).reden,"peer-review-via-kringloop");
  assert.equal(plan(a,"101",NOW+3).workerId,"coder-pc");
  assert.equal(planVolgende(a,NOW+3).reden,"peer-review-via-kringloop");
  assert.equal(reserveerDispatch(a,ctx(a),NOW+3,approval(a,"101","coder-pc",NOW+3,{approvalHash:h(102),leaseId:"lease-3"})),null);
  const v=up(a,NOW+4,s=>{by(s.tasks,"101").sourceState="done";});
  assert.equal(by(maakWerkploegBeeld(v,NOW+4).tasks,"101").state,"done");
  assert.equal(up(v,NOW+5,s=>{by(s.tasks,"101").sourceState="queued";}),null);
  assert.notEqual(plan(v,"103",NOW+4).reden,"afhankelijkheid");
});

test("stale revision, equal timestamp evidence tamper, invalid schema, cycles and secret fields reject",()=>{
  const r=reg();
  assert.equal(actualiseerWerkploeg(r,ctx(r,{expectedRevision:1}),NOW+1,snap(r)),null);
  assert.equal(up(r,NOW+1,s=>{by(s.workers,"coder-laptop").activity="blocked";}),null);
  assert.equal(up(r,NOW+1,s=>{by(s.tasks,"101").claim=claim("101",{state:"held",ownerId:"coder-laptop",sha:sha(20)});}),null);
  assert.equal(up(r,NOW+1,s=>{by(s.workers,"coder-laptop").capabilities[0].score=100;}),null);
  assert.equal(up(r,NOW+1,s=>{by(s.workers,"coder-laptop").family="familie-b";}),null);
  assert.equal(up(r,NOW+1,s=>{by(s.pools,"pool-a").remainingUnits=999;}),null);
  for(const mutate of [
    f=>f.devices.push({...f.devices[0]}),
    f=>f.workers[0].email="synthetic@example.test",
    f=>f.workers[0].heartbeatProof="bogus",
    f=>f.tasks[0].projectId="prive-werk",
    f=>f.tasks[0].dependsOn=["103"],
    f=>f.tasks[0].claim.ref="refs/heads/main",
    f=>f.pools[0].extraCostMaxEur=1,
    f=>f.pools[0].unit="tokens",
    f=>f.managerSeats[1].workerId=f.managerSeats[0].workerId
  ]) {const f=fixture();mutate(f);assert.equal(reg(f),null);}
  assert.equal(leesWerkploegRegister("{","coordinator-1",0),null);
  assert.equal(leesWerkploegRegister("é".repeat(GRENS.json),"coordinator-1",0),null);
  assert.equal(maakWerkploegBeeld(r,NOW-1),null);
});

test("legacy porren provider report is sanitized and historical, never a worker heartbeat/device identity",()=>{
  const input=JSON.stringify({"opencode-v2":{stand:"bezig",tot:NOW+1000,waarom:"SYNTHETIC PRIVATE REASON",t:NOW-10},"kilocode":{stand:"limiet",tot:NOW+10000}});
  const v=leesAanbiedersStand(input,sha(11),NOW,NOW+GRENS.heartbeat+1);
  assert.equal(v.mode,"historical-provider-observation");assert.equal(v.stale,true);
  assert(v.providers.every(p=>p.liveWorker===false));
  assert(!JSON.stringify(v).includes("PRIVATE"));
  assert.equal(v.providers[0].reportedStatus,"bezig");
  assert.equal(leesAanbiedersStand(JSON.stringify({"persoon@test":{stand:"bezig",tot:NOW}}),sha(11),NOW,NOW),null);
  assert.equal(leesAanbiedersStand(input,sha(11),NOW,NOW-1),null);
});

test("pool capacity stays held on stale, unknown, blocked and changed external claim until fresh idle observation",()=>{
 const f=fixture(),w=by(f.workers,"coder-laptop");w.activity="running";w.activeTaskId="101";
 let r=reg(f);
 assert.equal(plan(r,"102").workerId,"designer-pc");
 assert.equal(by(maakWerkploegBeeld(r,NOW).workers,w.id).status,"blocked");
 r=up(r,NOW+1,s=>{const a=by(s.tasks,"101");a.claim=claim("101",{state:"unknown",observedAt:NOW+1,proof:h(700)});const x=by(s.workers,w.id);x.activity="unknown";x.activeTaskId=null;x.heartbeatAt=NOW+1;x.heartbeatProof=h(701)});
 assert.equal(plan(r,"102",NOW+1).workerId,"designer-pc");
 const loaded=leesWerkploegRegister(JSON.stringify(r),"coordinator-1",r.revision);
 assert.equal(plan(loaded,"102",NOW+1).workerId,"designer-pc");
 const now=NOW+GRENS.heartbeat+2;
 r=up(loaded,now,s=>{const x=by(s.workers,"shared-laptop"),d=by(s.devices,"laptop");x.heartbeatAt=now;x.heartbeatProof=h(702);d.heartbeatAt=now;d.heartbeatProof=h(703);d.routeAt=now;d.routeProof=h(705);by(s.tasks,"102").claim=claim("102",{observedAt:now,proof:h(706)})});
 assert.notEqual(plan(r,"102",now).workerId,"shared-laptop");
 r=up(r,now+1,s=>{const x=by(s.workers,w.id);x.activity="idle";x.heartbeatAt=now+1;x.heartbeatProof=h(704)});
 assert.equal(plan(r,"102",now+1).workerId,"shared-laptop");
});

test("a later other-worker uncertain hold blocks an already reserved pool before Porstok send",()=>{
 let r=reserve();r=up(r,NOW+2,s=>{const x=by(s.workers,"shared-laptop");x.activity="running";x.activeTaskId="102";x.heartbeatAt=NOW+2;x.heartbeatProof=h(801)});
 r=up(r,NOW+3,s=>{const x=by(s.workers,"shared-laptop");x.activity="limited";x.activeTaskId=null;x.heartbeatAt=NOW+3;x.heartbeatProof=h(802)});
 assert.equal(maakPorstokVerzoek(r,ctx(r),NOW+3,"101","lease-1"),null);
 assert.equal(plan(r,"101",NOW+3).actie,"reconcile");
});
