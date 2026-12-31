// Isolated mount for the native Softwarefabriek Ideas tab. No network or production writes.
import { LIMIET, CATEGORIEEN, leesApps, leesDenktank, maakLokaleOpslag, combineer, bewaarConcept, conceptActie, canoniekeActie } from "./kern.mjs";
const STATUS={"idee":"Idee","voorstel":"Voorstel","ja":"Canoniek aanvaard","nee":"Canoniek afgewezen","concept":"Lokaal concept","ter-review":"Lokaal ter review"};
const CATEGORIE={"geld":"Geldidee","apps":"Apps","ai-leven":"AI en leven","vrij":"Vrij"};
const opslagtalen={lokaal:"Lokaal op dit toestel. Geen synchronisatie of publicatie.",sessie:"Opslag niet beschikbaar. Wijzigingen gelden alleen in deze sessie.",ongeldig:"Bewaarde gegevens zijn ongeldig. Ze blijven onaangeroerd; wijzigingen alleen in deze sessie.",conflict:"Opslag is elders gewijzigd. Geen overschrijving; nieuwe wijzigingen alleen in deze sessie."};
export function mountIdeeen(container,{snapshot=null,apps=null,storage=null,now=()=>new Date().toISOString(),makeId=null}={}){
  if(!container||typeof container.replaceChildren!=="function"||!container.ownerDocument)throw new TypeError("Ideeëncontainer ontbreekt");
  const doc=container.ownerDocument, bron=leesDenktank(snapshot), appLijst=leesApps(apps)??[];
  const lokaal=maakLokaleOpslag(storage);
  let selectie=null,zoekterm="",filter="actief",appFilter="",editing=null,serial=0,disposed=false;
  const el=(tag,cls="",t=null)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(t!==null)n.textContent=t;return n};
  const action=(tekst,fn,cls="i-btn")=>{const b=el("button",cls,tekst);b.type="button";b.addEventListener("click",fn);return b};
  const field=(labelText,tag="input",max=0)=>{
    const l=el("label","i-field"),c=el(tag);l.append(el("span","",labelText),c);
    if(max)c.maxLength=max;return {l,c};
  };
  const option=(value,caption)=>{const o=el("option","",caption);o.value=value;return o};
  const appendText=(parent,title,body)=>{if(!body)return;parent.append(el("h4","",title),el("p","i-copy",body))};
  const appNaam=id=>id===null?"Niet getagd":appLijst.find(a=>a.id===id)?.naam??"Onbekende app (lokale tag)";
  const itemKey=i=>i.source+"\0"+i.id;
  const root=el("section","sf-ideeen");
  const header=el("header","i-head");
  const htitle=el("div");htitle.append(el("p","i-kicker","DE SOFTWAREFABRIEK · DENKTANK"),el("h1","","Ideeën"),el("p","i-muted","Bekijk bestaande ideeën en bewaar eigen concepten. Een lokale keuze start geen werk, issue of goedkeuring."));
  const nieuw=action("+ Nieuw concept",()=>openForm(),"i-btn i-primary");
  header.append(htitle,nieuw);
  const notices=el("div","i-notices");
  const sourceNotice=el("p","i-source",bron===null?"Canonieke denktankbron niet beschikbaar. Geen fictieve ideeën geladen.":bron.length+" canonieke ideeën · read-only momentopname van docs/denktank/ideas.json.");
  const storageNotice=el("p","i-storage",opslagtalen[lokaal.modus()]);
  const feedback=el("p","i-feedback");feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
  notices.append(sourceNotice,storageNotice,feedback);
  const form=el("form","i-form");form.hidden=true;
  const formTitle=el("h2","","Nieuw lokaal concept");
  const fTitle=field("Titel","input",LIMIET.title), fProblem=field("Probleem","textarea",LIMIET.problem), fProposal=field("Voorstel","textarea",LIMIET.proposal),fEvidence=field("Bron of bewijs (optioneel)","textarea",LIMIET.evidence),fCost=field("Kosten (optioneel)","input",LIMIET.cost),fRisk=field("Risico (optioneel)","input",LIMIET.risk),fApp=field("App of project","select"),fCategory=field("Categorie","select");
  for(const x of [fTitle,fProblem,fProposal])x.c.required=true;
  fApp.c.append(option("","Niet getagd"));for(const a of appLijst)fApp.c.append(option(a.id,a.naam));
  fCategory.c.append(option("","Niet ingedeeld"));for(const c of CATEGORIEEN)fCategory.c.append(option(c,CATEGORIE[c]));
  const formGrid=el("div","i-form-grid");formGrid.append(fTitle.l,fApp.l,fCategory.l,fProblem.l,fProposal.l,fEvidence.l,fCost.l,fRisk.l);
  const formButtons=el("div","i-actions"),submit=el("button","i-btn i-primary","Bewaar lokaal concept");submit.type="submit";
  formButtons.append(submit,action("Annuleren",()=>{form.hidden=true;editing=null;nieuw.focus()}));
  form.append(formTitle,el("p","i-muted","Privé op dit toestel. Bewerkingen zetten een lokaal voorstel terug naar concept; er wordt niets naar GitHub of een AI gestuurd."),formGrid,formButtons);
  const controls=el("div","i-toolbar");
  const search=field("Zoeken","input",160);search.c.type="search";search.c.placeholder="Titel, auteur of tekst";
  const ff=field("Weergave","select");for(const [v,t] of [["actief","Actieve ideeën"],["voorstel","Voorstellen / ter review"],["beslist","Canonieke besluiten"],["archief","Lokaal archief"],["alles","Alles"]])ff.c.append(option(v,t));
  const fa=field("App","select");fa.c.append(option("","Alle apps"),option("__none","Niet getagd"));for(const a of appLijst)fa.c.append(option(a.id,a.naam));
  controls.append(search.l,ff.l,fa.l);
  const count=el("p","i-count");count.setAttribute("aria-live","polite");
  const grid=el("div","i-grid"), list=el("div","i-list"), detail=el("article","i-detail");
  list.setAttribute("aria-label","Ideeënlijst");detail.setAttribute("aria-label","Geselecteerd idee");
  grid.append(list,detail);root.append(header,notices,form,controls,count,grid);container.replaceChildren(root);
  function openForm(d=null){
    editing=d?.id??null;formTitle.textContent=editing?"Bewerk lokaal concept":"Nieuw lokaal concept";
    fTitle.c.value=d?.title??"";fProblem.c.value=d?.probleem??"";fProposal.c.value=d?.voorstel??"";fEvidence.c.value=d?.bewijs??"";fCost.c.value=d?.kosten??"";fRisk.c.value=d?.risico??"";
    fApp.c.value=appLijst.some(a=>a.id===d?.appId)?d.appId:"";fCategory.c.value=d?.categorie??"";
    form.hidden=false;fTitle.c.focus();
  }
  function save(next,message){
    if(!next||!lokaal.bewaar(next)){feedback.textContent="Niet bewaard: controleer de velden of de lokale capaciteitslimiet. Bestaande gegevens blijven staan.";return false}
    storageNotice.textContent=opslagtalen[lokaal.modus()];feedback.textContent=message+(lokaal.modus()==="lokaal"?"":" Alleen deze sessie.");
    render();return true;
  }
  function idNieuw(){
    if(typeof makeId==="function")return makeId();
    const uuid=globalThis.crypto?.randomUUID?.();return "lokaal-"+(uuid??(Date.now().toString(36)+"-"+(++serial).toString(36)));
  }
  form.addEventListener("submit",e=>{
    e.preventDefault();const id=editing??idNieuw(),stand=lokaal.lees();
    if(editing===null&&stand.drafts.some(d=>d.id===id)){feedback.textContent="Nieuw concept niet bewaard: unieke ID ontbreekt. Probeer opnieuw; bestaande concepten zijn behouden.";return}
    const next=bewaarConcept(stand,{title:fTitle.c.value,probleem:fProblem.c.value,voorstel:fProposal.c.value,bewijs:fEvidence.c.value,kosten:fCost.c.value,risico:fRisk.c.value,appId:fApp.c.value||null,categorie:fCategory.c.value||null},{id,now:now(),apps:appLijst,bewerken:editing!==null});
    if(save(next,"Lokaal concept bewaard.")){form.hidden=true;editing=null;filter="actief";ff.c.value=filter;zoekterm="";search.c.value="";appFilter="";fa.c.value="";selectie="lokaal\0"+id;render();nieuw.focus()}
  });
  const all=()=>combineer(bron,lokaal.lees());
  function visible(i){
    if(filter==="archief"?!i.archief:filter!=="alles"&&i.archief)return false;
    if(filter==="actief"&&i.source==="denktank"&&["ja","nee"].includes(i.status))return false;
    if(filter==="voorstel"&&!["voorstel","ter-review"].includes(i.status)&&!i.review)return false;
    if(filter==="beslist"&&(i.source!=="denktank"||!["ja","nee"].includes(i.status)))return false;
    if(appFilter==="__none"?i.appId!==null:appFilter&&i.appId!==appFilter)return false;
    const hay=[i.title,i.data.author??"",i.data.probleem,i.data.voorstel,i.data.bewijs??"",appNaam(i.appId)].join(" ").toLocaleLowerCase("nl");
    return !zoekterm||hay.includes(zoekterm.toLocaleLowerCase("nl"));
  }
  function render(){
    if(disposed)return;const items=all(), filtered=items.filter(visible);
    if(!filtered.some(i=>itemKey(i)===selectie))selectie=filtered.length?itemKey(filtered[0]):null;
    const orphan=lokaal.lees().annotations.filter(n=>!bron?.some(i=>i.id===n.id&&i.fingerprint===n.fingerprint)).length;
    count.textContent=filtered.length+" zichtbaar · "+items.filter(i=>i.source==="lokaal").length+" lokaal · "+items.filter(i=>i.archief).length+" lokaal gearchiveerd"+(orphan?" · "+orphan+" oudere lokale markeringen behouden, niet toegepast":"");
    list.replaceChildren();
    if(!filtered.length){list.append(el("p","i-empty","Geen ideeën in deze weergave. Wijzig de filters of maak een lokaal concept."))}
    for(const i of filtered){
      const b=action("",()=>{selectie=itemKey(i);render();detail.querySelector("h2")?.focus()},"i-card");
      b.setAttribute("aria-pressed",String(itemKey(i)===selectie));
      b.append(el("span","i-tag",i.source==="lokaal"?"Lokaal concept":"Canonieke denktank"),el("strong","",i.title),el("span","i-muted",STATUS[i.status]+" · "+appNaam(i.appId)+(i.archief?" · Archief":"")));
      if(i.keuze)b.append(el("span","i-local-choice","Lokale voorkeur: "+i.keuze));
      list.append(b);
    }
    const i=filtered.find(x=>itemKey(x)===selectie);renderDetail(i);
  }
  function renderDetail(i){
    detail.replaceChildren();if(!i){detail.append(el("h2","","Geen idee geselecteerd"),el("p","i-muted","Selecteer een idee of maak een nieuw concept."));return}
    const h=el("h2","",i.title);h.tabIndex=-1;
    detail.append(el("p","i-kicker",i.source==="lokaal"?"LOKAAL · GEEN PUBLICATIE":"CANONIEKE DENKTANK · READ-ONLY"),h,
      el("p","i-muted",STATUS[i.status]+" · "+appNaam(i.appId)+(i.categorie?" · "+CATEGORIE[i.categorie]:"")+(i.archief?" · Lokaal archief":"")));
    if(i.source==="denktank")detail.append(el("p","i-source","Bron: docs/denktank/ideas.json · "+i.data.author+" · "+i.data.date));
    else detail.append(el("p","i-source","Bron: eigen lokaal concept · gewijzigd "+i.data.gewijzigd.slice(0,10)));
    appendText(detail,"Probleem",i.data.probleem);appendText(detail,"Voorstel",i.data.voorstel);appendText(detail,"Bron of bewijs",i.data.bewijs);appendText(detail,"Kosten",i.data.kosten);appendText(detail,"Risico",i.data.risico);
    if(i.source==="denktank"){
      const critiques=el("section","i-reviews");critiques.append(el("h4","","Kritiek en steun"),el("p","i-muted",i.data.kritiek.length+" kritiekpunten · "+i.data.steun.length+" steunbetuigingen"));
      for(const k of i.data.kritiek){const q=el("div","i-review");q.append(el("strong","",k.door+" · "+k.date+(k.verwerkt?" · verwerkt":"")),el("p","i-copy",k.tekst));critiques.append(q)}
      if(!i.data.kritiek.length)critiques.append(el("p","i-muted","Nog geen canonieke kritiek beschikbaar."));detail.append(critiques);
    }
    if(i.review)detail.append(el("p","i-local-choice","Lokaal gemarkeerd voor review. Geen reviewer is gestart."));
    if(i.keuze)detail.append(el("p","i-local-choice","Lokale voorkeur: "+i.keuze+". Geen canonieke beslissing of bouwopdracht."));
    const actions=el("div","i-actions");
    const act=(a,v,msg)=>save(i.source==="lokaal"?conceptActie(lokaal.lees(),i.id,a,now()):canoniekeActie(lokaal.lees(),i.data,a,v,appLijst),msg);
    if(i.archief){actions.append(action("Herstel uit lokaal archief",()=>act("herstel",null,"Lokaal hersteld.")));detail.append(actions);return}
    if(i.source==="lokaal"){
      actions.append(action("Bewerk concept",()=>openForm(i.data)));
      if(i.status==="concept")actions.append(action("Markeer ter review",()=>act("review",null,"Lokaal ter review gemarkeerd.")));
      else actions.append(action("Terug naar concept",()=>act("concept",null,"Lokaal terug naar concept.")));
    }else{
      const tag=field("Lokale app-tag","select");tag.c.append(option("","Niet getagd"));for(const a of appLijst)tag.c.append(option(a.id,a.naam));tag.c.value=appLijst.some(a=>a.id===i.appId)?i.appId:"";
      tag.c.addEventListener("change",()=>act("tag",tag.c.value||null,"Lokale app-tag bewaard."));detail.append(tag.l);
      if(i.status==="idee")actions.append(action(i.review?"Verwijder reviewmarkering":"Markeer ter review",()=>act("review",!i.review,"Lokale reviewmarkering bijgewerkt.")));
    }
    if(i.source==="lokaal"?i.status==="ter-review":i.status==="voorstel"){
      actions.append(action("Voorkeur: aanvaarden",()=>act(i.source==="lokaal"?"aanvaarden":"keuze","aanvaarden","Lokale voorkeur bewaard; niets officieel goedgekeurd.")),
        action("Voorkeur: afwijzen",()=>act(i.source==="lokaal"?"afwijzen":"keuze","afwijzen","Lokale voorkeur bewaard; niets officieel afgewezen.")));
      if(i.keuze)actions.append(action("Wis lokale voorkeur",()=>act(i.source==="lokaal"?"wis-keuze":"keuze",null,"Lokale voorkeur gewist.")));
    }
    actions.append(action("Archiveer lokaal",()=>act("archief",null,"Lokaal gearchiveerd. Niets verwijderd.")));
    detail.append(actions,el("p","i-muted","Acties gelden uitsluitend voor dit toestel. De canonieke denktankstatus en reviewregels blijven ongewijzigd."));
  }
  search.c.addEventListener("input",()=>{zoekterm=search.c.value.trim();render()});
  ff.c.addEventListener("change",()=>{filter=ff.c.value;render()});
  fa.c.addEventListener("change",()=>{appFilter=fa.c.value;render()});
  render();
  return Object.freeze({dispose(){disposed=true;if(root.parentNode===container)container.replaceChildren()}});
}
