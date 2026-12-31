// D3: pure beslisadvies; geen provider, netwerk, opslag of uitvoeringsmacht.
// Caller must verify exact outgoing bytes and persist reservations atomically before ANY call.
// Inputs are bounded, sanitized JSON projections of the existing register/work ticket.
// This helper does NOT hash bytes, run a privacy scanner, validate provider terms, claim leases,
// schedule work or approve output. Even 'voorstel' is not permission or an executed action.
const DAY = 86_400_000;
const MIN = 60_000;
const SKILL_AGE = 7 * DAY;
const LIVE_AGE = 15 * MIN;
const CAPS = new Set(["ux-brief","ui-mockup","ui-critique","static-html","motion-code","video-output"]);
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const HASH = /^[a-f0-9]{64}$/;
const RUBRIC = [["function",30],["clarity",25],["visual",20],["reliability",15],["efficiency",10]];
const plain = v => v !== null && typeof v === "object" && !Array.isArray(v);
const id = v => typeof v === "string" && ID.test(v);
const hash = v => typeof v === "string" && HASH.test(v);
const units = v => Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000;
const instant = v => {
  if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(v))return NaN;
  const t=Date.parse(v);return Number.isFinite(t)&&new Date(t).toISOString()===(v.length===20?v.replace("Z",".000Z"):v)?t:NaN;
};
const fresh = (v,now,age) => {const t=instant(v);return Number.isFinite(t) && t<=now && now-t<=age;};
const bounded = (v,n) => Array.isArray(v) && v.length<=n;
const deny = (reason, extra={}) => ({state:"wachten",reason,...extra});
const unique = (values) => new Set(values).size===values.length;

function rubricScore(e, task, now) {
  if (!plain(e) || e.capability!==task.capability || e.benchmarkHash!==task.benchmarkHash ||
      !hash(e.outputHash) || !id(e.ref) || !fresh(e.observedAt,now,SKILL_AGE) || !plain(e.rubric) ||
      !id(e.reviewerFamily) || !Number.isSafeInteger(e.durationMs) || e.durationMs<0) return null;
  let points=0;
  for (const [k,w] of RUBRIC) {
    const n=e.rubric[k]; if (!Number.isFinite(n)||n<0||n>5) return null;
    points+=n*w;
  }
  return points/100;
}
function gatePackage(task,p,now) {
  return plain(p)&&hash(task.packageHash)&&p.sha256===task.packageHash&&
    p.classification==="synthetic-only"&&p.allowlisted===true&&p.privacyPassed===true&&
    p.injectionPassed===true&&p.rightsPassed===true&&p.exactBytesVerified===true&&
    id(p.evidenceRef)&&fresh(p.verifiedAt,now,LIVE_AGE);
}
function gateWorker(w) {
  return plain(w)&&id(w.assignedId)&&w.assignedId===w.currentId&&w.schedulerEnabled===true&&
    w.registerReady===true&&(w.mode==="local"||(w.mode==="shared"&&w.atomicVerified===true));
}
function poolProjection(p, now) {
  if (!plain(p)||!id(p.id)||!id(p.unit)||!id(p.proofRef)||!fresh(p.verifiedAt,now,LIVE_AGE)||
      !units(p.reviewReserve)||!(p.remaining===null||units(p.remaining))||
      !bounded(p.reservations,200)||!p.reservations.every(r=>plain(r)&&id(r.id)&&id(r.taskId)&&units(r.units)&&r.units>0)||
      !unique(p.reservations.map(r=>r.id))||!unique(p.reservations.map(r=>r.taskId))||
      (p.resetAt!==null&&(!Number.isFinite(instant(p.resetAt))||instant(p.resetAt)<=now))) return null;
  const used=p.reservations.reduce((n,r)=>n+r.units,0);
  // Unknown quota is eligible only with verified hard-free stop, no concurrent
  // reservation or review reserve in this pool. Never treat reset as refill.
  if(p.remaining===null && (p.hardFreeStop!==true||used!==0||p.reviewReserve!==0))return null;
  if(p.remaining!==null&&(used>p.remaining||p.reviewReserve>p.remaining-used))return null;
  return {...p,used};
}
function routeShape(r) {
  return plain(r)&&id(r.agentId)&&id(r.family)&&id(r.poolId)&&id(r.routeId)&&
    bounded(r.capabilities,6)&&r.capabilities.length>0&&unique(r.capabilities)&&r.capabilities.every(c=>CAPS.has(c))&&
    ["worker","manager","local-renderer"].includes(r.role)&&["manual-only","verified-automation"].includes(r.mode)&&
    ["available","limited","unavailable","unknown"].includes(r.available);
}
function safeRoute(r, purpose, task, now, pools, review=false) {
  if(!routeShape(r)||!r.capabilities.includes(purpose))return "skill-ontbreekt";
  if(r.available!=="available"||r.lastProbe!=="ok")return "route-niet-beschikbaar";
  if(r.accountAllowed!==true||r.automationAllowed!==true||!fresh(r.verifiedAt,now,LIVE_AGE)||!id(r.accessProofRef))return "toegang-onbewezen";
  if(r.mode!=="verified-automation")return "handmatig";
  if(r.busy!==false||r.claimFree!==true)return "claim-bezet";
  if(r.role==="manager"&&(!review||!Number.isFinite(r.usageRemainingPct)||r.usageRemainingPct<10||r.usageRemainingPct>100))return "manager-reserveren";
  if(r.role==="local-renderer"&&(!["static-html","motion-code","ui-mockup"].includes(purpose)||r.localSafe!==true))return "lokale-route-onveilig";
  if(!plain(r.billing)||r.billing.incrementalCostMaxEur!==0||r.billing.monthlyCostMaxEur!==0||
      !id(r.billing.proofRef)||!fresh(r.billing.verifiedAt,now,LIVE_AGE))return "kosten-onbewezen";
  const pool=pools.get(r.poolId);
  if(!pool||!units(r.maxUnitsForTask)||r.maxUnitsForTask<=0||pool.reservations.some(x=>x.taskId===task.taskId))return "quota-onbewezen-of-al-gereserveerd";
  if(pool.remaining!==null&&pool.remaining-pool.used-(review?0:pool.reviewReserve)<r.maxUnitsForTask)return "quota-ontoereikend";
  const e=review?{...task,capability:"ui-critique"}:task;
  if(r.evidence?.reviewerFamily===r.family||rubricScore(r.evidence,e,now)===null)return "bewijs-onvoldoende";
  return null;
}
function rank(a,b, task,now) {
  return rubricScore(b.evidence,task,now)-rubricScore(a.evidence,task,now)||
    a.evidence.durationMs-b.evidence.durationMs||
    (a.agentId<b.agentId?-1:a.agentId>b.agentId?1:0);
}
function pairFits(a,b,pools) {
  if(a.poolId!==b.poolId)return true;
  const p=pools.get(a.poolId);
  return p.remaining!==null&&p.remaining-p.used>=a.maxUnitsForTask+b.maxUnitsForTask;
}
function clean(r){return {agentId:r.agentId,family:r.family,routeId:r.routeId,poolId:r.poolId,maxUnits:r.maxUnitsForTask};}

// A plan is advisory, even if a candidate and critic are available. No caller
// may run it without an atomic recheck, lease, privacy scan/bytes and human
// authorization of the underlying safe route. No actual provider call here.
export function planOntwerproute(input={}) {
  if(!plain(input))return deny("ongeldige-werkbon");
  const {task,preflight,worker,routes,pools,now}=input;
  const ms=instant(now);
  if(!Number.isFinite(ms)||!plain(task)||!id(task.taskId)||!CAPS.has(task.capability)||
     !hash(task.benchmarkHash)||task.extraCostMaxEur!==0||task.monthCostMaxEur!==0||
     !Number.isInteger(task.attempts)||task.attempts<0||task.attempts>2)return deny("ongeldige-werkbon");
  if(task.attempts>=2||(task.attempts===0?task.previousOutcome!=="nieuw":task.previousOutcome!=="bewezen-niet-uitgevoerd"))return deny("reconcileer-poging");
  if(!gatePackage(task,preflight,ms))return deny("privacy-preflight-onbewezen");
  if(task.capability==="ui-critique"&&!id(task.producerFamily))return deny("onafhankelijke-familie-onbekend");
  if(!bounded(routes,100)||!routes.every(routeShape)||!unique(routes.map(r=>r.agentId))||
     !bounded(pools,100)||!pools.every(p=>plain(p)&&id(p.id))||!unique(pools.map(p=>p.id)))return deny("ongeldig-register");
  const poolMap=new Map(pools.map(p=>[p.id,poolProjection(p,ms)]).filter(([,p])=>p!==null));
  // Reservations in a different pool must also stop the same work ticket.
  if(pools.some(p=>Array.isArray(p.reservations)&&p.reservations.some(r=>r?.taskId===task.taskId)))return deny("werkbon-al-gereserveerd");
  if(!gateWorker(worker))return deny("worker-of-register-onbewezen");
  const reasons=[];
  const generators=[];
  for(const r of routes){
    if(task.capability==="ui-critique"&&r.family===task.producerFamily){reasons.push({agentId:r.agentId,reason:"zelfde-familie"});continue;}
    const issue=safeRoute(r,task.capability,task,ms,poolMap,task.capability==="ui-critique");
    if(issue)reasons.push({agentId:r.agentId,reason:issue});else generators.push(r);
  }
  generators.sort((a,b)=>rank(a,b,task,ms));
  const criticTask={...task,capability:"ui-critique"};
  const critics=routes.filter(r=>!safeRoute(r,"ui-critique",task,ms,poolMap,true)).sort((a,b)=>rank(a,b,criticTask,ms));
  for (const r of generators) {
    const critic=task.capability==="ui-critique"?null:critics.find(c=>c.family!==r.family&&c.agentId!==r.agentId&&pairFits(r,c,poolMap));
    if(task.capability!=="ui-critique"&&!critic){reasons.push({agentId:r.agentId,reason:"onafhankelijke-criticus-of-quota-ontbreekt"});continue;}
    const recommendations=generators.filter(x=>x!==r&&(!critic||critics.some(c=>c.family!==x.family&&c.agentId!==x.agentId&&pairFits(x,c,poolMap)))).map(clean);
    const reservations=[];
    for(const choice of [r,...(critic?[critic]:[])]){
      const existing=reservations.find(p=>p.poolId===choice.poolId);
      if(existing)existing.units+=choice.maxUnitsForTask;
      else reservations.push({poolId:choice.poolId,taskId:task.taskId,units:choice.maxUnitsForTask});
    }
    return {state:"voorstel",taskId:task.taskId,capability:task.capability,packageHash:task.packageHash,
      choice:clean(r),critic:critic?clean(critic):null,alternatives:recommendations,
      reservations,reasons,requiresAtomicRecheck:true,requiresExplicitAuthorizedRoute:true};
  }
  // Manual work is only a queued instruction skeleton; it does not open a
  // provider, transmit data or permit a person to bypass the zero-cost gate.
  // Never mention an unsupported capability (e.g. interpreting video != generating it).
  const manual=routes.filter(r=>r.mode==="manual-only"&&r.role==="worker"&&r.available==="available"&&
      r.lastProbe==="ok"&&r.accountAllowed===true&&r.claimFree===true&&r.busy===false&&
      r.capabilities.includes(task.capability)&&fresh(r.verifiedAt,ms,LIVE_AGE)&&
      id(r.accessProofRef)&&(!task.producerFamily||r.family!==task.producerFamily)&&
      (r.billing?.incrementalCostMaxEur===null||r.billing?.incrementalCostMaxEur===0||r.billing?.incrementalCostMaxEur===undefined)&&
      (r.billing?.monthlyCostMaxEur===null||r.billing?.monthlyCostMaxEur===0||r.billing?.monthlyCostMaxEur===undefined))
      .sort((a,b)=>a.agentId<b.agentId?-1:a.agentId>b.agentId?1:0)[0];
  return manual?{state:"wacht-op-uitvoerder",reason:"handmatige-prompt-voorbereiden",taskId:task.taskId,
    capability:task.capability,packageHash:task.packageHash,agentId:manual.agentId,
    requiresCostAndQuotaVerification:true,requiresIndependentReview:true,reasons}:deny("geen-bewezen-route",{reasons});
}
