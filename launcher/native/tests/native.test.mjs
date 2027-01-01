import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile, rm, symlink, readdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { bouwPakket,valideerOntwerpPaden } from "../scripts/pack.mjs";
import { leesBegrensdeRespons } from "../../ontwerpen/mount-contract.mjs";
import { controleerReferentieBytes } from "../../ontwerpen/kern.mjs";
import { maakWerkploegRegister, maakWerkploegBeeld } from "../../werkploeg/kern.mjs";
import { androidPreviewGradle } from "../scripts/android-target.mjs";
import { SYNC_SOORT, SYNC_STATUS, leesVoorkeurProfiel, leesSyncSnapshot, planProfielSync } from "../web/sync-contract.mjs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const bron = pad => readFile(join(ROOT,pad));

test("native entrypoint packs canonical offline UI, no Node server or broad repo copy", async t => {
  const map = await mkdtemp(join(tmpdir(),"sf-native-test-"));
  t.after(() => rm(map,{recursive:true,force:true}));
  // Use exact canonical source fixture; no users' storage.
  for (const pad of ["launcher/index.html","launcher/kern.mjs","launcher/scherm.mjs","apps/overzicht.json",
    "launcher/native/web/native-entry.mjs","launcher/native/web/native-bridge.mjs","launcher/native/web/sync-contract.mjs",
    "launcher/native/web/werkploeg-entry.mjs","launcher/native/web/werkploeg-entry.css","launcher/native/web/native-shell.mjs","launcher/native/web/native-shell.css",
    "launcher/werkploeg-ui/dashboard.mjs","launcher/werkploeg-ui/dashboard.css","launcher/apparatuur/weergave.mjs"]) {
    await mkdir(dirname(join(map,pad)),{recursive:true}); await writeFile(join(map,pad),await bron(pad));
  }
  await writeFile(join(map,"launcher/private-placeholder.txt"),"synthetic unwanted");
  const result = await bouwPakket(map,join(map,"launcher/native"));
  const dist = join(map,"launcher/native/dist");
  const html = await readFile(join(dist,"launcher/index.html"),"utf8");
  assert.match(html,/native-entry\.mjs/);
  assert.match(html,/Synchronisatie nog niet gekoppeld/);
  assert.match(html,/connect-src 'self' ipc:/);
  assert(!html.includes('src="scherm.mjs"'));
  for (const pad of ["launcher/kern.mjs","launcher/scherm.mjs","apps/overzicht.json"]) {
    assert.deepEqual(await readFile(join(dist,pad)),await bron(pad));
  }
  assert.equal(result.galleryMounted,false);
  assert.equal(result.workforceManualAvailable,true);assert.equal(result.styleLibraryAvailable,false);assert.equal(result.ideasAvailable,false);assert.equal(result.sitrepAvailable,false);assert.equal(result.inventoryAvailable,false);
  assert.match(html,/native-shell\.css/);assert.match(html,/werkploeg-ui\/dashboard\.css/);
  await assert.rejects(readFile(join(dist,'launcher/werkploeg-ui/fictieve-fixture.mjs')));
  await assert.rejects(readFile(join(dist,'launcher/werkploeg/kern.mjs')));
  const studio=await import(pathToFileURL(join(dist,'launcher/native-shell.mjs')).href);
  // Native custom protocol may omit length; exact package metadata supplies it only for declared paths while the canonical reader enforces actual size.
  const path="./assets/jobhunter/selected-reference/r01-04-folio/v1/reference.png";
  const files={[path]:{bytes:33,type:"image/png"}};
  let fetchCount=0;let resp;
  const adapter=studio.maakNativeGalerijFetcher(async()=>{fetchCount++;return resp;},files);
  const bytes=new Uint8Array(33);
  for(const [type,size,length] of [["image/png",33,null],["image/png",33,"33"]]){
    resp=new Response(new Uint8Array(size),{headers:{"content-type":type,...(length?{"content-length":length}:{})}});
    assert.equal((await leesBegrensdeRespons(await adapter(path),"image/png",100)).length,33);
  }
  for(const headers of [{},{"content-type":"text/html"},{"content-type":"image/png","content-length":"34"}]){
    resp=new Response(bytes,{headers});await assert.rejects(adapter(path));
  }
  for(const len of [32,34]){
    resp=new Response(new Uint8Array(len),{headers:{"content-type":"image/png"}});
    await assert.rejects(leesBegrensdeRespons(await adapter(path),"image/png",100));
  }
  const header=new Uint8Array(33);header.set([137,80,78,71,13,10,26,10]);const view=new DataView(header.buffer);view.setUint32(8,13);view.setUint32(12,0x49484452);view.setUint32(16,1);view.setUint32(20,1);
  resp=new Response(header,{headers:{"content-type":"image/png"}});
  const read=await leesBegrensdeRespons(await adapter(path),"image/png",100);
  assert.equal(await controleerReferentieBytes(read,{mediaType:"image/png",assetSha256:"0".repeat(64),width:1,height:1}),false);
  const before=fetchCount;await assert.rejects(adapter("https://example.invalid/x"));await assert.rejects(adapter("./assets/../private.png"));assert.equal(fetchCount,before);
  const rawApps=JSON.parse(await readFile(join(dist,'apps/overzicht.json'),'utf8'));
  const portfolio=studio.leesPortefeuille(rawApps);
  assert.equal(portfolio.length,8);assert.equal(portfolio.some(x=>x.id==='launcher'),false);
  assert.equal(studio.veiligeAppLink(portfolio.find(x=>x.id==='hey-lola'),{adressen:{}}),null);
  assert.equal(studio.veiligeAppLink(portfolio[0],{adressen:{[portfolio[0].id]:'javascript:alert(1)'}}),null);
  assert.equal(studio.veiligeAppLink(portfolio[0],{adressen:{[portfolio[0].id]:'https://tauri.localhost./'}}),null);
  assert.equal(studio.leesPortefeuille([{id:'fake',naam:'fake'}]),null);
  assert.equal(studio.veiligeAppLink(portfolio[0],{adressen:{[portfolio[0].id]:'https://example.invalid/app'}}).bron,'Bewaarde koppeling');
  await testStudioLifecycle(studio,rawApps);
  const w=await import(pathToFileURL(join(dist,'launcher/werkploeg-entry.mjs')).href);
  testManualWorkbon(w);
  const manifest = JSON.parse(await readFile(join(dist,"native-build.json"),"utf8"));
  assert(manifest.entries.every(e=>/^[a-f0-9]{64}$/.test(e.sha256)));
  await assert.rejects(readFile(join(dist,"launcher/private-placeholder.txt")));
  await assert.rejects(readFile(join(dist,"launcher/start.mjs")));
  // Pack source for bridge import from exact copied core.
  const bridge = await import(pathToFileURL(join(dist,"launcher/native-bridge.mjs")).href);
  assert.equal(bridge.veiligNativeAdres("https://example.test/a"),"https://example.test/a");
  assert.equal(bridge.veiligNativeAdres("http://localhost:3000"),"http://localhost:3000/");
  for(const bad of ["javascript:alert(1)","https://user:pass@example.test","http://example.test","https://tauri.localhost/","https://ipc.localhost","https://TAURI.localhost./","https://ipc.localhost./","file:///tmp/x","https://example.test/a b","https://example.test/\\a"]) assert.equal(bridge.veiligNativeAdres(bad),null,bad);
  const calls=[],status={textContent:""},win={__TAURI__:{core:{invoke:async (...args)=>calls.push(args)}}};
  const doc={getElementById:()=>status,addEventListener:()=>{}};
  const b=bridge.installeerBridge(win,doc);
  assert.equal(b.mode,"native");
  assert.equal(await b.open("https://example.test"),true);
  assert.deepEqual(calls,[["open_external",{url:"https://example.test/"}]]);
  assert.equal(await b.open("file:///x"),false);
  assert.equal(calls.length,1);
  assert.equal(bridge.leesBekendeApps([{appId:"jobhunter",status:"verified",observationId:"2"}]).status,"verified");
  for(const raw of [[{appId:"other",status:"verified",observationId:"2"}],[{appId:"jobhunter",status:"verified",observationId:"2",path:"fake"}],[{appId:"jobhunter",status:"unverified",observationId:"2"}]])assert.equal(bridge.leesBekendeApps(raw),null);
  assert.equal(await b.openKnown("other","2"),false);assert.equal(await b.openKnown("jobhunter","../path"),false);assert.equal(calls.length,1);
  assert.equal(await b.discoverKnown(),null);assert.deepEqual(calls.at(-1),["discover_known_apps"]);
  assert.equal(await b.openKnown("jobhunter","2"),true);assert.deepEqual(calls.at(-1),["open_known_app",{appId:"jobhunter",observationId:"2"}]);
  for(const [raw,expected] of [[0,0],[100,100],[37,37],[null,null],[-1,null],[101,null],["75",null],[{ramPct:75},null]]){
    const fixture={__TAURI__:{core:{invoke:async(cmd,args)=>{assert.equal(cmd,"read_local_ram_usage");assert.equal(args,undefined);return raw;}}}};
    assert.equal(await bridge.installeerBridge(fixture,doc).readLocalRamUsage(),expected);
  }
  assert.equal(await bridge.installeerBridge({},doc).readLocalRamUsage(),null);
  const backup=JSON.parse(bridge.maakAdresBackup(JSON.stringify({soort:"softwarefabriek-launcher-v1",adressen:{jobhunter:"https://example.test/privaat"},testadressen:{jobhunter:"https://example.test/demo"},wacht:[{app:"jobhunter",tekst:"synthetische privénotitie"}],tellers:{jobhunter:22},volgorde:["jobhunter"],laatst:["jobhunter"]})));
  assert.deepEqual(Object.keys(backup),["soort","adressen","testadressen"]);
  assert(!JSON.stringify(backup).includes("privénotitie"));
  assert.equal(bridge.maakAdresBackup("invalid"),null);
  // A mounted catalog is not silently packaged without a reviewed assetregister.
  const canonical = await bron("launcher/scherm.mjs");
  await writeFile(join(map,"launcher/scherm.mjs"),canonical.toString()+"\nimport './ontwerpen/galerij.mjs';");
  await assert.rejects(bouwPakket(map,join(map,"launcher/native")),/Galerijruntime ontbreekt/);
  // Old successful dist stays present after a failed validation.
  assert.equal(await readFile(join(dist,"launcher/index.html"),"utf8"),html);
  await writeFile(join(map,"launcher/scherm.mjs"),canonical.toString()+"\nimport \"./later-module.mjs\";");
  await assert.rejects(bouwPakket(map,join(map,"launcher/native")),/Runtime-import ontbreekt/);
  await writeFile(join(map,"launcher/scherm.mjs"),canonical);
  await writeFile(join(map,"launcher/index.html"),"no canonical hook");
  await assert.rejects(bouwPakket(map,join(map,"launcher/native")),/Canonical launcher-hook/);
});

test("native bridge missing/failed IPC refuses unsafe browser fallback and external links use same command", async t => {
  const map=await mkdtemp(join(tmpdir(),"sf-bridge-test-")); t.after(()=>rm(map,{recursive:true,force:true}));
  for(const [a,b] of [["launcher/kern.mjs","kern.mjs"],["launcher/native/web/native-bridge.mjs","native-bridge.mjs"]]) await writeFile(join(map,b),await bron(a));
  const bridge=await import(pathToFileURL(join(map,"native-bridge.mjs")).href);
  let browserOpens=0, status={textContent:""}, listener;
  const win={open:()=>browserOpens++};
  const doc={getElementById:()=>status,addEventListener:(type,f)=>{if(type==="click") listener=f;}};
  const b=bridge.installeerBridge(win,doc);
  assert.equal(b.mode,"unavailable");
  assert.equal(await b.open("https://example.test"),false);
  win.open("https://example.test");
  assert.equal(browserOpens,0);
  assert.match(status.textContent,/niet veilig/);
  let prevented=false;
  listener({target:{closest:()=>({href:"https://example.test",hasAttribute:()=>false,getAttribute:()=>"https://example.test",target:"_blank"})},preventDefault:()=>{prevented=true;}});
  assert.equal(prevented,true);
});

const subject="a".repeat(64), other="b".repeat(64);
const prefs={thema:"systeem",taal:"nl",tekstgrootte:100,minderBeweging:false,appVolgorde:["jobhunter","studybuddy"]};
const snap=(profiel=prefs,revision=1,subjectHash=subject)=>({soort:SYNC_SOORT,schemaVersion:1,subjectHash,revision,profiel});
const plan=(basis,lokaal,remote)=>planProfielSync({basis,lokaal,remote,verwachtSubjectHash:subject});

test("same-account future sync contract rejects private fields, unknown account, and stale snapshots",()=>{
  assert.equal(SYNC_STATUS,"niet-gekoppeld");
  assert.deepEqual(leesVoorkeurProfiel(prefs),prefs);
  for(const bad of [{...prefs,adressen:{}},{...prefs,token:"nep"},{...prefs,wacht:["nep"]},{...prefs,appVolgorde:["https://example.test"]},{...prefs,appVolgorde:["jobhunter","jobhunter"]}]) assert.equal(leesVoorkeurProfiel(bad),null);
  assert.equal(leesSyncSnapshot(snap(prefs,1,other),subject),null);
  assert.equal(plan(snap(),snap(),snap(prefs,0)).actie,"geblokkeerd");
  assert.equal(plan(snap(),snap(prefs,2),snap()).actie,"geblokkeerd");
  assert.equal(plan(snap(),snap(),snap({...prefs,thema:"donker"},1)).actie,"geblokkeerd");
  assert.equal(plan(null,snap(),snap()).actie,"geblokkeerd");
});

test("future sync three-way merge predicts CAS only; conflicts never overwrite",()=>{
  const base=snap(), local=snap({...prefs,thema:"donker"}), remote=snap({...prefs,taal:"en"},2);
  assert.deepEqual(plan(base,local,remote),{actie:"voorstel-cas",verwachtRevision:2,subjectHash:subject,profiel:{...prefs,thema:"donker",taal:"en"}});
  assert.equal(plan(base,local,snap({...prefs,thema:"licht"},2)).actie,"conflict");
  assert.deepEqual(plan(base,local,snap({...prefs,thema:"licht"},2)).velden,["thema"]);
  assert.equal(plan(base,base,remote).actie,"download-of-gelijk");
  assert.equal(plan(base,base,base).actie,"download-of-gelijk");
});

test("native config and ACL are isolated, no remote capability, no sync endpoint or old Council id", async()=>{
  const config=JSON.parse(await bron("launcher/native/src-tauri/tauri.conf.json"));
  const acl=JSON.parse(await bron("launcher/native/src-tauri/capabilities/launcher-main.json"));
  assert.equal(config.identifier,"com.bigd2920.softwarefabriek");
  assert.equal(config.build.frontendDist,"../dist");
  assert.equal(config.build.devUrl,undefined);
  assert.deepEqual(config.bundle.targets,["msi","nsis"]);
  assert.equal(config.app.security.csp.includes("https://ipc.localhost"),true);
  assert.equal(config.app.windows[0].url,"launcher/index.html");
  assert.equal(config.app.windows[0].create,false);
  assert.deepEqual(acl.permissions,["allow-open-external","allow-discover-known-apps","allow-open-known-app","updater:default","process:allow-restart","allow-read-local-ram-usage"]);
  assert.deepEqual(acl.windows,["main"]);
  assert.equal(acl.remote,undefined);
  assert.equal(acl.local,true);
  assert.equal(config.bundle.createUpdaterArtifacts,true);
  assert.deepEqual(Object.keys(config.plugins),["updater"]);
  assert.equal(config.plugins.updater.pubkey,"dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEQ5NTk4MjIxMUVDMENDNUUKUldSZXpNQWVJWUpaMmZZQzgxSlJjK1VDc0hPcGh3MXJiNk1YNkpDVjZlaVNQYmJoT0hqQzhTSFoK");
  assert.deepEqual(config.plugins.updater.endpoints,["https://github.com/BigD2920/softwarefabriek/releases/latest/download/latest.json"]);
  assert.equal(JSON.stringify(config).includes("TAURI_SIGNING_PRIVATE_KEY"),false);
  assert.equal(planProfielSync(null).actie,"geblokkeerd");
});

test("native profile registry accepts all canonical app IDs, own launcher may be filtered by UI",async()=>{
  const ids=JSON.parse(await bron("apps/overzicht.json")).map(a=>a.id);
  assert(ids.includes("launcher"));
  assert.equal(leesVoorkeurProfiel({...prefs,appVolgorde:ids}).appVolgorde.length,ids.length);
});
test("Android preview SDK adaptation is explicit and fails closed on unknown template",()=>{
  const template="android {\n    compileSdk = 37\n    defaultConfig {\n        minSdk = 21\n        targetSdk = 37\n    }\n}";
  const a=androidPreviewGradle(template);
  assert.match(a,/compileSdk = 36/); assert.match(a,/targetSdk = 36/); assert.match(a,/minSdk = 21/);
  assert.equal(androidPreviewGradle(a),a);
  assert.throws(()=>androidPreviewGradle(template.replace("targetSdk = 37","targetSdk = 35")),/template gewijzigd/);
  assert.throws(()=>androidPreviewGradle(template+"\ncompileSdk = 37"),/template gewijzigd/);
});

test("native manual export remains disabled until safe handler, even during or after failed canonical import",async t=>{
  const map=await mkdtemp(join(tmpdir(),"sf-backup-slot-"));t.after(()=>rm(map,{recursive:true,force:true}));
  for(const [a,b] of [["launcher/kern.mjs","kern.mjs"],["launcher/native/web/native-bridge.mjs","native-bridge.mjs"]]) await writeFile(join(map,b),await bron(a));
  const bridge=await import(pathToFileURL(join(map,"native-bridge.mjs")).href);
  const uit={disabled:false,onclick:null,setAttribute(){},removeAttribute(){}};
  const doc={getElementById:id=>id==="uit"?uit:null};
  const fail=bridge.vergrendelPriveBackup(doc);
  assert.equal(uit.disabled,true);
  // Canonical module sets legacy handler before its awaited fetch; user cannot click.
  uit.onclick=()=>{throw new Error("unsafe legacy full-state export");};
  assert.equal(uit.disabled,true);
  fail(false);
  assert.equal(uit.disabled,true);assert.equal(uit.onclick,null);
  const succes=bridge.vergrendelPriveBackup(doc);
  uit.onclick=()=>{}; // placeholder for already-installed safe handler
  succes(true);
  assert.equal(uit.disabled,false);
});

function testManualWorkbon(w){
  const now=Date.parse("2026-12-31T18:10:00Z");
  const h=n=>Number(n).toString(16).padStart(64,"0");
  const r=maakWerkploegRegister("coordinator-1",{
    observedAt:now,devices:[{id:"laptop",kind:"laptop",inventoryAt:now,inventoryProof:h(1),heartbeatAt:now,heartbeatProof:h(2),routeKind:"orchestrator-local",routeId:"route-laptop",routeAt:now,routeProof:h(3)}],
    workers:[{id:"worker-1",deviceId:"laptop",family:"familie-a",poolId:"pool-a",roles:["worker"],projectIds:["jobhunter"],capabilities:[{skill:"code",status:"passed",evidenceCount:3,score:85,verifiedAt:now,evidenceHash:h(4)}],inventoryAt:now,inventoryProof:h(5),heartbeatAt:now,heartbeatProof:h(6),activity:"idle",activeTaskId:null}],
    pools:[{id:"pool-a",unit:"dispatch-ticket",status:"available",observedAt:now,proof:h(7),remainingUnits:50,remainingPct:80,resetAt:null,hardFreeStop:true,extraCostMaxEur:0}],
    tasks:[{id:"101",projectId:"jobhunter",requiredSkills:["code"],preferredDeviceId:null,dependsOn:[],priority:50,units:1,scopeHash:h(8),sourceState:"queued",claim:{ref:"refs/claims/101",state:"free",ownerId:null,sha:null,observedAt:now,proof:h(9)}}],
    managerSeats:[{seat:1,workerId:null},{seat:2,workerId:null}]
  },now);
  assert.ok(r,"Exact merged core fixture should be valid");
  const view=maakWerkploegBeeld(r,now),selection={device:"laptop",project:"jobhunter",worker:"worker-1",task:"101"};
  const proposta=w.maakHandmatigeOpdracht(view,selection,now);
  assert.ok(proposta);assert.equal(proposta.url,"https://github.com/BigD2920/softwarefabriek/issues/357");
  assert.match(proposta.prompt,/Taak-ID uit lokale projectie: 101/);
  assert.doesNotMatch(proposta.prompt,/worker-1|route-laptop|scopeHash|api.?key/i);
  assert.equal(w.maakHandmatigeOpdracht(view,{...selection,task:"102"},now),null);
  assert.equal(w.maakHandmatigeOpdracht(view,{...selection,worker:"worker-2"},now),null);
  assert.equal(w.maakHandmatigeOpdracht(view,selection,now+180000),null);
  assert.equal(w.maakHandmatigeOpdracht({...view,mode:"synthetic"},selection,now),null);
  const unknown=structuredClone(view);unknown.workers[0].quotaStatus="unknown";
  assert.equal(w.maakHandmatigeOpdracht(unknown,selection,now),null);
  const blocked=structuredClone(view);blocked.tasks[0].state="reserved";
  assert.equal(w.maakHandmatigeOpdracht(blocked,selection,now),null);
  assert.equal(w.maakHandmatigeOpdracht(null,selection,now),null);
}

async function testStudioLifecycle(studio,rawApps){
  // Strict small DOM fixture for navigation/archive, not a layout/browser claim.
  class El{
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.hidden=false;this.attributes={};this.dataset={};this.value="";this.parent=null;this.ownerDocument=doc;}
    append(...xs){for(const x of xs){if(x.parent)x.remove();this.children.push(x);x.parent=this;}}
    replaceChildren(...xs){for(const x of this.children)x.parent=null;this.children=[];this.append(...xs);}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
    setAttribute(k,v){this.attributes[k]=String(v);}removeAttribute(k){delete this.attributes[k];}focus(){}
    querySelector(q){return all(this).find(x=>q==="header"&&x.tagName==="HEADER"||q==="h1"&&x.tagName==="H1")??null;}
  }
  const all=n=>n.children.flatMap(x=>[x,...all(x)]);
  const doc={createElement:t=>new El(t),createElementNS:(_,t)=>new El(t),querySelector:q=>q==="main"?all(doc.body).find(x=>x.tagName==="MAIN"):null,getElementById:id=>all(doc.body).find(x=>x.id===id)||null};
  doc.body=new El("body");const legacy=new El("main"),hdr=new El("header");legacy.append(hdr);doc.body.append(legacy);
  const calls=[],win={localStorage:{getItem(){return null}},fetch:async()=>({ok:true,json:async()=>rawApps})};
  let reads=0,resolveMeasurement;
  const ui=studio.installeerNativeShell(win,doc,{bridge:{mode:"native",open:async u=>{calls.push(u);return true;},readLocalRamUsage:async()=>{reads++;return new Promise(r=>resolveMeasurement=r);}},fetcher:win.fetch});
  assert.ok(ui);await new Promise(r=>setImmediate(r));
  assert.equal(legacy.hidden,true);assert.equal(all(doc.body).filter(x=>x.className==="sf-app-card").length,8);
  assert.equal(studio.installeerNativeShell(win,doc),null,"Never mount a second shell");
  const card=all(doc.body).find(x=>x.dataset.app==="jobhunter");all(card).find(x=>x.textContent==="Dossier").onclick();
  await Promise.resolve();assert.equal(doc.getElementById("sf-view-appdetail").hidden,false);
  assert.ok(all(doc.getElementById("sf-view-appdetail")).some(x=>x.textContent==="JobHunter"));
  await ui.toon("instellingen");assert.equal(legacy.hidden,true);
  const toggle=all(doc.body).find(x=>x.textContent==="Open oude bediening / koppelingen");
  toggle.onclick();assert.equal(legacy.hidden,false);toggle.onclick();assert.equal(legacy.hidden,true);
  await ui.toon("apparatuur");assert.equal(reads,0,"opening tab never samples RAM");
  const ram=()=>all(doc.getElementById("sf-view-apparatuur")).find(x=>x.textContent==="Meet lokaal RAM eenmalig");
  let pending=ram().onclick();
  assert.equal(reads,1);assert.equal(ram().disabled,true);resolveMeasurement(42);await pending;
  assert.ok(all(doc.body).some(x=>x.textContent?.includes("42% gebruikt (momentopname")));
  pending=ram().onclick();await ui.toon("apps");await ui.toon("apparatuur");resolveMeasurement(99);await pending;
  assert.ok(all(doc.getElementById("sf-view-apparatuur")).some(x=>x.textContent==="RAM-meting: nog niet aangevraagd."));
  assert.equal(reads,2);pending=ram().onclick();resolveMeasurement(null);await pending;
  assert.ok(all(doc.body).some(x=>x.textContent==="RAM-meting niet beschikbaar; status onbekend."));
  assert.deepEqual(calls,[]);ui.destroy();assert.equal(legacy.hidden,false);
}


test("native registry projection supports future verified corpus counts/versions without broadening paths",()=>{
 const items=Array.from({length:22},(_,i)=>({appId:"jobhunter",assetPath:"candidate-"+i+"/v2/reference.png",assetSha256:(i+1).toString(16).padStart(64,"0")}));
 const data={schemaVersion:1,kind:"static-design-corpus",sections:[{appId:"jobhunter",scope:"not-selected",state:"ready",items}]};
 const paths=items.map(x=>"/launcher/ontwerpen/assets/jobhunter/not-selected/"+x.assetPath),reg={assetCount:22,paths};
 assert.equal(valideerOntwerpPaden(reg,data,new Set(["jobhunter"])).size,22);
 assert.throws(()=>valideerOntwerpPaden({...reg,paths:[...paths.slice(1),paths[1]]},data,new Set(["jobhunter"])));
 assert.throws(()=>valideerOntwerpPaden(reg,data,new Set(["other"])));
 assert.throws(()=>valideerOntwerpPaden(reg,{...data,sections:[{...data.sections[0],items:[{...items[0],assetPath:"../secret.png"},...items.slice(1)]}]},new Set(["jobhunter"])));
});
