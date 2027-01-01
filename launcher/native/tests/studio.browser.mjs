// Chromium smoke against exact locally packaged assets. No provider, account,
// private data or real native IPC: the only command is a recorded open stub.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile,mkdir } from "node:fs/promises";
import { join,resolve,dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { bouwPakket } from "../scripts/pack.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const packed=await bouwPakket();
assert.equal(packed.workforceManualAvailable,true);
assert.equal(packed.styleLibraryAvailable,true,"Actual reviewed styles module must be packaged before visual approval");
assert.equal(packed.ideasAvailable,true,"Actual reviewed Ideas module must be packaged before visual approval");
assert.equal(packed.sitrepAvailable,true,"Actual reviewed Sitrep evidence module must be packaged before visual approval");
const dist=join(root,"dist");
const manifest=JSON.parse(await readFile(join(dist,"native-build.json"),"utf8"));
const paths=new Set(manifest.entries.map(e=>e.pad));
const corpus=JSON.parse(await readFile(join(dist,"launcher/ontwerpen/corpus.json"),"utf8"));
const count=(scope,appId=null)=>corpus.sections.filter(x=>x.scope===scope&&x.state==="ready"&&(!appId||x.appId===appId)).reduce((n,x)=>n+x.items.length,0);
const jhNew=count("not-selected","jobhunter"),allNew=count("not-selected"),allChosen=count("selected-reference");const sfNew=count("not-selected","softwarefabriek");assert(jhNew>=20&&sfNew>=20&&allNew>=jhNew+sfNew&&allChosen>0,"Product acceptance: ≥20 verified current concepts per supported app");
const inventory=packed.inventoryAvailable?JSON.parse(await readFile(join(dist,"werkwijze/toestel-inventaris.json"),"utf8")):null;
const mime={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",mjs:"text/javascript; charset=utf-8",js:"text/javascript; charset=utf-8",json:"application/json; charset=utf-8",png:"image/png"};
const server=createServer(async(req,res)=>{
  const path=(req.url??"").split("?")[0].replace(/^\//,"");
  if(req.method!=="GET"||!paths.has(path)){res.writeHead(404).end();return;}
  try{const b=await readFile(join(dist,path));res.writeHead(200,{"content-type":mime[path.split(".").at(-1)]??"application/octet-stream"});res.end(b);}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
  const base="http://127.0.0.1:"+server.address().port;
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];const outbound=[];page.on("pageerror",e=>{errors.push(e.message);console.error("UI error:",e.message);});
  await page.route("**/*",route=>{const url=route.request().url();if(url.startsWith(base+"/"))return route.continue();outbound.push(url);return route.abort();});
  await page.addInitScript(()=>{window.__sfCalls=[];window.__TAURI__={core:{invoke:async(cmd,args)=>{window.__sfCalls.push({cmd,args});if(cmd==="discover_known_apps")return [{appId:"jobhunter",status:"unverified",observationId:null}];if(cmd!=="open_external")throw Error("Unexpected native effect");}}};});
  const screenshot=async(name)=>{if(process.env.NATIVE_SCREENSHOTS_DIR){const dir=resolve(process.env.NATIVE_SCREENSHOTS_DIR);await mkdir(dir,{recursive:true});await page.screenshot({path:join(dir,name+".png"),fullPage:false});if(name.endsWith("-390"))await page.screenshot({path:join(dir,name+"-full.png"),fullPage:true});}};
  const laadGalerij=async()=>{const imgs=await page.locator(".sf-stijlbibliotheek .og-picture img").all();assert.ok(imgs.length>0);for(const img of imgs){await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());assert.ok(await img.evaluate(i=>i.complete&&i.naturalWidth>0));}await page.evaluate(()=>window.scrollTo(0,0));};
  const nav=page.locator(".sf-nav");
  const widthCheck=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"Horizontal page overflow");
  const visible=(id)=>page.locator(id).isVisible();
  await page.goto(base+"/launcher/index.html");
  await page.locator(".sf-app-card").first().waitFor();
  assert.equal(await page.locator(".sf-app-card").count(),8);
  assert.equal(await visible("#uit"),false);assert.equal(await visible("#adres"),false);
  assert.equal(await page.locator("body").innerText().then(s=>s.includes("http://localhost:3000")),false);
  const links=await page.locator(".sf-app-card .sf-primary").all();for(const b of links)assert.equal(await b.isDisabled(),true);
  assert.deepEqual(await page.evaluate(()=>window.__sfCalls.filter(c=>c.cmd!=="discover_known_apps")),[]);
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    await nav.getByRole("button",{name:"Studio",exact:true}).click();
    const featured=page.locator('.sf-app-card[data-app="jobhunter"] .sf-app-preview img');await featured.waitFor();await featured.evaluate(i=>i.decode());assert.ok(await featured.evaluate(i=>i.naturalWidth>0));await widthCheck();await screenshot("studio-"+width);
    await page.locator('.sf-app-card[data-app="jobhunter"]').getByRole("button",{name:"Dossier",exact:true}).click();
    assert.match(await page.locator("#sf-view-appdetail h1").textContent(),/JobHunter/);
    await page.waitForFunction(()=>{const img=document.querySelector(".sf-reference");return img?.complete&&img.naturalWidth>0;});
    assert.equal(await page.locator("#sf-view-appdetail").getByRole("button",{name:"Open app",exact:true}).isDisabled(),true);
    await widthCheck();await screenshot("jobhunter-dossier-"+width);
    await page.getByRole("button",{name:"Bekijk JobHunter-ontwerpen",exact:true}).click();
    await page.locator(".sl-status").filter({hasText:jhNew+" geverifieerde beelden"}).waitFor();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll(".sf-stijlbibliotheek img")).some(i=>i.complete&&i.naturalWidth>0));
    assert.equal(await page.locator(".sl-app").count(),1);for(const card of await page.locator(".og-card").all())assert.match(await card.locator(".og-meta").first().textContent(),/^jobhunter ·/);await laadGalerij();
    await widthCheck();await screenshot("jobhunter-stijlen-"+width);
    await page.getByRole("button",{name:"← Alle ontwerpen",exact:true}).click();
    await page.locator(".sl-status").filter({hasText:allNew+" geverifieerde beelden"}).waitFor();
    assert.equal(await page.locator(".sl-app").count(),2);
    await nav.getByRole("button",{name:"Werkploeg / Porstok"}).click();
    await page.locator(".sf-sitrep").waitFor();
    assert.match(await page.locator("[data-sitrep-freshness]").innerText(),/Historische GitHub-feiten zijn verouderd/);
    assert.ok(await page.locator(".sr-agent-list").count());
    if(inventory){const dev=await page.locator(".sr-devices").innerText();assert.match(dev,/Laatst waargenomen.*historische momentopname.*geen live heartbeat/s);for(const d of inventory.devices){assert.ok(dev.includes(String(d.installedCommands.length)+" toen gevonden commando"));assert.ok(dev.includes(String(d.registeredSessions.total)+" geregistreerde sessies"));}}
    assert.equal(await page.locator(".sr-manager").count(),2);assert.equal(await page.locator(".sf-manager-suit").count(),2);
    assert.equal(await page.locator("[data-werkploeg-ui]").count(),0);
    await widthCheck();await screenshot("werkploeg-"+width);
    await page.getByRole("button",{name:"Porstok / Live werk",exact:true}).click();
    await page.locator("[data-werkploeg-ui]").waitFor();
    assert.match(await page.locator(".wp-source").innerText(),/Geen bron verbonden/);
    if(width===390)await page.locator('[data-wp-focus="managers-toggle"]').click();
    assert.equal(await page.locator(".wp-manager").count(),2);
    assert.equal(await page.locator(".wp-manager").first().isVisible(),true);
    if(width===390)await page.locator('[data-wp-focus="porstok-toggle"]').click();
    assert.equal(await page.locator(".wp-por-button").isDisabled(),true);
    await page.getByRole("button",{name:"Ververs status",exact:true}).click();
    assert.match(await page.locator(".native-werkploeg-status").first().innerText(),/Geen gekoppelde bron/);
    assert.deepEqual(await page.evaluate(()=>window.__sfCalls.filter(c=>c.cmd!=="discover_known_apps")),[]);
    await widthCheck();await screenshot("porstok-"+width);
    await page.getByRole("button",{name:"Ploeg & Sitrep",exact:true}).click();
    assert.equal(await page.locator("[data-werkploeg-ui]").count(),0);
    await nav.getByRole("button",{name:"Stijlbibliotheek"}).click();
    await page.locator(".sl-status").filter({hasText:allNew+" geverifieerde beelden"}).waitFor();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll(".sf-stijlbibliotheek img")).some(i=>i.complete&&i.naturalWidth>0));
    await laadGalerij();await widthCheck();const galleryImage=page.locator(".sf-stijlbibliotheek .og-picture img").first();await galleryImage.waitFor();if(width===1440){const box=await galleryImage.boundingBox();assert.ok(box&&box.y<850,"At least one actual mockup visible on initial desktop screen");}else{const jump=page.getByRole("button",{name:"Bekijk ontwerpen ↓",exact:true});assert.equal(await jump.isEnabled(),true);const box=await jump.boundingBox();assert.ok(box&&box.y<750,"Mobile jump visible before examples");}await screenshot("stijlbibliotheek-kandidaten-"+width);if(width===390){await page.getByRole("button",{name:"Bekijk ontwerpen ↓",exact:true}).click();assert.ok((await galleryImage.boundingBox()).y<800);await screenshot("stijlbibliotheek-images-"+width);}
    await page.getByRole("button",{name:"Gekozen referenties",exact:true}).click();
    await page.locator(".sl-status").filter({hasText:allChosen+" geverifieerde beelden"}).waitFor();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll(".sf-stijlbibliotheek img")).some(i=>i.complete&&i.naturalWidth>0));
    await laadGalerij();await screenshot("stijlbibliotheek-referenties-"+width);
    await nav.getByRole("button",{name:"Ideeën",exact:true}).click();
    await page.locator(".sf-ideeen .i-card").first().waitFor();
    assert.ok(await page.locator(".sf-ideeen .i-card").count()>0);
    await widthCheck();await screenshot("ideeen-"+width);if(width===390){await page.locator(".sf-ideeen .i-card").nth(1).click();assert.ok(await page.evaluate(()=>document.activeElement?.closest(".i-detail")!==null));await screenshot("idee-detail-"+width);}
    await nav.getByRole("button",{name:"Instellingen",exact:true}).click();
    assert.equal(await visible("#uit"),false);
    await page.getByRole("button",{name:"Open oude bediening / koppelingen"}).click();
    assert.equal(await visible("#uit"),true);
    await page.getByRole("button",{name:"Sluit archief"}).click();assert.equal(await visible("#uit"),false);
    await widthCheck();await screenshot("instellingen-"+width);
    assert.equal(await page.locator(".sf-stijlbibliotheek").count(),0);
    assert.equal(await page.locator("[data-werkploeg-ui]").count(),0);
  }
  await nav.getByRole("button",{name:"Werkploeg / Porstok"}).click();
  await page.getByRole("button",{name:"Porstok / Live werk",exact:true}).click();
  await page.getByRole("button",{name:"Open takenlijst",exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>window.__sfCalls.filter(c=>c.cmd!=="discover_known_apps")),[{cmd:"open_external",args:{url:"https://github.com/BigD2920/softwarefabriek/issues/357"}}]);
  // Separate synthetic connection fixture: an existing saved link is opened only on explicit click.
  const linked=await browser.newPage({viewport:{width:1440,height:900}});
  await linked.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await linked.addInitScript(()=>{localStorage.setItem("softwarefabriek-launcher-v1",JSON.stringify({soort:"softwarefabriek-launcher-v1",adressen:{jobhunter:"https://example.invalid/synthetic-linked-app"}}));window.__sfCalls=[];window.__TAURI__={core:{invoke:async(cmd,args)=>{window.__sfCalls.push({cmd,args});if(cmd==="discover_known_apps")return [{appId:"jobhunter",status:"unverified",observationId:null}];}}};});
  await linked.goto(base+"/launcher/index.html");const card=linked.locator('.sf-app-card[data-app="jobhunter"]');await card.waitFor();
  assert.deepEqual(await linked.evaluate(()=>window.__sfCalls.filter(c=>c.cmd!=="discover_known_apps")),[]);assert.equal(await card.getByRole("button",{name:"Open app",exact:true}).isEnabled(),true);
  await card.getByRole("button",{name:"Open app",exact:true}).click();assert.deepEqual(await linked.evaluate(()=>window.__sfCalls.filter(c=>c.cmd!=="discover_known_apps")),[{cmd:"open_external",args:{url:"https://example.invalid/synthetic-linked-app"}}]);await linked.close();
  // A verified native app can request launch only after explicit click and fresh observation.
  const verified=await browser.newPage({viewport:{width:1440,height:900}});
  await verified.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await verified.addInitScript(()=>{window.__sfCalls=[];let serial=0;window.__TAURI__={core:{invoke:async(cmd,args)=>{window.__sfCalls.push({cmd,args});if(cmd==="discover_known_apps")return [{appId:"jobhunter",status:"verified",observationId:String(++serial)}];if(cmd==="open_known_app")return;throw Error("Unexpected native effect");}}};});
  await verified.goto(base+"/launcher/index.html");const nativeCard=verified.locator('.sf-app-card[data-app="jobhunter"]');
  await nativeCard.getByText("Laatst geverifieerde native app · geen live status",{exact:true}).waitFor();
  assert.deepEqual(await verified.evaluate(()=>window.__sfCalls.map(x=>x.cmd)),["discover_known_apps"]);
  await nativeCard.getByRole("button",{name:"Open app",exact:true}).click();
  await verified.waitForFunction(()=>window.__sfCalls.some(x=>x.cmd==="open_known_app"));
  assert.deepEqual(await verified.evaluate(()=>window.__sfCalls.map(c=>c.args===undefined?{cmd:c.cmd}:c)),[{cmd:"discover_known_apps"},{cmd:"discover_known_apps"},{cmd:"open_known_app",args:{appId:"jobhunter",observationId:"2"}}]);
  await verified.close();
  const race=await browser.newPage({viewport:{width:1440,height:900}});
  await race.route("**/*",route=>route.request().url().startsWith(base+"/")?route.continue():route.abort());
  await race.addInitScript(()=>{window.__sfCalls=[];let serial=0;window.__TAURI__={core:{invoke:async(cmd,args)=>{window.__sfCalls.push({cmd,args});if(cmd==="discover_known_apps"){const id=String(++serial);if(serial===2)await new Promise(r=>{window.__releaseObservation=r;});return [{appId:"jobhunter",status:"verified",observationId:id}];}if(cmd==="open_known_app")return;throw Error("Unexpected native effect");}}};});
  await race.goto(base+"/launcher/index.html");const raceCard=race.locator('.sf-app-card[data-app="jobhunter"]');
  await raceCard.getByText("Laatst geverifieerde native app · geen live status",{exact:true}).waitFor();await raceCard.getByRole("button",{name:"Open app",exact:true}).click();
  await race.waitForFunction(()=>typeof window.__releaseObservation==="function");
  await race.locator(".sf-nav").getByRole("button",{name:"Ideeën",exact:true}).click();
  await race.locator(".sf-nav").getByRole("button",{name:"Studio",exact:true}).click();
  await race.evaluate(async()=>{window.__releaseObservation();await new Promise(r=>setTimeout(r,0));});
  assert.equal(await race.evaluate(()=>window.__sfCalls.some(c=>c.cmd==="open_known_app")),false,"No launch after view left and returned");
  await race.close();
  assert.deepEqual(errors,[]);assert.deepEqual(outbound,[]);
  console.log("Integrated native studio Chromium: 1440/390, 8 real registry apps and details, 2 unknown managers plus historical Sitrep, no dispatch, filtered "+jhNew+" and full "+allNew+"/"+allChosen+" verified gallery assets, real canonical Ideas snapshot, archived old controls, fixed manual repo link only.");
}catch(e){if(browser){for(const context of browser.contexts())for(const p of context.pages()){try{console.error("Page state on failure:",(await p.locator("body").innerText()).slice(0,3500));}catch{}}}throw e;}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
