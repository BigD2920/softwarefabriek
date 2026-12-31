// Read-only adapter for the canonical denktank and private, device-local draft overlays.
// Canonical statuses remain owned by scripts/denktank.mjs; this module never calls it.
export const SLEUTEL = "softwarefabriek-ideeen-lokaal-v1";
export const LIMIET = Object.freeze({json:1024*1024, canonical:500, drafts:200, notes:500, title:160, problem:800, proposal:1200, evidence:800, cost:400, risk:400});
export const CATEGORIEEN = Object.freeze(["geld","apps","ai-leven","vrij"]);
export const STATUSSEN = Object.freeze(["idee","voorstel","ja","nee"]);
const ID=/^[a-z0-9][a-z0-9._-]{0,79}$/;
const APP=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LOCAL=/^lokaal-[a-z0-9-]{1,70}$/;
const FP=/^[0-9a-f]{16}$/;
const record=o=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const exact=(o,keys)=>record(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const text=(v,max,required=false)=>typeof v==="string"&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v)&&(!required||!!v.trim());
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const instant=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const choice=v=>v===null||v==="aanvaarden"||v==="afwijzen";
const app=v=>v===null||(typeof v==="string"&&v.length<=64&&APP.test(v));
const cat=v=>v===null||CATEGORIEEN.includes(v);
const clean=s=>s.trim();
function decode(value){if(typeof value!=="string")return value;if(value.length>LIMIET.json)return null;try{return JSON.parse(value)}catch{return null}}
const critiqueKeys=["door","date","tekst","verwerkt"], supportKeys=["door","date"];
const canonicalKeys=["id","date","author","title","probleem","voorstel","kosten","risico","status","kritiek","steun"];
const validCritique=c=>exact(c,critiqueKeys)&&text(c.door,40,true)&&ID.test(c.door)&&date(c.date)&&text(c.tekst,800,true)&&typeof c.verwerkt==="boolean";
const validSupport=c=>exact(c,supportKeys)&&text(c.door,40,true)&&ID.test(c.door)&&date(c.date);
const independent=i=>i.kritiek.some(k=>k.door!==i.author);
// Non-security stale-content marker. Local proposals are never canonical approvals.
function fingerprint(i){
  let h=0xcbf29ce484222325n;
  for(const ch of JSON.stringify(canonicalKeys.map(k=>i[k]))){h=BigInt.asUintN(64,(h^BigInt(ch.codePointAt(0)))*0x100000001b3n)}
  return h.toString(16).padStart(16,"0");
}
export function leesApps(value){
  const r=decode(value);if(!Array.isArray(r)||r.length>100)return null;
  const seen=new Set(),out=[];
  for(const a of r){if(!record(a)||typeof a.id!=="string"||!APP.test(a.id)||a.id.length>64||!text(a.naam,100,true)||seen.has(a.id))return null;seen.add(a.id);out.push(Object.freeze({id:a.id,naam:a.naam}))}
  return Object.freeze(out);
}
/** Entire public snapshot accepted or unavailable, never silently skips rows. */
export function leesDenktank(value){
  const r=decode(value);
  if(!exact(r,["version","ideas"])||r.version!==1||!Array.isArray(r.ideas)||r.ideas.length>LIMIET.canonical)return null;
  const ids=new Set(),out=[];let budget=0;
  for(const i of r.ideas){
    if(!exact(i,canonicalKeys)||!text(i.id,80,true)||!ID.test(i.id)||ids.has(i.id)||!date(i.date)||!text(i.author,40,true)||!ID.test(i.author)||
      !text(i.title,LIMIET.title,true)||!text(i.probleem,LIMIET.problem,true)||!text(i.voorstel,LIMIET.proposal,true)||!text(i.kosten,LIMIET.cost)||!text(i.risico,LIMIET.risk)||
      !STATUSSEN.includes(i.status)||!Array.isArray(i.kritiek)||i.kritiek.length>100||!i.kritiek.every(validCritique)||!Array.isArray(i.steun)||i.steun.length>100||!i.steun.every(validSupport)||
      new Set(i.steun.map(s=>s.door)).size!==i.steun.length||i.steun.some(s=>s.door===i.author)||i.kritiek.some(k=>k.door===i.author)||
      (i.status==="voorstel"&&!independent(i)))return null;
    budget+=JSON.stringify(i).length;if(budget>LIMIET.json)return null;
    ids.add(i.id);
    out.push(Object.freeze({...i,kritiek:Object.freeze(i.kritiek.map(k=>Object.freeze({...k}))),steun:Object.freeze(i.steun.map(k=>Object.freeze({...k}))),fingerprint:fingerprint(i)}));
  }
  return Object.freeze(out);
}
const draftKeys=["id","title","probleem","voorstel","bewijs","kosten","risico","appId","categorie","fase","keuze","archief","gemaakt","gewijzigd"];
const annotationKeys=["id","fingerprint","appId","review","keuze","archief"];
const draftValid=d=>exact(d,draftKeys)&&typeof d.id==="string"&&LOCAL.test(d.id)&&text(d.title,LIMIET.title,true)&&text(d.probleem,LIMIET.problem,true)&&text(d.voorstel,LIMIET.proposal,true)&&text(d.bewijs,LIMIET.evidence)&&text(d.kosten,LIMIET.cost)&&text(d.risico,LIMIET.risk)&&app(d.appId)&&cat(d.categorie)&&["concept","ter-review"].includes(d.fase)&&choice(d.keuze)&&(d.fase!=="concept"||d.keuze===null)&&typeof d.archief==="boolean"&&instant(d.gemaakt)&&instant(d.gewijzigd)&&d.gewijzigd>=d.gemaakt;
const noteValid=n=>exact(n,annotationKeys)&&typeof n.id==="string"&&ID.test(n.id)&&typeof n.fingerprint==="string"&&FP.test(n.fingerprint)&&app(n.appId)&&typeof n.review==="boolean"&&choice(n.keuze)&&typeof n.archief==="boolean";
export const legeLokaleStand=()=>({version:1,drafts:[],annotations:[]});
export function leesLokaleStand(raw){
  if(raw===null)return legeLokaleStand();
  if(typeof raw!=="string"||raw.length>LIMIET.json)return null;
  const r=decode(raw);
  if(!exact(r,["version","drafts","annotations"])||r.version!==1||!Array.isArray(r.drafts)||!Array.isArray(r.annotations)||r.drafts.length>LIMIET.drafts||r.annotations.length>LIMIET.notes||
    !r.drafts.every(draftValid)||!r.annotations.every(noteValid)||new Set(r.drafts.map(d=>d.id)).size!==r.drafts.length||new Set(r.annotations.map(n=>n.id+"\0"+n.fingerprint)).size!==r.annotations.length)return null;
  return {version:1,drafts:r.drafts.map(d=>({...d})),annotations:r.annotations.map(n=>({...n}))};
}
export function schrijfLokaleStand(s){try{const raw=JSON.stringify(s);return leesLokaleStand(raw)?raw:null}catch{return null}}
const bekendeApp=(a,apps)=>a===null||apps.some(x=>x.id===a);
export function bewaarConcept(stand,velden,{id,now,apps,bewerken=false}){
  if(!record(velden)||!Array.isArray(apps)||!LOCAL.test(id)||!instant(now)||!bekendeApp(velden.appId,apps)||!cat(velden.categorie))return null;
  const old=stand.drafts.find(d=>d.id===id);
  if(typeof bewerken!=="boolean"||bewerken!==!!old||old?.archief||(!old&&stand.drafts.length>=LIMIET.drafts))return null;
  const d={id,title:velden.title,probleem:velden.probleem,voorstel:velden.voorstel,bewijs:velden.bewijs,kosten:velden.kosten,risico:velden.risico,appId:velden.appId,categorie:velden.categorie,fase:"concept",keuze:null,archief:false,gemaakt:old?.gemaakt??now,gewijzigd:now};
  if(!draftValid(d))return null;
  for(const k of ["title","probleem","voorstel","bewijs","kosten","risico"])d[k]=clean(d[k]);
  if(!draftValid(d))return null;
  return {...stand,drafts:old?stand.drafts.map(x=>x.id===id?d:x):[...stand.drafts,d]};
}
export function conceptActie(stand,id,actie,now){
  if(!instant(now))return null;
  const d=stand.drafts.find(x=>x.id===id);if(!d)return null;
  let volgende;
  if(actie==="herstel"&&d.archief)volgende={...d,archief:false,gewijzigd:now};
  else if(d.archief)return null;
  else if(actie==="archief")volgende={...d,archief:true,gewijzigd:now};
  else if(actie==="review"&&d.fase==="concept")volgende={...d,fase:"ter-review",gewijzigd:now};
  else if(actie==="concept"&&d.fase==="ter-review")volgende={...d,fase:"concept",keuze:null,gewijzigd:now};
  else if(d.fase==="ter-review"&&(choice(actie)||actie==="wis-keuze"))volgende={...d,keuze:actie==="wis-keuze"?null:actie,gewijzigd:now};
  else return null;
  if(!draftValid(volgende))return null;
  return {...stand,drafts:stand.drafts.map(x=>x.id===id?volgende:x)};
}
export function annotatieVoor(stand,i){return stand.annotations.find(n=>n.id===i.id&&n.fingerprint===i.fingerprint)??null}
export function canoniekeActie(stand,i,actie,waarde,apps=[]){
  if(!i||!ID.test(i.id)||!FP.test(i.fingerprint))return null;
  const old=annotatieVoor(stand,i);
  if(!old&&stand.annotations.length>=LIMIET.notes)return null;
  const n=old?{...old}:{id:i.id,fingerprint:i.fingerprint,appId:null,review:false,keuze:null,archief:false};
  if(actie==="herstel"&&n.archief)n.archief=false;
  else if(n.archief)return null;
  else if(actie==="archief")n.archief=true;
  else if(actie==="review"&&i.status==="idee"&&typeof waarde==="boolean")n.review=waarde;
  else if(actie==="tag"&&bekendeApp(waarde,apps))n.appId=waarde;
  else if(actie==="keuze"&&i.status==="voorstel"&&independent(i)&&choice(waarde))n.keuze=waarde;
  else return null;
  if(!noteValid(n))return null;
  return {...stand,annotations:old?stand.annotations.map(x=>x===old?n:x):[...stand.annotations,n]};
}
export function combineer(canoniek,stand){
  return [
    ...stand.drafts.map(d=>({source:"lokaal",id:d.id,title:d.title,appId:d.appId,categorie:d.categorie,status:d.fase,keuze:d.keuze,archief:d.archief,data:d})),
    ...(canoniek??[]).map(i=>{const n=annotatieVoor(stand,i);return {source:"denktank",id:i.id,title:i.title,appId:n?.appId??null,categorie:null,status:i.status,keuze:i.status==="voorstel"&&independent(i)?n?.keuze??null:null,review:i.status==="idee"&&n?.review===true,archief:n?.archief??false,data:i}})
  ];
}
/** Detect stale other-tab storage before writing; no claim of cross-tab atomic CAS. */
export function maakLokaleOpslag(storage){
  let raw=null,stand=legeLokaleStand(),modus="lokaal";
  try{
    if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function")throw Error();
    raw=storage.getItem(SLEUTEL);const parsed=leesLokaleStand(raw);
    if(!parsed){modus="ongeldig"}else stand=parsed;
  }catch{modus="sessie"}
  return Object.freeze({
    lees:()=>leesLokaleStand(JSON.stringify(stand)),
    modus:()=>modus,
    bewaar(next){
      const encoded=schrijfLokaleStand(next);if(!encoded)return false;
      if(modus==="lokaal"){
        try{
          if(storage.getItem(SLEUTEL)!==raw){modus="conflict"}
          else{storage.setItem(SLEUTEL,encoded);raw=encoded}
        }catch{modus="sessie"}
      }
      stand=leesLokaleStand(encoded);return true;
    }
  });
}
