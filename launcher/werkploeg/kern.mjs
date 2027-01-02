// Werkploeg: zuivere coördinatie bovenop de bestaande refs/claims, kringloop, sitrep en providerjournalen.
// Geen shell, netwerk, opslag of providerstart; de host moet identiteit, evidence, CAS/lock en bestaande claims
// werkelijk verifiëren en een reservatie duurzaam schrijven VOOR een goedgekeurde dispatch.
export const SLEUTEL = "softwarefabriek-werkploeg-v1";
export const GRENS = Object.freeze({ heartbeat: 5*60_000, claim: 5*60_000, quota: 15*60_000, skill: 30*24*60*60_000, lease: 10*60_000, approval: 15*60_000, json: 512*1024 });
const SKILLS = ["code","tests","review","research","docs","design","vision","automation","plan","manage","dispatch","ux-brief","ui-mockup","ui-critique","static-html","motion-code","video-output"];
const PROJECTS = ["softwarefabriek","hey-lola","the-council","launcher","jobhunter","studybuddy","sneakpeak","webshop-projectplanner","tradebot"];
const ROUTES = ["none","manual-only","orchestrator-local","authorized-screen"];
const ACTIVITY = ["unknown","idle","running","blocked","limited"];
const QUOTA = ["unknown","available","limited","exhausted"];
const PHASES = ["reserved","sending","sent","running","reconcile","review","returned"];
const ACTIVE = new Set(["reserved","sending","sent","running","reconcile"]);
const DEVICE_KEYS = ["id","kind","inventoryAt","inventoryProof","heartbeatAt","heartbeatProof","routeKind","routeId","routeAt","routeProof"];
const WORKER_KEYS = ["id","deviceId","family","poolId","roles","projectIds","capabilities","inventoryAt","inventoryProof","heartbeatAt","heartbeatProof","activity","activeTaskId"];
const POOL_KEYS = ["id","unit","status","observedAt","proof","remainingUnits","remainingPct","resetAt","hardFreeStop","extraCostMaxEur"];
const TASK_KEYS = ["id","projectId","requiredSkills","preferredDeviceId","dependsOn","priority","units","scopeHash","sourceState","claim"];
const ASSIGN_KEYS = ["taskId","scopeHash","workerId","deviceId","poolId","routeId","routeProof","claimSha","approvalHash","approvalExpiresAt","leaseId","reservedAt","leaseUntil","sendAttemptAt","sentAt","sendProof","startedAt","lastAt","phase","startProof","checkpointSha","finishProof","finishOutcome","priorFinishProof","resumeCheckpointSha","reden"];
const SNAP_KEYS = ["observedAt","devices","workers","pools","tasks","managerSeats"];
const REGISTER_KEYS = ["soort","schemaVersion","mode","coordinatorId","revision","lastAt",...SNAP_KEYS,"assignments","poolHolds"];

const record = x=>x!==null&&typeof x==="object"&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact = (x,k)=>record(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const id=x=>typeof x==="string"&&x.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const hash=x=>typeof x==="string"&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
const sha=x=>typeof x==="string"&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const tijd=x=>Number.isSafeInteger(x)&&x>=Date.UTC(2000,0,1)&&x<=Date.UTC(9999,11,31);
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const uniek=a=>new Set(a).size===a.length;
const lijst=(x,max)=>Array.isArray(x)&&x.length<=max;
const vers=(t,now,max)=>tijd(t)&&t<=now&&now-t<=max;
const bewijs=(at,proof,now)=>(at===null&&proof===null)||(tijd(at)&&at<=now&&hash(proof));
const clone=x=>JSON.parse(JSON.stringify(x));
const by=(list,id)=>list.find(x=>x.id===id);
const latest=(r,taskId)=>r.assignments.findLast(a=>a.taskId===taskId);
const actieve=r=>r.assignments.filter(a=>ACTIVE.has(a.phase));
const fail=reden=>({actie:"geblokkeerd",taskId:null,workerId:null,reden});
const voorstel=(actie,taskId,workerId,reden)=>({actie,taskId,workerId,reden});
function begrens(x){return new TextEncoder().encode(JSON.stringify(x)).length<=GRENS.json;}

function device(d,now){
  return exact(d,DEVICE_KEYS)&&id(d.id)&&["laptop","desktop","cloud","phone"].includes(d.kind)&&
    bewijs(d.inventoryAt,d.inventoryProof,now)&&bewijs(d.heartbeatAt,d.heartbeatProof,now)&&
    ROUTES.includes(d.routeKind)&&(
      d.routeKind==="none"?d.routeId===null&&bewijs(d.routeAt,d.routeProof,now):
      id(d.routeId)&&tijd(d.routeAt)&&d.routeAt<=now&&hash(d.routeProof));
}
function capability(c,now){
  return exact(c,["skill","status","evidenceCount","score","verifiedAt","evidenceHash"])&&SKILLS.includes(c.skill)&&
    int(c.evidenceCount,1,1000)&&((c.status==="passed"&&int(c.score,1,100))||(c.status==="revoked"&&c.score===null))&&tijd(c.verifiedAt)&&c.verifiedAt<=now&&hash(c.evidenceHash);
}
function worker(w,now){
  return exact(w,WORKER_KEYS)&&id(w.id)&&id(w.deviceId)&&id(w.family)&&(w.poolId===null||id(w.poolId))&&
    lijst(w.roles,2)&&uniek(w.roles)&&w.roles.every(x=>["manager","worker"].includes(x))&&
    lijst(w.projectIds,PROJECTS.length)&&uniek(w.projectIds)&&w.projectIds.every(x=>PROJECTS.includes(x))&&(w.roles.length===0||w.projectIds.length>0)&&
    lijst(w.capabilities,SKILLS.length)&&w.capabilities.every(c=>capability(c,now))&&uniek(w.capabilities.map(c=>c.skill))&&
    bewijs(w.inventoryAt,w.inventoryProof,now)&&bewijs(w.heartbeatAt,w.heartbeatProof,now)&&ACTIVITY.includes(w.activity)&&
    (w.activeTaskId===null||id(w.activeTaskId))&&(w.activity==="running"?w.activeTaskId!==null:w.activeTaskId===null)&&
    (w.heartbeatAt!==null||w.activity==="unknown");
}
function pool(p,now){
  if(!exact(p,POOL_KEYS)||!id(p.id)||p.unit!=="dispatch-ticket"||!QUOTA.includes(p.status)||!bewijs(p.observedAt,p.proof,now)||
    !(p.remainingUnits===null||int(p.remainingUnits,0,1_000_000))||!(p.remainingPct===null||int(p.remainingPct,0,100))||
    !(p.resetAt===null||tijd(p.resetAt))||typeof p.hardFreeStop!=="boolean"||!(p.extraCostMaxEur===null||p.extraCostMaxEur===0))return false;
  return p.status==="unknown"?p.remainingUnits===null&&p.remainingPct===null&&p.extraCostMaxEur===null&&!p.hardFreeStop:p.observedAt!==null;
}
function claim(c,taskId,now){
  if(!exact(c,["ref","state","ownerId","sha","observedAt","proof"])||c.ref!=="refs/claims/"+taskId||
    !["unknown","free","held"].includes(c.state)||!bewijs(c.observedAt,c.proof,now))return false;
  return c.state==="unknown"?c.ownerId===null&&c.sha===null:c.observedAt!==null&&
    (c.state==="free"?c.ownerId===null&&c.sha===null:id(c.ownerId)&&sha(c.sha));
}
function task(t,now){
  return exact(t,TASK_KEYS)&&id(t.id)&&PROJECTS.includes(t.projectId)&&lijst(t.requiredSkills,SKILLS.length)&&
    t.requiredSkills.length>0&&uniek(t.requiredSkills)&&t.requiredSkills.every(x=>SKILLS.includes(x))&&
    (t.preferredDeviceId===null||id(t.preferredDeviceId))&&lijst(t.dependsOn,50)&&uniek(t.dependsOn)&&t.dependsOn.every(id)&&!t.dependsOn.includes(t.id)&&
    int(t.priority,1,100)&&int(t.units,1,1_000_000)&&hash(t.scopeHash)&&["queued","review","done","blocked"].includes(t.sourceState)&&claim(t.claim,t.id,now);
}
function acyclic(tasks){
  const done=new Set(),pending=new Set();
  function visit(t){if(done.has(t.id))return true;if(pending.has(t.id))return false;
    pending.add(t.id);for(const d of t.dependsOn){const p=by(tasks,d);if(!p||!visit(p))return false;}
    pending.delete(t.id);done.add(t.id);return true;}
  return tasks.every(visit);
}
function snapshot(s,now){
  if(!exact(s,SNAP_KEYS)||!tijd(s.observedAt)||s.observedAt>now||
    !lijst(s.devices,20)||!lijst(s.workers,200)||!lijst(s.pools,100)||!lijst(s.tasks,500)||!lijst(s.managerSeats,2)||s.managerSeats.length!==2)return null;
  const at=s.observedAt;
  if(!s.devices.every(d=>device(d,at))||!s.workers.every(w=>worker(w,at))||!s.pools.every(p=>pool(p,at))||!s.tasks.every(t=>task(t,at))||
    ![s.devices,s.workers,s.pools,s.tasks].every(a=>uniek(a.map(x=>x.id)))||
    !uniek(s.devices.filter(d=>d.routeId!==null).map(d=>d.routeId))||
    !s.workers.every(w=>by(s.devices,w.deviceId)&&(w.poolId===null||by(s.pools,w.poolId)))||
    !s.tasks.every(t=>t.preferredDeviceId===null||by(s.devices,t.preferredDeviceId))||!acyclic(s.tasks)||
    !s.managerSeats.every((m,i)=>exact(m,["seat","workerId"])&&m.seat===i+1&&(m.workerId===null||by(s.workers,m.workerId)?.roles.includes("manager")))||
    !uniek(s.managerSeats.filter(m=>m.workerId!==null).map(m=>m.workerId)))return null;
  return clone(s);
}
function assignment(a,r){
  if(!exact(a,ASSIGN_KEYS)||!id(a.taskId)||!hash(a.scopeHash)||!id(a.workerId)||!id(a.deviceId)||!id(a.poolId)||
    !id(a.routeId)||!hash(a.routeProof)||!sha(a.claimSha)||!hash(a.approvalHash)||!tijd(a.approvalExpiresAt)||!id(a.leaseId)||!tijd(a.reservedAt)||!tijd(a.leaseUntil)||
    a.approvalExpiresAt<=a.reservedAt||a.approvalExpiresAt-a.reservedAt>GRENS.approval||
    a.leaseUntil<=a.reservedAt||!tijd(a.lastAt)||a.lastAt<a.reservedAt||a.lastAt>r.lastAt||
    !PHASES.includes(a.phase)||!(a.sendAttemptAt===null||tijd(a.sendAttemptAt)&&a.sendAttemptAt>=a.reservedAt&&a.sendAttemptAt<=a.lastAt&&a.sendAttemptAt<a.leaseUntil)||
    !(a.sentAt===null||a.sendAttemptAt!==null&&tijd(a.sentAt)&&a.sentAt>=a.sendAttemptAt&&a.sentAt>=a.reservedAt&&a.sentAt<=a.lastAt&&a.sentAt<a.leaseUntil)||
    !(a.sendProof===null||hash(a.sendProof))||(a.sentAt===null)!==(a.sendProof===null)||
    !(a.startedAt===null||a.sentAt!==null&&tijd(a.startedAt)&&a.startedAt>=a.sentAt&&a.startedAt>=a.reservedAt&&a.startedAt<=a.lastAt&&a.startedAt<a.leaseUntil)||
    !(a.startProof===null||hash(a.startProof))||(a.startedAt===null)!==(a.startProof===null)||
    !(a.checkpointSha===null||sha(a.checkpointSha))||!(a.finishProof===null||hash(a.finishProof))||
    !(a.finishOutcome===null||["review-ready","not-started","stopped"].includes(a.finishOutcome))||!(a.priorFinishProof===null||hash(a.priorFinishProof))||!(a.resumeCheckpointSha===null||sha(a.resumeCheckpointSha))||
    !["wacht-op-startbewijs","verzoek-in-overdracht","verzoek-verstuurd","actief","uitkomst-onzeker","review-nodig","teruggegeven"].includes(a.reden))return false;
  const t=by(r.tasks,a.taskId),w=by(r.workers,a.workerId);
  if(!t||!w||t.scopeHash!==a.scopeHash)return false;
  // Historische route/device/pool blijven bij de reservatie; actieve koppeling mag niet verdwijnen.
  if(ACTIVE.has(a.phase)&&(w.deviceId!==a.deviceId||w.poolId!==a.poolId||!by(r.devices,a.deviceId)||!by(r.pools,a.poolId)))return false;
  if(a.phase==="reserved")return a.sendAttemptAt===null&&a.sentAt===null&&a.startedAt===null&&a.checkpointSha===null&&a.finishProof===null&&a.finishOutcome===null&&a.reden==="wacht-op-startbewijs"&&a.leaseUntil===Math.min(a.reservedAt+GRENS.lease,a.approvalExpiresAt);
  if(a.phase==="sending")return a.sendAttemptAt!==null&&a.sentAt===null&&a.startedAt===null&&a.checkpointSha===null&&a.finishProof===null&&a.finishOutcome===null&&a.reden==="verzoek-in-overdracht"&&a.lastAt<a.leaseUntil;
  if(a.phase==="sent")return a.sentAt!==null&&a.startedAt===null&&a.checkpointSha===null&&a.finishProof===null&&a.finishOutcome===null&&a.reden==="verzoek-verstuurd"&&a.lastAt<a.leaseUntil;
  if(a.phase==="running")return a.startedAt!==null&&a.finishProof===null&&a.finishOutcome===null&&a.reden==="actief"&&a.lastAt<a.leaseUntil&&a.leaseUntil-a.lastAt<=GRENS.lease;
  if(a.phase==="reconcile")return a.finishProof===null&&a.finishOutcome===null&&a.reden==="uitkomst-onzeker";
  if(a.phase==="review")return a.startedAt!==null&&a.checkpointSha!==null&&a.finishProof!==null&&a.finishOutcome==="review-ready"&&a.reden==="review-nodig";
  return a.finishProof!==null&&a.reden==="teruggegeven"&&((a.finishOutcome==="not-started"&&a.startedAt===null&&a.checkpointSha===null)||(a.finishOutcome==="stopped"&&a.checkpointSha!==null));
}
function schoon(r){
  if(!exact(r,REGISTER_KEYS)||r.soort!==SLEUTEL||r.schemaVersion!==1||r.mode!=="local-observed"||!id(r.coordinatorId)||
    !int(r.revision,0,1_000_000)||!tijd(r.lastAt)||!lijst(r.assignments,500))return null;
  const s=snapshot(Object.fromEntries(SNAP_KEYS.map(k=>[k,r[k]])),r.lastAt);
  if(!s||!r.assignments.every(a=>assignment(a,r))||!uniek(r.assignments.map(a=>a.leaseId))||
    !uniek(r.assignments.map(a=>a.approvalHash))||!uniek(r.assignments.map(a=>a.taskId+":"+a.claimSha))||!uniek(r.assignments.flatMap(a=>[a.sendProof,a.startProof,a.finishProof].filter(Boolean))))return null;
  if(!lijst(r.poolHolds,200)||!uniek(r.poolHolds.map(h=>h?.workerId))||!r.poolHolds.every(h=>{const w=by(r.workers,h?.workerId);return exact(h,["workerId","at"])&&w&&tijd(h.at)&&w.heartbeatAt!==null&&h.at<=w.heartbeatAt&&!(w.activity==="idle"&&w.heartbeatAt>h.at);})||!r.workers.every(w=>w.activity!=="running"||r.poolHolds.some(h=>h.workerId===w.id&&h.at===w.heartbeatAt)))return null;
  const active=actieve(r);
  if(!["taskId","workerId","poolId"].every(k=>uniek(active.map(a=>a[k]))))return null;
  // Per taak mag alleen een teruggegeven poging opgevolgd worden; nooit een tweede uitvoering na review.
  const seen=new Map();
  const minimumRevision=r.assignments.reduce((n,a)=>n+1+Number(a.sendAttemptAt!==null)+Number(a.sentAt!==null)+Number(a.startedAt!==null)+Number(["reconcile","returned","review"].includes(a.phase))+(a.phase==="returned"?1:0),0);
  if(r.revision<minimumRevision)return null;
  for(const a of r.assignments){const prev=seen.get(a.taskId);if(prev?(prev.phase!=="returned"||a.reservedAt<prev.lastAt||a.priorFinishProof!==prev.finishProof||a.resumeCheckpointSha!==prev.checkpointSha):(a.priorFinishProof!==null||a.resumeCheckpointSha!==null))return null;seen.set(a.taskId,a);}
  const v=clone(r);return begrens(v)?v:null;
}
export function maakWerkploegRegister(coordinatorId,observatie,now){
  const s=snapshot(observatie,now);
  return id(coordinatorId)&&tijd(now)&&s?schoon({soort:SLEUTEL,schemaVersion:1,mode:"local-observed",coordinatorId,revision:0,lastAt:now,...s,assignments:[],poolHolds:s.workers.filter(w=>w.activity==="running").map(w=>({workerId:w.id,at:w.heartbeatAt}))}):null;
}
export function leesWerkploegRegister(inhoud,coordinatorId,expectedRevision){
  if(typeof inhoud!=="string"||inhoud.length>GRENS.json||new TextEncoder().encode(inhoud).length>GRENS.json)return null;
  try{const r=schoon(JSON.parse(inhoud));return r&&r.coordinatorId===coordinatorId&&r.revision===expectedRevision?r:null;}catch{return null;}
}
function bevoegd(r,c,now){return r&&exact(c,["coordinatorId","expectedRevision","authorized"])&&c.authorized===true&&
  c.coordinatorId===r.coordinatorId&&c.expectedRevision===r.revision&&tijd(now)&&now>=r.lastAt;}
function volgendeState(r,now,wijziging){return schoon({...r,...wijziging,revision:r.revision+1,lastAt:now});}
function nietTerug(oud,nieuw,velden){return !oud||velden.every(k=>oud[k]===null||nieuw[k]!==null&&nieuw[k]>=oud[k]);}
const zelfde=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function gelijkBijTijd(oud,nieuw,at,velden){return oud[at]===null||oud[at]!==nieuw[at]||velden.every(k=>zelfde(oud[k],nieuw[k]));}
function zelfdeSkills(oud,nieuw){return oud.capabilities.every(c=>{const n=nieuw.capabilities.find(x=>x.skill===c.skill);return n&&n.verifiedAt>=c.verifiedAt&&(n.verifiedAt!==c.verifiedAt||zelfde(n,c));});}
/** Alleen volledige, door de host geverifieerde observaties; arbeidsleases worden nooit door inventaris vervangen. */
export function actualiseerWerkploeg(register,context,now,observatie){
  const r=schoon(register), s=snapshot(observatie,now);
  if(!bevoegd(r,context,now)||!s||s.observedAt<r.observedAt||
    !r.devices.every(d=>{const n=by(s.devices,d.id);return n&&d.kind===n.kind&&nietTerug(d,n,["inventoryAt","heartbeatAt","routeAt"])&&
      gelijkBijTijd(d,n,"heartbeatAt",["heartbeatProof"])&&gelijkBijTijd(d,n,"inventoryAt",["inventoryProof"])&&gelijkBijTijd(d,n,"routeAt",["routeKind","routeId","routeProof"]);})||
    !r.workers.every(w=>{const n=by(s.workers,w.id);return n&&w.deviceId===n.deviceId&&w.family===n.family&&w.poolId===n.poolId&&nietTerug(w,n,["inventoryAt","heartbeatAt"])&&
      gelijkBijTijd(w,n,"heartbeatAt",["heartbeatProof","activity","activeTaskId"])&&gelijkBijTijd(w,n,"inventoryAt",["inventoryProof"])&&zelfdeSkills(w,n);})||
    !r.pools.every(p=>{const n=by(s.pools,p.id);return n&&nietTerug(p,n,["observedAt"])&&gelijkBijTijd(p,n,"observedAt",POOL_KEYS);})||
    !r.tasks.every(t=>{const n=by(s.tasks,t.id);return n&&(t.sourceState!=="done"||n.sourceState==="done")&&nietTerug(t.claim,n.claim,["observedAt"])&&gelijkBijTijd(t.claim,n.claim,"observedAt",["state","ownerId","sha","proof"])&&
      (!actieve(r).some(a=>a.taskId===t.id)||["scopeHash","projectId","requiredSkills","units","dependsOn"].every(k=>zelfde(t[k],n[k])));}))return null;
  const poolHolds=s.workers.flatMap(w=>{const old=r.poolHolds.find(h=>h.workerId===w.id);
    if(w.activity==="running")return [{workerId:w.id,at:w.heartbeatAt}];
    if(old&&!(w.activity==="idle"&&w.heartbeatAt>old.at))return [old];
    return [];});
  return volgendeState(r,now,{...s,poolHolds});
}

const deviceStatus=(d,now)=>vers(d.heartbeatAt,now,GRENS.heartbeat)?"online":d.heartbeatAt!==null?"stale":d.inventoryAt!==null?"observed":"unknown";
const quotaStatus=(p,now)=>p&&vers(p.observedAt,now,GRENS.quota)?p.status:"unknown";
const live=(r,w,now)=>deviceStatus(by(r.devices,w.deviceId),now)==="online"&&vers(w.heartbeatAt,now,GRENS.heartbeat);
const claimLive=(t,now)=>t.claim.state!=="unknown"&&vers(t.claim.observedAt,now,GRENS.claim);
const skillset=(w,skills,now,min=1)=>skills.every(k=>w.capabilities.some(c=>c.skill===k&&c.status==="passed"&&c.evidenceCount>=min&&vers(c.verifiedAt,now,GRENS.skill)));
const held=(r,t,w,now)=>claimLive(t,now)&&t.claim.state==="held"&&t.claim.ownerId===w.id;
function observedBusy(r,w,now){const t=w.activeTaskId&&by(r.tasks,w.activeTaskId);return live(r,w,now)&&w.activity==="running"&&t&&t.sourceState==="queued"&&w.projectIds.includes(t.projectId)&&held(r,t,w,now);}
const holdPool=(r,poolId,except=null)=>r.poolHolds.some(h=>h.workerId!==except&&by(r.workers,h.workerId).poolId===poolId);
function poolBusy(r,poolId,now){return actieve(r).some(a=>a.poolId===poolId)||holdPool(r,poolId);}
function available(r,w,skills,units,now,{manager=false,projectId=null}={}){
  const p=by(r.pools,w.poolId), d=by(r.devices,w.deviceId);
  if(!w.roles.includes(manager?"manager":"worker")||(projectId!==null&&!w.projectIds.includes(projectId))||!live(r,w,now)||w.activity!=="idle"||actieve(r).some(a=>a.workerId===w.id)||
    !skillset(w,skills,now,manager?2:1)||!p||!d||d.inventoryAt===null||w.inventoryAt===null||d.routeKind==="none"||(["orchestrator-local","authorized-screen"].includes(d.routeKind)&&!vers(d.routeAt,now,GRENS.heartbeat))||quotaStatus(p,now)==="unknown"||p.extraCostMaxEur!==0||poolBusy(r,p.id,now))return false;
  if(manager){if(!["available","limited"].includes(p.status)||p.remainingPct!==null&&p.remainingPct<10)return false;}
  else if(p.status!=="available"||p.remainingPct!==null&&p.remainingPct<25)return false;
  return p.remainingUnits===null?p.hardFreeStop:p.remainingUnits>=units;
}
function rank(workers,skills,preferred){
  const score=w=>skills.reduce((sum,k)=>sum+(w.capabilities.find(c=>c.skill===k)?.score??0),0);
  const count=w=>skills.reduce((sum,k)=>sum+(w.capabilities.find(c=>c.skill===k)?.evidenceCount??0),0);
  return [...workers].sort((a,b)=>score(b)-score(a)||count(b)-count(a)||
    Number(b.deviceId===preferred)-Number(a.deviceId===preferred)||a.id.localeCompare(b.id));
}
function kandidaten(r,t,now){
  return rank(r.workers.filter(w=>available(r,w,t.requiredSkills,t.units,now,{projectId:t.projectId})&&
    (t.claim.state==="free"||t.claim.ownerId===w.id)),t.requiredSkills,t.preferredDeviceId);
}
function checkActief(r,a,now){
  const w=by(r.workers,a.workerId),t=by(r.tasks,a.taskId);
  if(a.phase==="reconcile")return "uitkomst-onzeker";
  if(now>=a.leaseUntil)return "lease-verlopen";
  if(!live(r,w,now))return "heartbeat-weg";
  const d=by(r.devices,a.deviceId);
  if(!w.roles.includes("worker"))return "rol-ingetrokken";
  if(!skillset(w,t.requiredSkills,now))return "skill-onbewezen";
  if(!w.projectIds.includes(t.projectId))return "project-ingetrokken";
  if(d.routeId!==a.routeId||d.routeProof!==a.routeProof||!["orchestrator-local","authorized-screen"].includes(d.routeKind)||!vers(d.routeAt,now,GRENS.heartbeat))return "route-onbewezen";
  if(!held(r,t,w,now)||t.claim.sha!==a.claimSha||t.sourceState!=="queued")return "claim-gewijzigd";
  if(a.phase==="reserved"&&w.activity!=="idle")return "worker-niet-vrij";
  if(["sending","sent"].includes(a.phase)&&(!["idle","running"].includes(w.activity)||(w.activity==="running"&&w.activeTaskId!==a.taskId)))return "worker-andere-taak";
  if(a.phase==="running"&&(!observedBusy(r,w,now)||w.activeTaskId!==a.taskId))return "heartbeat-taak-onzeker";
  const p=by(r.pools,a.poolId);
  if(quotaStatus(p,now)!=="available"||p.extraCostMaxEur!==0)return "quota-onbewezen";
  if(holdPool(r,a.poolId,w.id)||a.phase!=="running"&&((p.remainingPct!==null&&p.remainingPct<25)||(p.remainingUnits===null?!p.hardFreeStop:p.remainingUnits<t.units)))return "quota-onbewezen";
  return null;
}
function planTaak(r,t,now){
  const a=latest(r,t.id);
  if(a&&ACTIVE.has(a.phase)){
    const why=checkActief(r,a,now)??(a.phase==="sending"?"uitkomst-verzoek-onzeker":null);
    return voorstel(why?"reconcile":"wacht",t.id,a.workerId,why??(a.phase==="reserved"?"wacht-op-startbewijs":a.phase==="sent"?"verzoek-verstuurd":"actief"));
  }
  if(t.sourceState==="done")return voorstel("wacht",t.id,null,"bron-klaar");
  if(t.sourceState==="blocked")return voorstel("geblokkeerd",t.id,null,"bron-geblokkeerd");
  if(t.sourceState==="review"||a?.phase==="review"){
    const bouwer=a&&by(r.workers,a.workerId);
    const claimOwner=t.claim.ownerId&&by(r.workers,t.claim.ownerId);
    const familie=bouwer?.family??claimOwner?.family;
    let peers=familie?rank(r.workers.filter(w=>w.family!==familie&&available(r,w,["review"],t.units,now,{projectId:t.projectId})),["review"],t.preferredDeviceId):[];
    if(familie&&!peers.length)peers=rank(r.workers.filter(w=>w.family!==familie&&available(r,w,["review"],t.units,now,{manager:true,projectId:t.projectId})),["review"],t.preferredDeviceId);
    return voorstel(peers.length?"voorstel":"wacht",t.id,peers[0]?.id??null,peers.length?"peer-review-via-kringloop":"review-wacht-op-andere-familie");
  }
  if(!t.dependsOn.every(d=>by(r.tasks,d)?.sourceState==="done"))return voorstel("wacht",t.id,null,"afhankelijkheid");
  if(!claimLive(t,now))return voorstel("geblokkeerd",t.id,null,"bronclaim-onbekend");
  const bezig=r.workers.find(w=>w.activeTaskId===t.id&&observedBusy(r,w,now));
  if(bezig)return voorstel("wacht",t.id,bezig.id,"extern-werk-gezien");
  const kandidatenlijst=kandidaten(r,t,now);
  const w=kandidatenlijst[0];
  return voorstel(w?"voorstel":"wacht",t.id,w?.id??null,w?(by(r.devices,w.deviceId).routeKind==="manual-only"?"handmatige-start":t.preferredDeviceId&&w.deviceId!==t.preferredDeviceId?"ander-toestel-voorstel":"capability-voorstel"):"geen-geschikte-worker");
}
export function planWerkploeg(register,now){
  const r=schoon(register);
  if(!r||!tijd(now)||now<r.lastAt)return [fail("register-of-klok")];
  const taken=[...r.tasks].sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
  return taken.map(t=>planTaak(r,t,now));
}
export function planVolgende(register,now){
  const plannen=planWerkploeg(register,now);
  // Een onzekere taak blokkeert geen onafhankelijke taak; eigen reconciliatie blijft zichtbaar in elk plan.
  return plannen.find(x=>x.actie==="voorstel"&&x.reden==="peer-review-via-kringloop")??plannen.find(x=>x.actie==="voorstel")??plannen.find(x=>x.actie==="reconcile")??plannen.find(x=>x.actie==="geblokkeerd")??plannen.find(x=>x.reden!=="bron-klaar")??plannen[0]??voorstel("wacht",null,null,"geen-taken");
}

/** Authority = bestaande GitHub-claim. Deze reserveert alleen lokale dispatch, geen tweede bronclaim. */
export function reserveerDispatch(register,context,now,approval){
  const r=schoon(register);
  if(!bevoegd(r,context,now)||!exact(approval,["taskId","projectId","scopeHash","workerId","deviceId","routeId","routeProof","claimSha","approvalHash","leaseId","approvedAt","expiresAt","priorFinishProof","resumeCheckpointSha"])||
    !hash(approval.approvalHash)||!id(approval.leaseId)||!vers(approval.approvedAt,now,GRENS.approval)||!tijd(approval.expiresAt)||
    approval.expiresAt<=now||approval.expiresAt-approval.approvedAt>GRENS.approval||
    r.assignments.some(a=>a.leaseId===approval.leaseId||a.approvalHash===approval.approvalHash||(a.taskId===approval.taskId&&a.claimSha===approval.claimSha)))return null;
  const prior=latest(r,approval.taskId);
  if(prior?(prior.phase!=="returned"||approval.priorFinishProof!==prior.finishProof||approval.resumeCheckpointSha!==prior.checkpointSha):(approval.priorFinishProof!==null||approval.resumeCheckpointSha!==null))return null;
  const t=by(r.tasks,approval.taskId),w=by(r.workers,approval.workerId),d=w&&by(r.devices,w.deviceId),p=t&&planTaak(r,t,now);
  if(!t||!w||!d||p.actie!=="voorstel"||p.reden==="peer-review-via-kringloop"||t.sourceState!=="queued"||
    !kandidaten(r,t,now).some(k=>k.id===w.id)||!held(r,t,w,now)||t.claim.sha!==approval.claimSha||
    t.scopeHash!==approval.scopeHash||t.projectId!==approval.projectId||w.deviceId!==approval.deviceId||d.routeId!==approval.routeId||d.routeProof!==approval.routeProof||
    !["orchestrator-local","authorized-screen"].includes(d.routeKind)||!vers(d.routeAt,now,GRENS.heartbeat)||!tijd(now+GRENS.lease))return null;
  const a={taskId:t.id,scopeHash:t.scopeHash,workerId:w.id,deviceId:d.id,poolId:w.poolId,routeId:d.routeId,routeProof:d.routeProof,claimSha:t.claim.sha,approvalHash:approval.approvalHash,
    approvalExpiresAt:approval.expiresAt,leaseId:approval.leaseId,reservedAt:now,leaseUntil:Math.min(now+GRENS.lease,approval.expiresAt),sendAttemptAt:null,sentAt:null,sendProof:null,startedAt:null,lastAt:now,phase:"reserved",startProof:null,checkpointSha:null,finishProof:null,finishOutcome:null,priorFinishProof:approval.priorFinishProof,resumeCheckpointSha:approval.resumeCheckpointSha,reden:"wacht-op-startbewijs"};
  return volgendeState(r,now,{assignments:[...r.assignments,a]});
}
function actual(r,c,now,taskId,leaseId){
  if(!bevoegd(r,c,now))return null;const a=latest(r,taskId);return a&&ACTIVE.has(a.phase)&&a.leaseId===leaseId?a:null;
}
const vervang=(r,a,now,delta)=>volgendeState(r,now,{assignments:r.assignments.map(x=>x.leaseId===a.leaseId?{...x,...delta,lastAt:now}:x)});
function uniekeProof(r,p){return hash(p)&&!r.assignments.some(a=>a.sendProof===p||a.startProof===p||a.finishProof===p);}
/** Pure Porstok-envelope voor de exact goedgekeurde bestaande lokale route. Een host mag alleen
 * een uniek leaseId atomair aanbieden aan die ene geauthenticeerde worker/toestel; nooit refs/por/vraag
 * force-overschrijven of een globale por aan alle providers starten. Geen commandoregel of vrije prompt.
 * Een envelope maken is GEEN versturen. Retourneert ook een sending-register; host MOET dat eerst atomair duurzaam bewaren. Bij crash/unknown geen nieuw envelope: reconcile. Persist, autoriteitcontrole en uniek verzoek zijn hostplichten.
 */
export function maakPorstokVerzoek(register,context,now,taskId,leaseId){
  const r=schoon(register),a=actual(r,context,now,taskId,leaseId);
  if(!a||a.phase!=="reserved"||checkActief(r,a,now))return null;
  const t=by(r.tasks,a.taskId);
  const verzoek={schemaVersion:1,kind:"porstok-dispatch",requestId:a.leaseId,taskId:a.taskId,projectId:t.projectId,deviceId:a.deviceId,
    workerId:a.workerId,routeId:a.routeId,routeProof:a.routeProof,scopeHash:a.scopeHash,claimSha:a.claimSha,approvalHash:a.approvalHash,expiresAt:a.leaseUntil,priorFinishProof:a.priorFinishProof,resumeCheckpointSha:a.resumeCheckpointSha};
  const nieuw=vervang(r,a,now,{phase:"sending",sendAttemptAt:now,reden:"verzoek-in-overdracht"});
  return nieuw?{register:nieuw,verzoek}:null;
}
/** Positief bezorgbewijs van de ene specifieke aanvraag, NIET bewijs dat een agent gestart is. */
export function meldPorstokVerstuurd(register,context,now,taskId,leaseId,proof){
  const r=schoon(register),a=actual(r,context,now,taskId,leaseId);
  if(!a||a.phase!=="sending"||checkActief(r,a,now)||!uniekeProof(r,proof))return null;
  return vervang(r,a,now,{phase:"sent",sentAt:now,sendProof:proof,reden:"verzoek-verstuurd"});
}
export function bevestigStart(register,context,now,taskId,leaseId,proof){
  const r=schoon(register),a=actual(r,context,now,taskId,leaseId);
  if(!a||a.phase!=="sent"||checkActief(r,a,now)||!uniekeProof(r,proof))return null;
  const w=by(r.workers,a.workerId);
  if(!observedBusy(r,w,now)||w.activeTaskId!==taskId)return null;
  return vervang(r,a,now,{phase:"running",startedAt:now,startProof:proof,reden:"actief"});
}
export function verlengDispatch(register,context,now,taskId,leaseId,checkpointSha=null){
  const r=schoon(register),a=actual(r,context,now,taskId,leaseId);
  if(!a||a.phase!=="running"||checkActief(r,a,now)||!tijd(now+GRENS.lease)||!(checkpointSha===null||sha(checkpointSha)))return null;
  return vervang(r,a,now,{leaseUntil:now+GRENS.lease,checkpointSha:checkpointSha??a.checkpointSha});
}
export function markeerReconciliatie(register,context,now,taskId,leaseId){
  const r=schoon(register),a=actual(r,context,now,taskId,leaseId);
  if(!a)return null;if(a.phase==="reconcile")return r;
  return vervang(r,a,now,{phase:"reconcile",reden:"uitkomst-onzeker"});
}
/** Uitkomst door de host bewezen. Claim vrij via het bestaande ploegmechanisme, nooit hier verwijderen. */
export function bevestigTeruggave(register,context,now,taskId,leaseId,proof,outcome,checkpointSha=null){
  const r=schoon(register),a=actual(r,context,now,taskId,leaseId),t=r&&by(r.tasks,taskId);
  if(!a||a.phase!=="reconcile"||!t||!claimLive(t,now)||t.claim.state!=="free"||!uniekeProof(r,proof)||
    !(checkpointSha===null||sha(checkpointSha))||!["not-started","stopped"].includes(outcome)||
    (outcome==="not-started"&&(a.startedAt!==null||checkpointSha!==null||a.checkpointSha!==null))||
    (outcome==="stopped"&&checkpointSha===null&&a.checkpointSha===null))return null;
  return vervang(r,a,now,{phase:"returned",finishProof:proof,finishOutcome:outcome,checkpointSha:checkpointSha??a.checkpointSha,reden:"teruggegeven"});
}
/** Bewijs van afgeronde bouw/checkpoint betekent review, NOOIT automatisch GOED/main. */
export function meldReview(register,context,now,taskId,leaseId,checkpointSha,proof){
  const r=schoon(register),a=actual(r,context,now,taskId,leaseId),t=r&&by(r.tasks,taskId);
  if(!a||!["running","reconcile"].includes(a.phase)||a.startedAt===null||!sha(checkpointSha)||!uniekeProof(r,proof)||
    !t||!held(r,t,by(r.workers,a.workerId),now)||t.claim.sha!==a.claimSha||(a.phase==="running"&&now>=a.leaseUntil))return null;
  return vervang(r,a,now,{phase:"review",checkpointSha,finishProof:proof,finishOutcome:"review-ready",reden:"review-nodig"});
}

const MANAGER_SKILLS=["manage","plan","review","dispatch"];
/** Read-only compatibility boundary for a separate, owner-policy roster planner.
 * Host still authenticates the underlying register; these are eligibility observations, not authority.
 * Do not turn a quota reset timestamp into proof of new capacity. No assignment or dispatch.
 */
export function leesManagerGeschiktheid(register,now){
  const r=schoon(register);if(!r||!tijd(now)||now<r.lastAt)return null;
  return {revision:r.revision,asOf:now,managerSeats:clone(r.managerSeats),workers:r.workers.filter(w=>w.roles.includes("manager")).map(w=>{
    const d=by(r.devices,w.deviceId),p=by(r.pools,w.poolId);
    const quotaVers=p&&vers(p.observedAt,now,GRENS.quota)&&!(p.resetAt!==null&&p.resetAt>p.observedAt&&p.resetAt<=now);
    const routeVers=d.routeKind!=="none"&&vers(d.routeAt,now,GRENS.heartbeat);
    const eligible=Boolean(quotaVers&&routeVers&&available(r,w,MANAGER_SKILLS,1,now,{manager:true}));
    return {workerId:w.id,family:w.family,poolId:w.poolId,eligible,
      status:eligible?"available":!live(r,w,now)||!quotaVers||!routeVers||p.status==="unknown"?"unknown":"blocked",
      workerObservedAt:w.heartbeatAt,quotaObservedAt:quotaVers?p.observedAt:null,
      quotaStatus:quotaVers?p.status:"unknown",quotaResetAt:quotaVers?p.resetAt:null};
  })};
}
/** Gelijke managementvaardigheden, alleen expliciet geautoriseerde rol. Geen automatische benoeming/mergerechten. */
export function planManagerPloeg(register,now){
  const r=schoon(register);if(!r||!tijd(now)||now<r.lastAt)return null;
  const eligible=w=>available(r,w,MANAGER_SKILLS,1,now,{manager:true});
  const assigned=r.managerSeats.map(m=>m.workerId).filter(Boolean);
  const suggest=new Set();
  return r.managerSeats.map(m=>{
    const w=by(r.workers,m.workerId), other=by(r.workers,r.managerSeats.find(x=>x.seat!==m.seat).workerId);
    if(w&&eligible(w))return {seat:m.seat,workerId:w.id,status:"available",reden:other&&(other.family===w.family||other.poolId===w.poolId)?"gedeelde-familie-of-pool":"manager-geverifieerd",fallbackWorkerId:null};
    const kandidaten=rank(r.workers.filter(x=>eligible(x)&&!assigned.includes(x.id)&&!suggest.has(x.id)),MANAGER_SKILLS,null);
    const alternatief=kandidaten.find(x=>!other||x.family!==other.family&&x.poolId!==other.poolId)??kandidaten[0];
    if(alternatief)suggest.add(alternatief.id);
    return {seat:m.seat,workerId:w?.id??null,status:w?"blocked":"vacant",reden:alternatief?"invaller-voorstel":"geen-geverifieerde-manager",fallbackWorkerId:alternatief?.id??null};
  });
}
function werkerBeeld(r,w,now){
  const p=by(r.pools,w.poolId),q=quotaStatus(p,now),d=by(r.devices,w.deviceId),a=actieve(r).find(a=>a.workerId===w.id);
  let status="unknown",reden="heartbeat-ontbreekt",activeTaskId=null;
  if(!live(r,w,now)){if(w.heartbeatAt!==null||d.heartbeatAt!==null){status="stale";reden="heartbeat-verouderd";}}
  else if(a){
    const why=checkActief(r,a,now);
    if(why){status="blocked";reden=why;}
    else if(a.phase==="running"){status="busy";reden="actief";activeTaskId=a.taskId;}
    else {status="blocked";reden=a.phase==="sent"?"verzoek-verstuurd":a.phase==="sending"?"verzoek-in-overdracht":"wacht-op-startbewijs";}
  }else if(observedBusy(r,w,now)){status="busy";reden="extern-werk-gezien";activeTaskId=w.activeTaskId;}
  else if(w.activity==="running"||r.poolHolds.some(h=>h.workerId===w.id)){status="blocked";reden="bronclaim-onbewezen";}
  else if(q==="limited"||q==="exhausted"||w.activity==="limited"){status="limited";reden="limiet";}
  else if(w.activity==="blocked"){status="blocked";reden="worker-geblokkeerd";}
  else if(w.activity==="idle"){status="idle";reden=q==="available"?"heartbeat-en-vrij":"quota-onbewezen";}
  return {id:w.id,deviceId:w.deviceId,family:w.family,roles:[...w.roles],projectIds:[...w.projectIds],
    capabilities:w.capabilities.filter(c=>c.status==="passed").map(({skill,evidenceCount,score,verifiedAt})=>({skill,evidenceCount,score,verifiedAt})),
    heartbeatAt:w.heartbeatAt,quotaStatus:q,quotaResetAt:q==="unknown"?null:p.resetAt,status,activeTaskId,reden};
}
function taakBeeld(r,t,now){
  const a=latest(r,t.id), p=planTaak(r,t,now);
  let state=t.sourceState,workerId=null,deviceId=null;
  if(a&&ACTIVE.has(a.phase)){state=p.actie==="reconcile"?"reconcile":a.phase==="sending"?"reserved":a.phase;workerId=a.workerId;deviceId=a.deviceId;}
  else if(t.sourceState==="queued"&&p.reden==="extern-werk-gezien"){state="running";workerId=p.workerId;deviceId=by(r.workers,workerId).deviceId;}
  else if(t.sourceState!=="done"&&a?.phase==="review"){state="review";workerId=a.workerId;deviceId=a.deviceId;}
  if(state==="queued"&&p.actie==="geblokkeerd")state="blocked";
  return {id:t.id,projectId:t.projectId,requiredSkills:[...t.requiredSkills],state,workerId,deviceId,checkpointSha:a?.checkpointSha??null,reden:p.reden};
}
/** Alleen veilige display-projectie; geen ruwe CLI-uitvoer, devicepad, claim- of approval-token. */
export function maakWerkploegBeeld(register,now){
  const r=schoon(register);if(!r||!tijd(now)||now<r.lastAt)return null;
  return {schemaVersion:1,mode:"local-observed",asOf:now,revision:r.revision,
    devices:r.devices.map(d=>({id:d.id,kind:d.kind,inventoryAt:d.inventoryAt,heartbeatAt:d.heartbeatAt,status:deviceStatus(d,now),workerIds:r.workers.filter(w=>w.deviceId===d.id).map(w=>w.id)})),
    managers:planManagerPloeg(r,now).map(({seat,workerId,status,reden,fallbackWorkerId})=>({seat,workerId,status,reden,fallbackWorkerId})),
    workers:r.workers.map(w=>werkerBeeld(r,w,now)),tasks:r.tasks.map(t=>taakBeeld(r,t,now)),next:planVolgende(r,now)};
}
