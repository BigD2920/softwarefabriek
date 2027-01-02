// Browser-side boundary: only a local, fixed static corpus and exact relative
// image keys. The gallery will independently recheck PNG header, SHA and size.
import { valideerCatalogus } from "./galerij.mjs";
import { LIMIET } from "./kern.mjs";
const EXPECTED=[
 ["jobhunter","selected-reference"],
 ["jobhunter","not-selected"],
 ["softwarefabriek","not-selected"]
];
const MAX_KANDIDATEN_PER_APP=100;
const exact=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const key=r=>[r.appId,r.candidateId,r.version,r.assetSha256].join(":");
const same=(a,b)=>a&&b&&key(a)===key(b)&&a.assetPath===b.assetPath&&a.width===b.width&&a.height===b.height&&a.mediaType===b.mediaType;
export function leesCorpus(tekst){
 if(typeof tekst!=="string"||tekst.length>LIMIET.json||new TextEncoder().encode(tekst).length>LIMIET.json)return null;
 try{
   const x=JSON.parse(tekst);
   if(!exact(x,["schemaVersion","kind","sections"])||x.schemaVersion!==1||x.kind!=="static-design-corpus"||!Array.isArray(x.sections)||x.sections.length!==3)return null;
   const sections=[],ids=new Set(),hashes=new Set();
   for(const [appId,scope] of EXPECTED){
     const rows=x.sections.filter(g=>g?.appId===appId&&g?.scope===scope);if(rows.length!==1)return null;
     const g=rows[0];if(!exact(g,["appId","scope","expectedCount","state","items"])||!["ready","unavailable"].includes(g.state)||!Number.isInteger(g.expectedCount)||
       (scope==="selected-reference"?g.expectedCount!==13:g.expectedCount<1||g.expectedCount>MAX_KANDIDATEN_PER_APP)||
       !Array.isArray(g.items)||g.items.length!==(g.state==="ready"?g.expectedCount:0))return null;
     const items=valideerCatalogus(g.items);if(!items||items.some(r=>r.appId!==appId))return null;
     for(const r of items){const id=[r.appId,r.candidateId,r.version].join(":");const hash=r.appId+":"+r.assetSha256;if(ids.has(id)||hashes.has(hash))return null;ids.add(id);hashes.add(hash);}
     sections.push({appId,scope,expectedCount:g.expectedCount,state:g.state,items});
   }
   return sections;
 }catch{return null;}
}
export function voorraadBeeld(sections){
 if(!sections)return null;
 return ["jobhunter","softwarefabriek"].map(appId=>{
   const gekozen=sections.find(g=>g.appId===appId&&g.scope==="selected-reference");
   const nieuw=sections.find(g=>g.appId===appId&&g.scope==="not-selected");
   const selected=gekozen?(gekozen.state==="ready"?gekozen.items.length:null):0;
   const candidates=nieuw?.state==="ready"?nieuw.items.length:null;
   return {appId,selected,candidates,target:20,missing:candidates===null?null:Math.max(0,20-candidates)};
 });
}
export async function leesBegrensdeRespons(res,mediaType,limiet,signal){
 if(!res||res.status!==200||res.redirected||res.headers.get("content-type")?.toLowerCase()!==mediaType||
    !res.body||typeof res.body.getReader!=="function")throw Error("Geen geverifieerde bron.");
 const length=res.headers.get("content-length");
 if(typeof length!=="string"||!/^\d+$/.test(length)||Number(length)<1||Number(length)>limiet)throw Error("Geen geverifieerde bron.");
 const verwacht=Number(length);
 const bytes=new Uint8Array(verwacht), reader=res.body.getReader();let off=0;
 try{
   while(true){
     if(signal?.aborted)throw Error("Afgebroken.");
     const {value,done}=await reader.read();
     if(done)break;
     if(!(value instanceof Uint8Array)||off+value.byteLength>verwacht)throw Error("Ongeldige bronlengte.");
     bytes.set(value,off);off+=value.byteLength;
   }
   if(off!==verwacht||signal?.aborted)throw Error("Ongeldige bronlengte.");
   return bytes;
 }catch(e){try{await reader.cancel();}catch{}throw e;}finally{reader.releaseLock?.();}
}
export async function laadCorpus(fetcher,signal){
 const res=await fetcher("./corpus.json",{cache:"no-store",credentials:"same-origin",redirect:"error",signal});
 const bytes=await leesBegrensdeRespons(res,"application/json; charset=utf-8",LIMIET.json,signal);
 const sections=leesCorpus(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(!sections)throw Error("Ongeldige catalogus.");
 return sections;
}
export function maakBeeldResolver(sections,scope,fetcher){
 if(!["selected-reference","not-selected"].includes(scope)||typeof fetcher!=="function")throw Error("Ongeldige scope.");
 const refs=new Map();
 for(const g of sections.filter(g=>g.scope===scope&&g.state==="ready")){
   for(const r of g.items)refs.set(key(r),r);
 }
 return async function beeldResolver(ref,{signal}={}){
   if(signal?.aborted)throw Error("Afgebroken.");
   const safe=refs.get(key(ref));if(!same(ref,safe))throw Error("Onbekend ontwerp.");
   const path="./assets/"+safe.appId+"/"+scope+"/"+safe.assetPath;
   const res=await fetcher(path,{cache:"no-store",credentials:"same-origin",redirect:"error",signal});
   return await leesBegrensdeRespons(res,"image/png",LIMIET.png,signal);
 };
}
