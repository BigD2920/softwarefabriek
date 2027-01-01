// Pure manager-seat proposal; only the trusted host may authenticate sources and CAS-apply
// an owner-authorized roster decision. No provider, dispatch, assignment write or merge authority.
import {leesManagerGeschiktheid,GRENS} from "./kern.mjs";
const id=x=>typeof x==="string"&&x.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fresh=(t,now,max)=>int(t,Date.UTC(2000,0,1),now)&&now-t<=max;
const uniq=a=>new Set(a).size===a.length;
const validPolicy=(p,now)=>exact(p,["revision","observedAt","preferred","scores"])&&int(p.revision,0,1_000_000)&&fresh(p.observedAt,now,GRENS.skill)&&
  Array.isArray(p.preferred)&&p.preferred.length===2&&p.preferred.every((v,i)=>exact(v,["seat","workerId"])&&v.seat===i+1&&(v.workerId===null||id(v.workerId)))&&uniq(p.preferred.map(v=>v.workerId).filter(Boolean))&&
  Array.isArray(p.scores)&&p.scores.length<=200&&p.scores.every(v=>exact(v,["workerId","score","independentReviews","completedWorkAndIdeas","observedAt","proof"])&&id(v.workerId)&&int(v.score,0,100)&&
    int(v.independentReviews,0,1000)&&typeof v.completedWorkAndIdeas==="boolean"&&fresh(v.observedAt,p.observedAt,GRENS.skill)&&hash(v.proof))&&uniq(p.scores.map(v=>v.workerId))&&uniq(p.scores.map(v=>v.proof));
const cmp=(a,b)=>a<b?-1:a>b?1:0;
/** context is a trusted caller assertion and must bind exact authenticated wire bytes;
 * the host verifies signature/source, owner preferences and independent peer-review evidence,
 * persists policy/revision history, and supplies CAS for both current registry and owner policy.
 * This module cannot authenticate a user or independently attest the score/proof hashes.
 * Recompute at actual time before applying; expiry or changed evidence voids proposal.
 */
export function planManagerRoster(register,policyRaw,context,now){
  if(typeof policyRaw!=="string"||policyRaw.length>96*1024||!exact(context,["coordinatorId","expectedRegisterRevision","expectedPolicyRevision","authenticatedPolicyRaw","authorized"])||
    context.authorized!==true||context.authenticatedPolicyRaw!==policyRaw||register?.coordinatorId!==context.coordinatorId||register?.revision!==context.expectedRegisterRevision)return null;
  let p,e;try{p=JSON.parse(policyRaw);if(JSON.stringify(p)!==policyRaw||!validPolicy(p,now)||p.revision!==context.expectedPolicyRevision)return null;
    e=leesManagerGeschiktheid(register,now);}catch{return null;}
  if(!e)return null;
  const by=x=>e.workers.find(w=>w.workerId===x);
  const preferred=p.preferred.map(x=>x.workerId);
  const assigned=e.managerSeats.map(x=>x.workerId);
  const used=new Set(),pools=new Set(),families=new Set();
  const canUse=w=>w?.eligible&&!used.has(w.workerId)&&!pools.has(w.poolId);
  const selected=[null,null];
  const choose=(i,w,reason)=>{
    if(!canUse(w))return false;
    selected[i]={workerId:w.workerId,reason};used.add(w.workerId);pools.add(w.poolId);families.add(w.family);return true;
  };
  // First propose valid owner-preferred seats, including a return from the opposite seat.
  // This is a joint CAS proposal, never a current assignment or a unilateral transfer.
  // Then retain eligible incumbents not already selected; choose enforces worker/pool uniqueness.
  for(let i=0;i<2;i++)choose(i,by(preferred[i]),"preferred-eligible");
  for(let i=0;i<2;i++)if(!selected[i])choose(i,by(assigned[i]),"assigned-eligible");
  for(let i=0;i<2;i++)if(!selected[i]){
    const candidates=p.scores.filter(s=>s.independentReviews>=2&&fresh(s.observedAt,now,GRENS.skill)&&!preferred.includes(s.workerId)&&canUse(by(s.workerId)));
    if(!candidates.length)continue;
    const different=candidates.filter(s=>!families.has(by(s.workerId).family));
    const pool=different.length?different:candidates;
    pool.sort((a,b)=>b.score-a.score||b.independentReviews-a.independentReviews||cmp(a.workerId,b.workerId));
    const best=pool[0].score, close=pool.filter(x=>best-x.score<3);
    const chosen=close.find(x=>x.completedWorkAndIdeas)??pool[0];
    choose(i,by(chosen.workerId),"interim-candidate");
  }
  // Preferences must not turn two verified occupied seats into one. A displaced
  // incumbent may move as a ranked peer only with independent review evidence;
  // otherwise preserve both *current* eligible assignments (no transfer).
  if(selected.some(x=>x===null)){
    const incumbents=assigned.map(by);
    if(incumbents.every(w=>w?.eligible)&&incumbents[0].workerId!==incumbents[1].workerId&&incumbents[0].poolId!==incumbents[1].poolId){
      for(let i=0;i<2;i++)selected[i]={workerId:incumbents[i].workerId,reason:"assigned-eligible"};
    }
  }
  const observation=w=>({status:w?.status??"unknown",workerObservedAt:w?.workerObservedAt??null,quotaStatus:w?.quotaStatus??"unknown",quotaObservedAt:w?.quotaObservedAt??null,quotaResetAt:w?.quotaResetAt??null});
  return {schemaVersion:1,kind:"manager-roster-proposal",asOf:now,
    expectedRegisterRevision:e.revision,expectedPolicyRevision:p.revision,
    // These are comparison identities, never a new current assignment.
    seats:e.managerSeats.map((m,i)=>({seat:m.seat,preferredWorkerId:preferred[i],preferredEvidence:observation(by(preferred[i])),
      assignedWorkerId:m.workerId,assignedEvidence:observation(by(m.workerId)),
      proposedWorkerId:selected[i]?.workerId??null,proposedEvidence:observation(by(selected[i]?.workerId)),reason:selected[i]?.reason??"no-verified-candidate"})),
    effect:"none"};
}
