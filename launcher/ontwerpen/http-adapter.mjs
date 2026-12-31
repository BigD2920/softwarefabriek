// Same-origin loopback adapter for the existing launcher. Exact paths only,
// local reviewed corpus snapshots, no provider, writes, credentials or approvals.
import { constants } from "node:fs";
import { lstat, open, realpath } from "node:fs/promises";
import { join, resolve } from "node:path";
import { maakJobHunterAssetregister, maakKandidaatAssetregister } from "./assetregister.mjs";
import { leesIndex, leesReferentie, leesKandidaat, LIMIET } from "./kern.mjs";
const BASE="/launcher/ontwerpen";
const JSON_TYPE="application/json; charset=utf-8", PNG_TYPE="image/png";
const MODULE="text/javascript; charset=utf-8", CSS="text/css; charset=utf-8", HTML="text/html; charset=utf-8";
const STATIC=Object.freeze({
 [BASE+"/"]:[ "launcher/ontwerpen/mount.html",HTML ],
 [BASE+"/mount-page.mjs"]:[ "launcher/ontwerpen/mount-page.mjs",MODULE ],
 [BASE+"/mount.mjs"]:[ "launcher/ontwerpen/mount.mjs",MODULE ],
 [BASE+"/mount-contract.mjs"]:[ "launcher/ontwerpen/mount-contract.mjs",MODULE ],
 [BASE+"/mount.css"]:[ "launcher/ontwerpen/mount.css",CSS ],
 [BASE+"/galerij.mjs"]:[ "launcher/ontwerpen/galerij.mjs",MODULE ],
 [BASE+"/galerij.css"]:[ "launcher/ontwerpen/galerij.css",CSS ],
 [BASE+"/kern.mjs"]:[ "launcher/ontwerpen/kern.mjs",MODULE ]
});
const CSP="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const HEADERS=Object.freeze({"X-Content-Type-Options":"nosniff","Cache-Control":"no-store","Content-Security-Policy":CSP,"Cross-Origin-Resource-Policy":"same-origin","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"});
const GROUPS=Object.freeze([
 {appId:"jobhunter",scope:"selected-reference",index:"index.json",count:13},
 {appId:"jobhunter",scope:"not-selected",index:"candidate-index-r03.json",count:7},
 {appId:"softwarefabriek",scope:"not-selected",index:"candidate-index-r01.json",count:17}
].map(Object.freeze));
export const isOntwerpRoute=raw=>typeof raw==="string"&&(raw===BASE||raw.startsWith(BASE+"/"));
const literal=raw=>typeof raw==="string"&&/^\/launcher\/ontwerpen(?:\/[a-z0-9._-]+)*\/?$/.test(raw)&&!raw.split("/").some(part=>part==="."||part==="..");
function veiligeHost(req,port) {
 if(!Number.isInteger(port)||port<1||port>65535)return false;
 const hosts=["127.0.0.1:"+port,"localhost:"+port];
 const h=req.headers?.host;
 if(typeof h!=="string"||!hosts.includes(h.toLowerCase()))return false;
 if(req.headersDistinct?.host&&req.headersDistinct.host.length!==1)return false;
 const origin=req.headers?.origin;
 if(origin!==undefined&&(!hosts.map(x=>"http://"+x).includes(origin)))return false;
 const site=req.headers?.["sec-fetch-site"];
 if(site!==undefined&&!["same-origin","none"].includes(site))return false;
 return true;
}
function antwoord(res,statusCode,type,bytes,head=false,extra={}) {
 const body=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);
 res.writeHead(statusCode,{...HEADERS,"Content-Type":type,"Content-Length":body.length,...extra});
 res.end(head?undefined:body);
}
const fout=(res,status,msg,head)=>antwoord(res,status,"text/plain; charset=utf-8",msg,head);
const statEq=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mode===b.mode&&a.nlink===b.nlink&&a.mtimeNs===b.mtimeNs&&a.ctimeNs===b.ctimeNs;
async function controleerStatisch(root,relatief){
 // Only constants from STATIC enter here. Still reject symlinks/hardlinks and aliases.
 let huidig=root;
 for(const [i,deel] of relatief.split("/").entries()){
   huidig=join(huidig,deel);const s=await lstat(huidig,{bigint:true});
   const laatste=i===relatief.split("/").length-1;
   if(s.isSymbolicLink()||await realpath(huidig)!==huidig||(laatste?(!s.isFile()||s.nlink!==1n):!s.isDirectory()))throw Error();
   if(laatste)return {pad:huidig,stat:s};
 }
 throw Error();
}
async function leesStatisch(root,relatief){
 const {pad,stat}=await controleerStatisch(root,relatief);
 if(stat.size<1n||stat.size>1024n*1024n)throw Error();
 const fd=await open(pad,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
 try{
   const voor=await fd.stat({bigint:true});if(!voor.isFile()||!statEq(stat,voor))throw Error();
   const bytes=Buffer.alloc(Number(voor.size));let off=0;
   while(off<bytes.length){const r=await fd.read(bytes,off,bytes.length-off,off);if(!r.bytesRead)throw Error();off+=r.bytesRead;}
   const extra=await fd.read(Buffer.alloc(1),0,1,off);
   if(extra.bytesRead||!statEq(voor,await fd.stat({bigint:true}))||!statEq(voor,(await controleerStatisch(root,relatief)).stat))throw Error();
   return bytes;
 }finally{await fd.close();}
}
async function maakStatischeSnapshot(root){
 const files=new Map();
 for(const [route,[pad,mediaType]] of Object.entries(STATIC))files.set(route,{bytes:await leesStatisch(root,pad),mediaType});
 return files;
}
/** Build a safe projection and immutable-per-request byte registry. Failed group
 * never admits partial items; a missing group doesn't affect the other groups.
 * No disk lookup per request, no dynamic path construction from HTTP input.
 */
export async function bouwOntwerpCatalogus(projectRoot){
 const root=await realpath(resolve(projectRoot)), sections=[], assets=new Map();
 for(const groep of GROUPS){
   try{
     const reg=groep.scope==="selected-reference"?await maakJobHunterAssetregister({projectRoot:root}):await maakKandidaatAssetregister({projectRoot:root,appId:groep.appId});
     if(reg.appId!==groep.appId||reg.paths.length!==1+groep.count*2)throw Error();
     const index=leesIndex(reg.zoek(groep.index)?.bytes.toString("utf8"),groep.appId);
     if(!index||index.entries.length!==groep.count)throw Error();
     const items=[], pending=new Map(), parser=groep.scope==="selected-reference"?leesReferentie:leesKandidaat;
     for(const item of index.entries){
       if(item.selectionStatus!==groep.scope)throw Error();
       const m=reg.zoek(item.manifest),ref=parser(m?.bytes.toString("utf8"),groep.appId,item);
       if(!ref)throw Error();
       const asset=reg.zoek(ref.assetPath);
       if(!asset||asset.mediaType!==PNG_TYPE||asset.sha256!==ref.assetSha256)throw Error();
       const route=BASE+"/assets/"+groep.appId+"/"+groep.scope+"/"+ref.assetPath;
       if(pending.has(route)||assets.has(route))throw Error();
       pending.set(route,{bytes:asset.bytes,mediaType:PNG_TYPE,sha256:asset.sha256});
       // D1 safe projection only. Never return raw manifests, source paths or arbitrary text.
       items.push({appId:ref.appId,candidateId:ref.candidateId,roundId:ref.roundId,version:ref.version,
         parentVersion:ref.parentVersion,assetSha256:ref.assetSha256,assetPath:ref.assetPath,manifestPath:ref.manifestPath,
         width:ref.width,height:ref.height,panels:ref.panels,mediaType:ref.mediaType,referenceOnly:true,functional:"not-tested"});
     }
     for(const [route,asset] of pending)assets.set(route,asset);
     sections.push({appId:groep.appId,scope:groep.scope,state:"ready",items});
   }catch{sections.push({appId:groep.appId,scope:groep.scope,state:"unavailable",items:[]});}
 }
 const body=Buffer.from(JSON.stringify({schemaVersion:1,kind:"static-design-corpus",sections}));
 if(body.length>LIMIET.json)throw Error();
 return Object.freeze({json(){return Buffer.from(body);},zoek(route){const x=assets.get(route);return x?{mediaType:x.mediaType,sha256:x.sha256,bytes:Buffer.from(x.bytes)}:null;},assetCount:assets.size,paths:Object.freeze([...assets.keys()])});
}
/** Lazily serve only this launcher section. Caller must leave existing routes
 * untouched. Static file snapshot and corpus snapshot are independently lazy.
 */
export function maakOntwerpHttpAdapter({projectRoot}={}){
 let rootPromise, staticPromise, corpusPromise;
 const root=()=>rootPromise??=realpath(resolve(projectRoot));
 const statics=()=>staticPromise??=root().then(maakStatischeSnapshot);
 const corpus=()=>corpusPromise??=root().then(bouwOntwerpCatalogus);
 return async function behandel(req,res,port){
   const raw=req.url, head=req.method==="HEAD";
   if(!isOntwerpRoute(raw))return false;
   if(req.method!=="GET"&&!head){antwoord(res,405,"text/plain; charset=utf-8","Methode niet toegelaten",false,{Allow:"GET, HEAD"});return true;}
   if(!veiligeHost(req,port)){fout(res,403,"Aanvraag niet toegelaten",head);return true;}
   if(!literal(raw)){fout(res,404,"Niet gevonden",head);return true;}
   if(raw===BASE){antwoord(res,302,"text/plain; charset=utf-8","",head,{Location:BASE+"/"});return true;}
   try{
     if(Object.hasOwn(STATIC,raw)){
       const item=(await statics()).get(raw);antwoord(res,200,item.mediaType,item.bytes,head);return true;
     }
     if(raw===BASE+"/corpus.json"){antwoord(res,200,JSON_TYPE,(await corpus()).json(),head);return true;}
     // The path is never normalized or forwarded to a filesystem. Exact map lookup only.
     if(raw.startsWith(BASE+"/assets/")){
       const item=(await corpus()).zoek(raw);
       if(item){antwoord(res,200,item.mediaType,item.bytes,head);return true;}
     }
     fout(res,404,"Niet gevonden",head);
   }catch{fout(res,503,"Ontwerpbibliotheek niet beschikbaar",head);}
   return true;
 };
}
