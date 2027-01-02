import test from "node:test";
import assert from "node:assert/strict";
import { monteerSitrep } from "../werkploeg-ui/sitrep-weergave.mjs";
class E{
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;this.listeners={};this.attrs={};this._text="";this.value="";this.checked=false}
 append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n)}}
 replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];this._text="";this.append(...nodes)}
 set textContent(v){this._text=String(v);this.children=[]}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join(" ")}
 setAttribute(k,v){this.attrs[k]=String(v)}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
 trigger(k){for(const f of this.listeners[k]??[])f({preventDefault(){}})}
}
class Doc{createElement(tag){return new E(this,tag)}}
const walk=n=>[n,...n.children.flatMap(walk)];
const button=(root,text)=>{const b=walk(root).find(n=>n.tagName==="BUTTON"&&n.textContent===text);assert.ok(b,text);return b};
const snap={version:1,generatedAt:"2026-12-31",fair:{factsAt:"2026-12-23T00:00:00.000Z",rows:[]},scores:[],contributors:[{name:"synthetic-ai",prs:1,merged:0,commits:0,reviewsGiven:0,reviewsReceived:1,bewijs:"<script>test</script>"}],reviews:[{id:"synthetic-review",reviewer:"reviewer-ai",reviewed:"synthetic-ai",date:"2026-12-30",herkomst:"zelfgerapporteerd",confidence:"laag",total:10,ref:"PR fictief",sha:"",evidence:"<script>review</script>",sterkte:"",verbeterpunt:""}]};
test("compact mount reports stale evidence and two unknown manager seats; group filter and safe text",()=>{
 const doc=new Doc(),root=doc.createElement("div"),view=monteerSitrep(root,{snapshot:snap,now:()=>Date.parse("2026-12-31T20:00:00Z")});
 assert.match(root.textContent,/SITREP · kwaliteit en bijdragen/);assert.match(root.textContent,/Historische GitHub-feiten zijn verouderd/);
 assert.match(root.textContent,/Vaste manager 1.*Claude/);assert.match(root.textContent,/Vaste manager 2.*Perplexity/);
 assert.match(root.textContent,/Actuele beschikbaarheid: onbekend/);assert.match(root.textContent,/<script>test<\/script>/);assert.equal(walk(root).some(n=>n.tagName==="SCRIPT"),false);
 button(root,"Ontwerp").trigger("click");assert.match(root.textContent,/Google AI Studio/);assert.match(root.textContent,/Alleen rolvoorstel/);assert.doesNotMatch(root.textContent,/<script>test/);
 button(root,"Review").trigger("click");assert.match(root.textContent,/reviewer-ai/);assert.equal(button(root,"Review").attrs["aria-pressed"],"true");
 view.destroy();assert.equal(root.children.length,0);
});
test("unavailable source displays no invented records or score",()=>{
 const doc=new Doc(),root=doc.createElement("div");monteerSitrep(root,{snapshot:"{broken"});
 assert.match(root.textContent,/Geen scores of reviews verzonnen/);assert.match(root.textContent,/Peer-score N\/B/);assert.match(root.textContent,/Geen gevalideerde SITREP-gegevens/);
 assert.doesNotMatch(root.textContent,/Historische SITREP-vermelding/);
});

test("optional device section shows historical counts and no live availability claim",()=>{
 const doc=new Doc(),root=doc.createElement("div");
 const device=(id,label)=>({id,label,installedCommands:["tool-a"],registeredSessions:{total:1,rows:[{worker:"Synthetic",state:"working",count:1}]},availableVerified:0,availability:"unknown",source:"Synthetic metadata"});
 const inventory={version:1,kind:"historical-observation",observedAt:"2026-12-31T20:15:00Z",timePrecision:"minute-approximate",source:"Synthetic",notice:"Historical",devices:[device("laptop","Laptop"),device("desktop","Vaste pc")]};
 monteerSitrep(root,{snapshot:snap,inventory,now:()=>Date.parse("2026-12-31T20:30:00Z")});
 assert.match(root.textContent,/Toestelobservaties/);assert.match(root.textContent,/Laatst waargenomen: ongeveer 2026-12-31T20:15:00Z/);
 assert.match(root.textContent,/1 toen gevonden commando's · 1 geregistreerde sessies/);
 assert.match(root.textContent,/geen live heartbeat/);assert.match(root.textContent,/Actueel beschikbaar: onbekend/);assert.match(root.textContent,/toen geregistreerd: working/);
});

test("inherited-property contributor safely renders as an ordinary evidence row",()=>{
 const doc=new Doc(),root=doc.createElement("div");
 const raw={...snap,scores:[{name:"constructor",average:50,reviews:1,reviewers:1,provisional:true,unconfirmed:true,herkomst:"zelfgerapporteerd",lastDate:"2026-12-30",perGroup:{coderen:50}}]};
 monteerSitrep(root,{snapshot:raw});assert.match(root.textContent,/constructor/);assert.match(root.textContent,/Code · SITREP/);
 assert.doesNotMatch(root.textContent,/Voorgestelde rol: undefined/);
});
test("primary native UI onderscheidt weergave, GitHub-feiten en handmatig gecontroleerde bron",()=>{
 const doc=new Doc(),root=doc.createElement("div");
 monteerSitrep(root,{snapshot:{...snap,manualReviewedAt:"2026-12-28"},now:()=>Date.parse("2026-12-31T12:00:00Z")});
 assert.match(root.textContent,/Weergave 2026-12-31/);
 assert.match(root.textContent,/2026-12-23T00:00:00.000Z/);
 assert.match(root.textContent,/Handmatige momentopname verouderd \(2026-12-28\)/);
 assert.match(root.textContent,/controleer actuele GitHub-status/);
 monteerSitrep(root,{snapshot:snap,now:()=>Date.parse("2026-12-31T12:00:00Z")});
 assert.match(root.textContent,/Handmatige controledatum onbekend/);
});
