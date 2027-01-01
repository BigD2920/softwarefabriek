// Read-only display adapter for the canonical SITREP; not a new ledger or device registry.
export const SITREP_BRON="docs/sitrep/sitrep.json";
export const ROL_BRON="werkwijze/agenten.md", MANAGER_BRON="werkwijze/5-managers.md";
export const ROL_DATUM="2026-12-30";
export const LIMIET=Object.freeze({json:512*1024,people:200,reviews:1000,text:1600,inventory:32*1024});
export const GROEPEN=Object.freeze(["ontwerp","code","research","review"]);
export const SCORE_GROEPEN=Object.freeze(["coderen","testen","reviewen","communicatie","ideeen","bijdrage"]);
const NAME=/^[a-z0-9][a-z0-9._-]{0,63}$/;
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const INSTANT=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const record=o=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const safeName=v=>typeof v==="string"&&NAME.test(v);
const text=(v,max=LIMIET.text)=>typeof v==="string"&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
const day=v=>typeof v==="string"&&DAY.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const instant=v=>typeof v==="string"&&INSTANT.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v.replace(/Z$/,v.includes(".")?"Z":".000Z");
const number=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=100;
const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const maybeCount=v=>v===null||count(v);
const maybeNumber=v=>v===null||number(v);
const list=(v,max)=>Array.isArray(v)&&v.length<=max;
const knownSource=v=>["zelfgerapporteerd","github-review","gemengd"].includes(v);
const frozen=o=>Object.freeze(o);
const groups=v=>record(v)&&Object.keys(v).every(k=>SCORE_GROEPEN.includes(k)&&maybeNumber(v[k]));
const unique=(arr,key)=>new Set(arr.map(x=>x[key])).size===arr.length;
const sourceLabel=v=>v==="github-review"?"GitHub-review (SITREP-label; identiteit niet geverifieerd)":v==="gemengd"?"Gemengde herkomst (SITREP-label)":"Zelfgerapporteerd / onbevestigd";
export { sourceLabel };
// Explicitly derived, dated proposals from the two public workflow documents.
// Not an inventory, not learned capability evidence. Do not copy availability
// or install/login status from the historical notes into the runtime state.
const roleRows=[
 ["codex","Codex",["code"],"Bouwer: code en tests"],
 ["antigravity","Antigravity (Agy)",["code"],"Bouwer, browser en meerdere taken"],
 ["kiro","Kiro",["code"],"Bouwer met plan en specificatie"],
 ["kilo","Kilo Code",["code"],"Bouwer, kleine taken"],
 ["qwen-code","Qwen Code",["code","review"],"Bouwer en nakijker"],
 ["goose","Goose",["code"],"Bouwer, scripts en automatisatie"],
 ["crush","Crush",["code"],"Bouwer, kleine taken"],
 ["continue","Continue",["review"],"Nakijker, uitleg en documentatie"],
 ["kimi","Kimi",["review"],"Nakijker, lange documenten"],
 ["openhands","OpenHands",["code"],"Bouwer die zelf test en draait"],
 ["pi","Pi",["review"],"Denktank en kritiek"],
 ["autohand","Autohand",["code"],"Bouwer; proeftaak nodig"],
 ["claude","Claude",["code","review"],"Architectuur, moeilijke code, nakijken"],
 ["perplexity","Perplexity",["research","review"],"Uitzoeken, nakijken, overzicht"],
 ["gemini-cli","Gemini CLI",["ontwerp","research","review"],"Zoeken, beeld en review"],
 ["gemini","Gemini",["ontwerp","research"],"Beelden, layouts, rapporten en zoeken"],
 ["google-ai-studio","Google AI Studio",["ontwerp","research"],"Beelden, layouts, rapporten en zoeken"]
];
const ROLES=frozen(Object.fromEntries(roleRows.map(([name,label,categories,description])=>[name,frozen({name,label,categories:frozen(categories),description,source:["claude","perplexity","gemini","google-ai-studio"].includes(name)?MANAGER_BRON:ROL_BRON,date:ROL_DATUM,proposed:true})])));
export const MANAGERZETELS=frozen([
 frozen({seat:"Vaste manager 1",name:"claude",label:"Claude",source:MANAGER_BRON,date:ROL_DATUM,availability:"unknown",interimNote:"Historische melding 30-12: Buffy zou invallen tot 03-01-2027 18:00; huidige bezetting niet bevestigd."}),
 frozen({seat:"Vaste manager 2",name:"perplexity",label:"Perplexity",source:MANAGER_BRON,date:ROL_DATUM,availability:"unknown",interimNote:"De benoeming is gedocumenteerd; geen actuele aanwezigheid of gebruikslimiet bewezen."})
]);
function utf8Size(s){let n=0;for(const c of s){const p=c.codePointAt(0);n+=p<=0x7f?1:p<=0x7ff?2:p<=0xffff?3:4;}return n;}
function parse(raw,max=LIMIET.json){
 if(typeof raw==="string"){if(raw.length>max||utf8Size(raw)>max)return null;try{return JSON.parse(raw)}catch{return null}}
 if(!record(raw))return null;
 try{const encoded=JSON.stringify(raw);if(encoded.length>max||utf8Size(encoded)>max)return null}catch{return null}
 return raw;
}
function dateOk(v,generated){return day(v)&&v<=generated;}
function leesScore(s,generated){
 if(!record(s)||!safeName(s.name)||!number(s.average)||!count(s.reviews)||!count(s.reviewers)||s.reviewers>s.reviews||
    typeof s.provisional!=="boolean"||typeof s.unconfirmed!=="boolean"||!knownSource(s.herkomst)||!dateOk(s.lastDate,generated)||!groups(s.perGroup))return null;
 return frozen({name:s.name,average:s.average,reviews:s.reviews,reviewers:s.reviewers,provisional:s.provisional,unconfirmed:s.unconfirmed,herkomst:s.herkomst,lastDate:s.lastDate,perGroup:frozen({...s.perGroup})});
}
function leesBijdrage(p){
 if(!record(p)||!safeName(p.name)||![p.prs,p.merged,p.commits].every(maybeCount)||p.prs!==null&&p.merged!==null&&p.merged>p.prs||!count(p.reviewsReceived)||!count(p.reviewsGiven)||!text(p.bewijs,400))return null;
 return frozen({name:p.name,prs:p.prs,merged:p.merged,commits:p.commits,reviewsReceived:p.reviewsReceived,reviewsGiven:p.reviewsGiven,bewijs:p.bewijs});
}
function leesReview(r,generated){
 if(!record(r)||!safeName(r.id)||!safeName(r.reviewer)||!safeName(r.reviewed)||r.reviewer===r.reviewed||!dateOk(r.date,generated)||
  !["zelfgerapporteerd","github-review"].includes(r.herkomst)||!["","laag","middel","hoog"].includes(r.confidence)||!number(r.total)||
  !text(r.ref,400)||!text(r.sha,256)||!text(r.evidence)||!text(r.sterkte)||!text(r.verbeterpunt))return null;
 if(r.herkomst==="github-review"&&!/^[a-f0-9]{7,40}$/.test(r.sha))return null;
 return frozen({id:r.id,reviewer:r.reviewer,reviewed:r.reviewed,date:r.date,herkomst:r.herkomst,confidence:r.confidence,total:r.total,ref:r.ref,sha:r.sha,evidence:r.evidence,strong:r.sterkte,improve:r.verbeterpunt});
}
function leesFair(r){
 if(!record(r)||!safeName(r.name)||!number(r.score)||typeof r.complete!=="boolean"||![r.feiten,r.peer,r.eigenaar].every(maybeNumber))return null;
 return frozen({name:r.name,score:r.score,complete:r.complete,feiten:r.feiten,peer:r.peer,eigenaar:r.eigenaar});
}
function freshness(generated,factsAt,manualReviewedAt,now){
 const t=typeof now==="number"?now:Date.parse(now);
 if(!Number.isFinite(t)||Math.abs(t)>8.64e15)return frozen({snapshot:"unknown",facts:"unknown",manual:"unknown",factsAgeHours:null});
 const today=new Date(t).toISOString().slice(0,10);
 const days=(Date.parse(today)-Date.parse(generated))/86400000;
 const h=(t-Date.parse(factsAt))/3600000;
 const manualHours=manualReviewedAt===null?NaN:(t-Date.parse(manualReviewedAt+"T00:00:00Z"))/3600000;
 return frozen({snapshot:days<0?"unknown":days>2?"stale":"recent",facts:h<0?"unknown":h>=48?"stale":"recent",manual:!Number.isFinite(manualHours)||manualHours<0?"unknown":manualHours>=48?"stale":"recent",factsAgeHours:h>=0?Math.floor(h):null});
}
/** Strict projection. Unrelated canonical fields (including recommendations,
 * external URLs and owner instructions) are not returned. No live activity.
 */
export function leesSitrep(raw,{now=Date.now()}={}){
 const x=parse(raw);
 if(!record(x)||x.version!==1||!day(x.generatedAt)||!record(x.fair)||!instant(x.fair.factsAt)||x.fair.factsAt.slice(0,10)>x.generatedAt||
   !list(x.scores,LIMIET.people)||!list(x.contributors,LIMIET.people)||!list(x.reviews,LIMIET.reviews)||!list(x.fair.rows,LIMIET.people))return null;
 const scores=x.scores.map(s=>leesScore(s,x.generatedAt)),contributions=x.contributors.map(leesBijdrage),reviews=x.reviews.map(r=>leesReview(r,x.generatedAt)),fair=x.fair.rows.map(leesFair);
 if([scores,contributions,reviews,fair].some(a=>a.some(v=>!v))||!unique(scores,"name")||!unique(contributions,"name")||!unique(reviews,"id")||!unique(fair,"name"))return null;
 const byScore=new Map(scores.map(v=>[v.name,v])),byContribution=new Map(contributions.map(v=>[v.name,v])),byFair=new Map(fair.map(v=>[v.name,v]));
 const given=new Map(),received=new Map();
 for(const r of reviews){if(!given.has(r.reviewer))given.set(r.reviewer,[]);given.get(r.reviewer).push(r);if(!received.has(r.reviewed))received.set(r.reviewed,[]);received.get(r.reviewed).push(r);}
 const names=new Set([...byScore.keys(),...byContribution.keys(),...byFair.keys(),...given.keys(),...received.keys(),...Object.keys(ROLES),...MANAGERZETELS.map(m=>m.name)]);
 if(names.size>500)return null;
 const sorted=a=>frozen([...(a??[])].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)));
 const rows=[...names].map(name=>{
  const score=byScore.get(name)??null,bijdrage=byContribution.get(name)??null,eerlijk=byFair.get(name)??null,role=Object.hasOwn(ROLES,name)?ROLES[name]:null;
  const reviewsGiven=sorted(given.get(name)),reviewsReceived=sorted(received.get(name));
  const evidenceGroups=[];
  if(score&&(number(score.perGroup.coderen)||number(score.perGroup.testen)))evidenceGroups.push("code");
  if(score&&number(score.perGroup.reviewen)||reviewsGiven.length>0)evidenceGroups.push("review");
  return frozen({name,label:role?.label??name,score,bijdrage,eerlijk,role,reviewsGiven,reviewsReceived,
    evidenceGroups:frozen(evidenceGroups),categories:frozen([...new Set([...(role?.categories??[]),...evidenceGroups])]),
    hasSitrep:!!(score||bijdrage||eerlijk||reviewsGiven.length||reviewsReceived.length),
    availability:"unknown",machine:"unknown"});
 }).sort((a,b)=>a.label.localeCompare(b.label,"nl"));
 const manualReviewedAt=dateOk(x.manualReviewedAt,x.generatedAt)?x.manualReviewedAt:null;
 return frozen({version:1,source:SITREP_BRON,generatedAt:x.generatedAt,factsAt:x.fair.factsAt,manualReviewedAt,freshness:freshness(x.generatedAt,x.fair.factsAt,manualReviewedAt,now),
  totals:frozen({contributors:contributions.length,scores:scores.length,reviews:reviews.length}),rows:frozen(rows),managers:MANAGERZETELS});
}
export function filterSitrep(data,{group="alle",query="",includeProposed=false}={}){
 if(!data||!Array.isArray(data.rows)||!["alle",...GROEPEN].includes(group)||typeof query!=="string"||query.length>100)return [];
 const q=query.trim().toLocaleLowerCase("nl");
 return data.rows.filter(r=>(group==="alle"?(r.hasSitrep||includeProposed):r.categories.includes(group))&&(!q||[r.name,r.label,r.role?.description??""].join(" ").toLocaleLowerCase("nl").includes(q)));
}

export const INVENTARIS_BRON="werkwijze/toestel-inventaris.json";
const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const command=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9._-]{0,47}$/.test(v);
const worker=v=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,47}$/.test(v);
const states=["working","idle","exited"];
function leesDispatch(f){
 if(!exact(f,["worker","model","action","delivery","observedSessionState","decision","priceEvidence"])||!worker(f.worker)||
  typeof f.model!=="string"||f.model.length>100||!/^[a-z0-9._-]+\/[a-z0-9._-]+$/.test(f.model)||
  !text(f.action,400)||f.delivery!=="dispatched"||!states.includes(f.observedSessionState)||!text(f.decision,400)||
  !text(f.priceEvidence,200)||!/^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9/._-]*$/.test(f.priceEvidence))return null;
 // Do not infer completion, current state, free quota, or forward any URL.
 return frozen({worker:f.worker,model:f.model,action:f.action,delivery:"dispatched",observedSessionState:f.observedSessionState,decision:f.decision});
}
/** Optional public device-inventory source. Historical command resolution,
 * session metadata and one dispatch receipt; not a heartbeat or install proof now.
 */
export function leesToestelInventaris(raw,{now=Date.now()}={}){
 const x=parse(raw,LIMIET.inventory);
 if(!exact(x,["version","kind","observedAt","timePrecision","source","notice","devices"])||x.version!==1||x.kind!=="historical-observation"||
  !instant(x.observedAt)||x.timePrecision!=="minute-approximate"||!text(x.source,400)||!text(x.notice,400)||!Array.isArray(x.devices)||x.devices.length!==2)return null;
 const devices=[];
 for(const id of ["laptop","desktop"]){
  const found=x.devices.filter(d=>d?.id===id);if(found.length!==1)return null;
  const d=found[0],keys=["id","label","installedCommands","registeredSessions","availableVerified","availability","source"];
  if(Object.hasOwn(d,"followup"))keys.push("followup");
  if(!exact(d,keys)||d.label!==(id==="laptop"?"Laptop":"Vaste pc")||!list(d.installedCommands,100)||!d.installedCommands.every(command)||
    new Set(d.installedCommands).size!==d.installedCommands.length||d.availableVerified!==0||d.availability!=="unknown"||!text(d.source,300)||
    !exact(d.registeredSessions,["total","rows"])||!count(d.registeredSessions.total)||!list(d.registeredSessions.rows,100))return null;
  const rows=[],seen=new Set();let total=0;
  for(const r of d.registeredSessions.rows){
   const hasHarness=record(r)&&Object.hasOwn(r,"harness");
   if(!exact(r,hasHarness?["worker","harness","state","count"]:["worker","state","count"])||!worker(r.worker)||hasHarness&&!command(r.harness)||
      !states.includes(r.state)||!Number.isSafeInteger(r.count)||r.count<1||r.count>1000)return null;
   const key=r.worker+"\0"+(r.harness??"")+"\0"+r.state;if(seen.has(key))return null;seen.add(key);total+=r.count;
   rows.push(frozen({worker:r.worker,harness:r.harness??null,state:r.state,count:r.count}));
  }
  if(total!==d.registeredSessions.total)return null;
  const followup=Object.hasOwn(d,"followup")?leesDispatch(d.followup):null;
  if(Object.hasOwn(d,"followup")&&!followup)return null;
  devices.push(frozen({id,label:d.label,installedCount:d.installedCommands.length,commands:frozen([...d.installedCommands]),registeredCount:total,sessions:frozen(rows),
    availableVerified:0,availability:"unknown",source:d.source,followup}));
 }
 const t=typeof now==="number"?now:Date.parse(now),hours=(t-Date.parse(x.observedAt))/3600000;
 return frozen({version:1,source:INVENTARIS_BRON,kind:x.kind,observedAt:x.observedAt,timePrecision:x.timePrecision,
  freshness:!Number.isFinite(hours)||hours<0?"unknown":hours>48?"stale":"historical",devices:frozen(devices)});
}
