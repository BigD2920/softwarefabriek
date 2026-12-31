import test from "node:test";
import assert from "node:assert/strict";
import { mountIdeeen } from "../ideeen/overzicht.mjs";
import { SLEUTEL } from "../ideeen/kern.mjs";
class E{
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;this.listeners={};this.attrs={};this._text="";this.value="";this.hidden=false}
 append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n)}}
 replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];this._text="";this.append(...nodes)}
 set textContent(v){this._text=String(v);this.children=[]}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join("")}
 setAttribute(k,v){this.attrs[k]=String(v)}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
 trigger(k){for(const f of this.listeners[k]??[])f({preventDefault(){}})}
 focus(){this.ownerDocument.focused=this}
 querySelector(tag){return walk(this).find(n=>n.tagName===tag.toUpperCase())??null}
}
class Doc{createElement(tag){return new E(this,tag)}}
const walk=n=>[n,...n.children.flatMap(walk)];
const button=(root,text)=>{const b=walk(root).find(n=>n.tagName==="BUTTON"&&n.textContent===text);assert.ok(b,text);return b};
const label=(root,text)=>{const l=walk(root).find(n=>n.tagName==="LABEL"&&n.children[0]?.textContent===text);assert.ok(l,text);return l.children[1]};
const fake={version:1,ideas:[{id:"2027-01-01-fixture",date:"2027-01-01",author:"ai-a",title:"Fictief <script> idee",probleem:"Fictief probleem",voorstel:"Fictief voorstel",kosten:"",risico:"",status:"idee",kritiek:[],steun:[]}]};
test("isolated mount displays actual supplied snapshot as text, local capture/review/archive/restore",()=>{
 const doc=new Doc(),container=doc.createElement("div");let raw=null;
 const storage={getItem:k=>{assert.equal(k,SLEUTEL);return raw},setItem:(k,v)=>{raw=v}};
 const m=mountIdeeen(container,{snapshot:fake,apps:[{id:"jobhunter",naam:"JobHunter"}],storage,makeId:()=>"lokaal-fixture",now:()=>"2027-01-01T10:00:00.000Z"});
 assert.match(container.textContent,/Fictief <script> idee/);
 assert.equal(walk(container).some(n=>n.tagName==="SCRIPT"),false);
 assert.equal(walk(container).some(n=>n.tagName==="BUTTON"&&n.textContent==="Voorkeur: aanvaarden"),false);
 button(container,"Markeer ter review").trigger("click");assert.match(container.textContent,/Geen reviewer is gestart/);
 assert.equal(fake.ideas[0].status,"idee");
 button(container,"+ Nieuw concept").trigger("click");
 label(container,"Titel").value="Lokaal <b>idee</b>";label(container,"Probleem").value="Fictief";label(container,"Voorstel").value="Fictief voorstel";label(container,"App of project").value="jobhunter";
 walk(container).find(n=>n.tagName==="FORM").trigger("submit");
 assert.match(container.textContent,/Lokaal <b>idee<\/b>/);assert.equal(walk(container).some(n=>n.tagName==="B"),false);
 button(container,"Markeer ter review").trigger("click");button(container,"Voorkeur: aanvaarden").trigger("click");
 assert.match(container.textContent,/niets officieel goedgekeurd/);
 button(container,"Archiveer lokaal").trigger("click");
 label(container,"Weergave").value="archief";label(container,"Weergave").trigger("change");
 assert.match(container.textContent,/Lokaal <b>idee<\/b>/);
 button(container,"Herstel uit lokaal archief").trigger("click");
 assert.equal(JSON.parse(raw).drafts[0].archief,false);
 assert.equal(fake.ideas[0].status,"idee");m.dispose();assert.equal(container.children.length,0);
});
test("missing canonical source and invalid local storage are honest; no fake rows or overwrite",()=>{
 const doc=new Doc(),container=doc.createElement("div");let writes=0;
 mountIdeeen(container,{snapshot:null,apps:[],storage:{getItem:()=>"{broken",setItem:()=>writes++},makeId:()=>"lokaal-demo",now:()=>"2027-01-01T10:00:00.000Z"});
 assert.match(container.textContent,/Geen fictieve ideeën geladen/);assert.match(container.textContent,/ongeldig/);
 assert.match(container.textContent,/Geen ideeën/);button(container,"+ Nieuw concept").trigger("click");
 label(container,"Titel").value="Fictief";label(container,"Probleem").value="Fictief";label(container,"Voorstel").value="Fictief";
 walk(container).find(n=>n.tagName==="FORM").trigger("submit");assert.equal(writes,0);assert.match(container.textContent,/Alleen deze sessie/);
});

test("repeated new concept ID preserves prior stored record and allows explicit edit",()=>{
 const doc=new Doc(),container=doc.createElement("div");let raw=null,writes=0;
 mountIdeeen(container,{snapshot:fake,storage:{getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++}},makeId:()=>"lokaal-collision",now:()=>"2027-01-01T10:00:00.000Z"});
 const fill=title=>{label(container,"Titel").value=title;label(container,"Probleem").value="Fictief";label(container,"Voorstel").value="Fictief";walk(container).find(n=>n.tagName==="FORM").trigger("submit")};
 button(container,"+ Nieuw concept").trigger("click");fill("Eerste");const old=raw;
 button(container,"+ Nieuw concept").trigger("click");fill("Tweede");
 assert.equal(raw,old);assert.equal(writes,1);assert.match(container.textContent,/bestaande concepten zijn behouden/);assert.equal(JSON.parse(raw).drafts[0].title,"Eerste");
 button(container,"Annuleren").trigger("click");button(container,"Bewerk concept").trigger("click");fill("Verfijnd");assert.equal(writes,2);assert.equal(JSON.parse(raw).drafts.length,1);assert.equal(JSON.parse(raw).drafts[0].title,"Verfijnd");
});
