// #679 P1: zuivere, begrensde handmatige Porstok-ronde. Geen I/O, daemonstart,
// bronclaim of provideroproep. Host moet identiteit/bewijzen verifiëren en ronde +
// kernregister atomair CAS bewaren (ook na crash); lees nooit een envelope als ACK.
import {GRENS,leesWerkploegRegister,planWerkploeg,reserveerDispatch,markeerReconciliatie} from "./kern.mjs";
export const RONDE_GRENS=Object.freeze({keuzes:20,probe:30_000,ack:60_000,duur:GRENS.approval});
const id=x=>typeof x==="string"&&x.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const tijd=x=>Number.isSafeInteger(x)&&x>=Date.UTC(2000,0,1)&&x<=Date.UTC(9999,11,31);
const record=x=>x!==null&&typeof x==="object"&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact=(x,k)=>record(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const clone=x=>JSON.parse(JSON.stringify(x));
const by=(list,id)=>list.find(x=>x.id===id);
const latest=(r,t)=>r.assignments.findLast(a=>a.taskId===t);
const fresh=(t,now,window)=>tijd(t)&&t<=now&&now-t<=window;
const tuple=["workerId","taskId","projectId","scopeHash","routeId","routeKind"];
const routes=["orchestrator-local","authorized-screen"];
const outcomes=["overgeslagen","reeds-actief","gestart","gestart-afgesloten"];
const phases=["ready","probe","wait","done","cancelled","reconcile"];
const fields=["schemaVersion","roundId","coordinatorId","deviceId","approvalHash","createdAt","expiresAt","lastAt","revision","registerRevision","choices","results","phase","pending"];
function keuze(k){return exact(k,tuple)&&id(k.workerId)&&id(k.taskId)&&id(k.projectId)&&hash(k.scopeHash)&&id(k.routeId)&&routes.includes(k.routeKind);}
function match(k,t,w,d){return t&&w&&d&&t.id===k.taskId&&t.scopeHash===k.scopeHash&&t.projectId===k.projectId&&w.id===k.workerId&&w.deviceId===d.id&&d.routeId===k.routeId&&d.routeKind===k.routeKind;}
function clean(x){
  if(!exact(x,fields)||x.schemaVersion!==1||!id(x.roundId)||!id(x.coordinatorId)||!id(x.deviceId)||!hash(x.approvalHash)||
    !tijd(x.createdAt)||!tijd(x.expiresAt)||x.expiresAt<=x.createdAt||x.expiresAt-x.createdAt>RONDE_GRENS.duur||
    !tijd(x.lastAt)||x.lastAt<x.createdAt||!Number.isSafeInteger(x.revision)||x.revision<0||
    !Number.isSafeInteger(x.registerRevision)||x.registerRevision<0||
    !Array.isArray(x.choices)||!x.choices.length||x.choices.length>RONDE_GRENS.keuzes||!x.choices.every(keuze)||
    new Set(x.choices.map(k=>k.workerId)).size!==x.choices.length||
    !Array.isArray(x.results)||x.results.length>x.choices.length||!phases.includes(x.phase)||
    !x.results.every((r,i)=>exact(r,["workerId","taskId","status","at"])&&r.workerId===x.choices[i].workerId&&r.taskId===x.choices[i].taskId&&outcomes.includes(r.status)&&tijd(r.at)&&r.at>=x.createdAt&&r.at<=x.lastAt&&(i===0||r.at>=x.results[i-1].at))||
    x.revision<x.results.length|| (x.phase==="done")!==(x.results.length===x.choices.length))return null;
  if(["probe","wait","reconcile"].includes(x.phase)){
    if(x.results.length===x.choices.length||!exact(x.pending,["probeAt","leaseId"])||!tijd(x.pending.probeAt)||x.pending.probeAt<x.createdAt||x.pending.probeAt>x.lastAt||
      (x.phase==="probe"?x.pending.leaseId!==null:!id(x.pending.leaseId)))return null;
  }else if(x.pending!==null)return null;
  return clone(x);
}
function kern(register){try{return leesWerkploegRegister(JSON.stringify(register),register?.coordinatorId,register?.revision);}catch{return null;}}
const bindingFields=["roundId","coordinatorId","deviceId","approvalHash","createdAt","expiresAt","choices"];
const binding=q=>Object.fromEntries(bindingFields.map(k=>[k,q[k]]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/** Host bewaart deze binding bij oorspronkelijke, geverifieerde toestemming buiten de mutabele ronde.
 * Nooit uit een later rondebestand opnieuw afleiden; per-ronde CAS/highwater blijft hostplicht. */
export function leesOorspronkelijkeRondeBinding(ronde){
  const q=clean(ronde);return q&&q.revision===0&&q.phase==="ready"&&q.results.length===0?binding(q):null;
}
function bevoegd(ronde,register,context,now){
  const q=clean(ronde),r=kern(register);
  if(!q||!r||!exact(context,["coordinatorId","expectedRevision","expectedRegisterRevision","authorized","approvedBinding"])||context.authorized!==true||
    context.coordinatorId!==q.coordinatorId||q.coordinatorId!==r.coordinatorId||
    !exact(context.approvedBinding,bindingFields)||!bindingFields.every(k=>same(context.approvedBinding[k],q[k]))||
    context.expectedRevision!==q.revision||context.expectedRegisterRevision!==r.revision||r.revision<q.registerRevision||
    !tijd(now)||now<q.lastAt||now<r.lastAt)return null;
  return {q,r,c:{coordinatorId:r.coordinatorId,expectedRevision:r.revision,authorized:true}};
}
const state=(q,r,now,delta)=>clean({...q,...delta,lastAt:now,revision:q.revision+1,registerRevision:r.revision});
const result=(q,r,actie,reden)=>q&&({ronde:q,register:r,actie,reden});
function finish(q,r,now,status){
  const k=q.choices[q.results.length],results=[...q.results,{workerId:k.workerId,taskId:k.taskId,status,at:now}];
  return state(q,r,now,{results,pending:null,phase:results.length===q.choices.length?"done":"ready"});
}
const skip=(q,r,now,reden)=>result(finish(q,r,now,"overgeslagen"),r,"overgeslagen",reden);
function details(q,r,now){
  const k=q.choices[q.results.length],t=by(r.tasks,k.taskId),w=by(r.workers,k.workerId),d=by(r.devices,q.deviceId);
  return {k,t,w,d,p:w&&by(r.pools,w.poolId),plan:planWerkploeg(r,now).find(x=>x.taskId===k.taskId)};
}
/** Gesorteerde eindige, exact door eigenaar geselecteerde lijst; geen automatische selectie buiten lijst.
 * approvalHash is het door de host geverifieerde rondebewijs, NIET een vervanging van per-taakgoedkeuring.
 */
export function maakPorstokRonde(register,now,approval){
  const r=kern(register);
  if(!r||!tijd(now)||now<r.lastAt||!exact(approval,["roundId","deviceId","approvalHash","approvedAt","expiresAt","choices","authorized"])||approval.authorized!==true||
    !id(approval.roundId)||!id(approval.deviceId)||!hash(approval.approvalHash)||!fresh(approval.approvedAt,now,RONDE_GRENS.duur)||!tijd(approval.expiresAt)||
    approval.expiresAt<=now||approval.expiresAt-approval.approvedAt>RONDE_GRENS.duur||
    !Array.isArray(approval.choices)||!approval.choices.length||approval.choices.length>RONDE_GRENS.keuzes||!approval.choices.every(keuze))return null;
  const d=by(r.devices,approval.deviceId);
  if(!d||!approval.choices.every(k=>match(k,by(r.tasks,k.taskId),by(r.workers,k.workerId),d)))return null;
  const choices=[...approval.choices].sort((a,b)=>by(r.tasks,b.taskId).priority-by(r.tasks,a.taskId).priority||a.taskId.localeCompare(b.taskId));
  return clean({schemaVersion:1,roundId:approval.roundId,coordinatorId:r.coordinatorId,deviceId:d.id,approvalHash:approval.approvalHash,createdAt:now,expiresAt:approval.expiresAt,lastAt:now,revision:0,registerRevision:r.revision,choices,results:[],phase:"ready",pending:null});
}
function hold(q,r,c,now,reden){
  const k=q.choices[q.results.length],a=latest(r,k.taskId);
  if(!a||a.leaseId!==q.pending.leaseId||a.workerId!==k.workerId||a.deviceId!==q.deviceId||a.routeId!==k.routeId||a.scopeHash!==k.scopeHash)return null;
  const next=markeerReconciliatie(r,c,now,k.taskId,a.leaseId);
  return next&&result(state(q,next,now,{phase:"reconcile"}),next,"reconcile",reden);
}
/** Eén stap per CAS. 'probe' is uitsluitend een gerichte read-only observatie, geen start. */
export function volgendePorstokStap(ronde,register,context,now){
  const b=bevoegd(ronde,register,context,now);if(!b)return null;
  const {q,r,c}=b;
  if(["done","cancelled","reconcile"].includes(q.phase))return result(q,r,"stop",q.phase);
  const {k,t,w,d,plan}=details(q,r,now);
  if(q.phase==="wait"){
    const a=latest(r,k.taskId);
    if(!a||a.leaseId!==q.pending.leaseId||a.workerId!==k.workerId||a.deviceId!==q.deviceId||a.routeId!==k.routeId||a.scopeHash!==k.scopeHash)return null;
    if(a.phase==="running"&&match(k,t,w,d)&&plan?.actie==="wacht"&&plan.reden==="actief")return result(finish(q,r,now,"gestart"),r,"bevestigd","heartbeat-bewezen");
    if(a.phase==="review"||a.phase==="returned")return a.startedAt!==null
      ?result(finish(q,r,now,"gestart-afgesloten"),r,"bevestigd","bewezen-start-afgesloten")
      :skip(q,r,now,"afgesloten-zonder-start");
    if(!match(k,t,w,d)||a.phase==="reconcile"||plan?.actie==="reconcile"||now>=q.expiresAt||now>=a.reservedAt+RONDE_GRENS.ack)return hold(q,r,c,now,"start-onzeker");
    return result(q,r,"wacht","geen-startbewijs");
  }
  if(now>=q.expiresAt)return result(state(q,r,now,{phase:"cancelled",pending:null}),r,"stop","ronde-verlopen");
  if(q.phase==="probe"){
    if(now>=q.pending.probeAt+RONDE_GRENS.probe)return skip(q,r,now,"probe-timeout");
    return result(q,r,"wacht","probe-loopt");
  }
  if(!match(k,t,w,d)||!["orchestrator-local","authorized-screen"].includes(d.routeKind))return skip(q,r,now,"route-of-scope-onbekend");
  if(plan?.actie==="wacht"&&["actief","extern-werk-gezien"].includes(plan.reden)&&plan.workerId===w.id)
    return result(finish(q,r,now,"reeds-actief"),r,"hergebruik","heartbeat-bewezen");
  if(q.results.some(x=>x.taskId===k.taskId&&x.status!=="overgeslagen")||t.sourceState!=="queued"||plan?.actie==="reconcile"||
    (latest(r,t.id)&&latest(r,t.id).phase!=="returned"))return skip(q,r,now,"taak-niet-vrij");
  if(w.activity==="running"||r.poolHolds.some(h=>h.workerId===w.id))return skip(q,r,now,"worker-onzeker-of-bezig");
  const next=state(q,r,now,{phase:"probe",pending:{probeAt:now,leaseId:null}});
  return next&&{...result(next,r,"probe","lees-een-worker"),probe:{schemaVersion:1,roundId:q.roundId,deviceId:q.deviceId,workerId:w.id,taskId:t.id,routeId:d.routeId,routeKind:d.routeKind,observedAfter:now,expiresAt:Math.min(q.expiresAt,now+RONDE_GRENS.probe)}};
}
/** Alleen verse, geverifieerde bronstatus én de bestaande per-taakgoedkeuring kunnen reserveren.
 * Geen dispatch-envelope hier: na duurzame CAS gebruikt host uitsluitend maakPorstokVerzoek uit kern.mjs.
 * Zonder bewijs/claim/toestemming/€0 wordt kandidaat overgeslagen, nooit impliciet opgestart.
 */
const receiptFields=["roundId","deviceId","workerId","taskId","routeId","routeKind","probeAt","observedAt","routeProof","workerHeartbeatProof","deviceHeartbeatProof","quotaProof","claimProof"];
/** De geauthenticeerde host levert dit bewijs separaat, door de werkelijke gerichte probe; het
 * register alleen is geen ontvangstbevestiging. Hier binden we de geverifieerde velden exact. */
export function verwerkPorstokProbe(ronde,register,context,now,approval,receipt){
  const b=bevoegd(ronde,register,context,now);if(!b||b.q.phase!=="probe")return null;
  const {q,r,c}=b,{k,t,w,d,p,plan}=details(q,r,now),at=q.pending.probeAt;
  if(now>=q.expiresAt||now>=at+RONDE_GRENS.probe)return volgendePorstokStap(q,r,context,now);
  if(!match(k,t,w,d)||!p||!exact(receipt,receiptFields)||receipt.roundId!==q.roundId||receipt.deviceId!==q.deviceId||
    receipt.workerId!==k.workerId||receipt.taskId!==k.taskId||receipt.routeId!==k.routeId||receipt.routeKind!==k.routeKind||
    receipt.probeAt!==at||receipt.observedAt!==r.observedAt||receipt.routeProof!==d.routeProof||receipt.workerHeartbeatProof!==w.heartbeatProof||
    receipt.deviceHeartbeatProof!==d.heartbeatProof||receipt.quotaProof!==p.proof||receipt.claimProof!==t.claim.proof||
    ![receipt.routeProof,receipt.workerHeartbeatProof,receipt.deviceHeartbeatProof,receipt.quotaProof,receipt.claimProof].every(hash)||r.observedAt<=at||w.heartbeatAt<=at||d.heartbeatAt<=at||d.routeAt<=at||p.observedAt<=at||
    t.claim.observedAt<=at||!fresh(p.observedAt,now,GRENS.quota)||p.status!=="available"||p.extraCostMaxEur!==0)
    return skip(q,r,now,"geen-vers-gratis-bewijs");
  if(plan?.actie==="wacht"&&["actief","extern-werk-gezien"].includes(plan.reden)&&plan.workerId===w.id)
    return result(finish(q,r,now,"reeds-actief"),r,"hergebruik","heartbeat-bewezen");
  if(!record(approval)||approval.workerId!==k.workerId||approval.taskId!==k.taskId||approval.projectId!==k.projectId||
    approval.scopeHash!==k.scopeHash||approval.deviceId!==q.deviceId||approval.routeId!==k.routeId||approval.approvedAt<at||approval.expiresAt>q.expiresAt||
    approval.approvalHash===q.approvalHash||t.claim.state!=="held"||t.claim.ownerId!==k.workerId)
    return skip(q,r,now,"claim-of-goedkeuring-ontbreekt");
  const next=reserveerDispatch(r,c,now,approval);
  if(!next)return skip(q,r,now,"kern-weigert-reservatie");
  return result(state(q,next,now,{phase:"wait",pending:{probeAt:at,leaseId:approval.leaseId}}),next,"gereserveerd","bewaar-eerst");
}
/** Stop de ronde, niet een reeds werkende AI; onduidelijke starts blijven door de kern geblokkeerd. */
export function annuleerPorstokRonde(ronde,register,context,now){
  const b=bevoegd(ronde,register,context,now);if(!b)return null;
  const {q,r,c}=b;
  if(["done","cancelled","reconcile"].includes(q.phase))return result(q,r,"stop",q.phase);
  if(q.phase==="wait"){
    const {k,t,w,d,plan}=details(q,r,now),a=latest(r,k.taskId);
    if(!a||a.leaseId!==q.pending.leaseId||a.workerId!==k.workerId||a.deviceId!==q.deviceId)return null;
    if(!["review","returned"].includes(a.phase)&&!(a.phase==="running"&&match(k,t,w,d)&&plan?.actie==="wacht"&&plan.reden==="actief"))
      return hold(q,r,c,now,"annulering-start-onzeker");
  }
  return result(state(q,r,now,{phase:"cancelled",pending:null}),r,"stop","geannuleerd");
}
