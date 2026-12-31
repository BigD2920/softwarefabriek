import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,writeFile,rename,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {SYNC_SOORT} from "../web/sync-contract.mjs";
import {MAX_WACHTRIJ,MAX_JOURNAAL_BYTES,RECEIPT_SOORT,maakJournaal,leesJournaal,voorkeurWijzig,planJournaal,verwerkReceipt,kiesConflict,journaalBeeld,initialiseerJournaal,pasJournaalMutatie} from "../web/sync-journal.mjs";

const A={subjectHash:"a".repeat(64),clientId:"device-"+"1".repeat(32)};
const B={subjectHash:A.subjectHash,clientId:"device-"+"2".repeat(32)};
const X={subjectHash:"b".repeat(64),clientId:A.clientId};
const profiel={thema:"systeem",taal:"nl",tekstgrootte:100,minderBeweging:false,appVolgorde:["launcher","jobhunter"]};
const snap=(revision=0,patch={},c=A)=>({soort:SYNC_SOORT,schemaVersion:1,subjectHash:c.subjectHash,revision,profiel:{...profiel,...patch}});
const op=(volgnummer,veld,waarde)=>({volgnummer,veld,waarde});
const json=JSON.stringify;
// Explicit synthetic verification boundary, never a production source.
const bronFixture={verifieerSnapshot:async x=>x,verifieerReceipt:async x=>x,verifieerNieuwClient:async()=>true};
const opts={bron:bronFixture};
const mut=(adapter,c,type,props)=>pasJournaalMutatie(adapter,c,{type,...props},opts);
const wijzig=(adapter,c,volgnummer,veld,waarde)=>mut(adapter,c,"wijzig",{op:op(volgnummer,veld,waarde)});
const plan=(adapter,c,remote)=>mut(adapter,c,"plan",{remote});
const receipt=(v,status,snapshot)=>({soort:RECEIPT_SOORT,subjectHash:v.subjectHash,clientId:v.clientId,verzoekId:v.verzoekId,status,terminal:true,voorstel:v,snapshot});
const besluit=(j,c,keuzes)=>({...journaalBeeld(j,c).conflictWaarneming,keuzes});
function geheugen(initial=null){
 let tekst=initial,writes=0;
 return {read:async()=>tekst,compareAndSwap:async(old,next)=>{if(tekst!==old)return false;tekst=next;writes++;return true;},get writes(){return writes;},get tekst(){return tekst;}};
}
async function begin(c=A,adapter=geheugen()){
 assert.equal((await initialiseerJournaal(adapter,c,snap(0,{},c),opts)).actie,"lokaal-geinitialiseerd");
 return adapter;
}
function assertBlocked(x){assert.equal(x.actie,"geblokkeerd");assert.ok(!x.voorstel);}
test("exact existing profile + authenticated context allowlist; no private fields, tokens or local machine IDs",()=>{
 const j=maakJournaal(snap(),A);assert.ok(j);
 assert.deepEqual(leesJournaal(json(j),A),j);
 assert.equal(leesJournaal(json(j),B),null);assert.equal(leesJournaal(json(j),X),null);
 assert.equal(maakJournaal(snap(),{...A,clientId:"a-private-device-name"}),null);
 assert.equal(maakJournaal(snap(0,{token:"fake-secret"}),A),null);
 for(const changed of [{...j,devicePath:"C:/private"},{...j,schemaVersion:2},{...j,clientId:B.clientId},
   {...j,basis:snap(0,{workerId:"invented"})},{...j,laatstGezien:snap(1,{},X)},
   {...j,afgehandeld:1,wachtrij:[op(1,"thema","donker")]},{...j,laatsteAfhandeling:"sync-success"}]){
   assert.equal(leesJournaal(json(changed),A),null);
 }
 assert.equal(leesJournaal(" ".repeat(MAX_JOURNAAL_BYTES+1),A),null);
 for(const bad of [op(1,"token","fake-secret"),op(1,"appVolgorde",["launcher","private-app"]),op(1,"thema","onbekend"),op(1,"taal","xx"),{...op(1,"thema","donker"),mail:"demo@example.invalid"}]){
   assertBlocked(voorkeurWijzig(j,A,bad));
 }
});
test("local edits persist before returning; reopen same serialization, duplicate/gap numbers never mutate",async()=>{
 const store=await begin();
 assert.equal((await initialiseerJournaal(store,A,snap(),opts)).actie,"bestaat");
 const first=await wijzig(store,A,1,"thema","donker");assert.equal(first.actie,"lokaal-in-wachtrij");
 assert.equal(journaalBeeld(leesJournaal(store.tekst,A),A).profiel.thema,"donker");
 const reopened=geheugen(store.tekst);
 assert.equal(journaalBeeld(leesJournaal(reopened.tekst,A),A).volgendVolgnummer,2);
 assert.equal((await wijzig(reopened,A,1,"thema","donker")).actie,"al-in-wachtrij");assert.equal(reopened.writes,0);
 assertBlocked(await wijzig(reopened,A,1,"thema","licht"));assertBlocked(await wijzig(reopened,A,3,"taal","en"));
 assert.equal((await wijzig(reopened,A,2,"taal","en")).actie,"lokaal-in-wachtrij");
 assert.equal((await mut(reopened,X,"plan",{remote:snap()})).actie,"geblokkeerd");
 assert.equal(reopened.writes,1);
});
test("bounded queue, no silently pruned operations, no overflow or invalid sequences",()=>{
 let j=maakJournaal(snap(),A);
 for(let i=1;i<=MAX_WACHTRIJ;i++){const r=voorkeurWijzig(j,A,op(i,"thema",i%2?"donker":"licht"));assert.equal(r.actie,"lokaal-in-wachtrij");j=r.journaal;}
 assert.equal(j.wachtrij.length,MAX_WACHTRIJ);assertBlocked(voorkeurWijzig(j,A,op(MAX_WACHTRIJ+1,"taal","en")));
 const tamper=structuredClone(j);tamper.wachtrij[1].volgnummer=1;assert.equal(leesJournaal(json(tamper),A),null);
 const over={...j,wachtrij:[...j.wachtrij,op(MAX_WACHTRIJ+1,"taal","en")]};assert.equal(leesJournaal(json(over),A),null);
});
test("two synthetic clients: disjoint offline edits merge by verified receipt; later edit remains queued",async()=>{
 const a=await begin(A),b=await begin(B);let remote=snap();
 assert.equal((await wijzig(a,A,1,"thema","donker")).actie,"lokaal-in-wachtrij");
 assert.equal((await wijzig(b,B,1,"taal","en")).actie,"lokaal-in-wachtrij");
 const bv=(await plan(b,B,remote)).voorstel;assert.equal(bv.verwachtRevision,0);
 // Synthetic transport fixture only. No external call; server increments revision.
 remote=snap(1,bv.profiel);
 assert.equal((await mut(b,B,"receipt",{receipt:receipt(bv,"committed",remote)})).actie,"receipt-bevestigd");
 const av=(await plan(a,A,remote)).voorstel;assert.equal(av.verwachtRevision,1);assert.equal(av.profiel.thema,"donker");assert.equal(av.profiel.taal,"en");
 assert.equal((await wijzig(a,A,2,"tekstgrootte",112)).actie,"lokaal-in-wachtrij");
 remote=snap(2,av.profiel);
 assert.equal((await mut(a,A,"receipt",{receipt:receipt(av,"committed",remote)})).actie,"receipt-bevestigd");
 let j=leesJournaal(a.tekst,A);assert.equal(j.afgehandeld,1);assert.equal(j.wachtrij.length,1);assert.equal(journaalBeeld(j,A).profiel.tekstgrootte,112);
 assert.equal((await wijzig(a,A,1,"thema","licht")).actie,"al-afgehandeld"); // no replay after receipt
 const next=(await plan(a,A,remote)).voorstel;assert.notEqual(next.verzoekId,av.verzoekId);assert.equal(next.verwachtRevision,2);
 remote=snap(3,next.profiel);
 assert.equal((await mut(a,A,"receipt",{receipt:receipt(next,"committed",remote)})).actie,"receipt-bevestigd");
 assert.equal((await plan(b,B,remote)).actie,"download-of-gelijk");
 j=leesJournaal(a.tekst,A);assert.equal(j.wachtrij.length,0);
 assert.deepEqual(journaalBeeld(j,A).profiel,journaalBeeld(leesJournaal(b.tekst,B),B).profiel);
 assert.equal(journaalBeeld(j,A).staat,"lokaal-geen-wachtrij"); // never "synced devices"
});
test("same-field conflict remains durable; explicit per-field choice rebases without discarding disjoint edits",async()=>{
 const a=await begin();await wijzig(a,A,1,"thema","donker");await wijzig(a,A,2,"taal","en");
 const remote=snap(4,{thema:"licht",minderBeweging:true});
 const r=await plan(a,A,remote);assert.equal(r.actie,"conflict");assert.deepEqual(r.journaal.conflict.velden,["thema"]);assert.ok(!r.voorstel);
 const re=geheugen(a.tekst);assert.equal(journaalBeeld(leesJournaal(re.tekst,A),A).staat,"conflict");
 assertBlocked(await plan(re,A,snap(3,{thema:"licht"}))); // known higher remote revision
 assertBlocked(await mut(re,A,"conflict-keuze",{besluit:besluit(r.journaal,A,{taal:"remote"})}));
 assertBlocked(await mut(re,A,"conflict-keuze",{besluit:besluit(r.journaal,A,{thema:"lokaal",taal:"remote"})}));
 const choice=await mut(re,A,"conflict-keuze",{besluit:besluit(r.journaal,A,{thema:"remote"})});assert.equal(choice.actie,"conflict-opgelost");
 let j=choice.journaal;assert.equal(j.afgehandeld,2);assert.equal(j.wachtrij.length,1);assert.equal(j.wachtrij[0].volgnummer,3);
 assert.deepEqual(journaalBeeld(j,A).profiel,{...remote.profiel,taal:"en"});
 const v=(await plan(re,A,remote)).voorstel;assert.equal(v.profiel.thema,"licht");assert.equal(v.profiel.taal,"en");assert.equal(v.profiel.minderBeweging,true);
 const local=kiesConflict(r.journaal,A,besluit(r.journaal,A,{thema:"lokaal"}));assert.equal(local.actie,"conflict-opgelost");assert.equal(journaalBeeld(local.journaal,A).profiel.thema,"donker");
});
test("observed equal remote satisfies a queue without fabricating a committed receipt",async()=>{
 const a=await begin();await wijzig(a,A,1,"thema","donker");
 const observed=await plan(a,A,snap(2,{thema:"donker"}));assert.equal(observed.actie,"download-of-gelijk");
 assert.equal(observed.journaal.wachtrij.length,0);assert.equal(observed.journaal.afgehandeld,1);
 assert.equal(observed.journaal.laatsteAfhandeling,"waargenomen-gelijk");assert.equal(observed.voorstel,undefined);
 const writes=a.writes;assert.equal((await plan(a,A,snap(2,{thema:"donker"}))).actie,"gelijk");assert.equal(a.writes,writes);
});
test("staged request survives restart and never silently resends or rekeys on uncertain outcome",async()=>{
 const a=await begin();await wijzig(a,A,1,"thema","donker");
 const first=(await plan(a,A,snap())).voorstel;assert.ok(first);assert.equal(leesJournaal(a.tekst,A).pending.verzoekId,first.verzoekId);
 const re=geheugen(a.tekst);
 // Even a matching fresh remote snapshot is not the authoritative receipt.
 const again=await plan(re,A,snap(1,{thema:"donker"}));assert.equal(again.actie,"reconcile-pending");assert.deepEqual(again.voorstel,first);assert.equal(re.writes,0);
 assert.equal((await wijzig(re,A,2,"taal","en")).actie,"lokaal-in-wachtrij");
 assert.deepEqual((await plan(re,A,null)).voorstel,first);
 for(const wrong of [
   receipt(first,"committed",snap(2,first.profiel)),receipt(first,"committed",snap(1,{thema:"licht"})),
   {...receipt(first,"committed",snap(1,first.profiel)),clientId:B.clientId},
   {...receipt(first,"committed",snap(1,first.profiel)),subjectHash:X.subjectHash},
   {...receipt(first,"committed",snap(1,first.profiel)),verzoekId:"other"},
   receipt(first,"timeout",snap()),{...receipt(first,"committed",snap(1,first.profiel)),token:"fake"},
   {...receipt(first,"committed",snap(1,first.profiel)),terminal:false},
   {...receipt(first,"committed",snap(1,first.profiel)),voorstel:{...first,totVolgnummer:first.totVolgnummer+1}},
   {...receipt(first,"committed",snap(1,first.profiel)),voorstel:{...first,verwachtRevision:first.verwachtRevision+1}},
   {...receipt(first,"committed",snap(1,first.profiel)),voorstel:{...first,profiel:{...first.profiel,taal:"en"}}}
 ])assertBlocked(await mut(re,A,"receipt",{receipt:wrong}));
 const correct=receipt(first,"committed",snap(1,first.profiel));
 const applied=await mut(re,A,"receipt",{receipt:correct});assert.equal(applied.actie,"receipt-bevestigd");assert.equal(applied.journaal.wachtrij[0].volgnummer,2);
 assertBlocked(await mut(re,A,"receipt",{receipt:correct})); // duplicate receipt cannot remove a later op
});
test("authoritative no-commit only clears pending, rejects stale receipt/snapshot, then safely replans with new key",async()=>{
 const j=maakJournaal(snap(2),A),edited=voorkeurWijzig(j,A,op(1,"thema","donker")).journaal;
 const staged=planJournaal(edited,A,snap(2)).journaal;
 const v={soort:SYNC_SOORT,schemaVersion:1,subjectHash:A.subjectHash,clientId:A.clientId,verzoekId:staged.pending.verzoekId,verwachtRevision:staged.pending.remote.revision,totVolgnummer:staged.pending.totVolgnummer,profiel:staged.pending.profiel};
 assertBlocked(verwerkReceipt(staged,A,receipt(v,"not-committed",snap(2))));
 assertBlocked(verwerkReceipt(staged,A,{...receipt(v,"terminal-not-committed",snap(2)),terminal:false}));
 assertBlocked(verwerkReceipt(staged,A,{...receipt(v,"terminal-not-committed",snap(2)),voorstel:{...v,totVolgnummer:2}}));
 assertBlocked(verwerkReceipt(staged,A,{...receipt(v,"terminal-not-committed",snap(2)),voorstel:{...v,verwachtRevision:1}}));
 assertBlocked(verwerkReceipt(staged,A,{...receipt(v,"terminal-not-committed",snap(2)),voorstel:{...v,profiel:{...v.profiel,thema:"licht"}}}));
 assertBlocked(verwerkReceipt(staged,A,receipt(v,"terminal-not-committed",snap(1))));
 assertBlocked(verwerkReceipt(staged,A,receipt(v,"terminal-not-committed",snap(2,{thema:"licht"}))));
 const r=verwerkReceipt(staged,A,receipt(v,"terminal-not-committed",snap(3,{taal:"en"})));assert.equal(r.actie,"niet-gecommit-herplan");
 assert.equal(r.journaal.pending,null);assert.equal(r.journaal.wachtrij.length,1);
 assertBlocked(planJournaal(r.journaal,A,snap(2))); // never downgrade known revision
 const next=planJournaal(r.journaal,A,snap(3,{taal:"en"}));assert.equal(next.actie,"voorstel-cas");
 assert.notEqual(next.journaal.pending.verzoekId,v.verzoekId);assert.equal(next.journaal.pending.profiel.taal,"en");
});
test("tampered pending request, profile, prefix or observed snapshot fail closed on load",()=>{
 let j=maakJournaal(snap(),A);j=voorkeurWijzig(j,A,op(1,"thema","donker")).journaal;j=planJournaal(j,A,snap()).journaal;
 for(const change of [x=>x.pending.profiel.thema="licht",x=>x.pending.totVolgnummer=0,x=>x.pending.verzoekId="different",x=>x.laatstGezien=snap(1),x=>x.pending.remote=snap(0,{thema:"licht"}),x=>x.next="unexpected"]){
  const copy=structuredClone(j);change(copy);assert.equal(leesJournaal(json(copy),A),null);
 }
});
test("storage CAS race or unknown write outcome never yields a proposal; a committed-but-unknown stage reconciles on reopen",async()=>{
 const a=await begin();await wijzig(a,A,1,"thema","donker");
 const race={read:a.read,compareAndSwap:async()=>false};const r=await plan(race,A,snap());assert.equal(r.actie,"opslag-conflict");assert.ok(!r.voorstel);
 const unsure={read:a.read,compareAndSwap:async(old,next)=>{assert.equal(await a.compareAndSwap(old,next),true);throw Error("disk receipt lost");}};
 const u=await plan(unsure,A,snap());assert.equal(u.actie,"opslag-onzeker");assert.ok(!u.voorstel);
 const pending=leesJournaal(a.tekst,A).pending;assert.ok(pending);
 const p=await plan(geheugen(a.tekst),A,null);assert.equal(p.actie,"reconcile-pending");assert.equal(p.voorstel.verzoekId,pending.verzoekId);
 const broken={read:async()=>"{bad",compareAndSwap:async()=>assert.fail("no invalid write")};assertBlocked(await plan(broken,A,snap()));
});
test("test-only file adapter roundtrip across reopened storage; no native storage/device or network used",async t=>{
 const dir=await mkdtemp(join(tmpdir(),"sf-profile-fixture-"));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,"journal.json"),tmp=join(dir,"journal.tmp");
 // Single-process fixture to prove serialized disk roundtrip. NOT a production
 // cross-process CAS implementation, never installed or invoked by launcher.
 const adapter=()=>({read:async()=>{try{return await readFile(file,"utf8");}catch(e){if(e.code==="ENOENT")return null;throw e;}},
   compareAndSwap:async(old,next)=>{const a=adapter();if(await a.read()!==old)return false;await writeFile(tmp,next);await rename(tmp,file);return true;}});
 const first=await begin(A,adapter());await wijzig(first,A,1,"appVolgorde",["jobhunter","launcher"]);
 const second=adapter();const observed=leesJournaal(await second.read(),A);assert.deepEqual(journaalBeeld(observed,A).profiel.appVolgorde,["jobhunter","launcher"]);
 const staged=await plan(second,A,snap());assert.ok(staged.voorstel);
 const third=adapter();assert.equal((await plan(third,A,null)).voorstel.verzoekId,staged.voorstel.verzoekId);
 assert.doesNotMatch(await third.read(),/token|password|email|private|[A-Z]:\\/);
});

test("no source verifier means no initialized account, staged sync or accepted receipt; offline local editing survives",async()=>{
 const store=geheugen();assertBlocked(await initialiseerJournaal(store,A,snap()));assert.equal(store.writes,0);
 await begin(A,store);assert.equal((await pasJournaalMutatie(store,A,{type:"wijzig",op:op(1,"thema","donker")})).actie,"lokaal-in-wachtrij");
 assertBlocked(await pasJournaalMutatie(store,A,{type:"plan",remote:snap()}));
 assertBlocked(await pasJournaalMutatie(store,A,{type:"plan",remote:snap()},{bron:{verifieerSnapshot:async()=>null}}));
 assertBlocked(await pasJournaalMutatie(store,A,{type:"plan",remote:snap()},{bron:{verifieerSnapshot:async()=>{throw Error("provider unreachable");}}}));
 const staged=await plan(store,A,snap());const r=receipt(staged.voorstel,"committed",snap(1,staged.voorstel.profiel));
 assertBlocked(await pasJournaalMutatie(store,A,{type:"receipt",receipt:r}));
 assert.equal((await pasJournaalMutatie(store,A,{type:"plan",remote:null})).actie,"reconcile-pending");
});

test("two simultaneous local clients using the same store cannot replace the same sequence silently",async()=>{
 const store=await begin();
 const [one,two]=await Promise.all([wijzig(store,A,1,"thema","donker"),wijzig(store,A,1,"taal","en")]);
 assert.equal([one,two].filter(r=>r.actie==="lokaal-in-wachtrij").length,1);
 assert.equal([one,two].filter(r=>r.actie==="opslag-conflict"||r.reden==="dubbel-volgnummer").length,1);
 const j=leesJournaal(store.tekst,A);assert.equal(j.wachtrij.length,1);assert.equal(j.wachtrij[0].volgnummer,1);
});

test("conflict decisions bind exact observed generation and remote snapshot, reject newly recomputed same-field conflict",async()=>{
 const store=await begin();await wijzig(store,A,1,"tekstgrootte",112);
 const first=await plan(store,A,snap(1,{tekstgrootte:90}));assert.equal(first.actie,"conflict");
 const old=besluit(first.journaal,A,{tekstgrootte:"remote"});
 const second=await plan(store,A,snap(2,{tekstgrootte:125}));assert.equal(second.actie,"conflict");
 const before=store.tekst,writes=store.writes;
 assertBlocked(await mut(store,A,"conflict-keuze",{besluit:old}));assert.equal(store.tekst,before);assert.equal(store.writes,writes);
 assertBlocked(await mut(store,A,"conflict-keuze",{besluit:{...old,verwachtGeneratie:second.journaal.generatie}}));
 // Local edit and recomputation against the SAME remote revision still changes generation.
 const observed=besluit(second.journaal,A,{tekstgrootte:"remote"});
 await wijzig(store,A,2,"taal","en");const third=await plan(store,A,snap(2,{tekstgrootte:125}));
 assert.equal(third.actie,"conflict");assertBlocked(await mut(store,A,"conflict-keuze",{besluit:observed}));
 const fresh=await mut(store,A,"conflict-keuze",{besluit:besluit(third.journaal,A,{tekstgrootte:"remote"})});
 assert.equal(fresh.actie,"conflict-opgelost");assert.deepEqual(journaalBeeld(fresh.journaal,A).profiel,{...profiel,tekstgrootte:125,taal:"en"});
});
test("missing journal cannot silently reinitialize an old client identity; fresh proof required before CAS",async()=>{
 const store=geheugen(),bron={verifieerSnapshot:async x=>x};
 assertBlocked(await initialiseerJournaal(store,A,snap(),{bron}));
 assertBlocked(await initialiseerJournaal(store,A,snap(),{bron:{...bron,verifieerNieuwClient:async()=>false}}));
 assertBlocked(await initialiseerJournaal(store,A,snap(),{bron:{...bron,verifieerNieuwClient:async()=>{throw Error("unknown");}}}));
 assert.equal(store.writes,0);assert.equal((await initialiseerJournaal(store,A,snap(),opts)).actie,"lokaal-geinitialiseerd");
});
