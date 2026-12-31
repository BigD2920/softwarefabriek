import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {leesIndex,leesKandidaat,leesReferentie,legeVoorkeuren,zetVoorkeur} from "../ontwerpen/kern.mjs";
import {maakLevenscyclus,leesLevenscyclus,levenscyclusStap,ontwerpVoorraad,planAanvulling,bladerOntwerpen,maakKandidaatIdentiteit,kanReserveren} from "../ontwerpen/levenscyclus.mjs";
const NOW=Date.parse("2026-12-31T18:35:00Z");
const h=n=>Number(n).toString(16).padStart(64,"0");
const initial=()=>maakLevenscyclus("worker-1",NOW);
const step=(s,k,data,extra={})=>levenscyclusStap(s,{workerId:"worker-1",expectedRevision:s.revision,authorized:true,...extra},NOW+s.revision+1,k,data);
const ref=(n,appId="jobhunter",traits=["kaart","snelactie"])=>({appId,candidateId:"concept-"+n,version:1,assetSha256:h(n),traits,provenanceHash:h(10000+n),assetProofHash:h(20000+n)});
const seed=(s,n,a="jobhunter",traits)=>step(s,"seed",{ref:ref(n,a,traits),catalogProof:h(30000+n),taskId:null,receipt:null,reviewProofHash:null});
const decision=(s,n,decision="rejected",reason="onpraktisch",a="jobhunter")=>step(s,"decide",{appId:a,candidateId:"concept-"+n,version:1,assetSha256:h(n),decision,reason,ownerProofHash:h(40000+n)});
const queue=(s,a="jobhunter",prefs=legeVoorkeuren())=>{const p=planAanvulling(s,a,prefs),data={appId:a,taskId:p.taskId,mode:p.mode,traitHints:p.traitHints,packageHash:h(50000+s.revision)};return [step(s,"queue",data),data];};
const reserve=(s,j,extra={})=>step(s,"reserve",{taskId:j.taskId,packageHash:j.packageHash,journalRevision:s.revision,leaseId:"lease-"+s.revision,fence:s.revision,routeProofHash:h(60000+s.revision),zeroCost:true,atomicRecheck:true,authorizedRoute:true,...extra});
const receipt=(s,j,n,kind="success")=>{const e=s.events.findLast(e=>e.kind==="reserve"&&e.data.taskId===j.taskId).data;return ({taskId:j.taskId,packageHash:j.packageHash,leaseId:e.leaseId,fence:e.fence,journalRevision:e.journalRevision+1,receiptId:"receipt-"+n,proofHash:h(70000+n),outputHash:kind==="success"?h(n):null,outcome:kind,executionVerified:true,billingVerified:true,unitsVerified:true,costEur:0,executed:kind==="success",consumed:kind==="success"?null:false,billed:kind==="success"?null:false});};
test("D1 selected route unchanged; candidate explicit and still no build approval",()=>{
 const index={candidateId:"concept-1",roundId:"r01",version:1,manifest:"concept-1/v1/manifest.json",selectionStatus:"not-selected"};
 const m={schemaVersion:1,appId:"jobhunter",candidateId:"concept-1",roundId:"r01",version:1,selectionStatus:"not-selected",kind:"static-mockup",status:"te-beoordelen",review:{privacy:"passed",functional:"not-tested"},approval:{state:"not-approved-for-build"},assets:{reference:{path:"reference.png",mediaType:"image/png",sha256:h(1),width:512,height:512,panels:["desktop"]}},provenance:{sourceSha256:h(2)},generatorId:"generic",createdAt:"2026-12-31",model:null,parentVersion:null};
 assert(leesIndex(JSON.stringify({schemaVersion:1,appId:"jobhunter",entries:[index]}),"jobhunter"));
 assert.equal(leesReferentie(JSON.stringify(m),"jobhunter",index),null);
 assert.equal(leesKandidaat(JSON.stringify(m),"jobhunter",index).referenceOnly,true);
 assert.equal(leesKandidaat(JSON.stringify({...m,approval:{state:"approved-for-build"}}),"jobhunter",index),null);
});
test("20 active per app, rejection archival and immediately available replacement plan; no auto approval",()=>{
 let s=initial();for(let i=1;i<=20;i++)s=seed(s,i);assert.equal(ontwerpVoorraad(s,"jobhunter").active,20);assert.equal(planAanvulling(s,"jobhunter",legeVoorkeuren()).state,"voldoende-of-wacht");assert.equal(ontwerpVoorraad(s,"launcher").deficit,20);
 s=decision(s,1);const p=planAanvulling(s,"jobhunter",legeVoorkeuren());assert.equal(p.deficit,1);assert.equal(p.mode,"explore");assert.equal(p.autoApproval,false);assert.equal(p.novelStructureAndFunctionAllowed,true);assert.equal(bladerOntwerpen(s,"jobhunter").history[0].reason,"onpraktisch");assert.equal(bladerOntwerpen(s,"jobhunter").active.length,19);
 assert.equal(decision(s,1,"approved-reference","geen"),null);const [q]=queue(s);assert.equal(ontwerpVoorraad(q,"jobhunter").pending,1);assert.equal(ontwerpVoorraad(q,"jobhunter").deficit,0);
});
test("immutable identity, no duplicate hash/version, no overwrite and explicit approval is reference only",()=>{
 let s=seed(initial(),1);assert.equal(seed(s,1),null);
 assert.equal(step(s,"seed",{ref:{...ref(2),assetSha256:h(1)},catalogProof:h(123),taskId:null,receipt:null}),null);
 assert.equal(step(s,"seed",{ref:{...ref(2),candidateId:"concept-1"},catalogProof:h(123),taskId:null,receipt:null}),null);
 s=decision(s,1,"approved-reference","geen");assert.equal(bladerOntwerpen(s,"jobhunter").history[0].status,"approved-reference");assert.equal(ontwerpVoorraad(s,"jobhunter").active,0);assert.equal(decision(s,1,"rejected","onpraktisch"),null);
});
test("D3 gate is explicit, reserve unknown holds slot, only matching success admits, no repeated receipt",()=>{
 let s=initial(),j;[s,j]=queue(s);assert.equal(reserve(s,j,{zeroCost:false}),null);assert.equal(reserve(s,j,{authorizedRoute:false}),null);s=reserve(s,j);assert.equal(ontwerpVoorraad(s,"jobhunter").unknownRoute,1);
 const x={ref:ref(11),catalogProof:null,taskId:j.taskId,receipt:receipt(s,j,11),reviewProofHash:h(80011)};
 assert.equal(step(s,"admit",{...x,receipt:{...x.receipt,outputHash:h(12)}}),null);assert.equal(step(s,"admit",{...x,receipt:{...x.receipt,costEur:1}}),null);assert.equal(step(s,"admit",{...x,reviewProofHash:null}),null);assert.equal(step(s,"admit",{...x,receipt:{...x.receipt,proofHash:x.ref.assetProofHash}}),null);assert.equal(step(s,"admit",{...x,receipt:{...x.receipt,fence:999}}),null);
 assert.equal(step(s,"withdraw",{taskId:j.taskId,noJournalTicketProofHash:h(999)}),null);
 s=step(s,"admit",x);assert.equal(ontwerpVoorraad(s,"jobhunter").active,1);assert.equal(ontwerpVoorraad(s,"jobhunter").pending,0);assert.equal(step(s,"admit",x),null);
});
test("non-executed receipt releases only proven reservation and never duplicate/replay",()=>{
 let s=initial(),j;[s,j]=queue(s);s=reserve(s,j);const r=receipt(s,j,11,"not-executed");
 assert.equal(step(s,"cancel",{taskId:j.taskId,receipt:{...r,consumed:true}}),null);s=step(s,"cancel",{taskId:j.taskId,receipt:r});assert.equal(ontwerpVoorraad(s,"jobhunter").pending,0);assert.equal(step(s,"cancel",{taskId:j.taskId,receipt:r}),null);
 const [q,k]=queue(s);assert.notEqual(k.taskId,j.taskId);assert(step(q,"withdraw",{taskId:k.taskId,noJournalTicketProofHash:h(888)}));
});
test("ratings across apps and own app dominate, only exact verified identity, exploration >=30 percent",()=>{
 let s=seed(seed(initial(),1,"jobhunter",["kaart"]),2,"launcher",["canvas"]);
 let prefs=zetVoorkeur(legeVoorkeuren(),ref(1),{scores:{helderheid:5,stijl:5,gemak:5}});prefs=zetVoorkeur(prefs,ref(2,"launcher"),{favoriet:true});
 let modes=[];for(let i=0;i<10;i++){let p=planAanvulling(s,"jobhunter",prefs);modes.push(p.mode);assert(p.mode==="explore"?p.traitHints.length===0:p.traitHints.includes("kaart"));[s]=queue(s,"jobhunter",prefs);}
 assert(modes.filter(x=>x==="explore").length>=3);assert(modes.includes("learn"));
});
test("import exact highwater, no malformed history, unauthorized/stale revision or secret fields",()=>{
 const s=seed(initial(),1);assert.deepEqual(leesLevenscyclus(JSON.stringify(s),"worker-1",1),s);assert.equal(leesLevenscyclus(JSON.stringify(s),"worker-1",0),null);
 assert.equal(step(s,"seed",{ref:{...ref(2),email:"private@example.test"},catalogProof:h(123),taskId:null,receipt:null}),null);
 assert.equal(step(s,"seed",{ref:ref(2),catalogProof:h(123),taskId:null,receipt:null},{authorized:false}),null);
 const bad=structuredClone(s);bad.events[0].data.ref.assetSha256="bad";assert.equal(leesLevenscyclus(JSON.stringify(bad),"worker-1",1),null);
});

test("D3 unknown rotates fence; slot remains held until exact reconciled receipt",()=>{
 let s=initial(),j;[s,j]=queue(s);s=reserve(s,j);const old=receipt(s,j,55);
 s=step(s,"reconcile",{taskId:j.taskId,packageHash:j.packageHash,leaseId:old.leaseId,fence:old.fence+1,journalRevision:old.journalRevision+1,reconciliationProofHash:h(90055)});
 assert.equal(ontwerpVoorraad(s,"jobhunter").pending,1);
 const admitted={ref:ref(55),catalogProof:null,taskId:j.taskId,reviewProofHash:h(80055),receipt:old};
 assert.equal(step(s,"admit",admitted),null);
 assert(step(s,"admit",{...admitted,receipt:{...old,fence:old.fence+1,journalRevision:old.journalRevision+2}}));
});

test("candidate identity derives from exact D1 bytes and fails on altered bytes or unknown traits",async()=>{
 const b=new Uint8Array(33);b.set([137,80,78,71,13,10,26,10]);const view=new DataView(b.buffer);view.setUint32(8,13);view.setUint32(12,0x49484452);view.setUint32(16,100);view.setUint32(20,200);
 const assetSha256=createHash("sha256").update(b).digest("hex");
 const i={candidateId:"concept-10",roundId:"r01",version:1,manifest:"concept-10/v1/manifest.json",selectionStatus:"not-selected"};
 const m=JSON.stringify({schemaVersion:1,appId:"jobhunter",candidateId:"concept-10",roundId:"r01",version:1,selectionStatus:"not-selected",kind:"static-mockup",status:"te-beoordelen",review:{privacy:"passed",functional:"not-tested"},approval:{state:"not-approved-for-build"},assets:{reference:{path:"reference.png",mediaType:"image/png",sha256:assetSha256,width:100,height:200,panels:["desktop"]}},provenance:{sourceSha256:h(2)},generatorId:"generic",createdAt:"2026-12-31",model:null,parentVersion:null});
 assert.equal((await maakKandidaatIdentiteit(m,"jobhunter",i,b,["kaart"],h(300))).assetSha256,assetSha256);
 assert.equal(await maakKandidaatIdentiteit(m,"jobhunter",i,b,["https://private.test"],h(300)),null);b[32]=1;
 assert.equal(await maakKandidaatIdentiteit(m,"jobhunter",i,b,["kaart"],h(300)),null);
});

test("withdrawn or non-executed exploration never satisfies creative quota; seed refuses pending overstock",()=>{
 let s=seed(initial(),1),prefs=zetVoorkeur(legeVoorkeuren(),ref(1),{favoriet:true});
 let p=planAanvulling(s,"jobhunter",prefs);assert.equal(p.mode,"explore");
 let j;[s,j]=queue(s,"jobhunter",prefs);assert.equal(seed(s,2),null);s=step(s,"withdraw",{taskId:j.taskId,noJournalTicketProofHash:h(90001)});
 assert.equal(planAanvulling(s,"jobhunter",prefs).mode,"explore");[s,j]=queue(s,"jobhunter",prefs);s=reserve(s,j);s=step(s,"cancel",{taskId:j.taskId,receipt:receipt(s,j,99,"not-executed")});
 assert.equal(planAanvulling(s,"jobhunter",prefs).mode,"explore");
 const malicious={appId:"jobhunter",taskId:"design-jobhunter-"+(s.revision+1),mode:"learn",traitHints:["kaart"],packageHash:h(91919)};
 assert.equal(step(s,"queue",malicious),null);
});

test("learn route reservation waits for adequate actual reserved/admitted exploration, no canceled filler",()=>{
 let s=seed(initial(),1),prefs=zetVoorkeur(legeVoorkeuren(),ref(1),{favoriet:true});
 let e,l;[s,e]=queue(s,"jobhunter",prefs);[s,l]=queue(s,"jobhunter",prefs);
 assert.equal(e.mode,"explore");assert.equal(l.mode,"learn");assert(kanReserveren(s,e.taskId));assert.equal(kanReserveren(s,l.taskId),false);assert.equal(reserve(s,l),null);
 s=reserve(s,e);assert(reserve(s,l));
 s=step(s,"cancel",{taskId:e.taskId,receipt:receipt(s,e,77,"not-executed")});assert.equal(reserve(s,l),null);
});

test("D3 highwater includes terminal receipts, rejects stale reserve or reused revision",()=>{
 let s=initial(),j;[s,j]=queue(s);s=reserve(s,j);const old=receipt(s,j,44);old.journalRevision=100;
 s=step(s,"admit",{ref:ref(44),catalogProof:null,taskId:j.taskId,reviewProofHash:h(80044),receipt:old});
 let k;[s,k]=queue(s);assert.equal(reserve(s,k,{journalRevision:100}),null);assert.equal(reserve(s,k,{journalRevision:99}),null);assert.equal(reserve(s,k,{journalRevision:101,fence:old.fence}),null);assert(reserve(s,k,{journalRevision:101}));
});

test("reconcile cannot lower global D3 fence after another ticket has newer fence",()=>{
 let s=initial(),a,b;[s,a]=queue(s);s=reserve(s,a,{fence:1});[s,b]=queue(s);s=reserve(s,b,{fence:10});
 const old=receipt(s,a,55),rev=100;
 const rec={taskId:a.taskId,packageHash:a.packageHash,leaseId:old.leaseId,fence:5,journalRevision:rev,reconciliationProofHash:h(90055)};
 assert.equal(step(s,"reconcile",rec),null);s=step(s,"reconcile",{...rec,fence:11});
 let c;[s,c]=queue(s);assert.equal(reserve(s,c,{fence:6,journalRevision:101}),null);assert(reserve(s,c,{fence:12,journalRevision:101}));
});
