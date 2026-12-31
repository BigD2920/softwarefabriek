// Embeddable single gallery mount for both the existing launcher and native host.
// No remote page, no private source, no lifecycle approval/dispatch. The host
// supplies the local fixed corpus or uses the same packaged/loopback byte paths.
import { maakGalerij } from "./galerij.mjs";
import { SLEUTEL } from "./kern.mjs";
import { leesCorpus, laadCorpus, voorraadBeeld, maakBeeldResolver } from "./mount-contract.mjs";
const MODULE_ROOT=new URL("./",import.meta.url);
function standaardFetch(pad,opties){
 if(typeof pad!=="string"||!pad.startsWith("./")||pad.includes("%")||pad.includes("\\")||pad.includes("?")||pad.includes("#"))throw Error("Ongeldig bronpad.");
 const url=new URL(pad,MODULE_ROOT);
 if(url.origin!==MODULE_ROOT.origin||!url.href.startsWith(MODULE_ROOT.href))throw Error("Ongeldig bronpad.");
 return fetch(url.href,opties);
}
function beperkteOpslag(adapter){
 return {getItem(k){if(k!==SLEUTEL)throw Error();return adapter.getItem(k);},setItem(k,v){if(k!==SLEUTEL)throw Error();adapter.setItem(k,v);}};
}
/**
 * Only one gallery component is mounted. `corpusTekst` optional exact verified-
 * projection JSON; by default the same local ../ontwerpen/corpus.json and asset
 * paths are fetched relative to this module. The caller must load mount.css and
 * galerij.css. `opslag` optional device Storage-like adapter, enabled only by
 * explicit local checkbox; in-page memory survives switching sections.\n * appId null = full library; only canonical supported app IDs may filter both\n * inventory and resolver scope. Other apps must show an unavailable state by host.
 */
export function monteerOntwerpbibliotheek(container,{corpusTekst=null,fetcher=standaardFetch,opslag=null,appId=null}={}){
 if(!container?.ownerDocument)throw TypeError("Stijlbibliotheekcontainer vereist");
 if(appId!==null&&!["jobhunter","softwarefabriek"].includes(appId))throw TypeError("Geen geverifieerde stijlbibliotheek voor deze app.");
 const appName=appId==="jobhunter"?"JobHunter":appId==="softwarefabriek"?"Softwarefabriek":null;
 const doc=container.ownerDocument,win=doc.defaultView;
 let destroyed=false,component=null,sections=null,scope="not-selected",device=false;
 const controller=new AbortController(), memory=new Map();
 const pageStore=beperkteOpslag({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)});
 const diskStore=opslag&&typeof opslag.getItem==="function"&&typeof opslag.setItem==="function"?beperkteOpslag(opslag):null;
 const e=(tag,txt,cls)=>{const a=doc.createElement(tag);if(txt!==null&&txt!==undefined)a.textContent=txt;if(cls)a.className=cls;return a;};
 const root=e("section",null,"sf-stijlbibliotheek");root.setAttribute("aria-label","Stijlbibliotheek");
 const head=e("header",null,"sl-hero");
 const copy=e("div");copy.append(e("p","SOFTWAREFABRIEK · ONTWERPSTUDIO","sl-kicker"),e("h1",appName?"Stijlbibliotheek · "+appName:"Stijlbibliotheek"),e("p","Verken nieuwe functies, layouts en werkstromen. Kies wat je mooi of handig vindt; alle beelden zijn fictieve concepten, geen werkende productie-app.","sl-sub"));
 const badge=e("span","Concept · Alleen voorkeur","sl-badge");head.append(copy,badge);
 const voorraad=e("div",null,"sl-inventory");voorraad.setAttribute("aria-label","Beschikbare conceptbeelden");
 const info=e("p","Catalogus wordt geverifieerd…","sl-status");info.setAttribute("role","status");info.setAttribute("aria-live","polite");
 const tabs=e("div",null,"sl-tabs");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Soort ontwerpen");
 const kandidaat=e("button","Nieuwe concepten","sl-tab"), gekozen=e("button","Gekozen referenties","sl-tab");
 for(const b of [kandidaat,gekozen]){b.type="button";b.disabled=true;tabs.append(b);}
 const storageToggle=e("input");storageToggle.type="checkbox";storageToggle.disabled=!diskStore;
 const storageLabel=e("label",null,"sl-storage");storageLabel.append(storageToggle,e("span",diskStore?"Bewaar voorkeuren op dit toestel":"Voorkeuren tijdelijk in deze pagina"));
 const controls=e("div",null,"sl-toolbar");controls.append(tabs,storageLabel);
 const note=e("p","Wissel zonder officiële goedkeuring. Ontwerpvoorkeuren geven geen toestemming tot bouw, verzending of provideractie.","sl-note");
 const host=e("div",null,"sl-gallery");
 root.append(head,voorraad,info,controls,note,host);container.append(root);
 function voorraadTeken(){
   voorraad.replaceChildren();
   for(const v of (voorraadBeeld(sections)||[]).filter(v=>!appId||v.appId===appId)){
     const card=e("article",null,"sl-app");card.append(e("h2",v.appId==="jobhunter"?"JobHunter":"Softwarefabriek"));
     const n=e("div",null,"sl-counts");
     for(const [label,value] of [["Gekozen",v.selected],["Kandidaten",v.candidates],["Tot 20 nog nodig",v.missing]]){
       const box=e("div",null,"sl-metric");box.append(e("strong",value===null?"—":String(value)),e("span",label));n.append(box);
     }
     card.append(n,e("p","Doelvoorraad: 20 te beoordelen beelden · gekozen apart · geen officiële lifecycle-status","sl-muted"));voorraad.append(card);
   }
 }
 function teken(){
   if(destroyed||!sections)return;
   component?.vernietig();host.replaceChildren();
   const zichtbareSecties=sections.filter(g=>!appId||g.appId===appId);
   const groepen=zichtbareSecties.filter(g=>g.scope===scope);
   const refs=groepen.filter(g=>g.state==="ready").flatMap(g=>g.items);
   kandidaat.setAttribute("aria-pressed",String(scope==="not-selected"));gekozen.setAttribute("aria-pressed",String(scope==="selected-reference"));
   const unavailable=groepen.filter(g=>g.state==="unavailable").map(g=>g.appId==="jobhunter"?"JobHunter":"Softwarefabriek");
   info.textContent=(scope==="not-selected"?"Nieuwe concepten":"Gekozen referenties")+" · "+refs.length+" geverifieerde beelden"+(unavailable.length?" · Niet beschikbaar: "+unavailable.join(", "):"");
   component=maakGalerij(host,{catalogus:refs,beeldResolver:maakBeeldResolver(zichtbareSecties,scope,fetcher),
     opslag:device?diskStore:pageStore,opslagSoort:device?"apparaat":"pagina"});
 }
 kandidaat.addEventListener("click",()=>{scope="not-selected";teken();});
 gekozen.addEventListener("click",()=>{scope="selected-reference";teken();});
 storageToggle.addEventListener("change",()=>{
   device=!!diskStore&&storageToggle.checked;storageToggle.checked=device;
   note.textContent=device?"Toestelopslag gekozen. Eerdere tijdelijke voorkeuren worden niet automatisch overgeschreven of overgezet.":"Tijdelijke voorkeuren blijven in deze pagina. Geen officiële goedkeuring of provideractie.";
   teken();
 });
 const ready=(async()=>{
   try{
     sections=corpusTekst===null?await laadCorpus(fetcher,controller.signal):leesCorpus(corpusTekst);
     if(!sections)throw Error();
     if(destroyed)return null;
     voorraadTeken();kandidaat.disabled=false;gekozen.disabled=false;
     teken();return {status:"ready",inventory:voorraadBeeld(sections).filter(v=>!appId||v.appId===appId)};
   }catch{
     if(!destroyed){info.textContent="Stijlbibliotheek niet beschikbaar of bron niet geverifieerd. Andere launcheronderdelen blijven werken.";host.replaceChildren(e("p","Geen ongeverifieerde beelden geladen.","sl-empty"));}
     return null;
   }
 })();
 const componentApi=Object.freeze({ready,vernietig(){
   if(destroyed)return;destroyed=true;controller.abort();component?.vernietig();root.remove();
 }});
 return componentApi;
}
export const mountGallery=monteerOntwerpbibliotheek;
