import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { leesSitrep,leesToestelInventaris,filterSitrep,LIMIET,MANAGERZETELS,sourceLabel } from "../werkploeg-ui/sitrep-kern.mjs";
const now=Date.parse("2026-12-31T20:12:00Z");
const score={name:"synthetic-ai",average:0,reviews:1,reviewers:1,provisional:true,unconfirmed:true,herkomst:"zelfgerapporteerd",lastDate:"2026-12-30",perGroup:{coderen:0,reviewen:null}};
const contribution={name:"synthetic-ai",prs:1,merged:0,commits:0,reviewsGiven:0,reviewsReceived:1,bewijs:"Synthetic evidence"};
const review={id:"synthetic-review",reviewer:"reviewer-ai",reviewed:"synthetic-ai",date:"2026-12-30",herkomst:"zelfgerapporteerd",confidence:"middel",total:0,ref:"PR synthetic",sha:"synthetic",evidence:"<script>Synthetic</script>",sterkte:"Synthetic",verbeterpunt:"Synthetic"};
const fair={name:"synthetic-ai",score:0,complete:false,feiten:0,peer:0,eigenaar:null,status:"actief",lastActivity:"2026-12-30T00:00:00Z"};
const fixture=()=>({version:1,generatedAt:"2026-12-31",fair:{factsAt:"2026-12-23T23:46:10.274Z",rows:[{...fair}]},scores:[{...score,perGroup:{...score.perGroup}}],contributors:[{...contribution}],reviews:[{...review}],repoUrl:"https://private.invalid",instructions:[{text:"DO NOT PROJECT"}],recommendations:[{url:"https://private.invalid"}]});
test("actual canonical SITREP parses without inventing scores or current availability",()=>{
 const raw=readFileSync(new URL("../../docs/sitrep/sitrep.json",import.meta.url),"utf8"),x=JSON.parse(raw);
 const d=leesSitrep(raw,{now:Date.parse(x.fair.factsAt)+49*3600000});
 assert.ok(d);assert.equal(d.version,1);assert.deepEqual(d.totals,{contributors:x.contributors.length,scores:x.scores.length,reviews:x.reviews.length});
 assert.equal(d.factsAt,x.fair.factsAt);assert.equal(d.freshness.facts,"stale");
 assert.ok(d.rows.every(r=>r.availability==="unknown"&&r.machine==="unknown"));
 assert.deepEqual(d.managers.map(m=>m.name),["claude","perplexity"]);assert.ok(d.managers.every(m=>m.availability==="unknown"));
 assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.rows));
 for(const s of x.scores){const r=d.rows.find(a=>a.name===s.name);assert.equal(r.score.average,s.average);assert.equal(r.score.herkomst,s.herkomst);}
});
test("dated role proposals have actual document provenance and never pretend to be measured",()=>{
 const doc=readFileSync(new URL("../../werkwijze/agenten.md",import.meta.url),"utf8");
 const managers=readFileSync(new URL("../../werkwijze/5-managers.md",import.meta.url),"utf8");
 assert.match(doc,/Rollen zijn voorstellen/);assert.match(doc,/Gemini CLI \(zoeken, beeld, review\)/);assert.match(managers,/Managers: Claude en Perplexity/);assert.match(managers,/op de stoel van Claude valt \`buffy\`/);
 const d=leesSitrep(fixture(),{now});
 const designs=filterSitrep(d,{group:"ontwerp"});
 assert.ok(designs.some(r=>r.name==="google-ai-studio"&&r.role.proposed&&r.score===null&&r.evidenceGroups.length===0));
 const code=filterSitrep(d,{group:"code"}).find(r=>r.name==="synthetic-ai");assert.ok(code);assert.equal(code.score.average,0);assert.deepEqual(code.evidenceGroups,["code"]);
 assert.ok(filterSitrep(d,{group:"review"}).some(r=>r.name==="reviewer-ai"&&r.evidenceGroups.includes("review")));
 assert.ok(filterSitrep(d,{group:"alle"}).every(r=>r.hasSitrep));assert.ok(filterSitrep(d,{group:"alle",includeProposed:true}).length>filterSitrep(d).length);
 assert.match(MANAGERZETELS[0].interimNote,/Historische melding/);
});
test("malformed, oversize, duplicate, contradictory and future fact records fail closed",()=>{
 for(const bad of [
  {...fixture(),version:2}, {...fixture(),generatedAt:"2026-02-31"},
  {...fixture(),fair:{factsAt:"2027-01-01T00:00:00Z",rows:[]}},
  {...fixture(),scores:[{...score,average:101}]}, {...fixture(),scores:[score,score]},
  {...fixture(),scores:[{...score,perGroup:{unknown:99}}]},
  {...fixture(),contributors:[{...contribution,merged:2}]},
  {...fixture(),reviews:[{...review,reviewer:review.reviewed}]},
  {...fixture(),reviews:[{...review,herkomst:"github-review",sha:"fake"}]},
  {...fixture(),reviews:[review,review]}, {...fixture(),fair:{...fixture().fair,rows:[fair,fair]}}
 ])assert.equal(leesSitrep(bad,{now}),null);
 assert.equal(leesSitrep(" ".repeat(LIMIET.json+1),{now}),null);assert.equal(leesSitrep("{",{now}),null);assert.equal(leesSitrep(null,{now}),null);
});
test("projection ignores unrelated URLs and historical active flags; source confidence and stale date stay explicit",()=>{
 const raw=fixture();raw.scores[0].machine="KNUFFY";raw.scores[0].status="active";const d=leesSitrep(raw,{now});
 const r=d.rows.find(x=>x.name==="synthetic-ai");
 assert.equal(r.availability,"unknown");assert.equal(r.machine,"unknown");assert.equal(r.eerlijk.score,0);assert.equal(r.eerlijk.complete,false);
 assert.equal(r.reviewsReceived[0].evidence,"<script>Synthetic</script>");
 assert.match(sourceLabel(r.reviewsReceived[0].herkomst),/onbevestigd/);
 assert.equal(d.freshness.facts,"stale");assert.ok(d.freshness.factsAgeHours>48);
 assert.equal(leesSitrep(raw,{now:NaN}).freshness.facts,"unknown");
 assert.doesNotMatch(JSON.stringify(d),/private\.invalid|DO NOT PROJECT|KNUFFY|"status":"actief"/);
 assert.equal(raw.fair.rows[0].status,"actief");
});

const inv=()=>({version:1,kind:"historical-observation",observedAt:"2026-12-31T20:15:00Z",timePrecision:"minute-approximate",source:"Synthetic source",notice:"Synthetic history, not live",devices:[
 {id:"laptop",label:"Laptop",installedCommands:["tool-a","tool-b"],registeredSessions:{total:2,rows:[{worker:"Synthetic worker",harness:"tool-a",state:"working",count:1},{worker:"Synthetic worker",state:"exited",count:1}]},availableVerified:0,availability:"unknown",source:"Synthetic metadata"},
 {id:"desktop",label:"Vaste pc",installedCommands:["tool-a"],registeredSessions:{total:1,rows:[{worker:"Second worker",state:"idle",count:1}]},availableVerified:0,availability:"unknown",source:"Synthetic metadata",
 followup:{worker:"Second worker",model:"synthetic/tool-free",action:"Synthetic one dispatch",delivery:"dispatched",observedSessionState:"working",decision:"No result or quota proof",priceEvidence:"https://example.invalid/docs"}}
]});
test("historical device inventory validates aggregate counts, preserves unknown availability and removes price URL",()=>{
 const d=leesToestelInventaris(inv(),{now:Date.parse("2026-12-31T20:30:00Z")});
 assert.ok(d);assert.equal(d.freshness,"historical");assert.deepEqual(d.devices.map(x=>[x.installedCount,x.registeredCount]),[[2,2],[1,1]]);
 assert.ok(d.devices.every(x=>x.availability==="unknown"&&x.availableVerified===0));
 assert.equal(d.devices[1].followup.delivery,"dispatched");assert.doesNotMatch(JSON.stringify(d),/example\.invalid/);
 assert.equal(leesToestelInventaris(inv(),{now:Date.parse("2027-01-03T20:30:00Z")}).freshness,"stale");
 assert.equal(leesToestelInventaris(inv(),{now:Date.parse("2026-12-31T19:00:00Z")}).freshness,"unknown");
});
test("device inventory rejects false availability, hidden device data, duplicate or wrong totals",()=>{
 const bads=[inv(),inv(),inv(),inv(),inv(),inv()];
 bads[0].devices[0].availableVerified=1;bads[1].devices[0].hostname="private";
 bads[2].devices[1].registeredSessions.total=4;
 bads[3].devices[0].registeredSessions.rows[1]={...bads[3].devices[0].registeredSessions.rows[0]};
 bads[4].devices[0].installedCommands.push("tool-a");bads[5].devices[1].followup.delivery="completed";
 for(const bad of bads)assert.equal(leesToestelInventaris(bad),null);
 assert.equal(leesToestelInventaris(" ".repeat(LIMIET.inventory+1)),null);
});
const inventoryPath=new URL("../../werkwijze/toestel-inventaris.json",import.meta.url);
test("actual optional canonical device inventory, when present after its own approved merge",{skip:!existsSync(inventoryPath)},()=>{
 const raw=readFileSync(inventoryPath,"utf8"),canonical=JSON.parse(raw),d=leesToestelInventaris(raw);
 assert.ok(d);assert.equal(d.observedAt,canonical.observedAt);
 assert.deepEqual(d.devices.map(x=>[x.id,x.installedCount,x.registeredCount]),canonical.devices.map(x=>[x.id,x.installedCommands.length,x.registeredSessions.total]));
 assert.ok(d.devices.every(x=>x.availability==="unknown"&&x.availableVerified===0));
});

test("a valid slug matching an inherited Object property never invents a proposed role",()=>{
 const raw=fixture();raw.scores[0].name="constructor";const d=leesSitrep(raw,{now});
 const row=d.rows.find(x=>x.name==="constructor");assert.ok(row);assert.equal(row.role,null);
 assert.deepEqual(row.evidenceGroups,["code"]);assert.deepEqual(row.categories,["code"]);
 assert.equal(row.label,"constructor");
});
test("handmatige controle kent een afzonderlijke datum en exacte 48u-grens",()=>{
 const x={...fixture(),manualReviewedAt:"2026-12-29"};
 const at=Date.parse("2026-12-31T00:00:00Z");
 const recent=leesSitrep(x,{now:at-1}),stale=leesSitrep(x,{now:at});
 assert.equal(recent.manualReviewedAt,"2026-12-29");
 assert.equal(recent.freshness.manual,"recent");assert.equal(stale.freshness.manual,"stale");
 assert.equal(stale.freshness.facts,"stale");
 assert.equal(leesSitrep(x,{now:Date.parse(x.fair.factsAt)+48*3600000}).freshness.facts,"stale");
 assert.equal(leesSitrep({...x,manualReviewedAt:"2027-01-01"},{now:at}).freshness.manual,"unknown");
 assert.equal(leesSitrep({...x,manualReviewedAt:"2026-02-31"},{now:at}).manualReviewedAt,null);
 assert.equal(leesSitrep(x,{now:NaN}).freshness.manual,"unknown");
 assert.equal(leesSitrep(fixture(),{now:at}).freshness.manual,"unknown");
});
