import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {realpath,mkdtemp,rm} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve,join} from "node:path";
import {tmpdir} from "node:os";
import {bouwOntwerpCatalogus} from "../ontwerpen/http-adapter.mjs";
import {leesCorpus,voorraadBeeld,maakBeeldResolver,leesBegrensdeRespons,laadCorpus} from "../ontwerpen/mount-contract.mjs";
import {monteerOntwerpbibliotheek} from "../ontwerpen/mount.mjs";
const ROOT=await realpath(resolve(fileURLToPath(new URL("../../",import.meta.url))));
const snapshot=await bouwOntwerpCatalogus(ROOT);
const text=snapshot.json().toString("utf8"), sections=leesCorpus(text);
const HASH=b=>createHash("sha256").update(b).digest("hex");
const response=(bytes,type,size=bytes.length)=>new Response(bytes,{status:200,headers:{"content-type":type,"content-length":String(size)}});
test("canonical native-compatible projection: 37 image paths, separate selected/new inventory, exact hashes",()=>{
 assert.ok(sections);assert.equal(snapshot.assetCount,37);assert.equal(snapshot.paths.length,37);
 assert.deepEqual(voorraadBeeld(sections),[
  {appId:"jobhunter",selected:13,candidates:7,target:20,missing:13},
  {appId:"softwarefabriek",selected:0,candidates:17,target:20,missing:3}
 ]);
 for(const g of sections)for(const r of g.items){
   const path="/launcher/ontwerpen/assets/"+g.appId+"/"+g.scope+"/"+r.assetPath, asset=snapshot.zoek(path);
   assert.ok(snapshot.paths.includes(path)&&asset);assert.equal(asset.sha256,r.assetSha256);
   assert.equal(HASH(asset.bytes),r.assetSha256);
   asset.bytes[0]^=255;assert.equal(HASH(snapshot.zoek(path).bytes),r.assetSha256);
 }
 assert.equal(snapshot.zoek("/docs/design/templates/jobhunter/index.json"),null);
 assert.equal(snapshot.zoek("/launcher/ontwerpen/assets/jobhunter/not-selected/../index.json"),null);
 assert.doesNotMatch(text,/private|http:\/\/|https:\/\/|approval.state|provenanceHash/);
});
test("failed groups are honest unknown, never fake empty inventory or fallback content",async t=>{
 const root=await mkdtemp(join(tmpdir(),"stijl-corpus-"));t.after(()=>rm(root,{recursive:true,force:true}));
 const empty=await bouwOntwerpCatalogus(root),groups=leesCorpus(empty.json().toString("utf8"));
 assert.equal(empty.assetCount,0);assert.ok(groups.every(g=>g.state==="unavailable"&&g.items.length===0));
 assert.deepEqual(voorraadBeeld(groups),[
  {appId:"jobhunter",selected:null,candidates:null,target:20,missing:null},
  {appId:"softwarefabriek",selected:0,candidates:null,target:20,missing:null}
 ]);
});
test("client rejects malformed catalog, wrong scope, duplicate or unsafe identity",()=>{
 for(const bad of [
  x=>{x.kind="other";},x=>{x.sections.pop();},x=>{x.sections[0].scope="not-selected";},x=>{x.sections[1].items[0].assetPath="../../secret.png";},
  x=>{x.sections[1].items[0].appId="softwarefabriek";},x=>{x.sections[1].items[1]=x.sections[1].items[0];},x=>{x.sections[0].state="unavailable";},
  x=>{x.sections[2].items[0].assetSha256="bad";},x=>{x.sections[0].extra="untrusted";}
 ]){const x=JSON.parse(text);bad(x);assert.equal(leesCorpus(JSON.stringify(x)),null);}
});
test("bounded fetch requires exact MIME, size, no redirect, and exact scope/key before network",async()=>{
 const calls=[];const fetcher=async(path,opt)=>{calls.push([path,opt]);if(path==="./corpus.json")return response(snapshot.json(),"application/json; charset=utf-8");const a=snapshot.zoek("/launcher/ontwerpen/"+path.slice(2));return response(a.bytes,a.mediaType);};
 assert.equal((await laadCorpus(fetcher)).length,3);
 const r=sections.find(g=>g.scope==="not-selected").items[0], resolver=maakBeeldResolver(sections,"not-selected",fetcher);
 const b=await resolver(r,{});assert.equal(HASH(b),r.assetSha256);assert.match(calls[1][0],/^\.\/assets\/jobhunter\/not-selected\//);
 assert.equal(calls[1][1].redirect,"error");
 for(const bad of [{...r,assetPath:"../../bad"},{...r,assetSha256:"f".repeat(64)},{...r,candidateId:"other"},sections[0].items[0]])await assert.rejects(resolver(bad,{}));
 assert.equal(calls.length,2);
 const bytes=new Uint8Array([1,2,3]);
 await assert.rejects(leesBegrensdeRespons(response(bytes,"text/html"),"image/png",10));
 await assert.rejects(leesBegrensdeRespons(response(bytes,"image/png",2),"image/png",10));
 await assert.rejects(leesBegrensdeRespons(response(bytes,"image/png",4),"image/png",10));
 await assert.rejects(leesBegrensdeRespons(response(bytes,"image/png",11),"image/png",10));
 const controller=new AbortController();controller.abort();await assert.rejects(leesBegrensdeRespons(response(bytes,"image/png"),"image/png",10,controller.signal));
});
class El{
 constructor(doc,tag="div"){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.handlers={};this.value="";this.checked=false;this.disabled=false;this.hidden=false;this._text="";}
 set textContent(t){this._text=String(t);this.children=[];}get textContent(){return this._text+this.children.map(v=>v.textContent).join("");}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 replaceChildren(...nodes){this.children=[];this._text="";this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
 addEventListener(k,f){(this.handlers[k]??=[]).push(f);}trigger(k){for(const fn of this.handlers[k]||[])fn({target:this});}
 click(){if(!this.disabled)this.trigger("click");}focus(){this.ownerDocument.activeElement=this;}select(){}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 querySelector(q){return all(this,p=>q==="button:not(:disabled)"&&p.tagName==="BUTTON"&&!p.disabled)[0]??null;}
}
function all(node,p){return [node,...node.children.flatMap(n=>all(n,()=>true))].filter(p);}
function harness(){const doc={createElement(tag){return new El(doc,tag);},defaultView:{Blob,URL:{createObjectURL(){return "blob:local";},revokeObjectURL(){}}}};return new El(doc);}
test("embeddable mount keeps one gallery, switches real scope, and never enables server/production actions",async()=>{
 const root=harness(),calls=[];
 const fetcher=async path=>{calls.push(path);const a=snapshot.zoek("/launcher/ontwerpen/"+path.slice(2));return response(a.bytes,a.mediaType);};
 const mount=monteerOntwerpbibliotheek(root,{corpusTekst:text,fetcher});
 const result=await mount.ready;assert.equal(result.status,"ready");
 assert.equal(all(root,n=>n.className==="sf-ontwerpen").length,1);assert.match(root.textContent,/24 geverifieerde beelden/);
 const button=label=>all(root,n=>n.tagName==="BUTTON"&&n.textContent===label)[0];
 button("Gekozen referenties").click();assert.equal(all(root,n=>n.className==="sf-ontwerpen").length,1);assert.match(root.textContent,/13 geverifieerde beelden/);
 assert.equal(calls.some(p=>p.includes("selected-reference")),true);
 button("Nieuwe concepten").click();assert.equal(all(root,n=>n.className==="sf-ontwerpen").length,1);assert.match(root.textContent,/24 geverifieerde beelden/);
 assert.doesNotMatch(root.textContent,/localhost|Automatisch versturen|Productie goedkeuren/);
 mount.vernietig();assert.equal(root.children.length,0);
});

test("per-app embedded detail exposes only matching inventory and asset paths",async()=>{
 for(const [appId,expected,selected] of [["jobhunter",7,13],["softwarefabriek",17,0]]){
   const root=harness(),calls=[];
   const fetcher=async path=>{calls.push(path);const a=snapshot.zoek("/launcher/ontwerpen/"+path.slice(2));return response(a.bytes,a.mediaType);};
   const mount=monteerOntwerpbibliotheek(root,{appId,corpusTekst:text,fetcher});
   const result=await mount.ready;assert.equal(result.inventory.length,1);assert.equal(result.inventory[0].appId,appId);
   assert.match(root.textContent,new RegExp(expected+" geverifieerde beelden"));
   assert.equal(all(root,n=>n.className==="sl-app").length,1);
   const button=all(root,n=>n.tagName==="BUTTON"&&n.textContent==="Gekozen referenties")[0];button.click();
   assert.match(root.textContent,new RegExp(selected+" geverifieerde beelden"));
   assert.ok(calls.length>0&&calls.every(path=>path.startsWith("./assets/"+appId+"/")));
   mount.vernietig();
 }
 assert.throws(()=>monteerOntwerpbibliotheek(harness(),{appId:"studybuddy",corpusTekst:text}),/geen geverifieerde stijlbibliotheek/i);
});
