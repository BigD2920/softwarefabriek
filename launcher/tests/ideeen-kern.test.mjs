import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SLEUTEL,LIMIET,leesApps,leesDenktank,legeLokaleStand,leesLokaleStand,schrijfLokaleStand,bewaarConcept,conceptActie,canoniekeActie,combineer,maakLokaleOpslag } from "../ideeen/kern.mjs";
const now="2027-01-01T10:00:00.000Z", later="2027-01-01T11:00:00.000Z";
const apps=leesApps([{id:"jobhunter",naam:"JobHunter",start:"https://private.invalid"}]);
const idea={id:"2027-01-01-synthetic",date:"2027-01-01",author:"reviewer-a",title:"Fictief idee",probleem:"Fictief probleem",voorstel:"Fictief voorstel",kosten:"€0",risico:"Geen echte gegevens",status:"idee",kritiek:[],steun:[]};
const doc=i=>({version:1,ideas:[i]});
const fields={title:"Fictief concept",probleem:"Fictief probleem",voorstel:"Fictief voorstel",bewijs:"Fictieve bron <tag>",kosten:"€0",risico:"Geen",appId:"jobhunter",categorie:"apps"};
const make=()=>bewaarConcept(legeLokaleStand(),fields,{id:"lokaal-test",now,apps});
function memory(initial=null){let raw=initial,writes=0;return {getItem:k=>{assert.equal(k,SLEUTEL);return raw},setItem:(k,v)=>{assert.equal(k,SLEUTEL);raw=v;writes++},external:v=>{raw=v},raw:()=>raw,writes:()=>writes}}
test("actual canonical Think Tank and registry are read-only and no invented records",()=>{
 const raw=readFileSync(new URL("../../docs/denktank/ideas.json",import.meta.url),"utf8"),registry=readFileSync(new URL("../../apps/overzicht.json",import.meta.url),"utf8");
 const parsed=JSON.parse(raw),canonical=leesDenktank(raw),actualApps=leesApps(registry);
 assert.ok(canonical);assert.equal(canonical.length,parsed.ideas.length);assert.ok(actualApps.length>0);
 assert.ok(Object.isFrozen(canonical)&&Object.isFrozen(canonical[0].kritiek));
 assert.deepEqual(canonical.map(i=>i.id),parsed.ideas.map(i=>i.id));
 assert.deepEqual(combineer(canonical,legeLokaleStand()).map(i=>[i.appId,i.categorie]),canonical.map(()=>[null,null]));
 assert.ok(actualApps.every(a=>Object.keys(a).sort().join(",")==="id,naam"));
});
test("malformed canonical snapshot fails closed, no silent partial rows",()=>{
 assert.equal(leesDenktank(null),null);assert.equal(leesDenktank("{"),null);
 for(const bad of [{...idea,status:"approved"},{...idea,secret:"forbidden"},{...idea,date:"2027-02-31"},{...idea,status:"voorstel"},{...idea,kritiek:[{door:idea.author,date:idea.date,tekst:"Self",verwerkt:false}]},{...idea,steun:[{door:idea.author,date:idea.date}]}])assert.equal(leesDenktank(doc(bad)),null);
 assert.equal(leesDenktank({version:1,ideas:[idea,idea]}),null);
 assert.deepEqual(leesDenktank({version:1,ideas:[]}),[]);
 assert.equal(leesApps([{id:"../../x",naam:"x"}]),null);
 assert.deepEqual(apps,[{id:"jobhunter",naam:"JobHunter"}]);
});
test("local concept capture, review preference, archive, restore, edit with no deletion or approval",()=>{
 let s=make();assert.ok(s);assert.equal(s.drafts[0].fase,"concept");assert.equal(s.drafts[0].appId,"jobhunter");
 assert.equal(conceptActie(s,"lokaal-test","aanvaarden",later),null);
 s=conceptActie(s,"lokaal-test","review",later);assert.equal(s.drafts[0].fase,"ter-review");
 s=conceptActie(s,"lokaal-test","aanvaarden",later);assert.equal(s.drafts[0].keuze,"aanvaarden");
 s=conceptActie(s,"lokaal-test","archief",later);assert.equal(s.drafts.length,1);assert.equal(s.drafts[0].archief,true);
 assert.equal(conceptActie(s,"lokaal-test","afwijzen",later),null);
 s=conceptActie(s,"lokaal-test","herstel",later);assert.equal(s.drafts[0].archief,false);
 s=bewaarConcept(s,{...fields,title:"Verfijnd"},{id:"lokaal-test",now:later,apps,bewerken:true});assert.equal(s.drafts[0].fase,"concept");assert.equal(s.drafts[0].keuze,null);assert.equal(s.drafts[0].gemaakt,now);
 assert.equal(bewaarConcept(s,{...fields,appId:"unknown"},{id:"lokaal-x",now,apps}),null);
 assert.equal(bewaarConcept(s,{...fields,title:" ".repeat(20)},{id:"lokaal-x",now,apps}),null);
});
test("canonical annotation keeps canonical status, independent critique gate, and stale marker",()=>{
 const original=JSON.stringify(idea),i=leesDenktank(doc(idea))[0];let s=legeLokaleStand();
 assert.equal(canoniekeActie(s,i,"keuze","aanvaarden",apps),null);
 s=canoniekeActie(s,i,"review",true,apps);s=canoniekeActie(s,i,"tag","jobhunter",apps);
 assert.equal(combineer([i],s)[0].status,"idee");assert.equal(combineer([i],s)[0].review,true);
 const proposal=leesDenktank(doc({...idea,status:"voorstel",kritiek:[{door:"reviewer-b",date:idea.date,tekst:"Fictieve kritiek",verwerkt:false}]}))[0];
 assert.notEqual(proposal.fingerprint,i.fingerprint);assert.equal(combineer([proposal],s)[0].appId,null);
 s=canoniekeActie(s,proposal,"keuze","aanvaarden",apps);assert.equal(combineer([proposal],s)[0].status,"voorstel");assert.equal(combineer([proposal],s)[0].keuze,"aanvaarden");
 s=canoniekeActie(s,proposal,"archief",null,apps);assert.equal(combineer([proposal],s)[0].archief,true);
 s=canoniekeActie(s,proposal,"herstel",null,apps);assert.equal(combineer([proposal],s)[0].archief,false);
 assert.equal(JSON.stringify(idea),original);assert.equal(s.annotations.length,2);
});
test("strict versioned bounded local storage, no silent overwrite or duplicate",()=>{
 const s=make(),raw=schrijfLokaleStand(s);assert.deepEqual(leesLokaleStand(raw),s);
 assert.equal(leesLokaleStand(JSON.stringify({...s,version:2})),null);
 assert.equal(leesLokaleStand(JSON.stringify({...s,drafts:[s.drafts[0],s.drafts[0]]})),null);
 assert.equal(leesLokaleStand(" ".repeat(LIMIET.json+1)),null);
 const m=memory(),a=maakLokaleOpslag(m),b=maakLokaleOpslag(m);
 assert.equal(a.bewaar(s),true);assert.equal(m.writes(),1);
 assert.equal(b.bewaar(legeLokaleStand()),true);assert.equal(b.modus(),"conflict");assert.equal(m.writes(),1);assert.equal(m.raw(),raw);
 const invalid=memory("{invalid"),c=maakLokaleOpslag(invalid);assert.equal(c.modus(),"ongeldig");assert.equal(c.bewaar(s),true);assert.equal(invalid.raw(),"{invalid");assert.equal(invalid.writes(),0);
 const d=maakLokaleOpslag({getItem:()=>null,setItem:()=>{throw Error("full")}});assert.equal(d.bewaar(s),true);assert.equal(d.modus(),"sessie");
 const copied=d.lees();copied.drafts[0].title="mutated";assert.equal(d.lees().drafts[0].title,fields.title);
});

test("new draft ID collision cannot overwrite; explicit edit cannot create",()=>{
 const s=make(), before=JSON.stringify(s);
 assert.equal(bewaarConcept(s,{...fields,title:"Second"},{id:"lokaal-test",now:later,apps}),null);
 assert.equal(bewaarConcept(s,fields,{id:"lokaal-new",now:later,apps,bewerken:true}),null);
 assert.equal(JSON.stringify(s),before);
 const edited=bewaarConcept(s,{...fields,title:"Edited"},{id:"lokaal-test",now:later,apps,bewerken:true});assert.equal(edited.drafts[0].title,"Edited");
});
test("schema-valid poisoned canonical annotations never project illegal preference or review",()=>{
 const raw={version:1,drafts:[],annotations:[]};
 for(const status of ["idee","voorstel","ja","nee"]){
  const i=leesDenktank(doc({...idea,status,kritiek:[{door:"reviewer-b",date:idea.date,tekst:"Fictieve kritiek",verwerkt:false}]}))[0];
  raw.annotations=[{id:i.id,fingerprint:i.fingerprint,appId:"jobhunter",review:true,keuze:"aanvaarden",archief:false}];
  const serialized=JSON.stringify(raw),s=leesLokaleStand(serialized),o=combineer([i],s)[0];
  assert.equal(o.status,status);assert.equal(o.keuze,status==="voorstel"?"aanvaarden":null);assert.equal(o.review,status==="idee");assert.equal(o.appId,"jobhunter");
  assert.equal(schrijfLokaleStand(s),serialized);
 }
});
