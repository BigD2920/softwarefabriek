// D3 local journal. PURE transitions, not a dispatcher, storage layer or approval.
// The designated local host must serialize transactions, verify actual bytes,
// authorize the isolated route, persist the exact returned snapshot durably
// BEFORE any external side effect, and reconcile unknown outcomes. No multi-device CAS.
const CAP=new Set(["ux-brief","ui-mockup","ui-critique","static-html","motion-code","video-output"]);
const ID=/^[a-z0-9][a-z0-9_-]{0,63}$/;
const HEX=/^[a-f0-9]{64}$/;
const LIVE=15*60_000, MAX_LEASE=15*60_000, MAX_TASKS=500;
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const id=x=>typeof x==="string"&&ID.test(x);
const hash=x=>typeof x==="string"&&HEX.test(x);
const int=x=>Number.isSafeInteger(x)&&x>=0;
const units=x=>int(x)&&x<=1_000_000;
const array=(x,n)=>Array.isArray(x)&&x.length<=n;
const unique=x=>new Set(x).size===x.length;
const copy=x=>JSON.parse(JSON.stringify(x));
const time=x=>{
  if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(x))return NaN;
  const n=Date.parse(x);return Number.isFinite(n)&&new Date(n).toISOString()===(x.length===20?x.replace("Z",".000Z"):x)?n:NaN;
};
const fresh=(x,now)=>Number.isFinite(time(x))&&time(x)<=now&&now-time(x)<=LIVE;
const same=(a,b)=>a===b;
const only=(v,ks)=>obj(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const fail=reason=>({ok:false,reason});
const route=r=>obj(r)&&id(r.agentId)&&id(r.family)&&id(r.routeId)&&id(r.poolId)&&units(r.maxUnits)&&r.maxUnits>0?
  {agentId:r.agentId,family:r.family,routeId:r.routeId,poolId:r.poolId,maxUnits:r.maxUnits}:null;

function project(p){
  if(!obj(p)||p.state!=="voorstel"||!id(p.taskId)||!CAP.has(p.capability)||!hash(p.packageHash)||
     p.requiresAtomicRecheck!==true||p.requiresExplicitAuthorizedRoute!==true)return null;
  const choice=route(p.choice),critic=p.critic===null?null:route(p.critic);
  if(!choice||(p.capability==="ui-critique"?p.critic!==null:(!critic||critic.family===choice.family||critic.agentId===choice.agentId||critic.routeId===choice.routeId)))return null;
  const reservations=[];
  for(const r of [choice,...(critic?[critic]:[])]){
    const samePool=reservations.find(q=>q.poolId===r.poolId);
    if(samePool)samePool.units+=r.maxUnits;else reservations.push({poolId:r.poolId,taskId:p.taskId,units:r.maxUnits});
  }
  if(!array(p.reservations,2)||p.reservations.length!==reservations.length||
    !p.reservations.every(x=>obj(x)&&id(x.poolId)&&x.taskId===p.taskId&&units(x.units)&&x.units>0&&reservations.some(y=>same(y.poolId,x.poolId)&&same(y.units,x.units)))||
    !unique(p.reservations.map(x=>x.poolId)))return null;
  return {taskId:p.taskId,capability:p.capability,packageHash:p.packageHash,choice,critic,reservations};
}
// Exact, deterministic identity of the execution-relevant projection, not a
// cryptographic proof. Actual task/package SHA-256 are separate caller-verified hashes.
export function voorstelIdentiteit(proposal){const p=project(proposal);return p?JSON.stringify(p):null;}
function binding(r){
  return obj(r)&&id(r.routeId)&&id(r.agentId)&&id(r.family)&&array(r.capabilities,6)&&r.capabilities.length>0&&
    unique(r.capabilities)&&r.capabilities.every(c=>CAP.has(c))&&units(r.maxUnits)&&r.maxUnits>0?
    {routeId:r.routeId,agentId:r.agentId,family:r.family,capabilities:[...r.capabilities],maxUnits:r.maxUnits}:null;
}
function pool(p,now){
  if(!obj(p)||!id(p.poolId)||!id(p.unit)||!id(p.proofRef)||!fresh(p.observedAt,now)||!units(p.reviewReserve)||
     !(p.remaining===null||units(p.remaining))||typeof p.hardFreeStop!=="boolean"||
     (p.remaining===null?(p.hardFreeStop!==true||p.reviewReserve!==0):p.reviewReserve>p.remaining)||
     !array(p.bindings,100)||!p.bindings.length)return null;
  const bindings=p.bindings.map(binding);
  if(bindings.some(x=>x===null)||!unique(bindings.map(r=>r.routeId)))return null;
  return {poolId:p.poolId,unit:p.unit,proofRef:p.proofRef,observedAt:p.observedAt,
    remaining:p.remaining,reviewReserve:p.reviewReserve,hardFreeStop:p.hardFreeStop,bindings};
}
function active(a){return ["gereserveerd","begonnen","onbekend"].includes(a.phase);}
function validReceipt(r){
  return only(r,["receiptId","proofRef","at","outcome","outputHash","costEur","executed","consumed","billed","executionVerified","billingVerified","unitsVerified","units"])&&id(r.receiptId)&&id(r.proofRef)&&Number.isFinite(time(r.at))&&
    ["success","not-executed"].includes(r.outcome)&&r.costEur===0&&r.billingVerified===true&&r.unitsVerified===true&&r.executionVerified===true&&
    array(r.units,2)&&r.units.every(q=>only(q,["poolId","units"])&&id(q.poolId)&&units(q.units))&&unique(r.units.map(q=>q.poolId))&&
    (r.outcome==="success"?hash(r.outputHash)&&r.executed===true:r.outputHash===null&&r.executed===false&&r.consumed===false&&r.billed===false);
}
function validAttempt(a,p){
  if(!only(a,["leaseId","fence","leaseUntil","reservedAt","phase","begunAt","reservations","receipt"])||!id(a.leaseId)||!int(a.fence)||a.fence<1||!Number.isFinite(time(a.leaseUntil))||
     !Number.isFinite(time(a.reservedAt))||time(a.leaseUntil)<=time(a.reservedAt)||time(a.leaseUntil)-time(a.reservedAt)>MAX_LEASE||
     !["gereserveerd","begonnen","onbekend","afgerond","niet-uitgevoerd"].includes(a.phase)||
     !array(a.reservations,2)||JSON.stringify(a.reservations)!==JSON.stringify(p.reservations))return false;
  if(["begonnen","onbekend","afgerond"].includes(a.phase)&&!Number.isFinite(time(a.begunAt)))return false;
  if(a.phase==="gereserveerd"&&a.begunAt!==null)return false;
  if(a.begunAt!==null&&(!Number.isFinite(time(a.begunAt))||time(a.begunAt)<time(a.reservedAt)||time(a.begunAt)>=time(a.leaseUntil)))return false;
  if(a.phase==="afgerond"||a.phase==="niet-uitgevoerd"){
    if(!validReceipt(a.receipt)||a.receipt.outcome!==(a.phase==="afgerond"?"success":"not-executed")||
       time(a.receipt.at)<time(a.begunAt??a.reservedAt)||a.receipt.units.length!==a.reservations.length||!a.receipt.units.every(q=>a.reservations.some(r=>q.poolId===r.poolId&&q.units<=r.units)))return false;
    if(a.phase==="niet-uitgevoerd"&&a.receipt.units.some(q=>q.units!==0))return false;
  }else if(a.receipt!==null)return false;
  return true;
}
function validRegister(s){
  if(!only(s,["schema","workerId","revision","nextFence","lastEventAt","pools","tickets"])||s.schema!==1||!id(s.workerId)||!int(s.revision)||!int(s.nextFence)||s.nextFence<1||
      !Number.isFinite(time(s.lastEventAt))||!array(s.pools,100)||!array(s.tickets,MAX_TASKS)||
      !unique(s.pools.map(p=>p?.poolId))||!unique(s.tickets.map(t=>t?.taskId)))return false;
  // Validate persisted pools against their exact normalized shape, without
  // requiring freshness for old observations (freshness is checked before work).
  if(!s.pools.every(p=>JSON.stringify(pool(p,time(p?.observedAt)))===JSON.stringify(p)&&p!==null&&time(p.observedAt)<=time(s.lastEventAt))||
     !unique(s.pools.flatMap(p=>p.bindings.map(b=>b.routeId))))return false;
  const leases=[],receipts=[],proofs=[],fences=[];
  for(const t of s.tickets){
    if(!only(t,["taskId","taskHash","packageHash","proposalIdentity","proposal","attempts"])||!id(t.taskId)||!hash(t.taskHash)||!hash(t.packageHash)||!obj(t.proposal)||
      t.proposal.taskId!==t.taskId||t.proposal.packageHash!==t.packageHash||!CAP.has(t.proposal.capability)||
      !array(t.attempts,2)||t.attempts.length===0)return false;
    const p=project({...t.proposal,state:"voorstel",requiresAtomicRecheck:true,requiresExplicitAuthorizedRoute:true});
    if(!p||JSON.stringify(p)!==t.proposalIdentity||JSON.stringify(p)!==JSON.stringify(t.proposal))return false;
    for(let i=0;i<t.attempts.length;i++){
      const a=t.attempts[i];if(!validAttempt(a,p)||a.fence>=s.nextFence||time(a.reservedAt)>time(s.lastEventAt)||
        (a.begunAt!==null&&time(a.begunAt)>time(s.lastEventAt))||(a.receipt&&time(a.receipt.at)>time(s.lastEventAt))||
        (i<t.attempts.length-1&&a.phase!=="niet-uitgevoerd"))return false;
      leases.push(a.leaseId);fences.push(a.fence);if(a.receipt){receipts.push(a.receipt.receiptId);proofs.push(a.receipt.proofRef);}
    }
  }
  return unique(leases)&&unique(fences)&&unique(receipts)&&unique(proofs);
}
export function maakWerkregister(workerId,now){
  if(!id(workerId)||!Number.isFinite(time(now)))return fail("ongeldige-worker");
  return {ok:true,state:{schema:1,workerId,revision:0,nextFence:1,lastEventAt:now,pools:[],tickets:[]}};
}
const allAttempts=s=>s.tickets.flatMap(t=>t.attempts);
function used(s,p){
  let held=0,spent=0;
  for(const a of allAttempts(s)){
    const q=a.reservations.find(r=>r.poolId===p.poolId);if(!q)continue;
    if(active(a))held+=q.units;
    else if(a.phase==="afgerond"&&time(a.receipt.at)>=time(p.observedAt))spent+=a.receipt.units.find(r=>r.poolId===p.poolId).units;
  }
  return {held,spent};
}
function checkBindings(p,r,cap){
  const b=p?.bindings.find(x=>x.routeId===r.routeId);
  return b&&b.agentId===r.agentId&&b.family===r.family&&b.capabilities.includes(cap)&&r.maxUnits<=b.maxUnits;
}
function checkCapacity(s,proposal,now){
  // Router input is a snapshot, not a durable claim. Recheck all live/unknown
  // assignments against both roles across every pool. A worker cannot be
  // generator on one job and reviewer on another while either is held.
  const proposed=[proposal.choice,...(proposal.critic?[proposal.critic]:[])];
  for(const t of s.tickets){
    const latest=t.attempts.at(-1);
    if(!latest||!active(latest))continue;
    const assigned=[t.proposal.choice,...(t.proposal.critic?[t.proposal.critic]:[])];
    if(proposed.some(r=>assigned.some(a=>a.agentId===r.agentId||a.routeId===r.routeId)))return "agent-of-route-bezet";
  }
  for(const q of proposal.reservations){
    const p=s.pools.find(x=>x.poolId===q.poolId);if(!p||!fresh(p.observedAt,now))return "quota-onbewezen";
    const own=proposal.choice.poolId===q.poolId?proposal.choice:null;
    const critic=proposal.critic?.poolId===q.poolId?proposal.critic:null;
    if((own&&!checkBindings(p,own,proposal.capability))||(critic&&!checkBindings(p,critic,"ui-critique")))return "route-poolbinding";
    const {held,spent}=used(s,p);
    if(p.remaining===null){if(!p.hardFreeStop||held!==0||spent!==0||(own&&critic))return "onbekende-pool-bezet";}
    else{
      const free=p.remaining-held-spent;
      const producer=own&&proposal.capability!=="ui-critique"?own.maxUnits:0;
      if(free<q.units||free-p.reviewReserve<producer)return "quota-ontoereikend";
    }
  }
  return null;
}
function resolve(s,c){
  const t=s.tickets.find(t=>t.taskId===c.taskId);
  if(!t||t.taskHash!==c.taskHash||t.packageHash!==c.packageHash||t.proposalIdentity!==c.proposalIdentity)return null;
  const a=t.attempts.at(-1);
  return a.leaseId===c.leaseId&&a.fence===c.fence?{t,a}:null;
}
function receipt(a,c,now,s){
  const r=c.receipt;
  if(!obj(r)||!id(r.receiptId)||!id(r.proofRef)||allAttempts(s).some(a=>a.receipt?.receiptId===r.receiptId||a.receipt?.proofRef===r.proofRef)||
     r.taskHash!==c.taskHash||r.packageHash!==c.packageHash||r.proposalIdentity!==c.proposalIdentity||
     r.leaseId!==c.leaseId||r.fence!==c.fence||!fresh(r.verifiedAt,now)||time(r.verifiedAt)<time(a.begunAt??a.reservedAt)||
     r.costEur!==0||r.billingVerified!==true||r.unitsVerified!==true||r.executionVerified!==true||
     !array(r.units,2)||r.units.length!==a.reservations.length||!unique(r.units.map(x=>x?.poolId))||
     !r.units.every(q=>obj(q)&&units(q.units)&&a.reservations.some(x=>q.poolId===x.poolId&&q.units<=x.units)))return null;
  if(r.outcome==="success"){
    if(!hash(r.outputHash)||r.executed!==true||!a.begunAt||time(r.verifiedAt)<time(a.begunAt))return null;
  }else if(r.outcome==="not-executed"){
    if(r.executed!==false||r.consumed!==false||r.billed!==false||r.outputHash!==null||r.units.some(q=>q.units!==0))return null;
  }else return null;
  return {receiptId:r.receiptId,proofRef:r.proofRef,at:r.verifiedAt,outcome:r.outcome,
    outputHash:r.outputHash,costEur:0,executed:r.executed,consumed:r.outcome==="not-executed"?false:null,billed:r.outcome==="not-executed"?false:null,
    executionVerified:true,billingVerified:true,unitsVerified:true,units:r.units.map(q=>({poolId:q.poolId,units:q.units}))};
}
function finish(s,c,next){
  s.revision++;s.lastEventAt=c.now;
  return validRegister(s)?{ok:true,state:s,next,requiresDurablePersist:true}:fail("ongeldig-resultaat");
}
// Accepts one command against an exact local revision. The return alone is
// NOT persistence, lease acquisition, external permission, or effect execution.
export function werkregisterStap(register,command){
  if(!validRegister(register)||!obj(command)||command.workerId!==register.workerId||
     command.expectedRevision!==register.revision||!Number.isFinite(time(command.now))||
     time(command.now)<time(register.lastEventAt)||register.revision>=Number.MAX_SAFE_INTEGER-1||register.nextFence>=Number.MAX_SAFE_INTEGER-1)return fail("worker-revisie-of-register");
  const s=copy(register),c=command,now=time(c.now);
  if(c.action==="pool"){
    const p=pool(c.pool,now);if(!p)return fail("quota-onbewezen");
    const old=s.pools.find(x=>x.poolId===p.poolId);
    if(old){
      const {held}=used(s,old);
      const last=allAttempts(s).filter(a=>a.receipt&&a.reservations.some(q=>q.poolId===p.poolId)).reduce((n,a)=>Math.max(n,time(a.receipt.at)),time(old.observedAt));
      if(held!==0||time(p.observedAt)<=last||p.proofRef===old.proofRef)return fail("pool-niet-gereconcilieerd");
    }else if(s.pools.length>=100)return fail("register-vol");
    // Prevent recounting a route's pool under a second alias, or changing binding
    // of routes in the authority snapshot silently. The host verifies account/pool identity.
    if(s.pools.some(x=>x.poolId!==p.poolId&&x.bindings.some(b=>p.bindings.some(r=>r.routeId===b.routeId))))return fail("pool-alias-dubbel");
    if(old&&JSON.stringify(old.bindings)!==JSON.stringify(p.bindings))return fail("poolbinding-gewijzigd");
    s.pools=s.pools.filter(x=>x.poolId!==p.poolId);s.pools.push(p);
    return finish(s,c,"persist-pool");
  }
  if(c.action==="reserve"){
    const p=project(c.proposal);
    if(!p||c.taskId!==p.taskId||c.packageHash!==p.packageHash||!hash(c.taskHash)||
       c.proposalIdentity!==JSON.stringify(p)||!id(c.leaseId)||allAttempts(s).some(a=>a.leaseId===c.leaseId)||
       !Number.isFinite(time(c.leaseUntil))||time(c.leaseUntil)<=now||time(c.leaseUntil)-now>MAX_LEASE||
       (p.capability==="ui-critique"&&(!id(c.producerFamily)||p.choice.family===c.producerFamily)))return fail("ongeldige-werkbon");
    let t=s.tickets.find(x=>x.taskId===c.taskId);
    if(t){
      if(t.taskHash!==c.taskHash||t.packageHash!==c.packageHash||t.proposalIdentity!==c.proposalIdentity||
         t.attempts.length>=2||t.attempts.at(-1).phase!=="niet-uitgevoerd")return fail("werkbon-bezet-of-hash-gewijzigd");
    }else{
      if(s.tickets.length>=MAX_TASKS)return fail("register-vol");
      t={taskId:c.taskId,taskHash:c.taskHash,packageHash:c.packageHash,proposalIdentity:c.proposalIdentity,proposal:p,attempts:[]};
      s.tickets.push(t);
    }
    const error=checkCapacity(s,p,now);if(error)return fail(error);
    t.attempts.push({leaseId:c.leaseId,fence:s.nextFence++,leaseUntil:c.leaseUntil,reservedAt:c.now,
      phase:"gereserveerd",begunAt:null,reservations:p.reservations,receipt:null});
    return finish(s,c,"persist-reservering");
  }
  const found=resolve(s,c);if(!found)return fail("lease-of-werkbon-gewijzigd");
  const {t,a}=found;
  if(c.action==="begin"){
    if(a.phase!=="gereserveerd"||time(a.leaseUntil)<=now||c.outgoingSha256!==t.packageHash||c.exactBytesVerified!==true||
       c.preflightPassed!==true||!fresh(c.preflightAt,now)||c.routeAndCostRechecked!==true)return fail("begin-onveilig");
    // Remove this attempt's own hold for a fresh quota check; all others stay.
    const recheck=copy(s);recheck.tickets.find(x=>x.taskId===t.taskId).attempts.pop();
    const error=checkCapacity(recheck,t.proposal,now);if(error)return fail(error);
    a.phase="begonnen";a.begunAt=c.now;
    // A pair is a quota reservation only. The generated output is NOT the
    // original package. A real critique must have its own exact byte preflight
    // (including output hash) and separately verified receipt/phase or ticket.
    // No bundled second provider call, or indeed any provider permission,
    // arises from this transition. Until that separate integration exists,
    // paired effects are disabled (the helper is only a synthetic journal).
    const result=finish(s,c,"persist-begonnen-VOORDAT-effect-wordt-overwogen");
    return result.ok?{...result,providerPermission:false,
      requiresSeparateCriticPreflightReceipt:t.proposal.critic!==null}:result;
  }
  if(c.action==="onbekend"){
    if(a.phase!=="begonnen")return fail("verkeerde-fase");
    a.phase="onbekend";a.fence=s.nextFence++;
    return finish(s,c,"reconcileer-zonder-retry");
  }
  if(c.action==="ack"||c.action==="reconcile"){
    if(c.action==="ack"?(a.phase!=="begonnen"||time(a.leaseUntil)<=now):!["onbekend","gereserveerd"].includes(a.phase))return fail("verkeerde-fase-of-lease");
    const r=receipt(a,c,now,s);if(!r||(a.phase==="gereserveerd"&&r.outcome!=="not-executed")||
      (c.action==="ack"&&r.outcome!=="success"))return fail("receipt-onbewezen");
    a.receipt=r;a.phase=r.outcome==="success"?"afgerond":"niet-uitgevoerd";
    return finish(s,c,r.outcome==="success"?"persist-resultaat-geen-retry":"persist-gecontroleerd-niet-uitgevoerd");
  }
  return fail("onbekende-actie");
}
