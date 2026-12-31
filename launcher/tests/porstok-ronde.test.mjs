import test from "node:test";
import assert from "node:assert/strict";
import {
  GRENS,maakWerkploegRegister,actualiseerWerkploeg,meldReview,
  maakPorstokVerzoek,meldPorstokVerstuurd,bevestigStart
} from "../werkploeg/kern.mjs";
import {maakPorstokRonde,volgendePorstokStap,verwerkPorstokProbe,annuleerPorstokRonde,leesOorspronkelijkeRondeBinding,RONDE_GRENS} from "../werkploeg/porstok-ronde.mjs";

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
const up=(r,now,fn)=>{const s=snap(r);s.observedAt=now;fn(s);return actualiseerWerkploeg(r,ctx(r),now,s);};
const approval=(r,id="101",who="coder-laptop",at=NOW+1,extra={})=>{const t=by(r.tasks,id),w=by(r.workers,who),d=by(r.devices,w.deviceId);return {taskId:id,projectId:t.projectId,scopeHash:t.scopeHash,workerId:who,deviceId:d.id,routeId:d.routeId,routeProof:d.routeProof,claimSha:t.claim.sha,approvalHash:h(100),leaseId:"lease-1",approvedAt:at,expiresAt:at+GRENS.approval,priorFinishProof:null,resumeCheckpointSha:null,...extra};};


const choix=(r,taskId,workerId)=>{const t=by(r.tasks,taskId),w=by(r.workers,workerId),d=by(r.devices,w.deviceId);return {taskId,workerId,projectId:t.projectId,scopeHash:t.scopeHash,routeId:d.routeId,routeKind:d.routeKind};};
let approvedBinding;
const ronde=(r=reg(),choices=[choix(r,"102","shared-laptop"),choix(r,"101","coder-laptop")],extra={})=>{const q=maakPorstokRonde(r,NOW,{roundId:"ronde-1",deviceId:"laptop",approvalHash:h(900),approvedAt:NOW,expiresAt:NOW+GRENS.approval,authorized:true,choices,...extra});if(q)approvedBinding=leesOorspronkelijkeRondeBinding(q);return q;};
const rc=(q,r,extra={})=>({coordinatorId:r.coordinatorId,expectedRevision:q.revision,expectedRegisterRevision:r.revision,authorized:true,approvedBinding,...extra});
const stap=(q,r,at=NOW)=>volgendePorstokStap(q,r,rc(q,r),at);
const receipt=(q,r)=>{const k=q.choices[q.results.length],w=by(r.workers,k.workerId),d=by(r.devices,q.deviceId),p=by(r.pools,w.poolId),t=by(r.tasks,k.taskId);return {roundId:q.roundId,deviceId:q.deviceId,workerId:w.id,taskId:t.id,routeId:d.routeId,routeKind:d.routeKind,probeAt:q.pending.probeAt,observedAt:r.observedAt,routeProof:d.routeProof,workerHeartbeatProof:w.heartbeatProof,deviceHeartbeatProof:d.heartbeatProof,quotaProof:p.proof,claimProof:t.claim.proof};};
const probe=(q,r,at,ap,proof=receipt(q,r))=>verwerkPorstokProbe(q,r,rc(q,r),at,ap,proof);
const vers=(r,at,id="101",who="coder-laptop",p="pool-a",edit=()=>{})=>up(r,at,s=>{
  const w=by(s.workers,who),d=by(s.devices,w.deviceId),pool=by(s.pools,p);
  Object.assign(w,{heartbeatAt:at,heartbeatProof:h(901)});Object.assign(d,{heartbeatAt:at,heartbeatProof:h(902),routeAt:at,routeProof:h(903)});
  Object.assign(pool,{observedAt:at,proof:h(904)});by(s.tasks,id).claim=claim(id,{state:"held",ownerId:who,sha:sha(902),observedAt:at,proof:h(905)});edit(s);
});
test("manual finite one-device list priority, unique worker and exact task scope",()=>{
 const r=reg(),q=ronde(r);assert.equal(q.choices[0].workerId,"coder-laptop");
 assert.equal(ronde(r,[choix(r,"101","coder-pc")]),null);
 assert.equal(ronde(r,[choix(r,"101","coder-laptop"),choix(r,"102","coder-laptop")]),null);
 assert.equal(ronde(r,[{...choix(r,"101","coder-laptop"),scopeHash:h(999)}]),null);
 assert.equal(ronde(r,undefined,{authorized:false}),null);
 assert.equal(ronde(r,undefined,{expiresAt:NOW+GRENS.approval+1}),null);
 assert.equal(ronde(r,Array.from({length:21},()=>choix(r,"101","coder-laptop"))),null);
});
test("one probe at a time; expired read-only probe skips then tries next choice",()=>{
 const r=reg(),q=ronde(r),a=stap(q,r);assert.equal(a.actie,"probe");assert.equal(a.probe.workerId,"coder-laptop");
 assert.equal(stap(a.ronde,r,NOW+1).actie,"wacht");assert.equal(a.register.revision,r.revision);
 const b=stap(a.ronde,r,NOW+RONDE_GRENS.probe);assert.equal(b.actie,"overgeslagen");
 assert.equal(stap(b.ronde,r,NOW+RONDE_GRENS.probe).probe.workerId,"shared-laptop");
 assert.equal(volgendePorstokStap(a.ronde,r,rc(a.ronde,r,{expectedRevision:q.revision}),NOW+1),null);
});
test("stale or paid/unknown evidence never reserves; reset clock is not free proof",()=>{
 for(const mode of ["stale","unknown","exhausted","low","no-hard-stop"]){
  const r=reg(),a=stap(ronde(r),r);
  const x=mode==="stale"?r:vers(r,NOW+1,"101","coder-laptop","pool-a",s=>{
   const p=by(s.pools,"pool-a");
   if(mode==="unknown")Object.assign(p,{status:"unknown",remainingUnits:null,remainingPct:null,extraCostMaxEur:null,hardFreeStop:false});
   if(mode==="exhausted")Object.assign(p,{status:"exhausted",remainingUnits:0,remainingPct:0,resetAt:NOW-10});
   if(mode==="low")p.remainingPct=10;
   if(mode==="no-hard-stop")Object.assign(p,{remainingUnits:null,hardFreeStop:false});
  });
  const result=probe(a.ronde,x,NOW+1,approval(x,"101","coder-laptop",NOW+1,{expiresAt:NOW+GRENS.approval}));
  assert.equal(result.actie,"overgeslagen",mode);assert.equal(result.register.assignments.length,0);
 }
});
test("fresh exact probe and explicit existing claim reserve only; send is not start; heartbeat advances",()=>{
 const r=reg(),a=stap(ronde(r),r),at=NOW+1,x=vers(r,at);
 const ap=approval(x,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval});
 const reserved=probe(a.ronde,x,at,ap);assert.equal(reserved.actie,"gereserveerd");assert.equal(reserved.register.assignments[0].phase,"reserved");
 assert.equal("verzoek" in reserved,false);assert.equal(stap(reserved.ronde,reserved.register,at).actie,"wacht");
 const env=maakPorstokVerzoek(reserved.register,ctx(reserved.register),at,"101","lease-1");
 const sent=meldPorstokVerstuurd(env.register,ctx(env.register),at,"101","lease-1",h(906));
 assert.equal(stap(reserved.ronde,sent,at).actie,"wacht");
 const runningObs=up(sent,at+1,s=>{const w=by(s.workers,"coder-laptop");Object.assign(w,{activity:"running",activeTaskId:"101",heartbeatAt:at+1,heartbeatProof:h(907)});});
 const running=bevestigStart(runningObs,ctx(runningObs),at+1,"101","lease-1",h(908));
 const done=stap(reserved.ronde,running,at+1);assert.equal(done.actie,"bevestigd");assert.equal(done.ronde.results[0].status,"gestart");
 assert.equal(stap(done.ronde,running,at+1).probe.workerId,"shared-laptop");
 // Shared provider pool remains held by canonical kernel, never second reserve.
 const next=stap(done.ronde,running,at+1),z=vers(running,at+2,"102","shared-laptop","pool-a");
 const denied=probe(next.ronde,z,at+2,approval(z,"102","shared-laptop",at+2,{approvalHash:h(909),leaseId:"lease-2",expiresAt:NOW+GRENS.approval}));
 assert.equal(denied.actie,"overgeslagen");assert.equal(denied.register.assignments.length,1);
});
test("lost ACK marks canonical reconcile and stops batch; cancel cannot silently release",()=>{
 const r=reg(),a=stap(ronde(r),r),at=NOW+1,x=vers(r,at);
 const res=probe(a.ronde,x,at,approval(x,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval}));
 const later=stap(res.ronde,res.register,at+RONDE_GRENS.ack);
 assert.equal(later.actie,"reconcile");assert.equal(later.register.assignments[0].phase,"reconcile");
 assert.equal(stap(later.ronde,later.register,at+RONDE_GRENS.ack+1).actie,"stop");
 const cancel=annuleerPorstokRonde(res.ronde,res.register,rc(res.ronde,res.register),at);
 assert.equal(cancel.actie,"reconcile");
 assert.equal(cancel.register.assignments[0].claimSha,res.register.assignments[0].claimSha);
});
test("wrong exact approval, stale CAS, wrong device and expiry fail closed",()=>{
 const r=reg(),a=stap(ronde(r),r),at=NOW+1,x=vers(r,at);
 const ap=approval(x,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval});
 for(const extra of [{workerId:"coder-pc"},{scopeHash:h(123)},{approvalHash:a.ronde.approvalHash},{expiresAt:NOW+GRENS.approval+1},{deviceId:"huis-pc"}])
  assert.equal(probe(a.ronde,x,at,{...ap,...extra}).actie,"overgeslagen");
 assert.equal(verwerkPorstokProbe(a.ronde,x,rc(a.ronde,x,{expectedRegisterRevision:0}),at,ap),null);
 const cancelled=annuleerPorstokRonde(a.ronde,r,rc(a.ronde,r),NOW+1);assert.equal(cancelled.ronde.phase,"cancelled");
 assert.equal(stap(cancelled.ronde,r,NOW+2).actie,"stop");
 assert.equal(stap(ronde(r),r,NOW+GRENS.approval).ronde.phase,"cancelled");
});
test("existing verified running same task reused; unbound running never called active",()=>{
 const f=fixture(),w=by(f.workers,"coder-laptop");w.activity="running";w.activeTaskId="101";
 f.tasks[0].claim=claim("101",{state:"held",ownerId:w.id,sha:sha(42)});
 const r=reg(f),a=stap(ronde(r),r);assert.equal(a.actie,"hergebruik");assert.equal(a.ronde.results[0].status,"reeds-actief");
 f.tasks[0].claim=claim("101");const ambiguous=reg(f);
 assert.equal(stap(ronde(ambiguous),ambiguous).actie,"overgeslagen");
});

test("replay with advanced round or older register rejects; no dispatch envelope ever created",()=>{
 const r=reg(),a=stap(ronde(r),r),at=NOW+1,x=vers(r,at);
 const ap=approval(x,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval});
 const res=probe(a.ronde,x,at,ap);
 assert.equal(probe(res.ronde,res.register,at,ap),null);
 assert.equal(stap(res.ronde,r,at),null);
 assert.equal("verzoek" in a,false);assert.equal("verzoek" in res,false);
});
test("cancel after independently verified start leaves existing worker and lease alone",()=>{
 const r=reg(),a=stap(ronde(r),r),at=NOW+1,x=vers(r,at);
 const res=probe(a.ronde,x,at,approval(x,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval}));
 const env=maakPorstokVerzoek(res.register,ctx(res.register),at,"101","lease-1");
 const sent=meldPorstokVerstuurd(env.register,ctx(env.register),at,"101","lease-1",h(906));
 const obs=up(sent,at+1,s=>{Object.assign(by(s.workers,"coder-laptop"),{activity:"running",activeTaskId:"101",heartbeatAt:at+1,heartbeatProof:h(907)});});
 const running=bevestigStart(obs,ctx(obs),at+1,"101","lease-1",h(908));
 const stop=annuleerPorstokRonde(res.ronde,running,rc(res.ronde,running),at+1);
 assert.equal(stop.ronde.phase,"cancelled");assert.deepEqual(stop.register,running);
});

test("continuation binds original trusted owner list, round id, digest and scope independently of mutable state",()=>{
 const r=reg(),q=ronde(r);
 for(const edit of [x=>x.roundId="evil-round",x=>x.approvalHash=h(42),x=>x.choices.reverse(),x=>x.choices[0].taskId="102",x=>x.choices[0].routeKind="authorized-screen"]){
   const tampered=structuredClone(q);edit(tampered);
   assert.equal(stap(tampered,r),null);
 }
 assert.equal(volgendePorstokStap(q,r,rc(q,r,{approvedBinding:null}),NOW),null);
 const a=stap(q,r);assert.equal(leesOorspronkelijkeRondeBinding(a.ronde),null);
});
test("same route id but changed modality, unbound/missing/wrong probe evidence never reserves",()=>{
 const r=reg(),q=ronde(r),a=stap(q,r),at=NOW+1;
 assert.equal(a.probe.routeKind,"orchestrator-local");
 const changed=vers(r,at,"101","coder-laptop","pool-a",s=>{by(s.devices,"laptop").routeKind="authorized-screen";});
 const changedApproval=approval(changed,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval});
 assert.equal(probe(a.ronde,changed,at,changedApproval).actie,"overgeslagen");
 assert.equal(stap(q,changed,at).actie,"overgeslagen");
 const fresh=vers(r,at),ap=approval(fresh,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval}),proof=receipt(a.ronde,fresh);
 for(const bad of [null,{...proof,roundId:"wrong-round"},{...proof,routeKind:"authorized-screen"},{...proof,workerHeartbeatProof:h(123)},{...proof,quotaProof:h(124)},{...proof,probeAt:NOW-1}]){
  const res=probe(a.ronde,fresh,at,ap,bad);assert.equal(res.actie,"overgeslagen");assert.equal(res.register.assignments.length,0);
 }
});
test("review already reached between polls retains earlier verified started result",()=>{
 const r=reg(),a=stap(ronde(r),r),at=NOW+1,x=vers(r,at);
 const res=probe(a.ronde,x,at,approval(x,"101","coder-laptop",at,{expiresAt:NOW+GRENS.approval}));
 const env=maakPorstokVerzoek(res.register,ctx(res.register),at,"101","lease-1");
 const sent=meldPorstokVerstuurd(env.register,ctx(env.register),at,"101","lease-1",h(906));
 const obs=up(sent,at+1,s=>{Object.assign(by(s.workers,"coder-laptop"),{activity:"running",activeTaskId:"101",heartbeatAt:at+1,heartbeatProof:h(907)});});
 const running=bevestigStart(obs,ctx(obs),at+1,"101","lease-1",h(908));
 const review=meldReview(running,ctx(running),at+2,"101","lease-1",sha(53),h(909));
 const next=stap(res.ronde,review,at+2);assert.equal(next.actie,"bevestigd");assert.equal(next.ronde.results[0].status,"gestart-afgesloten");
});
