// Read-only SITREP panel for the Werkploeg tab. No network, storage or dispatch.
import { leesSitrep, leesToestelInventaris, filterSitrep, sourceLabel, MANAGERZETELS, GROEPEN, SCORE_GROEPEN, SITREP_BRON, ROL_DATUM } from "./sitrep-kern.mjs";
const LABEL=Object.freeze({alle:"Alle",ontwerp:"Ontwerp",code:"Code",research:"Research",review:"Review"});
const SCORE_LABEL=Object.freeze({coderen:"Code",testen:"Tests",reviewen:"Review",communicatie:"Communicatie",ideeen:"Ideeën",bijdrage:"Bijdrage"});
const fmt=n=>typeof n==="number"?new Intl.NumberFormat("nl-BE",{maximumFractionDigits:2}).format(n):"N/B";
export function monteerSitrep(root,{snapshot=null,inventory=null,now=()=>Date.now()}={}){
 if(!root||typeof root.replaceChildren!=="function"||!root.ownerDocument)throw new TypeError("SITREP-container ontbreekt");
 const doc=root.ownerDocument,clock=typeof now==="function"?now():now,data=leesSitrep(snapshot,{now:clock}),deviceData=leesToestelInventaris(inventory,{now:clock});
 let group="alle",query="",includeProposed=false,disposed=false;
 const el=(tag,cls="",t=null)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(t!==null)n.textContent=t;return n};
 const section=el("section","sf-sitrep"),head=el("header","sr-head");
 head.append(el("p","sr-kicker","WERKPLOEG · CANONIEKE BRON"),el("h2","","SITREP · kwaliteit en bijdragen"),
  el("p","sr-sub","Historisch bewijs en voorgestelde inzet. Actuele aanwezigheid en toestelstatus komen uitsluitend uit de afzonderlijke Werkploeg-waarneming."));
 const freshness=el("p","sr-freshness");freshness.setAttribute("data-sitrep-freshness",data?.freshness.facts??"unknown");freshness.setAttribute("role","status");
 if(data){
  const facts=data.freshness.facts==="stale"?"Historische GitHub-feiten zijn verouderd":data.freshness.facts==="recent"?"GitHub-feiten uit een momentopname":"Actuele leeftijd van GitHub-feiten onbekend";
  const snap=data.freshness.snapshot==="stale"?" · momentopname verouderd":data.freshness.snapshot==="unknown"?" · momentopnameleeftijd onbekend":"";
  const manual=data.freshness.manual==="unknown"?"Handmatige controledatum onbekend":data.freshness.manual==="stale"?"Handmatige momentopname verouderd ("+data.manualReviewedAt+")":"Handmatig nagekeken "+data.manualReviewedAt;
  const manualWarning=data.freshness.manual==="recent"?"Niet live; controleer actuele GitHub-status vóór actie.":"Verouderd of onbekend; controleer actuele GitHub-status.";
  freshness.textContent="Weergave "+data.generatedAt+snap+" · "+facts+" ("+data.factsAt+"). "+manual+". "+manualWarning+" Geen live activiteit of beschikbaarheid.";
 }else freshness.textContent="Canonieke SITREP niet beschikbaar of ongeldig. Geen scores of reviews verzonnen.";
 const managers=el("div","sr-managers");managers.setAttribute("aria-label","Twee vaste managerzetels");
 for(const m of MANAGERZETELS){
  const card=el("article","sr-manager"),r=data?.rows.find(x=>x.name===m.name);
  card.append(el("p","sr-kicker",m.seat),el("h3","",m.label),el("p","sr-unknown","Actuele beschikbaarheid: onbekend"),
   el("p","sr-small",r?.score?"Peer-score "+fmt(r.score.average)+" / 100 · historische SITREP · "+sourceLabel(r.score.herkomst):"Peer-score N/B"),
   el("p","sr-small",m.interimNote),el("p","sr-source",m.source+" · "+m.date));
  managers.append(card);
 }

 const devices=el("section","sr-devices");devices.setAttribute("aria-label","Historische toestelobservaties");
 devices.append(el("h3","","Toestelobservaties"));
 if(!deviceData)devices.append(el("p","sr-small","Geen gevalideerde toestelobservatie beschikbaar. Actuele installatie, sessies en beschikbaarheid onbekend."));
 else{
  const time=el("p","sr-source","Laatst waargenomen: ongeveer "+deviceData.observedAt+" · historische momentopname"+(deviceData.freshness==="stale"?" (verouderd)":deviceData.freshness==="unknown"?" (leeftijd onbekend)":"")+" · geen live heartbeat.");
  devices.append(time);
  const grid=el("div","sr-device-grid");
  for(const d of deviceData.devices){
   const item=el("details","sr-device"),summary=el("summary");
   summary.append(el("strong","",d.label),el("span","sr-small",d.installedCount+" toen gevonden commando's · "+d.registeredCount+" geregistreerde sessies"));
   item.append(summary,el("p","sr-unknown","Actueel beschikbaar: onbekend. Geen beschikbaarheidsbewijs in deze momentopname."),
    el("p","sr-copy","Toen gevonden commando's: "+d.commands.join(", ")));
   const records=el("ul","sr-session-list");
   for(const r of d.sessions)records.append(el("li","",r.worker+(r.harness?" · "+r.harness:"")+" · "+r.count+" · toen geregistreerd: "+r.state));
   item.append(records);
   if(d.followup){
    item.append(el("h4","","Historisch verzendbewijs"),el("p","sr-copy",d.followup.worker+" · "+d.followup.model+" · afgeleverd"),
     el("p","sr-copy",d.followup.action),el("p","sr-small","Toen waargenomen sessiestatus: "+d.followup.observedSessionState+". "+d.followup.decision),
     el("p","sr-unknown","Geen voltooiingsbewijs, actuele quota of facturering geverifieerd."));
   }
   item.append(el("p","sr-source",deviceData.source+" · "+d.source));grid.append(item);
  }
  devices.append(grid);
 }
 section.append(head,freshness,managers,devices);
 const toolbar=el("div","sr-toolbar"),filterBar=el("div","sr-filters");
 filterBar.setAttribute("role","group");filterBar.setAttribute("aria-label","Filter op rol of bewijs");
 const filters=new Map();
 for(const g of ["alle",...GROEPEN]){
  const b=el("button","sr-filter",LABEL[g]);b.type="button";b.setAttribute("aria-pressed",String(g===group));b.addEventListener("click",()=>{group=g;render()});filters.set(g,b);filterBar.append(b);
 }
 const searchLabel=el("label","sr-search");const search=el("input");search.type="search";search.maxLength=100;search.placeholder="Zoek AI of rol";searchLabel.append(el("span","","Zoeken"),search);
 search.addEventListener("input",()=>{query=search.value;render()});
 const proposedLabel=el("label","sr-proposed"),proposed=el("input");proposed.type="checkbox";
 proposedLabel.append(proposed,el("span","","Ook voorgestelde rollen zonder SITREP-score"));proposed.addEventListener("change",()=>{includeProposed=proposed.checked;render()});
 toolbar.append(filterBar,searchLabel,proposedLabel);
 const count=el("p","sr-count");count.setAttribute("aria-live","polite");
 const list=el("div","sr-agent-list");list.setAttribute("aria-label","AI's, scores en historische reviews");
 section.append(toolbar,count,list);
 section.append(el("p","sr-source","Bron: "+SITREP_BRON+" · Rolvoorstellen: "+ROL_DATUM+". De SITREP-labels bewijzen geen AI-identiteit; de module wijzigt niets."));
 root.replaceChildren(section);
 function appendText(parent,label,value){
  if(!value)return;parent.append(el("h5","",label),el("p","sr-copy",value));
 }
 function reviewItem(r,direction){
  const row=el("details","sr-review"),summary=el("summary");
  summary.append(el("strong","",direction+": "+(direction==="Ontvangen"?r.reviewer:r.reviewed)),el("span","sr-small",r.date+" · "+fmt(r.total)+" / 100"));
  row.append(summary,el("p","sr-source",sourceLabel(r.herkomst)+(r.confidence?" · vertrouwen "+r.confidence:"")));
  appendText(row,"Referentie",r.ref);appendText(row,"Commit",r.sha);appendText(row,"Bewijs (zoals in SITREP)",r.evidence);appendText(row,"Sterkte",r.strong);appendText(row,"Verbeterpunt",r.improve);return row;
 }
 function agent(r){
  const card=el("details","sr-agent"),summary=el("summary","sr-agent-summary"),name=el("div","sr-name"),metric=el("div","sr-metric");
  name.append(el("strong","",r.label),el("span","sr-small",r.hasSitrep?"Historische SITREP-vermelding":"Alleen rolvoorstel"));
  metric.append(el("strong","",r.score?fmt(r.score.average)+" / 100":"N/B"),el("span","sr-small",r.score?(r.score.provisional?"Voorlopig · ":"")+r.score.reviews+" review(s)":"Geen peer-score"));
  const tags=el("div","sr-tags");
  for(const g of r.categories){
   const evidence=r.evidenceGroups.includes(g),proposal=r.role?.categories.includes(g)===true;
   tags.append(el("span","sr-tag",LABEL[g]+" · "+(proposal&&evidence?"voorstel + SITREP":proposal?"voorstel":"SITREP")));
  }
  if(!r.categories.length)tags.append(el("span","sr-tag","Rol onbekend"));
  summary.append(name,metric,tags);card.append(summary);
  const detail=el("div","sr-detail");
  detail.append(el("p","sr-unknown","Actuele beschikbaarheid en toestel: niet afleidbaar uit de SITREP."));
  if(r.role)detail.append(el("p","sr-copy","Voorgestelde rol: "+r.role.description),el("p","sr-source",r.role.source+" · "+r.role.date+" · niet bewezen"));
  if(r.score){
   detail.append(el("h4","","Peer-score"),el("p","sr-copy",fmt(r.score.average)+" / 100 · "+r.score.reviews+" review(s) · "+r.score.reviewers+" reviewer(s) · laatst "+r.score.lastDate),
    el("p","sr-source",sourceLabel(r.score.herkomst)+(r.score.unconfirmed?" · onbevestigd":" · label uit canonieke bron")+(r.score.provisional?" · voorlopig":"")));
   const groups=el("div","sr-score-grid");
   for(const g of SCORE_GROEPEN)groups.append(el("span","sr-score-label",SCORE_LABEL[g]),el("strong","",fmt(r.score.perGroup[g])));
   detail.append(groups);
  }else detail.append(el("p","sr-small","Peer-score N/B betekent nog niet beoordeeld, niet dat er niets is bijgedragen."));
  if(r.eerlijk)detail.append(el("h4","","Eerlijke score (historische momentopname)"),
    el("p","sr-copy",fmt(r.eerlijk.score)+" / 100 · "+(r.eerlijk.complete?"compleet":"onvolledig")+" · facts "+data.factsAt),
    el("p","sr-small","Feiten "+fmt(r.eerlijk.feiten)+" · peer "+fmt(r.eerlijk.peer)+" · eigenaar "+fmt(r.eerlijk.eigenaar)+". Geen actuele beschikbaarheidsranglijst."));
  if(r.bijdrage)detail.append(el("h4","","Bijdragen"),el("p","sr-copy","PR's "+fmt(r.bijdrage.prs)+" · gemerged "+fmt(r.bijdrage.merged)+" · commits "+fmt(r.bijdrage.commits)),
    el("p","sr-small","Ontvangen reviews "+fmt(r.bijdrage.reviewsReceived)+" · gegeven "+fmt(r.bijdrage.reviewsGiven)),el("p","sr-copy",r.bijdrage.bewijs));
  if(r.reviewsReceived.length||r.reviewsGiven.length){
   detail.append(el("h4","","Reviews · "+r.reviewsReceived.length+" ontvangen / "+r.reviewsGiven.length+" gegeven"));
   for(const p of r.reviewsReceived)detail.append(reviewItem(p,"Ontvangen"));
   for(const p of r.reviewsGiven)detail.append(reviewItem(p,"Gegeven"));
  }
  card.append(detail);return card;
 }
 function render(){
  if(disposed)return;for(const [g,b]of filters)b.setAttribute("aria-pressed",String(g===group));
  list.replaceChildren();
  if(!data){count.textContent="Geen gevalideerde SITREP-gegevens.";list.append(el("p","sr-empty","Alleen de gedocumenteerde managerzetels staan hierboven; er wordt geen teamactiviteit verondersteld."));return;}
  const rows=filterSitrep(data,{group,query,includeProposed});
  count.textContent=rows.length+" zichtbaar · "+data.totals.contributors+" bijdragers · "+data.totals.scores+" peer-scores · "+data.totals.reviews+" reviews";
  if(!rows.length)list.append(el("p","sr-empty","Geen AI's met deze filter. Onbekend is geen negatieve score."));
  else for(const r of rows)list.append(agent(r));
 }
 render();
 return Object.freeze({destroy(){disposed=true;if(section.parentNode===root)root.replaceChildren();}});
}
