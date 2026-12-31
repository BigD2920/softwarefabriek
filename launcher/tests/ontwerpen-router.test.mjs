import test from "node:test";
import assert from "node:assert/strict";
import {planOntwerproute} from "../ontwerpen/router.mjs";
const now="2026-12-31T12:00:00Z";
const pkg="a".repeat(64), bench="b".repeat(64), out="c".repeat(64);
const recent="2026-12-31T11:55:00Z";
const rubric=n=>({function:n,clarity:n,visual:n,reliability:n,efficiency:n});
const evidence=(capability, family, n=4,durationMs=100)=>({capability,reviewerFamily:family,benchmarkHash:bench,outputHash:out,ref:"test-evidence",observedAt:recent,durationMs,rubric:rubric(n)});
function route(agentId,family,capability,score=4,opts={}){
  return {agentId,family,routeId:agentId+"-route",poolId:agentId+"-pool",role:"worker",
    capabilities:[capability],mode:"verified-automation",available:"available",lastProbe:"ok",
    accountAllowed:true,automationAllowed:true,verifiedAt:recent,accessProofRef:"test-access",
    busy:false,claimFree:true,billing:{incrementalCostMaxEur:0,monthlyCostMaxEur:0,proofRef:"test-billing",verifiedAt:recent},
    maxUnitsForTask:2,evidence:evidence(capability,"independent-family",score),...opts};
}
const pool=id=>({id,unit:"requests",remaining:10,verifiedAt:recent,proofRef:"test-quota",resetAt:null,reviewReserve:2,reservations:[],hardFreeStop:false});
function data(){
  const routes=[route("image-a","family-a","ui-mockup",4.4),route("image-b","family-b","ui-mockup",4.8),route("critic","family-c","ui-critique",4.5)];
  return {now,task:{taskId:"job-1",capability:"ui-mockup",benchmarkHash:bench,packageHash:pkg,extraCostMaxEur:0,monthCostMaxEur:0,attempts:0,previousOutcome:"nieuw"},
    preflight:{sha256:pkg,classification:"synthetic-only",allowlisted:true,privacyPassed:true,injectionPassed:true,rightsPassed:true,exactBytesVerified:true,verifiedAt:recent,evidenceRef:"test-scan"},
    worker:{assignedId:"worker-1",currentId:"worker-1",schedulerEnabled:true,registerReady:true,mode:"local"},routes,pools:routes.map(r=>pool(r.poolId))};
}
test("highest complete same-task evidence; deterministic fallback; no input mutation",()=>{
  const d=data(),before=JSON.stringify(d),r=planOntwerproute(d);
  assert.equal(r.state,"voorstel");assert.equal(r.choice.agentId,"image-b");
  assert.equal(r.critic.agentId,"critic");assert.equal(r.alternatives[0].agentId,"image-a");
  assert.equal(r.requiresAtomicRecheck,true);assert.equal(r.requiresExplicitAuthorizedRoute,true);
  assert.equal(JSON.stringify(d),before);
  d.routes[1].evidence.rubric=rubric(4.4);d.routes[1].evidence.durationMs=99;
  assert.equal(planOntwerproute(d).choice.agentId,"image-b");
  d.routes[1].evidence.durationMs=100;
  assert.equal(planOntwerproute(d).choice.agentId,"image-a");
});
test("unsupported capability or malformed time rejected",()=>{
  const d=data();d.task.capability="image-input";assert.equal(planOntwerproute(d).reason,"ongeldige-werkbon");
  d.task.capability="ui-mockup";d.now="2026-02-31T12:00:00Z";assert.equal(planOntwerproute(d).reason,"ongeldige-werkbon");
});
test("unknown, paid, stale cost; quota and account restricted route rejected",()=>{
  for(const mutation of [
    r=>r.billing.incrementalCostMaxEur=0.01,r=>r.billing.incrementalCostMaxEur=null,
    r=>r.billing.monthlyCostMaxEur=1,r=>r.billing.verifiedAt="2026-12-31T10:00:00Z",
    r=>r.accountAllowed=false,r=>r.automationAllowed=false,r=>r.lastProbe="429",
    r=>r.available="limited",r=>r.verifiedAt="2026-12-30T12:00:00Z",
    r=>r.claimFree=false,r=>r.busy=true,r=>r.role="manager"
  ]){
    const d=data();mutation(d.routes[1]);assert.equal(planOntwerproute(d).choice.agentId,"image-a");
  }
});
test("missing, stale, self-reviewed or incomparable evidence not ranked",()=>{
  for(const mutation of [
    r=>r.evidence.rubric.visual=null,r=>r.evidence.reviewerFamily=r.family,
    r=>r.evidence.observedAt="2026-12-20T12:00:00Z",r=>r.evidence.benchmarkHash="d".repeat(64),
    r=>r.evidence.capability="ux-brief"
  ]){const d=data();mutation(d.routes[1]);assert.equal(planOntwerproute(d).choice.agentId,"image-a");}
});
test("private, untrusted or mismatched package never proposes provider",()=>{
  for(const mutation of [
    d=>d.preflight.classification="private",d=>d.preflight.privacyPassed=false,d=>d.preflight.injectionPassed=false,
    d=>d.preflight.rightsPassed=false,d=>d.preflight.allowlisted=false,d=>d.preflight.exactBytesVerified=false,
    d=>d.preflight.sha256=out,d=>d.preflight.verifiedAt="2026-12-30T12:00:00Z"
  ]){const d=data();mutation(d);const r=planOntwerproute(d);assert.equal(r.reason,"privacy-preflight-onbewezen");assert.equal(r.choice,undefined);}
});
test("shared quota reserves one pool and review capacity",()=>{
  const d=data();d.routes[0].poolId=d.routes[1].poolId=d.routes[2].poolId="shared";
  d.pools=[{...pool("shared"),remaining:5,reviewReserve:2,reservations:[{id:"lease-1",taskId:"other",units:2}]}];
  assert.equal(planOntwerproute(d).state,"wachten");
  d.pools[0].remaining=6;
  const r=planOntwerproute(d);assert.equal(r.state,"voorstel");
  assert.deepEqual(r.reservations,[{poolId:"shared",taskId:"job-1",units:4}]);
  d.pools[0].reservations.push({id:"lease-1",taskId:"other",units:2});
  assert.equal(planOntwerproute(d).state,"wachten");
});
test("unknown quota only with hard free stop and no other reserve; stale proof fails",()=>{
  const d=data();d.pools[1].remaining=null;d.pools[1].reviewReserve=0;
  assert.equal(planOntwerproute(d).choice.agentId,"image-a");
  d.pools[1].hardFreeStop=true;assert.equal(planOntwerproute(d).choice.agentId,"image-b");
  d.pools[1].reservations=[{id:"lease-other",taskId:"other",units:1}];
  assert.equal(planOntwerproute(d).choice.agentId,"image-a");
  d.pools[1].reservations=[];d.pools[1].verifiedAt="2026-12-31T10:00:00Z";
  assert.equal(planOntwerproute(d).choice.agentId,"image-a");
});
test("independent critic unavailable, same-family generation disallowed",()=>{
  const d=data();d.routes[2].family="family-b";
  assert.equal(planOntwerproute(d).choice.agentId,"image-a");
  d.routes[0].family="family-b";
  assert.equal(planOntwerproute(d).state,"wachten");
});
test("critique explicitly requires different family; no own review",()=>{
  const d=data();d.task.capability="ui-critique";d.task.producerFamily="family-c";
  assert.equal(planOntwerproute(d).state,"wachten");
  d.task.producerFamily="family-a";assert.equal(planOntwerproute(d).choice.agentId,"critic");
});
test("manual queue skeleton not actual provider invocation or paid action",()=>{
  const d=data();d.routes[0].available="unavailable";d.routes[1].mode="manual-only";d.routes[1].automationAllowed=false;
  d.routes[1].billing.incrementalCostMaxEur=null;
  const r=planOntwerproute(d);assert.equal(r.state,"wacht-op-uitvoerder");assert.equal(r.requiresCostAndQuotaVerification,true);assert.equal(r.choice,undefined);
  d.routes[1].billing.incrementalCostMaxEur=1;assert.equal(planOntwerproute(d).state,"wachten");
});
test("strictly safe explicitly evidenced local fallback, not unsupported video",()=>{
  const d=data();d.routes[0].available="unavailable";d.routes[1].available="unavailable";
  const local=route("local","local-family","ui-mockup",3,{role:"local-renderer",localSafe:true});
  d.routes.push(local);d.pools.push(pool(local.poolId));
  assert.equal(planOntwerproute(d).choice.agentId,"local");
  local.localSafe=false;assert.equal(planOntwerproute(d).state,"wachten");
  local.localSafe=true;d.task.capability="video-output";assert.equal(planOntwerproute(d).state,"wachten");
});
test("owner worker, existing register and no retries after unknown outcome",()=>{
  const d=data();d.worker.currentId="other";assert.equal(planOntwerproute(d).reason,"worker-of-register-onbewezen");
  d.worker.currentId="worker-1";d.worker.mode="shared";assert.equal(planOntwerproute(d).reason,"worker-of-register-onbewezen");
  d.worker.atomicVerified=true;d.task.attempts=1;d.task.previousOutcome="uncertain";assert.equal(planOntwerproute(d).reason,"reconcileer-poging");
  d.task.previousOutcome="bewezen-niet-uitgevoerd";assert.equal(planOntwerproute(d).state,"voorstel");
  d.task.attempts=2;assert.equal(planOntwerproute(d).reason,"reconcileer-poging");
});
test("already reserved task anywhere, duplicate register IDs fail closed",()=>{
  const d=data();d.pools[0].reservations=[{id:"lease-1",taskId:"job-1",units:1}];assert.equal(planOntwerproute(d).reason,"werkbon-al-gereserveerd");
  d.pools[0].reservations=[];d.routes.push(d.routes[0]);assert.equal(planOntwerproute(d).reason,"ongeldig-register");
});

test("malformed top-level input fails closed",()=>{for(const input of [null,[],true,"invalid",5])assert.equal(planOntwerproute(input).reason,"ongeldige-werkbon");});
