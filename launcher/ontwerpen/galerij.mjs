// D1-galerijcomponent voor de bestaande launcher. Alleen gevalideerde D1-referenties;
// geen fetch, route, host-URL, tracker, provider of productieactie.
import { SLEUTEL, LIMIET, legeVoorkeuren, leesVoorkeuren, voorkeurVoor,
  zetVoorkeur, wisVoorkeur, exporteerVoorkeuren, controleerReferentieBytes } from "./kern.mjs";
const PAGE=8;
// 24 MP total per render (roughly 96 MB RGBA), including duplicate compare images.
// Real pilot boards fit; reject oversized combinations before resolver calls.
export const PIXELBUDGET=24_000_000;
const DIMENSIES=[["helderheid","Helderheid"],["stijl","Stijl"],["gemak","Gebruiksgemak"]];
const KEUZES=[["","Nog geen voorkeur"],["bewaren","Bewaar als voorkeur"],["meer-zoals-dit","Meer zoals dit"],["verfijnen","Verfijnen"],["afwijzen","Niet mijn stijl"],["uitgesteld","Later bekijken"]];
const REDENEN=[["","Kies een reden"],["afstandelijk","Afstandelijk"],["onduidelijk","Onduidelijk"],["te-druk","Te druk"],["niet-passend","Niet passend"],["onpraktisch","Onpraktisch"],["niet-toegankelijk","Niet toegankelijk"],["te-weinig-vernieuwing","Te weinig vernieuwing"],["anders","Anders (zonder vrije tekst)"]];
const id=t=>typeof t==="string"&&t.length<=LIMIET.id&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t);
const hash=t=>typeof t==="string"&&/^[a-f0-9]{64}$/.test(t);
const v=n=>Number.isSafeInteger(n)&&n>0&&n<=LIMIET.versie;
const px=n=>Number.isSafeInteger(n)&&n>0&&n<=LIMIET.pixels;
const key=r=>[r.appId,r.candidateId,r.version].join(":");
const title=r=>r.candidateId.replace(/^r\d+-\d+-/,"").split("-").map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(" ");
const labelFor=r=>title(r)+" · "+r.appId+" · "+r.roundId+" · "+r.candidateId+" · v"+r.version;

// Defense in depth: verify the small core projection before calling even the
// injected trusted resolver. No arbitrary paths, URLs or content from manifests.
export function valideerCatalogus(refs){
  if(!Array.isArray(refs)||refs.length>LIMIET.entries)return null;
  const seen=new Set(), out=[];
  for(const r of refs){
    if(!r||!id(r.appId)||!id(r.candidateId)||!id(r.roundId)||!v(r.version)||
      !hash(r.assetSha256)||!px(r.width)||!px(r.height)||
      r.referenceOnly!==true||r.functional!=="not-tested"||r.mediaType!=="image/png"||
      !Array.isArray(r.panels)||r.panels.length<1||r.panels.length>2||new Set(r.panels).size!==r.panels.length||
      !r.panels.every(p=>p==="desktop"||p==="mobile")||
      r.assetPath!==r.candidateId+"/v"+r.version+"/reference.png"||
      r.manifestPath!==r.candidateId+"/v"+r.version+"/manifest.json"||
      (r.parentVersion!==null&&(!v(r.parentVersion)||r.parentVersion>=r.version)))return null;
    const k=key(r);
    if(seen.has(k))return null;
    seen.add(k);
    out.push(Object.freeze({appId:r.appId,candidateId:r.candidateId,roundId:r.roundId,version:r.version,
      parentVersion:r.parentVersion,assetSha256:r.assetSha256,assetPath:r.assetPath,manifestPath:r.manifestPath,
      width:r.width,height:r.height,panels:Object.freeze([...r.panels]),mediaType:"image/png",referenceOnly:true,functional:"not-tested"}));
  }
  return out;
}

/**
 * Mount in an existing container. catalogus = array of validated core projections.
 * beeldResolver(ref, {signal}) => Promise<Uint8Array> from the future explicit
 * launcher allowlist; never a URL, HTML, external path, data URI or executable.
 * opslag = explicit Storage-compatible adapter; null means session only.
 * All created object URLs revoked when no longer rendered or on destroy.
 */
export function maakGalerij(container,{catalogus,beeldResolver,opslag=null,opslagSoort="apparaat"}={}){
  if(!container?.ownerDocument)throw new TypeError("Galerijcontainer vereist");
  const doc=container.ownerDocument, win=doc.defaultView;
  const refs=valideerCatalogus(catalogus);
  const known=new Map((refs||[]).map(r=>[key(r),r]));
  let local=legeVoorkeuren(), persistent=!!opslag, destroyed=false, persistedRaw=null;
  let pixelsLeft=PIXELBUDGET;
  let storageMessage=persistent?(opslagSoort==="pagina"?"Voorkeuren blijven alleen in deze open pagina; niet op schijf.":"Voorkeuren blijven op dit apparaat."):"Voorkeuren alleen voor deze sessie.";
  if(persistent){
    try{
      const raw=opslag.getItem(SLEUTEL);
      persistedRaw=raw;
      if(raw!==null){
        const valid=leesVoorkeuren(raw);
        if(!valid){persistent=false;storageMessage="Ongeldige opgeslagen voorkeuren niet overschreven; alleen sessie.";}
        else local=valid;
      }
    }catch{persistent=false;storageMessage="Lokale opslag niet beschikbaar; alleen sessie.";}
  }
  let filterApp="",filterPanel="",filterRound="",onlyFav=false,page=0;
  let compared=new Set(), gen=0, controller=null;
  const uris=new Set();
  const e=(tag,txt,cls)=>{
    const node=doc.createElement(tag);if(txt!=null)node.textContent=txt;if(cls)node.className=cls;return node;
  };
  const button=(txt,fn,cls)=>{
    const b=e("button",txt,cls);b.type="button";b.addEventListener("click",fn);return b;
  };
  const status=e("p",storageMessage,"og-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const root=e("section",null,"sf-ontwerpen");
  root.setAttribute("aria-label","Ontwerpbibliotheek");
  const head=e("header",null,"og-header");
  head.append(e("p","Softwarefabriek / Ontwerpstudio","og-eyebrow"),e("h2","Ontwerpbibliotheek"),
    e("p","Verken referenties, vergelijk twee versies en geef ontwerpvoorkeuren. Beelden zijn statische ontwerpen, niet functioneel getest en geen bouw- of publicatiegoedkeuring."));
  const controls=e("div",null,"og-controls");
  const list=e("div",null,"og-grid");
  const pagination=e("nav",null,"og-pages");pagination.setAttribute("aria-label","Galerijpagina’s");
  const compare=e("section",null,"og-compare");compare.setAttribute("aria-label","Ontwerpen vergelijken");
  const exportBox=e("textarea",null,"og-export");exportBox.readOnly=true;exportBox.hidden=true;
  exportBox.setAttribute("aria-label","Gestructureerde lokale voorkeuren voor alle apps (kopieerbaar)");
  const exportBtn=button("Voorkeuren exporteren (alle apps)",()=>{
    if(exportBox.hidden){
      exportBox.value=exporteerVoorkeuren(local)||"";
      exportBox.hidden=false;exportBox.focus();exportBox.select();
      exportBtn.textContent="Export sluiten";
      say("Export bevat de lokale voorkeuren voor alle apps, ook buiten de huidige appselectie. Alleen zelf kopiëren; geen vrije tekst.");
    }else{
      exportBox.hidden=true;exportBox.value="";exportBtn.textContent="Voorkeuren exporteren (alle apps)";
      exportBtn.focus();
    }
  });
  const count=e("p",null,"og-count");count.setAttribute("role","status");count.setAttribute("aria-live","polite");
  const say=msg=>{status.textContent=msg;};
  function save(next){
    if(!next){say("Voorkeur geweigerd: versie, hash of limiet komt niet overeen.");return false;}
    local=next;
    if(persistent){
      try{
        // Optimistic stale-snapshot detection only. Storage has no atomic CAS:
        // simultaneous writes between getItem/setItem remain possible.
        if(opslag.getItem(SLEUTEL)!==persistedRaw){
          persistent=false;storageMessage="Voorkeuren zijn elders gewijzigd; niets overschreven. Jouw wijziging blijft alleen in deze sessie.";
        }else{
          const nextRaw=JSON.stringify(local);
          opslag.setItem(SLEUTEL,nextRaw);persistedRaw=nextRaw;
        }
      }catch{persistent=false;storageMessage="Opslag geweigerd; wijziging alleen voor deze sessie.";}
    }
    if(!exportBox.hidden)exportBox.value=exporteerVoorkeuren(local)||"";
    say(storageMessage);return true;
  }
  function cleanImages(){
    if(controller)controller.abort();
    for(const url of uris){win.URL.revokeObjectURL(url);}
    uris.clear();controller=null;
  }
  function image(ref,generation,signal){
    const figure=e("figure",null,"og-picture");
    const note=e("p","Beeld laden…","og-image-status");
    figure.append(note);
    if(typeof beeldResolver!=="function"){
      note.textContent="Beeldverbinding nog niet beschikbaar.";return figure;
    }
    const pixels=ref.width*ref.height;
    if(pixels>pixelsLeft){note.textContent="Beeldbudget bereikt. Beperk de selectie of vergelijk minder ontwerpen.";return figure;}
    pixelsLeft-=pixels;
    // Always consume resolver errors locally; never render error internals.
    void (async()=>{
      try{
        const supplied=await beeldResolver(ref,{signal});
        if(destroyed||generation!==gen||signal.aborted)return;
        if(!(supplied instanceof Uint8Array)||supplied.byteLength>LIMIET.png)throw new Error();
        // Copy exact bytes before async digest: the producer cannot mutate after validation.
        const bytes=new Uint8Array(supplied);
        if(!await controleerReferentieBytes(bytes,ref))throw new Error();
        if(destroyed||generation!==gen||signal.aborted)return;
        const blob=new win.Blob([bytes],{type:"image/png"});
        const url=win.URL.createObjectURL(blob);uris.add(url);
        const img=e("img");img.alt=title(ref)+" – statische referentie, "+ref.panels.map(p=>p==="mobile"?"gsm":"desktop").join(" en ");
        img.width=ref.width;img.height=ref.height;img.loading="lazy";img.decoding="async";
        img.addEventListener("error",()=>{
          if(generation!==gen||destroyed)return;
          if(uris.delete(url))win.URL.revokeObjectURL(url);
          figure.replaceChildren(e("p","Beeld kan niet veilig worden weergegeven.","og-image-status"));
        },{once:true});
        img.src=url;figure.replaceChildren(img);
      }catch{
        if(!destroyed&&generation===gen&&!signal.aborted)note.textContent="Beeld niet beschikbaar of niet geverifieerd.";
      }
    })();
    return figure;
  }
  function selector(label,items,changed){
    const l=e("label",null,"og-filter");l.append(e("span",label));
    const s=e("select");for(const [value,name] of items){const o=e("option",name);o.value=value;s.append(o);}
    s.addEventListener("change",()=>{changed(s.value);page=0;render();});l.append(s);controls.append(l);return s;
  }
  function filtered(){
    return (refs||[]).filter(r=>(!filterApp||r.appId===filterApp)&&(!filterRound||r.roundId===filterRound)&&
      (!filterPanel||r.panels.includes(filterPanel))&&(!onlyFav||voorkeurVoor(local,r)?.favoriet));
  }
  const favoriteToggle=e("input");favoriteToggle.type="checkbox";
  favoriteToggle.addEventListener("change",()=>{onlyFav=favoriteToggle.checked;page=0;render();});
  const favLabel=e("label",null,"og-check");favLabel.append(favoriteToggle,e("span","Alleen favorieten"));
  function choiceCard(ref,generation,signal,mini=false){
    const card=e("article",null,mini?"og-card og-card-mini":"og-card");
    card.append(e("h3",title(ref)),e("p",ref.appId+" · "+ref.roundId+" · v"+ref.version,"og-meta"),
      image(ref,generation,signal),e("p",ref.panels.map(p=>p==="desktop"?"Desktop":"Gsm").join(" + ")+" · "+ref.width+" × "+ref.height+" · statische referentie","og-meta"));
    if(mini){
      const pref=voorkeurVoor(local,ref);
      card.append(e("p",DIMENSIES.map(([k,label])=>label+": "+(pref?.scores[k]??"—")).join(" · "),"og-meta"),
        button("Verwijder uit vergelijking",()=>{compared.delete(key(ref));render();compareTitle.focus();}));
      return card;
    }
    const actions=e("div",null,"og-actions");
    const pref=voorkeurVoor(local,ref);
    const fav=button(pref?.favoriet?"★ Favoriet":"☆ Favoriet",()=>{
      if(!save(zetVoorkeur(local,ref,{favoriet:!voorkeurVoor(local,ref)?.favoriet})))return;
      if(onlyFav){render();favoriteToggle.focus();return;}
      updateFavorite();
    });
    function updateFavorite(){
      const on=!!voorkeurVoor(local,ref)?.favoriet;fav.textContent=on?"★ Favoriet":"☆ Favoriet";fav.setAttribute("aria-pressed",String(on));
    }
    fav.setAttribute("aria-label","Favoriet: "+labelFor(ref));updateFavorite();
    const cmp=button(compared.has(key(ref))?"Gekozen":"Vergelijk",()=>{
      if(compared.has(key(ref)))compared.delete(key(ref));
      else if(compared.size===2){say("Vergelijk maximaal twee ontwerpen; verwijder eerst een keuze.");return;}
      else compared.add(key(ref));
      // Re-render list and compare; restore focus to the same action.
      render({k:key(ref),action:"compare"});
    });
    cmp.setAttribute("aria-label","Vergelijk "+labelFor(ref));
    cmp.setAttribute("aria-pressed",String(compared.has(key(ref))));
    actions.append(fav,cmp);card.append(actions);
    const fieldset=e("fieldset",null,"og-ratings");fieldset.append(e("legend","Jouw beoordeling (1–5)"));
    const editors=[];
    for(const [k,label] of DIMENSIES){
      const l=e("label");l.append(e("span",label));
      const s=e("select");s.setAttribute("aria-label",label+" voor "+labelFor(ref));
      for(const val of ["","1","2","3","4","5"]){const o=e("option",val||"—");o.value=val;s.append(o);}
      s.value=pref?.scores[k]??"";
      s.addEventListener("change",()=>{
        if(!save(zetVoorkeur(local,ref,{scores:{[k]:s.value===""?null:Number(s.value)}})))s.value=voorkeurVoor(local,ref)?.scores[k]??"";
        updateCompareRatings();
      });
      editors.push([s,k]);l.append(s);fieldset.append(l);
    }
    card.append(fieldset);
    const l=e("label",null,"og-choice");l.append(e("span","Voorkeur"));
    const sel=e("select");sel.setAttribute("aria-label","Voorkeur voor "+labelFor(ref));
    for(const [val,name] of KEUZES){const o=e("option",name);o.value=val;sel.append(o);}
    sel.value=pref?.keuze??"";
    const redenLabel=e("label",null,"og-reason");redenLabel.append(e("span","Reden (alleen lokale voorkeur)"));
    const reden=e("select");reden.setAttribute("aria-label","Reden voor "+labelFor(ref));
    for(const [val,name] of REDENEN){const o=e("option",name);o.value=val;reden.append(o);}
    reden.value=REDENEN.some(([v])=>v===pref?.afwijzingsreden)?pref.afwijzingsreden:"";
    redenLabel.hidden=sel.value!=="afwijzen";redenLabel.append(reden);
    sel.addEventListener("change",()=>{
      if(sel.value==="afwijzen"){
        redenLabel.hidden=false;
        reden.value="";
        say("Kies eerst een reden. Dit is alleen een lokale ontwerpvoorkeur.");
        reden.focus();return;
      }
      redenLabel.hidden=true;reden.value="";
      if(!save(zetVoorkeur(local,ref,{keuze:sel.value||null,afwijzingsreden:""}))){
        const old=voorkeurVoor(local,ref);sel.value=old?.keuze??"";redenLabel.hidden=sel.value!=="afwijzen";reden.value=old?.afwijzingsreden??"";
      }
    });
    reden.addEventListener("change",()=>{
      if(sel.value!=="afwijzen"||!reden.value||!REDENEN.some(([v])=>v===reden.value))return;
      if(!save(zetVoorkeur(local,ref,{keuze:"afwijzen",afwijzingsreden:reden.value}))){
        const old=voorkeurVoor(local,ref);sel.value=old?.keuze??"";redenLabel.hidden=sel.value!=="afwijzen";reden.value=old?.afwijzingsreden??"";
      }
    });
    l.append(sel);card.append(l,redenLabel);
    const reset=button("Wis mijn voorkeur voor deze versie",()=>{
      if(!save(wisVoorkeur(local,ref)))return;
      if(onlyFav){render();favoriteToggle.focus();return;}
      updateFavorite();for(const [s] of editors)s.value="";sel.value="";reden.value="";redenLabel.hidden=true;updateCompareRatings();
    },"og-reset");
    reset.setAttribute("aria-label","Wis voorkeur voor "+labelFor(ref));card.append(reset);
    if(restore?.k===key(ref)&&restore?.action==="compare")focusNext=cmp;
    return card;
  }
  const compareTitle=e("h3","Vergelijken (0/2)");compareTitle.tabIndex=-1;
  let restore=null,focusNext=null;
  const compareGrid=e("div",null,"og-compare-grid");
  const compareInfo=e("p","Selecteer twee ontwerpen voor een vergelijking.","og-meta");
  compare.append(compareTitle,compareInfo,compareGrid,button("Wis vergelijking",()=>{compared.clear();render();compareTitle.focus();}));
  function updateCompareRatings(){
    // Only update text, never recreate the image or steal focus.
    for(const [i,k] of [...compared].entries()){
      const card=compareGrid.children[i];
      if(!card)continue;
      const pref=voorkeurVoor(local,known.get(k));
      card.children[4].textContent=DIMENSIES.map(([d,label])=>label+": "+(pref?.scores[d]??"—")).join(" · ");
    }
  }
  function render(focus=null){
    if(destroyed)return;restore=focus;focusNext=null;
    cleanImages();pixelsLeft=PIXELBUDGET;const generation=++gen;controller=new AbortController();
    const signal=controller.signal;
    list.replaceChildren();compareGrid.replaceChildren();pagination.replaceChildren();
    if(!refs){
      count.textContent="Catalogus onbruikbaar.";list.append(e("p","Deze catalogus is ongeldig. Er worden geen beelden opgevraagd.","og-empty"));
      return;
    }
    const matches=filtered();
    const max=Math.max(0,Math.ceil(matches.length/PAGE)-1);page=Math.max(0,Math.min(page,max));
    count.textContent=matches.length+" ontwerpen · pagina "+(page+1)+" van "+(max+1);
    if(!matches.length)list.append(e("p",refs.length?"Geen ontwerpen bij deze filters.":"Nog geen ontwerpreferenties beschikbaar.","og-empty"));
    // Reserve comparison images first; remaining budget for the page.
    for(const k of compared)compareGrid.append(choiceCard(known.get(k),generation,signal,true));
    for(const r of matches.slice(page*PAGE,(page+1)*PAGE))list.append(choiceCard(r,generation,signal));
    if(max){
      const prev=button("Vorige",()=>{page--;render();pagination.querySelector("button:not(:disabled)")?.focus();});prev.disabled=page===0;
      const next=button("Volgende",()=>{page++;render();pagination.querySelector("button:not(:disabled)")?.focus();});next.disabled=page===max;
      pagination.append(prev,e("span",(page+1)+" / "+(max+1)),next);
    }
    compareTitle.textContent="Vergelijken ("+compared.size+"/2)";
    compareInfo.textContent=compared.size<2?"Selecteer "+(2-compared.size)+" ontwerp(en) voor een vergelijking.":"Vergelijk de originele volledige beelden en jouw scores; geen kunstmatige uitsnede.";
    focusNext?.focus();restore=null;
  }
  // Optional horizontal swipe over non-interactive image/card area changes page only.
  // No swipe ever saves, approves, rejects or dispatches anything.
  let touchStart=null;
  list.addEventListener("touchstart",ev=>{const t=ev.touches?.[0];touchStart=ev.touches?.length===1&&!ev.target?.closest?.("button,select,input,textarea,a")&&t?{x:t.clientX,y:t.clientY}:null;},{passive:true});
  list.addEventListener("touchcancel",()=>{touchStart=null;},{passive:true});
  list.addEventListener("touchend",ev=>{const from=touchStart;touchStart=null;const t=ev.changedTouches?.[0];if(!from||!t)return;const dx=t.clientX-from.x,dy=t.clientY-from.y;if(Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*1.5)return;const max=Math.max(0,Math.ceil(filtered().length/PAGE)-1),next=Math.max(0,Math.min(max,page+(dx<0?1:-1)));if(next!==page){page=next;render();}},{passive:true});
  const distinct=k=>[...new Set((refs||[]).map(r=>r[k]))].sort().map(v=>[v,v]);
  selector("App",[["","Alle apps"],...distinct("appId")],v=>filterApp=v);
  selector("Ronde",[["","Alle rondes"],...distinct("roundId")],v=>filterRound=v);
  selector("Scherm",[["","Alle schermen"],["desktop","Desktop"],["mobile","Gsm"]],v=>filterPanel=v);
  controls.append(favLabel,exportBtn);
  root.append(head,controls,status,exportBox,count,list,pagination,compare);
  container.append(root);render();
  return Object.freeze({vernietig(){
    if(destroyed)return;destroyed=true;gen++;cleanImages();root.remove();
  }});
}
