// Pure creatieve lifecycle bovenop D1 (identiteit/ratings), D3 (route/werkregister) en D4 (maandreview).
// Geen provider, dispatch, opslag, publicatie of automatische bouwgoedkeuring.
import {voorkeurVoor,leesKandidaat,leesReferentie,controleerReferentieBytes} from "./kern.mjs";
export const DOEL=20, EXPLORATIE_MIN=0.30;
export const TRAITS=Object.freeze(["overzicht","tijdlijn","kaart","bord","lijst","verhaal","canvas","zoekgestuurd","gesprek","snelactie","vergelijking","scenario","samenwerking","visuele-analyse","navigatie","toegankelijk","beweging","verrassing"]);
const PROJECTS=["softwarefabriek","hey-lola","the-council","launcher","jobhunter","studybuddy","sneakpeak","webshop-projectplanner","tradebot"];
const MAX=3000;
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==="string"&&x.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const at=x=>Number.isSafeInteger(x)&&x>=Date.UTC(2000,0,1)&&x<=Date.UTC(9999,11,31);
const app=x=>PROJECTS.includes(x);
const unique=x=>new Set(x).size===x.length;
const copy=x=>JSON.parse(JSON.stringify(x));
const key=x=>[x.appId,x.candidateId,x.version].join(":");
const refShape=x=>exact(x,["appId","candidateId","version","assetSha256","traits","provenanceHash","assetProofHash"])&&app(x.appId)&&id(x.candidateId)&&Number.isInteger(x.version)&&x.version>0&&x.version<=10000&&hash(x.assetSha256)&&hash(x.provenanceHash)&&hash(x.assetProofHash)&&Array.isArray(x.traits)&&x.traits.length>0&&x.traits.length<=TRAITS.length&&unique(x.traits)&&x.traits.every(v=>TRAITS.includes(v));
const result=(s,status,extra={})=>({state:s,status,...extra});
const safeReason=x=>["afstandelijk","onduidelijk","te-druk","niet-passend","onpraktisch","niet-toegankelijk","te-weinig-vernieuwing","anders","geen"].includes(x);
const DECISIONS=["candidate","rejected","approved-reference","archived"];
const EVENT_KEYS=["at","kind","data"];
function d3Receipt(x,kind,job){return exact(x,["taskId","packageHash","leaseId","fence","journalRevision","receiptId","proofHash","outputHash","outcome","executionVerified","billingVerified","unitsVerified","costEur","executed","consumed","billed"])&&x.taskId===job.taskId&&x.packageHash===job.packageHash&&x.leaseId===job.routeProof.leaseId&&x.fence===job.routeProof.fence&&Number.isSafeInteger(x.journalRevision)&&x.journalRevision>job.routeProof.journalRevision&&id(x.receiptId)&&hash(x.proofHash)&&x.outcome===kind&&x.executionVerified===true&&x.billingVerified===true&&x.unitsVerified===true&&x.costEur===0&&(kind==="success"?hash(x.outputHash)&&x.executed===true&&x.consumed===null&&x.billed===null:x.outputHash===null&&x.executed===false&&x.consumed===false&&x.billed===false);}
function replay(events,startAt){
 const items=[],jobs=[],proofs=new Set(),receipts=new Set(),journalRevisions=new Set();let last=startAt,seq=0,journalHighwater=0,fenceHighwater=0;
 const takeRevision=(rev,fresh=false)=>{if(journalRevisions.has(rev)||fresh&&rev<=journalHighwater)return false;journalRevisions.add(rev);journalHighwater=Math.max(journalHighwater,rev);return true;};
 for(const e of events){seq++;
   if(!exact(e,EVENT_KEYS)||!at(e.at)||e.at<last)return null;last=e.at;const x=e.data;
   if(e.kind==="seed"||e.kind==="admit"){
     if(!exact(x,["ref","catalogProof","taskId","receipt","reviewProofHash"])||!refShape(x.ref)||items.some(y=>key(y)===key(x.ref)||y.appId===x.ref.appId&&y.assetSha256===x.ref.assetSha256)||proofs.has(x.ref.assetProofHash))return null;
     if(e.kind==="seed"){if(jobs.some(j=>j.appId===x.ref.appId&&["queued","reserved"].includes(j.status))||!hash(x.catalogProof)||x.taskId!==null||x.receipt!==null||x.reviewProofHash!==null)return null;}
     else {const j=jobs.find(y=>y.taskId===x.taskId);if(!j||j.status!=="reserved"||x.catalogProof!==null||!hash(x.reviewProofHash)||proofs.has(x.reviewProofHash)||x.reviewProofHash===x.ref.assetProofHash||x.reviewProofHash===x.receipt?.proofHash||j.appId!==x.ref.appId||!d3Receipt(x.receipt,"success",j)||x.receipt.outputHash!==x.ref.assetSha256||x.receipt.proofHash===x.ref.assetProofHash||receipts.has(x.receipt.receiptId)||proofs.has(x.receipt.proofHash)||!takeRevision(x.receipt.journalRevision))return null;j.status="admitted";receipts.add(x.receipt.receiptId);proofs.add(x.receipt.proofHash);proofs.add(x.reviewProofHash);}
     proofs.add(x.ref.assetProofHash);items.push({...copy(x.ref),status:"candidate",registeredAt:e.at,decisionAt:null,reason:null,preferenceOutcome:null});
   }else if(e.kind==="decide"){
     if(!exact(x,["appId","candidateId","version","assetSha256","decision","reason","ownerProofHash"])||!DECISIONS.includes(x.decision)||x.decision==="candidate"||!safeReason(x.reason)||!hash(x.ownerProofHash)||proofs.has(x.ownerProofHash))return null;
     const item=items.find(y=>key(y)===key(x));if(!item||item.assetSha256!==x.assetSha256||item.status===x.decision||item.status==="archived"||item.status==="rejected"||item.status==="approved-reference"&&x.decision!=="archived"||x.decision==="rejected"&&x.reason==="geen")return null;
     if(x.decision==="rejected"||x.decision==="approved-reference")item.preferenceOutcome=x.decision;item.status=x.decision;item.decisionAt=e.at;item.reason=x.reason;proofs.add(x.ownerProofHash);
   }else if(e.kind==="queue"){
     if(!exact(x,["appId","taskId","mode","traitHints","packageHash"])||!app(x.appId)||x.taskId!=="design-"+x.appId+"-"+seq||jobs.some(y=>y.taskId===x.taskId)||!["explore","learn"].includes(x.mode)||!Array.isArray(x.traitHints)||x.traitHints.length>3||!unique(x.traitHints)||!x.traitHints.every(y=>TRAITS.includes(y))||x.mode==="explore"&&x.traitHints.length!==0||!hash(x.packageHash)||jobs.some(y=>y.packageHash===x.packageHash))return null;
     const same=jobs.filter(y=>y.appId===x.appId&&["queued","reserved","admitted"].includes(y.status));
     if(items.filter(y=>y.appId===x.appId&&y.status==="candidate").length+same.filter(y=>["queued","reserved"].includes(y.status)).length>=DOEL)return null;
     if(x.mode!=="explore"&&(same.filter(y=>y.mode==="explore").length<Math.ceil((same.length+1)*EXPLORATIE_MIN)))return null;
     jobs.push({...copy(x),status:"queued",at:e.at,routeProof:null});
   }else if(e.kind==="reserve"){
     if(!exact(x,["taskId","packageHash","journalRevision","leaseId","fence","routeProofHash","zeroCost","atomicRecheck","authorizedRoute"])||!Number.isSafeInteger(x.journalRevision)||x.journalRevision<1||!id(x.leaseId)||!Number.isSafeInteger(x.fence)||x.fence<1||!hash(x.routeProofHash)||proofs.has(x.routeProofHash)||x.zeroCost!==true||x.atomicRecheck!==true||x.authorizedRoute!==true)return null;
     const j=jobs.find(y=>y.taskId===x.taskId);if(!j||j.status!=="queued"||j.packageHash!==x.packageHash||jobs.some(y=>y.routeProof?.leaseId===x.leaseId||y.routeProof?.fence===x.fence||y.routeProof?.journalRevision>=x.journalRevision)||x.fence<=fenceHighwater||!takeRevision(x.journalRevision,true))return null;
     const progressed=jobs.filter(y=>y.appId===j.appId&&["reserved","admitted"].includes(y.status));
     if(j.mode==="learn"&&progressed.filter(y=>y.mode==="explore").length<Math.ceil((progressed.length+1)*EXPLORATIE_MIN))return null;
     fenceHighwater=x.fence;j.status="reserved";j.routeProof=copy(x);proofs.add(x.routeProofHash);
   }else if(e.kind==="reconcile"){
     if(!exact(x,["taskId","packageHash","leaseId","fence","journalRevision","reconciliationProofHash"])||!hash(x.reconciliationProofHash)||proofs.has(x.reconciliationProofHash)||!Number.isSafeInteger(x.fence)||!Number.isSafeInteger(x.journalRevision))return null;
     const j=jobs.find(y=>y.taskId===x.taskId);if(!j||j.status!=="reserved"||j.packageHash!==x.packageHash||j.routeProof.leaseId!==x.leaseId||x.fence<=j.routeProof.fence||x.journalRevision<=j.routeProof.journalRevision||jobs.some(y=>y.routeProof?.fence===x.fence)||x.fence<=fenceHighwater||!takeRevision(x.journalRevision,true))return null;
     fenceHighwater=x.fence;j.routeProof.fence=x.fence;j.routeProof.journalRevision=x.journalRevision;proofs.add(x.reconciliationProofHash);
   }else if(e.kind==="withdraw"){
     if(!exact(x,["taskId","noJournalTicketProofHash"])||!hash(x.noJournalTicketProofHash)||proofs.has(x.noJournalTicketProofHash))return null;
     const j=jobs.find(y=>y.taskId===x.taskId);if(!j||j.status!=="queued")return null;j.status="withdrawn";proofs.add(x.noJournalTicketProofHash);
   }else if(e.kind==="cancel"){
     if(!exact(x,["taskId","receipt"]))return null;
     const j=jobs.find(y=>y.taskId===x.taskId);if(!j||j.status!=="reserved"||!d3Receipt(x.receipt,"not-executed",j)||receipts.has(x.receipt.receiptId)||proofs.has(x.receipt.proofHash)||!takeRevision(x.receipt.journalRevision))return null;
     j.status="not-executed";receipts.add(x.receipt.receiptId);proofs.add(x.receipt.proofHash);
   }else return null;
 }
 return {items,jobs,last,journalHighwater};
}
function valid(s){
 if(!exact(s,["schemaVersion","kind","workerId","revision","startedAt","events"])||s.schemaVersion!==1||s.kind!=="design-lifecycle"||!id(s.workerId)||!at(s.startedAt)||!Array.isArray(s.events)||s.events.length>MAX||s.revision!==s.events.length)return null;
 try{if(new TextEncoder().encode(JSON.stringify(s)).length>2*1024*1024)return null;return replay(s.events,s.startedAt);}catch{return null;}
}
/** D1 immutable bytes and manifest helper; host additionally verifies real independent privacy/review proofs. */
export async function maakKandidaatIdentiteit(manifest,appId,indexItem,bytes,traits,assetProofHash){
 const ref=leesKandidaat(manifest,appId,indexItem)??leesReferentie(manifest,appId,indexItem);
 if(!ref||!await controleerReferentieBytes(bytes,ref))return null;
 const x={appId:ref.appId,candidateId:ref.candidateId,version:ref.version,assetSha256:ref.assetSha256,traits,provenanceHash:ref.sourceSha256,assetProofHash};
 return refShape(x)?copy(x):null;
}
export function maakLevenscyclus(workerId,now){return id(workerId)&&at(now)?{schemaVersion:1,kind:"design-lifecycle",workerId,revision:0,startedAt:now,events:[]}:null;}
export function leesLevenscyclus(json,workerId,expectedRevision){try{if(typeof json!=="string"||new TextEncoder().encode(json).length>2*1024*1024)return null;const s=JSON.parse(json);return valid(s)&&s.workerId===workerId&&s.revision===expectedRevision?s:null;}catch{return null;}}
/** One local designated writer. Exact returned event must be durably appended under CAS, no reset on missing history. */
export function levenscyclusStap(s,context,now,kind,data){
 const v=valid(s);if(!v||!exact(context,["workerId","expectedRevision","authorized"])||context.workerId!==s.workerId||context.expectedRevision!==s.revision||context.authorized!==true||!at(now)||now<v.last||s.events.length>=MAX)return null;
 const n={...s,revision:s.revision+1,events:[...s.events,{at:now,kind,data}]};return valid(n)?copy(n):null;
}
function traitPreferences(v,appId,prefs){
 // Scores come only from D1's exact-key/hash-matching human preferences. Notes/reasons never leave D1.
 const stats=TRAITS.map(trait=>({trait,appScore:0,appCount:0,otherScore:0,otherCount:0}));
 for(const row of v.items){
  const p=voorkeurVoor(prefs,row), explicit=row.preferenceOutcome==="rejected"?-2:row.preferenceOutcome==="approved-reference"?1:0;
  const scores=Object.values(p?.scores??{}).filter(x=>x!==null);
  if(!scores.length&&!p?.keuze&&!p?.favoriet&&!explicit)continue;
  const base=(scores.length?scores.reduce((a,b)=>a+b,0)/scores.length-3:0)+(p?.favoriet?1:0)+(p?.keuze==="afwijzen"?-2:["meer-zoals-dit","bewaren"].includes(p?.keuze)?1:0)+explicit;
  for(const trait of row.traits){const m=stats.find(x=>x.trait===trait);if(row.appId===appId){m.appScore+=base;m.appCount++;}else{m.otherScore+=base;m.otherCount++;}}
 }
 return stats.map(x=>({trait:x.trait,evidenceCount:x.appCount+x.otherCount,score:(x.appScore*2+x.otherScore)/(x.appCount*2+x.otherCount||1)})).filter(x=>x.evidenceCount>0).sort((a,b)=>b.score-a.score||b.evidenceCount-a.evidenceCount||a.trait.localeCompare(b.trait));
}
export function kanReserveren(s,taskId){const v=valid(s),j=v?.jobs.find(x=>x.taskId===taskId);if(!j||j.status!=="queued")return false;const progress=v.jobs.filter(x=>x.appId===j.appId&&["reserved","admitted"].includes(x.status));return j.mode==="explore"||progress.filter(x=>x.mode==="explore").length>=Math.ceil((progress.length+1)*EXPLORATIE_MIN);}
export function ontwerpVoorraad(s,appId){
 const v=valid(s);if(!v||!app(appId))return null;
 const items=v.items.filter(x=>x.appId===appId),jobs=v.jobs.filter(x=>x.appId===appId),active=items.filter(x=>x.status==="candidate").length,pending=jobs.filter(x=>["queued","reserved"].includes(x.status)).length;
 return {appId,target:DOEL,active,pending,deficit:Math.max(0,DOEL-active-pending),rejected:items.filter(x=>x.status==="rejected").length,approvedReferences:items.filter(x=>x.status==="approved-reference").length,archived:items.filter(x=>x.status==="archived").length,unknownRoute:jobs.filter(x=>x.status==="reserved").length};
}
/** A proposal is not an execution or a route authorization. Always use D3 and then D4; no paid or automatic production. */
export function planAanvulling(s,appId,prefs){
 const v=valid(s),stock=ontwerpVoorraad(s,appId);if(!v||!stock)return null;
 if(!stock.deficit)return {state:"voldoende-of-wacht",...stock};
 const history=v.jobs.filter(x=>x.appId===appId&&["queued","reserved","admitted"].includes(x.status)),rank=traitPreferences(v,appId,prefs).filter(x=>x.score>0),explore=history.filter(x=>x.mode==="explore").length<Math.ceil((history.length+1)*EXPLORATIE_MIN)||!rank.length;
 const suffix="-"+String(s.revision+1),taskId="design-"+appId+suffix;
 return {state:"voorstel",...stock,taskId,mode:explore?"explore":"learn",traitHints:explore?[]:rank.slice(0,3).map(x=>x.trait),evidence:rank,capability:"ui-mockup",extraCostMaxEur:0,monthCostMaxEur:0,needsD3RouteAndJournal:true,needsIndependentReview:true,novelStructureAndFunctionAllowed:true,autoApproval:false};
}
export function bladerOntwerpen(s,appId){
 const v=valid(s);if(!v||!app(appId))return null;return {voorraad:ontwerpVoorraad(s,appId),active:v.items.filter(x=>x.appId===appId&&x.status==="candidate").map(copy),history:v.items.filter(x=>x.appId===appId&&x.status!=="candidate").map(copy),pending:v.jobs.filter(x=>x.appId===appId&&["queued","reserved"].includes(x.status)).map(({taskId,mode,status})=>({taskId,mode,status}))};
}
