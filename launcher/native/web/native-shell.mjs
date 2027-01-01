import { SLEUTEL, leesStand, legeStand } from "./kern.mjs";
import { veiligNativeAdres } from "./native-bridge.mjs";
import { installeerWerkploeg } from "./werkploeg-entry.mjs";
import { monteerOntwerpbibliotheek, mountIdeeen, monteerSitrep, laadCorpus, maakBeeldResolver, controleerReferentieBytes, nativeGalleryFiles } from "./native-tabs.mjs";
import { maakApparatuurBeeld } from "./apparatuur/weergave.mjs";

const TAKEN="https://github.com/BigD2920/softwarefabriek/issues/357";
const STUDIO="https://github.com/BigD2920/softwarefabriek/issues/469";
const STIJL="https://github.com/BigD2920/softwarefabriek/tree/main/docs/design/templates";
const IDEE="https://github.com/BigD2920/softwarefabriek/tree/main/docs/denktank";
const ARCHIEF="https://github.com/BigD2920/softwarefabriek/tree/main/docs/sitrep";
const APPS={
  "hey-lola":{doc:"https://github.com/BigD2920/HeyLola",icon:"M5 5h14v11H9l-4 4z M9 10h6",task:"https://github.com/BigD2920/HeyLola/issues",tone:"plum"},
  "the-council":{doc:"https://github.com/BigD2920/softwarefabriek/blob/main/docs/THE_COUNCIL.md",icon:"M4 19h16 M6 16v-7 M12 16V4 M18 16v-7",task:TAKEN,tone:"blue"},
  "jobhunter":{doc:"https://github.com/BigD2920/softwarefabriek/tree/main/apps/jobhunter",icon:"M5 7h14v13H5z M9 7V4h6v3 M5 12h14",task:"https://github.com/BigD2920/softwarefabriek/issues/461",tone:"amber"},
  "teampulse":{icon:"M3 12h4l3-6 4 12 3-6h4",task:null,tone:"rose"},
  "studybuddy":{doc:"https://github.com/BigD2920/softwarefabriek/tree/main/apps/studybuddy",icon:"M4 5h6c2 0 2 2 2 2s0-2 2-2h6v14h-6c-2 0-2 1-2 1s0-1-2-1H4z M12 7v13",task:TAKEN,tone:"sage"},
  "sneakpeak":{doc:"https://github.com/BigD2920/softwarefabriek/tree/main/apps/sneakpeak",icon:"M10 5v8a2 2 0 0 0 4 0V5a2 2 0 0 0-4 0 M7 12v1a5 5 0 0 0 10 0v-1 M12 18v3",task:TAKEN,tone:"blue"},
  "webshop-projectplanner":{doc:"https://github.com/BigD2920/softwarefabriek/tree/main/apps/webshop-projectplanner",icon:"M5 5h14v14H5z M8 9h8 M8 13h8 M8 17h4",task:TAKEN,tone:"sage"},
  "tradebot":{icon:"M4 19h16 M6 15l4-4 3 2 5-7",task:"https://github.com/BigD2920/softwarefabriek/issues/448",tone:"amber"}
};
const NAV=[
  ["apps","Studio","M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z"],
  ["werkploeg","Werkploeg / Porstok","M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M5 20v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3"],
  ["apparatuur","Apparatuur","M4 5h16v11H4z M8 21h8 M12 16v5"],
  ["ideeen","Ideeën","M9 18h6 M10 21h4 M8 14a6 6 0 1 1 8 0l-1 2H9z"],
  ["stijl","Stijlbibliotheek","M4 4h16v16H4z M4 15l5-5 4 4 3-3 4 4 M15 8h1"],
  ["instellingen","Instellingen","M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2"]
];
const TXT=(x,max=160)=>typeof x==="string"&&x.trim()&&x.length<=max&&!/[\x00-\x1f\x7f]/.test(x)?x:null;
export function leesPortefeuille(raw){
  if(!Array.isArray(raw)||raw.length>40)return null;
  const ids=new Set(),out=[];
  for(const a of raw){
    if(!a||typeof a!=="object"||typeof a.id!=="string"||ids.has(a.id))return null;ids.add(a.id);
    if(a.id==="launcher")continue;
    if(!Object.hasOwn(APPS,a.id)||!TXT(a.naam,80)||!TXT(a.groep,80)||!TXT(a.wat,300)||!TXT(a.stand,40)||!Number.isSafeInteger(a.voorrang))return null;
    // Do not infer native installations from a repository status or a localhost default.
    const start=typeof a.start==="string"&&a.start.startsWith("https://")?veiligNativeAdres(a.start):null;
    out.push({id:a.id,naam:a.naam,groep:a.groep,wat:a.wat,stand:a.stand,voorrang:a.voorrang,start});
  }
  return out.sort((a,b)=>a.voorrang-b.voorrang||a.naam.localeCompare(b.naam));
}
export function veiligeAppLink(app,stand){
  const bewaard=typeof stand?.adressen?.[app.id]==="string"?veiligNativeAdres(stand.adressen[app.id]):null;
  if(bewaard)return {url:bewaard,bron:"Bewaarde koppeling"};
  if(app.start)return {url:app.start,bron:"Registerlink · niet gecontroleerd"};
  return null;
}
// Tauri static protocol may omit length/charset; use exact immutable package metadata, never arbitrary paths.
export function maakNativeGalerijFetcher(fetcher,files){
  return async(path,opts={})=>{
    const admissible=typeof path==="string"&&(path==="./corpus.json"||/^\.\/assets\/[a-z0-9]+(?:-[a-z0-9]+)*\/(?:selected-reference|not-selected)\/[a-z0-9]+(?:-[a-z0-9]+)*\/v[1-9][0-9]*\/reference\.png$/.test(path));
    const item=admissible&&files&&Object.hasOwn(files,path)?files[path]:null;if(!item||!Number.isSafeInteger(item.bytes)||item.bytes<1||item.bytes>2*1024*1024||!["image/png","application/json; charset=utf-8"].includes(item.type))throw Error("Onbekend pakketbeeld");
    const target=new URL("./ontwerpen/"+path.slice(2),import.meta.url),res=await fetcher(target,{...opts,redirect:"error",credentials:"same-origin"});
    const type=res.headers.get("content-type")?.toLowerCase(),length=res.headers.get("content-length");
    if(res.status!==200||res.redirected||res.url&&new URL(res.url).href!==target.href||!(type===item.type||item.type.startsWith("application/json")&&type==="application/json")||length!==null&&length!==String(item.bytes)||!res.body)throw Error("Onbekende pakketrespons");
    const headers=new Headers({"content-type":item.type,"content-length":String(item.bytes)});return {status:200,redirected:false,headers,body:res.body};
  };
}
export function installeerNativeShell(win,doc,{bridge,fetcher=win.fetch?.bind(win),opslag}={}){
  if(opslag===undefined)try{opslag=win.localStorage;}catch{opslag=null;}
  const archiefMain=doc.querySelector("main");if(!archiefMain||doc.getElementById("sf-native-shell"))return null;const oudeVerborgen=archiefMain.hidden;
  const el=(tag,c,txt)=>{const a=doc.createElement(tag);if(c)a.className=c;if(txt!==undefined)a.textContent=txt;return a;};
  const add=(a,...items)=>{a.append(...items);return a;};
  const svg=path=>{const ns="http://www.w3.org/2000/svg",s=doc.createElementNS(ns,"svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("fill","none");s.setAttribute("stroke","currentColor");s.setAttribute("stroke-width","1.7");s.setAttribute("stroke-linecap","round");s.setAttribute("stroke-linejoin","round");s.setAttribute("aria-hidden","true");const p=doc.createElementNS(ns,"path");p.setAttribute("d",path);s.append(p);return s;};
  const btn=(txt,fn,cls="sf-btn")=>{const b=el("button",cls,txt);b.type="button";b.onclick=fn;return b;};
  const shell=el("div","sf-shell");shell.id="sf-native-shell";
  const nav=el("nav","sf-nav");nav.setAttribute("aria-label","Softwarefabriek navigatie");
  const brand=add(el("div","sf-brand"),el("span","sf-logo","SF"),add(el("div","sf-brand-text"),el("strong","","Softwarefabriek"),el("small","","Persoonlijke studio")));
  const navlist=el("div","sf-navlist");const navbuttons=new Map();
  for(const [id,title,path] of NAV){const b=btn("",()=>{if(id==="stijl"){styleApp=null;if(current==="stijl"&&activeStyleApp!==null){gallery?.vernietig?.();gallery=null;current="";}}void toon(id);},"sf-navitem");b.append(svg(path),el("span","",title));b.setAttribute("aria-controls","sf-view-"+id);navbuttons.set(id,b);navlist.append(b);}
  const railFoot=add(el("div","sf-nav-foot"),el("span","sf-dot"),el("span","","Lokaal · preview"));
  nav.append(brand,navlist,railFoot);
  const work=el("main","sf-work");work.id="sf-native-content";
  const top=el("header","sf-top");const crumb=el("span","sf-crumb","Softwarefabriek / Studio");
  const local=add(el("span","sf-local"),el("span","sf-dot"),el("span","","Op dit toestel · niet gesynchroniseerd"));
  top.append(crumb,local);work.append(top);
  const views=new Map();
  for(const [id,title] of NAV){const v=el("section","sf-view");v.id="sf-view-"+id;v.hidden=true;v.setAttribute("aria-label",title);views.set(id,v);work.append(v);}
  const detail=el("section","sf-view");detail.id="sf-view-appdetail";detail.hidden=true;detail.setAttribute("aria-label","Appdossier");views.set("appdetail",detail);work.append(detail);
  const feedback=el("p","sf-feedback","");feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");work.append(feedback);
  shell.append(nav,work);archiefMain.hidden=true;doc.body.append(shell);
  let current="",apps=null,rawApps=null,appLoad=null,fout=false,query="",group="",workforce=null,sitrep=null,sitrepHost=null,porstokHost=null,teamTabs=null,gallery=null,ideas=null,closed=false,token=0;
  let archiefOpen=false,selectedApp=null,styleApp=null,activeStyleApp=null,previewUrl=null,previewAbort=null,knownApp=null,knownBusy=false,knownRead=0;
  const galleryFetcher=maakNativeGalerijFetcher(fetcher,nativeGalleryFiles);
  function stopPreview(){previewAbort?.abort();previewAbort=null;if(previewUrl){win.URL.revokeObjectURL(previewUrl);previewUrl=null;}}
  async function laadVoorbeeld(slot,appId,expectedView="appdetail"){
    if(appId!=="jobhunter"||typeof laadCorpus!=="function"){slot.textContent="Geen geverifieerd ontwerpvoorbeeld beschikbaar.";return;}
    const ac=new AbortController();previewAbort=ac;
    try{const sections=await laadCorpus(galleryFetcher,ac.signal),group=sections.find(g=>g.appId===appId&&g.scope==="selected-reference"&&g.state==="ready"),ref=group?.items.find(i=>i.candidateId==="r01-04-folio");if(!ref)throw Error();const bytes=await maakBeeldResolver(sections,"selected-reference",galleryFetcher)(ref,{signal:ac.signal});if(!await controleerReferentieBytes(bytes,ref)||ac.signal.aborted||closed||current!==expectedView||(expectedView==="appdetail"&&selectedApp!==appId)||previewAbort!==ac)return;
      previewUrl=win.URL.createObjectURL(new Blob([bytes],{type:"image/png"}));const img=el("img","sf-reference");img.src=previewUrl;img.alt="Gekozen JobHunter-ontwerpreferentie Folio";img.width=ref.width;img.height=ref.height;slot.replaceChildren(img,el("small","","Folio · gekozen visuele referentie, geen draaiende app"));
    }catch{if(!ac.signal.aborted&&previewAbort===ac)slot.textContent="Ontwerpvoorbeeld kon niet veilig worden geladen.";}
  }
  const stand=()=>{try{return leesStand(opslag?.getItem(SLEUTEL))??legeStand();}catch{return legeStand();}};
  const nativeKnown=app=>app.id==="jobhunter"&&knownApp?.status==="verified";
  async function ontdekBekendeApp({render=true}={}){const serial=++knownRead;let next=null;try{next=await bridge?.discoverKnown?.();}catch{}if(closed||serial!==knownRead)return null;knownApp=next;if(render){if(current==="apps")appsView();else if(current==="appdetail")appDetail();}return next;}
  async function openBekendeApp(appId){
    if(closed||knownBusy||appId!=="jobhunter"||knownApp?.status!=="verified"||typeof bridge?.openKnown!=="function")return;
    const view=current,selected=selectedApp,viewGeneration=token;knownBusy=true;
    try{const actual=await ontdekBekendeApp({render:false});if(closed||token!==viewGeneration||current!==view||(view==="appdetail"&&selectedApp!==selected))return;
      if(actual?.status!=="verified"){if(view==="apps")appsView();else appDetail();feedback.textContent="Native koppeling niet meer geverifieerd. Niets geopend.";return;}
      const ok=await bridge.openKnown(appId,actual.observationId);if(!closed)feedback.textContent=ok?"Openaanvraag voor geverifieerde app verstuurd; werking nog niet bevestigd.":"Native app kon niet veilig worden geopend. Geen automatische uitwijkroute.";
    }catch{if(!closed)feedback.textContent="Native app kon niet veilig worden geopend.";}finally{knownBusy=false;}
  }
  const open=async url=>{
    if(closed||typeof bridge?.open!=="function"){feedback.textContent="Openen niet beschikbaar in deze preview.";return false;}
    try{const ok=await bridge.open(url);feedback.textContent=ok?"Link geopend in de doelapp; werking nog niet bevestigd.":"Openen is niet gelukt.";return ok===true;}catch{feedback.textContent="Openen is niet gelukt.";return false;}
  };
  const pageHead=(eyebrow,title,sub,extra=null)=>{
    const text=add(el("div","sf-page-title"),el("span","sf-kicker",eyebrow),el("h1","",title),el("p","sf-sub",sub));
    const h=add(el("header","sf-pagehead"),text);if(extra)h.append(extra);return h;
  };
  function appsView(){
    const v=views.get("apps"),s=stand();v.replaceChildren();
    const hero=pageHead("WERKRUIMTE  /  STUDIO","Jouw Softwarefabriek","Een plek voor je apps, AI-team, ideeën en visuele bibliotheek.",btn("Open takenlijst",()=>void open(TAKEN)));hero.className+=" sf-portfolio-hero";const identity=el("span","sf-hero-identity","SF / 01");identity.setAttribute("aria-hidden","true");hero.append(identity);v.append(hero);
    const pulse=add(el("section","sf-work-pulse"),add(el("div","sf-pulse-text"),el("span","sf-pulse-kicker","WERKSTATUS"),el("strong","","Live status onbekend"),el("p","","Geen geverifieerde toestel- of workerverbinding. Historische Sitrep-gegevens zijn apart zichtbaar.")),btn("Bekijk Werkploeg / Porstok",()=>void toon("werkploeg"),"sf-btn"));
    v.append(pulse);
    const stats=el("div","sf-stats");
    for(const [n,title,caption] of [[apps?.length??"—","Apps in jouw Studio","Launcher zelf niet dubbel; privé-app alleen placeholder"],[apps?.filter(a=>a.stand==="in gebruik").length??"—","In gebruik","Status volgens projectregister, geen installatiemeting"],[apps?.filter(a=>veiligeAppLink(a,s)).length??"—","Openbare of bewaarde koppelingen","Bereikbaarheid nog niet bevestigd"]])stats.append(add(el("article","sf-stat"),el("span","sf-stat-label",title),el("strong","",String(n)),el("small","",caption)));
    v.append(stats);
    const tools=el("div","sf-toolbar");const search=el("input","sf-search");search.type="search";search.placeholder="Zoek een app";search.setAttribute("aria-label","Zoek een app");search.value=query;
    const groepen=[...new Set((apps??[]).map(a=>a.groep))];const sel=el("select","sf-select");sel.setAttribute("aria-label","Filter appgroep");
    for(const g of ["",...groepen]){let o=el("option","",g||"Alle projecten");o.value=g;sel.append(o);}sel.value=group;
    tools.append(search,sel,btn("Ververs appkoppelingen",()=>void ontdekBekendeApp(),"sf-btn"));v.append(tools);
    const grid=el("div","sf-app-grid");v.append(grid);
    function tekenKaarten(){
      stopPreview();grid.replaceChildren();
      if(fout){grid.append(el("p","sf-empty","Appregister kon niet veilig worden geladen. Gebruik de openbare takenlijst."));return;}
      if(!apps){grid.append(el("p","sf-empty","Appregister wordt geladen."));return;}
      const q=query.toLocaleLowerCase("nl-BE");const filtered=apps.filter(a=>(!group||a.groep===group)&&(!q||(a.naam+" "+a.groep+" "+a.wat).toLocaleLowerCase("nl-BE").includes(q)));
      if(!filtered.length){grid.append(el("p","sf-empty","Geen apps bij deze zoekopdracht."));return;}
      for(const app of filtered){
        const info=APPS[app.id],link=veiligeAppLink(app,stand());const card=el("article","sf-app-card");card.dataset.app=app.id;card.dataset.tone=info.tone;if(app.id==="jobhunter")card.dataset.featured="true";
        const icon=el("span","sf-app-icon");icon.dataset.tone=info.tone;icon.append(svg(info.icon));
        card.append(add(el("div","sf-cardhead"),icon,el("span","sf-pill","Project · "+app.stand)));
        card.append(el("span","sf-group",app.groep),add(el("h2",""),btn(app.naam,()=>openAppDossier(app.id),"sf-card-title")),el("p","sf-card-copy",app.wat));
        const source=el("p","sf-link-state",nativeKnown(app)?"Laatst geverifieerde native app · geen live status":link?link.bron+" · geen installatiebewijs":app.id==="jobhunter"?"Native installatie niet geverifieerd":"Nog geen geverifieerde koppeling");
        card.append(source);
        const row=el("div","sf-card-actions");
        if(nativeKnown(app))row.append(btn("Open app",()=>void openBekendeApp(app.id),"sf-btn sf-primary"));
        else if(link)row.append(btn("Open app",()=>void open(link.url),"sf-btn sf-primary"));
        else {const b=btn("Open app",()=>{},"sf-btn sf-primary");b.disabled=true;row.append(b);}
        row.append(btn("Dossier",()=>openAppDossier(app.id),"sf-btn sf-secondary"));
        if(!info.task)card.append(el("span","sf-private","Privé-app · geen openbare bron"));
        card.append(row);if(app.id==="jobhunter"&&typeof laadCorpus==="function"){const preview=el("figure","sf-reference-box sf-app-preview","Ontwerpvoorbeeld laden…");card.append(preview);void laadVoorbeeld(preview,app.id,"apps");}grid.append(card);
      }
    }
    search.oninput=()=>{query=search.value;tekenKaarten();};sel.onchange=()=>{group=sel.value;tekenKaarten();};tekenKaarten();
    v.append(add(el("aside","sf-note"),el("strong","","Nog geen koppeling?"),el("p","","Apps openen alleen wanneer een koppeling bekend is. Niets start vanzelf. Geavanceerde koppelingen staan onder Instellingen.")));
  }
  function openAppDossier(id){if(!apps?.some(a=>a.id===id))return;selectedApp=id;if(current==="appdetail")appDetail();else void toon("appdetail");}
  function appDetail(){
    stopPreview();const v=views.get("appdetail"),app=apps?.find(a=>a.id===selectedApp);v.replaceChildren();
    if(!app){v.append(pageHead("STUDIO","Appdossier","App niet gevonden."));return;}
    const info=APPS[app.id],link=veiligeAppLink(app,stand());
    v.append(btn("← Alle apps",()=>void toon("apps"),"sf-btn sf-secondary"));
    v.append(pageHead("APPDOSSIER  /  "+app.groep.toUpperCase(),app.naam,app.wat));
    const top=el("div","sf-detail-grid");
    const start=el("article","sf-detail-card sf-detail-start");
    const icon=el("span","sf-app-icon");icon.dataset.tone=info.tone;icon.append(svg(info.icon));
    start.append(icon,el("h2","","Openen"),el("span","sf-pill","Repo · "+app.stand),
      el("p","",nativeKnown(app)?"Laatst geverifieerde native app · geen live status. Openen vereist je klik.":link?link.bron+" · bereikbaarheid en installatie nog niet bevestigd.":"Geen geverifieerde koppeling. We starten of installeren niets op de achtergrond."));
    const openButton=btn("Open app",()=>{if(nativeKnown(app)){void openBekendeApp(app.id);return;}const l=veiligeAppLink(app,stand());if(l)void open(l.url);},"sf-btn sf-primary");openButton.disabled=!link&&!nativeKnown(app);start.append(openButton);
    const bron=el("article","sf-detail-card");bron.append(el("h2","","Werkdossier"),el("p","","De bestaande repository en taakbron blijven leidend. Status is een momentopname, geen live installatiecontrole."));
    if(info.doc)bron.append(btn("Open documentatie",()=>void open(info.doc)));
    if(info.task)bron.append(btn("Open taken",()=>void open(info.task)));
    if(!info.doc&&!info.task)bron.append(el("p","sf-card-copy","Geen openbare bron voor deze app."));
    const ontwerp=el("article","sf-detail-card sf-detail-design");ontwerp.append(el("h2","","Ontwerp & stijlen"),el("p","",app.id==="jobhunter"?"Gekozen referenties en nieuwe concepten zijn beschikbaar in de canonieke Stijlbibliotheek.":"Voor deze app is geen gevalideerde eigen ontwerpcollectie bevestigd."));
    const preview=el("figure","sf-reference-box","Ontwerpvoorbeeld laden…");ontwerp.append(preview);void laadVoorbeeld(preview,app.id);
    ontwerp.append(btn(app.id==="jobhunter"?"Bekijk JobHunter-ontwerpen":"Bekijk de Stijlbibliotheek",()=>{styleApp=app.id==="jobhunter"?app.id:null;void toon("stijl");}));
    const ideeen=el("article","sf-detail-card");ideeen.append(el("h2","","Ideeën voor deze app"),el("p","","De canonieke ideeënbron heeft nog geen bevestigde app-tags. Open de algemene Denktank; filter daar op expliciet lokaal getagde ideeën."));
    ideeen.append(btn("Open algemene ideeën",()=>void toon("ideeen")));
    top.append(start,bron,ontwerp,ideeen);v.append(top);
  }
  function legeView(id,eyebrow,title,sub,url,label,extra){
    const v=views.get(id);v.replaceChildren();v.append(pageHead(eyebrow,title,sub));
    const box=add(el("section","sf-empty-panel"),el("span","sf-empty-mark","·"),el("h2","","Bron nog niet verbonden"),el("p","",extra));
    if(url)box.append(btn(label,()=>void open(url)));v.append(box);
  }
  function settings(){
    const v=views.get("instellingen");v.replaceChildren();
    v.append(pageHead("BEHEER","Instellingen","Lokale gegevens en geavanceerde functies. Geen verborgen achtergrondtaken."));
    const cards=el("div","sf-setting-grid");
    cards.append(add(el("article","sf-setting-card"),el("h2","","Synchronisatie"),el("p","","Deze preview is lokaal. De account- en toestelkoppeling is nog niet geverifieerd; er worden geen voorkeuren of gegevens automatisch tussen apparaten gedeeld."),el("span","sf-pill","Niet gekoppeld")));
    cards.append(add(el("article","sf-setting-card"),el("h2","","Werkploeg & Porstok"),el("p","","Uitsluitend handmatig openen. Geen Hey Lola-autostart, agentstart of geplande achtergrondrondes. Zonder echte geverifieerde bron is de uitvoerroute vergrendeld."),el("span","sf-pill","Handmatig")));
    const archive=add(el("article","sf-setting-card sf-archive-card"),el("h2","","Archief & geavanceerd"),el("p","","Bestaande launcherbediening blijft bewaard als naslag en voor bestaande privé-koppelingen. Geen consolelogbestanden gelezen, verplaatst of verwijderd."));
    const toggle=btn("Open oude bediening / koppelingen",()=>{archiefOpen=!archiefOpen;archiefMain.hidden=!archiefOpen;toggle.setAttribute("aria-expanded",String(archiefOpen));toggle.textContent=archiefOpen?"Sluit archief":"Open oude bediening / koppelingen";});
    toggle.setAttribute("aria-expanded","false");archive.append(toggle,btn("Open publiek Sitrep-archief",()=>void open(ARCHIEF)));
    const legacy=el("div","sf-archive");legacy.append(archiefMain);archiefMain.hidden=true;archive.append(legacy);archiefOpen=false;cards.append(archive);v.append(cards);
  }
  function kiesTeam(id){
    if(current!=="werkploeg"||!teamTabs)return;const live=id==="porstok";sitrepHost.hidden=live;porstokHost.hidden=!live;
    teamTabs.overview.setAttribute("aria-pressed",String(!live));teamTabs.live.setAttribute("aria-pressed",String(live));
    if(live)workforce?.open();else workforce?.close();
  }
  async function toon(id){
    if(closed||!views.has(id)||current===id)return;
    const t=++token;
    if(current==="appdetail"||current==="apps")stopPreview();
    if(current==="werkploeg"){workforce?.close();sitrep?.destroy?.();sitrep=null;if(sitrepHost)sitrepHost.replaceChildren();}
    if(current==="stijl"){gallery?.vernietig?.();gallery=null;activeStyleApp=null;}
    if(current==="ideeen"){ideas?.dispose?.();ideas=null;}
    if(current==="instellingen"){archiefOpen=false;archiefMain.hidden=true;}
    current=id;feedback.textContent="";
    for(const [key,v] of views)v.hidden=key!==id;
    for(const [key,b] of navbuttons){if(key===id||(id==="appdetail"&&key==="apps"))b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}
    crumb.textContent="Softwarefabriek / "+(id==="appdetail"?"Appdossier":NAV.find(a=>a[0]===id)[1]);
    if(id==="apps")appsView();
    if(id==="appdetail")appDetail();
    if(id==="werkploeg"){
      const v=views.get(id);
      if(!sitrepHost){
        const tabs=el("div","sf-team-tabs"),overview=btn("Ploeg & Sitrep",()=>kiesTeam("sitrep"),"sf-btn"),live=btn("Porstok / Live werk",()=>kiesTeam("porstok"),"sf-btn");
        tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Werkploeg onderdelen");tabs.append(overview,live);teamTabs={overview,live};
        v.append(pageHead("WERKRUIMTE / AI-TEAM","Werkploeg","Twee managerzetels, historische kwaliteit en actuele werkstatus zonder aannames."),tabs);
        sitrepHost=el("div","sf-evidence");porstokHost=el("div","sf-live-pane");v.append(sitrepHost,porstokHost);
        workforce=installeerWerkploeg(win,doc,{host:porstokHost,onTerug:()=>void toon("apps"),openRepo:bridge?.mode==="native"?bridge.open:null});
      }
      kiesTeam("sitrep");sitrepHost.replaceChildren();
      if(typeof monteerSitrep!=="function"){sitrepHost.append(el("p","sf-empty","Historisch Sitrep-bewijs is nog niet gebundeld."));}
      else{let snapshot=null,inventory=null;try{const r=await fetcher(new URL("../docs/sitrep/sitrep.json",import.meta.url));if(r?.ok)snapshot=await r.json();}catch{}try{const r=await fetcher(new URL("../werkwijze/toestel-inventaris.json",import.meta.url));if(r?.ok)inventory=await r.json();}catch{}if(closed||t!==token)return;
        try{sitrep=monteerSitrep(sitrepHost,{snapshot,inventory});for(const card of sitrepHost.querySelectorAll(".sr-manager")){const icon=el("span","sf-manager-suit");icon.append(svg("M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M4 21v-6a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v6z M9 10l3 4 3-4 M12 14l-2 5 2 2 2-2z"));card.prepend(icon);}}
        catch{sitrepHost.append(el("p","sf-empty","Sitrep-bron kon niet veilig worden weergegeven."));}
      }
    }
    if(id==="apparatuur"){
      const v=views.get(id);v.replaceChildren();
      const beeld=maakApparatuurBeeld(null);
      v.append(pageHead("TOESTEL","Apparatuur","Alleen lezen: scherm, toetsenbord en muis, audio, microfoon, camera, verbinding en temperaturen."),el("p","Geen gekoppelde bron; overige status onbekend. Alleen op verzoek wordt lokaal RAM gemeten.","sf-source-note"));
      const lijst=el("ul","sf-apparatuur-lijst");
      for(const r of beeld.rijen)lijst.append(el("li","",`${r.naam}: ${r.label} — ${r.detail}`));
      v.append(lijst);
      const meters=el("ul","sf-apparatuur-meters");
      for(const m of beeld.meters)meters.append(el("li","",`${m.naam}: ${m.waarde===null?m.label:`${m.waarde}${m.eenheid}`}`));
      v.append(meters);
      const ramResult=el("p","sf-source-note","RAM-meting: nog niet aangevraagd.");
      ramResult.setAttribute("role","status");
      const ramButton=btn("Meet lokaal RAM eenmalig",async()=>{
        ramButton.disabled=true;ramResult.textContent="RAM wordt gemeten…";
        let value=null;
        try{value=await bridge?.readLocalRamUsage?.();}catch{}
        if(closed||t!==token)return;
        ramResult.textContent=Number.isInteger(value)&&value>=0&&value<=100
          ? `RAM op dit toestel, eenmalige meting: ${value}% gebruikt (momentopname, geen live status).`
          : "RAM-meting niet beschikbaar; status onbekend.";
        ramButton.disabled=false;
      });
      if(bridge?.mode!=="native"||typeof bridge?.readLocalRamUsage!=="function")ramButton.disabled=true;
      v.append(ramButton,ramResult);
    }
    if(id==="stijl"){
      if(typeof monteerOntwerpbibliotheek!=="function"){legeView(id,"CREATIEF","Stijlbibliotheek","Referenties, nieuwe ontwerpen en je voorkeuren.",STIJL,"Open bronbibliotheek","De gevalideerde ontwerpbron wordt pas gemonteerd nadat het volledige pakket klaar is.");}
      else {const v=views.get(id);v.replaceChildren();activeStyleApp=styleApp;if(activeStyleApp){v.append(btn("← Alle ontwerpen",()=>{styleApp=null;gallery?.vernietig?.();gallery=null;current="";void toon("stijl");},"sf-btn sf-secondary"));}const mount=el("div","sf-tab-mount");v.append(mount);try{const jump=btn("Bekijk ontwerpen ↓",()=>{const grid=mount.querySelector(".og-grid");if(!grid)return;grid.tabIndex=-1;grid.focus({preventScroll:true});grid.scrollIntoView({block:"start"});},"sf-btn sf-primary");jump.disabled=true;const acties=add(el("div","sf-style-actions"),jump,el("p","sf-source-note","Tijdelijke voorkeuren vervallen bij het verlaten van deze tab; kies in de bibliotheek bewust voor bewaren op dit toestel."));v.insertBefore(acties,mount);const m=monteerOntwerpbibliotheek(mount,{opslag,appId:styleApp,fetcher:galleryFetcher});gallery=m;styleApp=null;const klaar=await m.ready;if(closed||t!==token){m.vernietig();return;}jump.disabled=!klaar;}catch{if(!closed&&t===token)feedback.textContent="Ontwerpbron niet beschikbaar; geen voorbeeldvervanging.";}}
    }
    if(id==="ideeen"){
      if(typeof mountIdeeen!=="function"){legeView(id,"DENKTANK","Ideeën","Ideeën, voorstellen en beslissingen op basis van de bestaande bron.",IDEE,"Open Denktank-bron","Het gevalideerde ideeënonderdeel wordt pas getoond als het volledig is gebundeld.");}
      else {const v=views.get(id);v.replaceChildren();v.append(el("p","sf-source-note","Gebundelde canonieke momentopname · geen live synchronisatie."));const mount=el("div","sf-tab-mount");v.append(mount);try{await appLoad;if(closed||t!==token)return;let snapshot=null;try{const r=await fetcher(new URL("../docs/denktank/ideas.json",import.meta.url));if(r?.ok)snapshot=await r.json();}catch{}if(closed||t!==token)return;const m=mountIdeeen(mount,{snapshot,apps:rawApps,storage:opslag});if(closed||t!==token){m?.dispose?.();return;}ideas=m;}catch{if(!closed&&t===token)feedback.textContent="Ideeënbron niet beschikbaar.";}}
    }
    if(id==="instellingen")settings();
    work.scrollTop=0;win.scrollTo?.(0,0);const h=views.get(id).querySelector("h1");if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
  }
  async function laad(){
    if(typeof fetcher!=="function"){fout=true;if(current==="apps")appsView();return;}
    try{const r=await fetcher(new URL("../apps/overzicht.json",import.meta.url));if(!r?.ok)throw Error("Geen register");const raw=await r.json(),next=leesPortefeuille(raw);if(!next)throw Error("Ongeldig register");if(closed)return;apps=next;rawApps=raw;}
    catch{if(closed)return;fout=true;}
    if(current==="apps")appsView();
    if(typeof bridge?.discoverKnown==="function")await ontdekBekendeApp();
  }
  void toon("apps");appLoad=laad();
  return Object.freeze({toon,destroy(){
    if(closed)return;closed=true;token++;stopPreview();workforce?.destroy();sitrep?.destroy?.();gallery?.vernietig?.();ideas?.dispose?.();archiefMain.hidden=true;
    doc.body.append(archiefMain);archiefMain.hidden=oudeVerborgen;shell.remove();
  }});
}
