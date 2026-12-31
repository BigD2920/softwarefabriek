import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {maakGalerij,valideerCatalogus,PIXELBUDGET} from "../ontwerpen/galerij.mjs";
import {SLEUTEL,legeVoorkeuren,leesVoorkeuren,zetVoorkeur,leesReferentie} from "../ontwerpen/kern.mjs";
const PNG=new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL6WQAAAABJRU5ErkJggg==","base64"));
const SHA=createHash("sha256").update(PNG).digest("hex");
function ref(n=1,app="demo"){
  const candidateId="r01-"+String(n).padStart(2,"0")+"-voorbeeld";
  const idx={candidateId,roundId:"ronde-01",version:1,manifest:candidateId+"/v1/manifest.json",selectionStatus:"selected-reference"};
  const m={schemaVersion:1,appId:app,candidateId,roundId:idx.roundId,version:1,parentVersion:null,
    selectionStatus:idx.selectionStatus,kind:"static-mockup",status:"te-beoordelen",review:{privacy:"passed",functional:"not-tested"},
    approval:{state:"not-approved-for-build"},assets:{reference:{path:"reference.png",mediaType:"image/png",
      sha256:SHA,width:1,height:1,panels:n%2?["desktop"]:["mobile"]}},
    provenance:{sourceSha256:"a".repeat(64)},generatorId:"test",model:null,createdAt:null};
  const verified=leesReferentie(JSON.stringify(m),app,idx);
  assert.ok(verified,"fixture must pass current D1 core");
  return verified;
}
class El{
  constructor(doc,tag="div"){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.handlers={};this.value="";this.checked=false;this.disabled=false;this.hidden=false;this._text="";}
  set textContent(t){this._text=String(t);this.children=[];}
  get textContent(){return this._text+this.children.map(v=>v.textContent).join("");}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  replaceChildren(...nodes){for(const node of this.children)node.parent=null;this.children=[];this._text="";this.append(...nodes);}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f);}
  trigger(k,ev={}){for(const fn of this.handlers[k]||[])fn({target:this,...ev});}
  click(){if(!this.disabled)this.trigger("click");}
  focus(){this.ownerDocument.activeElement=this;}
  select(){this.selected=true;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  querySelector(q){return all(this,p=>q==="button:not(:disabled)"&&p.tagName==="BUTTON"&&!p.disabled)[0]??null;}
}
function all(node,p){return [node,...node.children.flatMap(n=>all(n,()=>true))].filter(p);}
function harness(){
  const created=[],revoked=[];
  const doc={createElement(tag){return new El(doc,tag);},defaultView:{Blob,URL:{
    createObjectURL(blob){const url="blob:local/"+(created.length+1);created.push([url,blob]);return url;},
    revokeObjectURL(url){revoked.push(url);}
  }}};
  const container=new El(doc);return {container,doc,created,revoked};
}
// WebCrypto SHA-256 settles asynchronously; a fixed sleep is not evidence that
// verification completed, especially under concurrent CI test load.
async function waitFor(observe, description, diagnostic=()=>"", timeoutMs=3000){
  const end=performance.now()+timeoutMs;
  while(!observe()){
    if(performance.now()>=end)assert.fail(description+" (timeout "+timeoutMs+"ms): "+diagnostic());
    await new Promise(resolve=>setTimeout(resolve,10));
  }
}
const by=(h,cls)=>all(h.container,n=>n.className===cls);
const buttons=(h,txt)=>all(h.container,n=>n.tagName==="BUTTON"&&n.textContent===txt);
const labeled=(h,tag,txt)=>all(h.container,n=>n.tagName===tag&&n.getAttribute("aria-label")===txt);
const storage=initial=>{
  let value=initial??null;const writes=[],reads=[];
  return {reads,writes,getItem(k){reads.push(k);return value;},setItem(k,v){writes.push([k,v]);value=v;},value:()=>value};
};
test("core-projectie, pad, dubbele versie, onveilige typologie: fail closed",()=>{
  assert.equal(valideerCatalogus([ref(1)]).length,1);
  for(const changed of [{assetPath:"../../private.png"},{manifestPath:"https://bad.invalid"},
    {mediaType:"image/svg+xml"},{referenceOnly:false},{functional:"tested"},{width:5000},
    {candidateId:"<img>"},{assetSha256:"bad"},{panels:["mobile","mobile"]},{parentVersion:1}]){
    assert.equal(valideerCatalogus([{...ref(1),...changed}]),null);
  }
  assert.equal(valideerCatalogus([ref(1),ref(1)]),null);
  const h=harness();let calls=0;
  maakGalerij(h.container,{catalogus:[{...ref(1),assetPath:"//bad.invalid/x"}],beeldResolver:()=>{calls++;}});
  assert.equal(calls,0);assert.match(h.container.textContent,/catalogus is ongeldig/);
});
test("geldige referentie vraagt exact bytes; afgekeurde bytes/URL worden nooit een img",async()=>{
  const h=harness(),calls=[];
  maakGalerij(h.container,{catalogus:[ref(1),ref(2),ref(3)],beeldResolver:(r,o)=>{
    calls.push([r,o.signal]);return r.candidateId.includes("-01-")?PNG:r.candidateId.includes("-02-")?new Uint8Array(33):"https://bad.invalid/x";
  }});
  const imagesNow=()=>all(h.container,n=>n.tagName==="IMG");
  const errorsNow=()=>all(h.container,n=>n.textContent==="Beeld niet beschikbaar of niet geverifieerd.");
  await waitFor(()=>imagesNow().length>=1&&errorsNow().length>=2,"PNG-verificatie en beide negatieve resultaten",()=>JSON.stringify({images:imagesNow().length,errors:errorsNow().length,resolverCalls:calls.length,created:h.created.length}));
  assert.equal(calls.length,3);assert.ok(calls.every(([r,s])=>Object.isFrozen(r)&&s instanceof AbortSignal));
  const images=imagesNow();assert.equal(images.length,1);
  assert.equal(images[0].src,"blob:local/1");assert.ok(images[0].alt.includes("statische referentie"));
  assert.equal(h.created[0][1].type,"image/png");assert.equal(h.created[0][1].size,PNG.byteLength);
  assert.equal(all(h.container,n=>n.textContent==="Beeld niet beschikbaar of niet geverifieerd.").length>=2,true);
});
test("lege catalogus, ontbrekende resolver en fout opslag blijven bruikbaar",()=>{
  const h=harness();maakGalerij(h.container,{catalogus:[],beeldResolver:()=>assert.fail()});
  assert.match(h.container.textContent,/Nog geen ontwerpreferenties/);
  const j=harness();maakGalerij(j.container,{catalogus:[ref()],opslag:{getItem(){throw Error("privé");}}});
  assert.match(j.container.textContent,/Beeldverbinding nog niet beschikbaar/);
  assert.match(j.container.textContent,/Lokale opslag niet beschikbaar/);
  assert.doesNotMatch(j.container.textContent,/privé/);
});
test("filter, gebonden pagina, twee vergelijkingen met toetsenbordfocus",async()=>{
  const h=harness(),calls=[];const c=maakGalerij(h.container,{catalogus:Array.from({length:11},(_,i)=>ref(i+1,i<9?"demo":"ander")),beeldResolver:(r,{signal})=>{calls.push(signal);return PNG;}});
  assert.equal(by(h,"og-card").length,8);
  assert.equal(calls.length,8);
  buttons(h,"Volgende")[0].click();assert.equal(by(h,"og-card").length,3);assert.ok(calls.slice(0,8).every(s=>s.aborted));
  buttons(h,"Vorige")[0].click();assert.equal(by(h,"og-card").length,8);
  const compareButtons=()=>all(h.container,n=>n.tagName==="BUTTON"&&(n.getAttribute("aria-label")||"").startsWith("Vergelijk "));
  compareButtons()[0].click();assert.equal(by(h,"og-card og-card-mini").length,1);assert.equal(h.doc.activeElement.getAttribute("aria-pressed"),"true");
  compareButtons()[1].click();assert.equal(by(h,"og-card og-card-mini").length,2);
  compareButtons()[2].click();assert.equal(by(h,"og-card og-card-mini").length,2);assert.match(h.container.textContent,/maximaal twee/);
  buttons(h,"Verwijder uit vergelijking")[0].click();assert.equal(by(h,"og-card og-card-mini").length,1);
  const panel=by(h,"og-filter")[2].children[1];panel.value="mobile";panel.trigger("change");
  assert.equal(by(h,"og-card").length,5);
  buttons(h,"Wis vergelijking")[0].click();assert.equal(by(h,"og-card og-card-mini").length,0);
  c.vernietig();assert.equal(h.container.children.length,0);
});
test("favorieten, drie scores, keuze en kopieerbare gestructureerde export",()=>{
  const h=harness(),o=storage();maakGalerij(h.container,{catalogus:[ref(1),ref(2)],opslag:o});
  buttons(h,"☆ Favoriet")[0].click();assert.equal(buttons(h,"★ Favoriet").length,1);
  const dim=labeled(h,"SELECT","Helderheid voor Voorbeeld · demo · ronde-01 · r01-01-voorbeeld · v1")[0];dim.value="5";dim.trigger("change");
  const style=labeled(h,"SELECT","Stijl voor Voorbeeld · demo · ronde-01 · r01-01-voorbeeld · v1")[0];style.value="4";style.trigger("change");
  const choice=labeled(h,"SELECT","Voorkeur voor Voorbeeld · demo · ronde-01 · r01-01-voorbeeld · v1")[0];choice.value="verfijnen";choice.trigger("change");
  assert.equal(o.reads.length,o.writes.length+1);assert.ok(o.reads.every(k=>k===SLEUTEL));assert.ok(o.writes.every(([k])=>k===SLEUTEL));
  const saved=leesVoorkeuren(o.value());assert.equal(saved.entries[0].favoriet,true);
  assert.deepEqual(saved.entries[0].scores,{helderheid:5,stijl:4,gemak:null});
  assert.equal(saved.entries[0].keuze,"verfijnen");
  all(h.container,n=>n.tagName==="BUTTON"&&(n.getAttribute("aria-label")||"").startsWith("Vergelijk "))[0].click();
  assert.match(by(h,"og-card og-card-mini")[0].textContent,/Helderheid: 5/);
  const scoreAfter=labeled(h,"SELECT","Helderheid voor Voorbeeld · demo · ronde-01 · r01-01-voorbeeld · v1")[0];scoreAfter.value="3";scoreAfter.trigger("change");
  assert.match(by(h,"og-card og-card-mini")[0].textContent,/Helderheid: 3/);
  const favorite=all(h.container,n=>n.type==="checkbox")[0];favorite.checked=true;favorite.trigger("change");assert.equal(by(h,"og-card").length,1);
  buttons(h,"Voorkeuren exporteren (alle apps)")[0].click();const output=by(h,"og-export")[0];assert.equal(output.hidden,false);assert.equal(output.getAttribute("aria-label"),"Gestructureerde lokale voorkeuren voor alle apps (kopieerbaar)");
  const exported=JSON.parse(output.value);assert.equal(exported.entries[0].keuze,"verfijnen");
  assert.doesNotMatch(output.value,/opmerking|afwijzingsreden/);
  buttons(h,"Wis mijn voorkeur voor deze versie")[0].click();assert.equal(leesVoorkeuren(o.value()).entries.length,0);
  assert.equal(by(h,"og-card").length,0);
});
test("beschadigde lokale opslag blijft intact en schrijfweigering blijft sessielokaal",()=>{
  const h=harness(),o=storage("{bad JSON");maakGalerij(h.container,{catalogus:[ref()],opslag:o});
  buttons(h,"☆ Favoriet")[0].click();assert.equal(o.writes.length,0);assert.equal(o.value(),"{bad JSON");
  assert.match(h.container.textContent,/niet overschreven/);
  const j=harness();maakGalerij(j.container,{catalogus:[ref()],opslag:{getItem:()=>null,setItem(){throw Error("quota");}}});
  buttons(j,"☆ Favoriet")[0].click();assert.equal(buttons(j,"★ Favoriet").length,1);
  assert.match(j.container.textContent,/Opslag geweigerd/);
});
test("hashconflict bij dezelfde versie, geen stilzwijgende overschrijving",()=>{
  const h=harness(),r=ref(),old=zetVoorkeur(legeVoorkeuren(),{...r,assetSha256:"b".repeat(64)},{favoriet:true});
  const o=storage(JSON.stringify(old));maakGalerij(h.container,{catalogus:[r],opslag:o});
  buttons(h,"☆ Favoriet")[0].click();assert.equal(o.writes.length,0);assert.match(h.container.textContent,/Voorkeur geweigerd/);
});
test("vertraagde asynchrone resolver wordt afgebroken; object-URL exact vrijgeven",async()=>{
  const h=harness();let resolve,signal;
  const pending=new Promise(r=>resolve=r);
  const c=maakGalerij(h.container,{catalogus:[ref()],beeldResolver:(r,o)=>{signal=o.signal;return pending;}});
  c.vernietig();assert.equal(signal.aborted,true);resolve(PNG);
  // The earlier resolver continuation must run before this continuation.
  // It sees the aborted generation before starting verification.
  await pending;await Promise.resolve();assert.equal(h.created.length,0);
  const j=harness();const d=maakGalerij(j.container,{catalogus:[ref()],beeldResolver:()=>PNG});
  await waitFor(()=>j.created.length>=1,"Gevalideerde PNG heeft object-URL",()=>JSON.stringify({created:j.created.length,dom:j.container.textContent}));
  assert.equal(j.created.length,1);d.vernietig();d.vernietig();assert.deepEqual(j.revoked,[j.created[0][0]]);
});
test("scoped stylesheet, 44px bedieningsdoelen, focus en mobiel",()=>{
  const css=readFileSync(new URL("../ontwerpen/galerij.css",import.meta.url),"utf8");
  assert.match(css,/min-height:44px/);assert.match(css,/:focus-visible/);
  assert.match(css,/@media\(max-width:600px\)/);assert.match(css,/\.sf-ontwerpen \.og-grid/);
  assert.doesNotMatch(css,/url\s*\(|@import/i);
});

test("twee gemounte galerijen: stale lokale opslag wordt niet overschreven",()=>{
  const a=harness(),b=harness(),shared=storage();
  maakGalerij(a.container,{catalogus:[ref(1)],opslag:shared});
  maakGalerij(b.container,{catalogus:[ref(2)],opslag:shared});
  // Both mounted with raw null; first writer wins the durable slot.
  buttons(a,"☆ Favoriet")[0].click();
  const first=shared.value();
  buttons(b,"☆ Favoriet")[0].click();
  assert.equal(shared.value(),first);
  assert.equal(shared.writes.length,1);
  assert.match(b.container.textContent,/elders gewijzigd; niets overschreven/);
  assert.equal(buttons(b,"★ Favoriet").length,1); // session retains user action
  const score=labeled(b,"SELECT","Stijl voor Voorbeeld · demo · ronde-01 · r01-02-voorbeeld · v1")[0];
  score.value="4";score.trigger("change");
  assert.equal(shared.writes.length,1);assert.equal(shared.value(),first);
  assert.match(b.container.textContent,/alleen in deze sessie/);
  // External modification after a successful write is also detected.
  shared.setItem(SLEUTEL,"{extern ongeldig");
  buttons(a,"★ Favoriet")[0].click();
  assert.equal(shared.value(),"{extern ongeldig");
  assert.match(a.container.textContent,/elders gewijzigd; niets overschreven/);
});
test("aggregate decoded-pixel budget: first compare gets priority, skip excess before resolver",()=>{
  const h=harness(), calls=[];
  const big=n=>({...ref(n),width:4096,height:4096});
  assert.ok(PIXELBUDGET < 2*4096*4096);
  maakGalerij(h.container,{catalogus:[big(1),big(2),big(3)],beeldResolver:r=>{calls.push(r.candidateId);return new Promise(()=>{});}});
  assert.deepEqual(calls,[big(1).candidateId]);
  assert.match(h.container.textContent,/Beeldbudget bereikt/);
  const c=all(h.container,n=>n.tagName==="BUTTON"&&(n.getAttribute("aria-label")||"").startsWith("Vergelijk "));
  c[2].click();
  assert.deepEqual(calls,[big(1).candidateId,big(3).candidateId]);
  assert.match(by(h,"og-card og-card-mini")[0].textContent,/Beeld laden/);
  assert.match(h.container.textContent,/Beeldbudget bereikt/);
});

test("rejection reason is explicit local preference, never exported or saved before reason",()=>{
 const h=harness(),o=storage();maakGalerij(h.container,{catalogus:[ref()],opslag:o,opslagSoort:"pagina"});
 assert.match(h.container.textContent,/alleen in deze open pagina/);
 const choice=labeled(h,"SELECT","Voorkeur voor Voorbeeld · demo · ronde-01 · r01-01-voorbeeld · v1")[0];
 const reason=labeled(h,"SELECT","Reden voor Voorbeeld · demo · ronde-01 · r01-01-voorbeeld · v1")[0];
 assert.equal(by(h,"og-reason")[0].hidden,true);
 choice.value="afwijzen";choice.trigger("change");
 assert.equal(o.writes.length,0);assert.equal(by(h,"og-reason")[0].hidden,false);assert.equal(h.doc.activeElement,reason);
 reason.value="te-druk";reason.trigger("change");
 const saved=leesVoorkeuren(o.value());assert.equal(saved.entries[0].keuze,"afwijzen");assert.equal(saved.entries[0].afwijzingsreden,"te-druk");
 buttons(h,"Voorkeuren exporteren (alle apps)")[0].click();const output=by(h,"og-export")[0];assert.doesNotMatch(output.value,/te-druk|afwijzingsreden/);
 choice.value="bewaren";choice.trigger("change");
 assert.equal(by(h,"og-reason")[0].hidden,true);assert.equal(leesVoorkeuren(o.value()).entries[0].afwijzingsreden,"");
});
test("clear horizontal swipe pages, not approvals or rejection; buttons remain accessible",()=>{
 const h=harness(),o=storage();maakGalerij(h.container,{catalogus:Array.from({length:10},(_,i)=>ref(i+1)),opslag:o});
 const list=by(h,"og-grid")[0];assert.equal(by(h,"og-card").length,8);
 list.trigger("touchstart",{touches:[{clientX:240,clientY:100}]});
 list.trigger("touchend",{changedTouches:[{clientX:80,clientY:120}]});
 assert.equal(by(h,"og-card").length,2);assert.equal(o.writes.length,0);
 const current=by(h,"og-grid")[0];current.trigger("touchstart",{touches:[{clientX:80,clientY:100}]});
 current.trigger("touchend",{changedTouches:[{clientX:200,clientY:280}]});
 assert.equal(by(h,"og-card").length,2);buttons(h,"Vorige")[0].click();assert.equal(by(h,"og-card").length,8);
});
