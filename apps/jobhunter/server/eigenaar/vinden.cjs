'use strict';
// Pure owner presentation; no RPC, state persistence, real actions or external links.
function maakVinden() {
  const num = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
  const text = s => typeof s === 'string' ? s.trim() : '';
  const norm = s => text(s).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('nl');
  const score = (r,max) => [5,10,100].includes(max) && num(r?.score) !== null && r.score <= max ? r.score : null;
  // Calendar values for sorting, not an inferred instant or timezone.
  function leesDeadline(s) {
    let expliciet=text(s);
    // The tracker can append one explicit Dutch deadline label to descriptive
    // text. Only this exact final marker is accepted; never mine arbitrary dates.
    if(expliciet.length>512)return null;
    const suffix=expliciet.match(/^(.*?)\s*·\s*deadline\s+(\d{4}-\d{2}-\d{2})$/i);
    if(suffix){
      const prefix=suffix[1].trim();
      // Conflicting notices or an additional date/label make the deadline ambiguous.
      const conflict=/deadline|\b(?:startdatum|ingangsdatum|aanvangsdatum|begindatum|sluitingsdatum|einddatum|vervaldatum|onbekend\w*|permanent\w*|doorlopend\w*|onbepaald\w*|onduidelijk\w*|onbeperkt\w*|nvt)\b|(?:start\s+(?:op|vanaf)|ingang\s+(?:op|vanaf)|aanvang\s+(?:op|vanaf)|uiterste\s+datum|niet\s+(?:bekend|bepaald|van\s+toepassing)|(?:geen|zonder)\s+(?:datum|termijn|sluitingstermijn)|open\s+einde|zolang\s+beschikbaar|tot\s+(?:ingevuld|bezet|invulling|nader\s+order)|n\.v\.t\.)/i;
      const andereDatum=/\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\b\d{1,2}\s+(?:jan\w*|feb\w*|mrt|maa\w*|mar\w*|apr\w*|mei|may|jun\w*|jul\w*|aug\w*|sep\w*|okt\w*|oct\w*|nov\w*|dec\w*)\b/i;
      // Only the documented tracker channel prefix family, or a bare marker.
      const kanaalPrefix=prefix===''||/^(?:FORMULIER|MAIL)\s*:\s*\S/i.test(prefix)||/^(?:FORMULIER|MAIL|SITE|UITHANGBORD|KENNIS)$/i.test(prefix);
      if(!kanaalPrefix||conflict.test(prefix)||andereDatum.test(prefix))return null;
      expliciet=suffix[2];
    }
    const m=expliciet.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if(!m)return null;
    const [y,mo,d,h,min,sec]=m.slice(1).map(v=>Number(v??0));
    if(y<2000||y>9999||mo<1||mo>12||d<1||d>31||h>23||min>59||sec>59)return null;
    const t=Date.UTC(y,mo-1,d,h,min,sec),check=new Date(t);
    return check.getUTCFullYear()===y&&check.getUTCMonth()===mo-1&&check.getUTCDate()===d?{waarde:t,tekst:expliciet}:null;
  }
  const deadline=s=>leesDeadline(s)?.waarde??null;
  const deadlineLabel=s=>leesDeadline(s)?.tekst??null;
  function cmp(a,b,descending=false) {
    if(a===null)return b===null?0:1;
    if(b===null)return -1;
    return descending?b-a:a-b;
  }
  function filterSorteer(items,zoek='',sortering='fit',max=5) {
    const woorden=norm(zoek).slice(0,120).split(/\s+/).filter(Boolean);
    const lijst=(Array.isArray(items)?items:[]).filter(r=>r&&woorden.every(w=>
      [r.titel,r.bedrijf,r.gemeente].some(s=>w.length===1 ? norm(s).split(/[^\p{L}\p{N}]+/u).some(t=>t.startsWith(w)) : norm(s).includes(w))));
    const fit=(a,b)=>cmp(score(a,max),score(b,max),true)||
      cmp(deadline(a.deadline),deadline(b.deadline))||cmp(num(a.reistijd_min),num(b.reistijd_min))||
      String(sleutel(a)??'').localeCompare(String(sleutel(b)??''));
    return lijst.sort((a,b)=>{
      switch(sortering){
        case 'reistijd':return cmp(num(a.reistijd_min),num(b.reistijd_min))||fit(a,b);
        case 'loon':return cmp(num(a.loon_van),num(b.loon_van),true)||fit(a,b);
        case 'deadline':return cmp(deadline(a.deadline),deadline(b.deadline))||fit(a,b);
        default:return fit(a,b);
      }
    });
  }
  // The owner projection has id, company and title, but no 'soort' or version.
  // Never invent an identity for indistinguishable duplicate records.
  function sleutel(r){
    if(!r||!['string','number'].includes(typeof r.id)||!String(r.id).trim())return null;
    return JSON.stringify([String(r.id),text(r.bedrijf),text(r.titel)]);
  }
  function index(items) {
    const map=new Map();
    for(const r of Array.isArray(items)?items:[]){
      const k=sleutel(r);if(k!==null)map.set(k,map.has(k)?null:r);
    }
    return map;
  }
  function maakVergelijker(){
    const keys=new Set();
    function herstel(actieve){
      const m=index(actieve);
      for(const k of keys)if(!m.get(k))keys.delete(k);
      return m;
    }
    return {
      kanKiezen(r,actieve){const k=sleutel(r);return k!==null&&!!index(actieve).get(k);},
      gekozen(r){return keys.has(sleutel(r));},
      wissel(r,actieve){
        const m=herstel(actieve),k=sleutel(r);
        if(k===null||!m.get(k))return {ok:false,reden:'Deze vacature is niet uniek herkenbaar voor vergelijking.'};
        if(keys.has(k)){keys.delete(k);return {ok:true};}
        if(keys.size>=2)return {ok:false,reden:'Vergelijk maximaal twee vacatures. Verwijder eerst een keuze.'};
        keys.add(k);return {ok:true};
      },
      verwijder(r){keys.delete(sleutel(r));},
      wis(){keys.clear();},
      rijen(actieve){const m=herstel(actieve);return [...keys].map(k=>m.get(k));}
    };
  }
  function samenvatting(r,max, statusTekst) {
    const loonVan=num(r.loon_van),loonTot=num(r.loon_tot);
    const loon=loonVan!==null&&loonTot!==null?'€'+loonVan+'–€'+loonTot:
      loonVan!==null?'vanaf €'+loonVan:loonTot!==null?'tot €'+loonTot:'Onbekend';
    return [
      ['Bedrijf',text(r.bedrijf)||'Onbekend'],
      ['Gemeente',text(r.gemeente)||'Onbekend'],
      ['Score',score(r,max)===null?'Onbekend':score(r,max)+'/'+max],
      ['Reistijd',num(r.reistijd_min)===null?'Onbekend':r.reistijd_min+' min'],
      ['Loon (tracker)',loon],
      ['Deadline',deadlineLabel(r.deadline)??'Onbekend / niet eenduidig'],
      ['Status',statusTekst(r.status)]
    ];
  }
  function tekenVergelijk(doc,vergelijker,actieve,max,statusTekst,opWijziging){
    const lijst=doc.getElementById('jh-vergelijk-lijst'),kop=doc.getElementById('jh-vergelijk-kop'),
      wis=doc.getElementById('jh-vergelijk-wis'),rijen=vergelijker.rijen(actieve);
    kop.textContent='Vergelijken ('+rijen.length+'/2)';
    wis.disabled=rijen.length===0;lijst.innerHTML='';
    for(const r of rijen){
      const kaart=doc.createElement('article');kaart.className='jh-vergelijk-kaart';
      const h=doc.createElement('h3');h.textContent=text(r.titel)||'Onbekende functie';
      const dl=doc.createElement('dl');
      for(const [label,waarde] of samenvatting(r,max,statusTekst)){
        const dt=doc.createElement('dt'),dd=doc.createElement('dd');dt.textContent=label;dd.textContent=waarde;dl.append(dt,dd);
      }
      const knop=doc.createElement('button');knop.type='button';knop.textContent='Verwijder uit vergelijking';
      knop.setAttribute('aria-label','Verwijder '+(text(r.titel)||'vacature')+' bij '+(text(r.bedrijf)||'bedrijf onbekend')+' uit vergelijking');
      knop.onclick=()=>{vergelijker.verwijder(r);opWijziging();kop.focus?.();};
      kaart.append(h,dl,knop);lijst.appendChild(kaart);
    }
    if(!rijen.length){const p=doc.createElement('p');p.textContent='Kies Vergelijk op maximaal twee vacaturekaarten. Alleen de hier bekende trackerwaarden worden getoond.';lijst.appendChild(p);}
  }
  return {filterSorteer,deadline,deadlineLabel,sleutel,maakVergelijker,samenvatting,tekenVergelijk};
}
const script='window.JHVinden = ('+maakVinden.toString()+')();';
const markup='<section class="jh-vinden" aria-label="Vacatures zoeken en sorteren"><label><span>Zoek functie, bedrijf of gemeente</span><input id="jh-zoek" type="search" maxlength="120" autocomplete="off" placeholder="Zoek vacatures"></label><label><span>Sorteren</span><select id="jh-sorteer"><option value="fit">Beste bekende score</option><option value="reistijd">Kortste bekende reistijd</option><option value="loon">Hoogste bekende loonondergrens</option><option value="deadline">Vroegste bekende deadline</option></select></label><button id="jh-reset" type="button">Wis zoekopdracht en filters</button><p class="jh-vinden-uitleg">Onbekende waarden staan onderaan. Loon: bekende ondergrens, geen schatting. Deadline: datum of eenduidig gelabelde trackerdeadline.</p></section>'+
'<section class="jh-vergelijk" aria-label="Vacaturevergelijking"><div class="jh-vergelijk-kop"><h2 id="jh-vergelijk-kop" tabindex="-1" aria-live="polite">Vergelijken (0/2)</h2><button id="jh-vergelijk-wis" type="button">Wis vergelijking</button></div><p id="jh-vergelijk-melding" role="status" aria-live="polite"></p><div id="jh-vergelijk-lijst" class="jh-vergelijk-lijst"></div></section>';
const css=`
/* Owner-only search and comparison; theme tokens remain authoritative. */
.k-detail>*{width:100%;max-width:1280px}
.jh-vinden,.jh-vergelijk{background:var(--card);border:1px solid var(--line);border-radius:var(--radius,8px);padding:12px;margin-bottom:12px;box-shadow:var(--shadow)}
.jh-vinden{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) auto;gap:8px;align-items:end}
.jh-vinden label{display:grid;gap:4px;font-size:.84rem;color:var(--muted);font-weight:600}
.jh-vinden input,.jh-vinden select{background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px;font:inherit;min-height:44px;width:100%}
.jh-vinden button,.jh-vergelijk button,.jh-vergelijk-knop{min-height:44px;min-width:44px}
.jh-vinden-uitleg{grid-column:1/-1;margin:0;color:var(--muted);font-size:.77rem}
.jh-vinden input:focus-visible,.jh-vinden select:focus-visible,.jh-vergelijk h2:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
.jh-vergelijk-kop{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.jh-vergelijk-kop h2{font:700 1.05rem var(--heading,system-ui);margin:0}
#jh-vergelijk-melding{font-size:.82rem;color:var(--muted);margin:6px 0}
.jh-vergelijk-lijst{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.jh-vergelijk-lijst>p{grid-column:1/-1;margin:0;color:var(--muted);font-size:.84rem}
.jh-vergelijk-kaart{padding:10px;background:var(--bg);border:1px solid var(--line);border-radius:var(--radius,8px);overflow-wrap:anywhere}
.jh-vergelijk-kaart h3{margin:0;font:700 1rem var(--heading,system-ui)}
.jh-vergelijk-kaart dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:4px 8px;font-size:.83rem}
.jh-vergelijk-kaart dt{color:var(--muted)}.jh-vergelijk-kaart dd{margin:0}
.jh-vergelijk-knop{align-self:flex-start;background:var(--chip)}
.jh-vergelijk-knop[aria-pressed=true]{background:var(--acc);color:var(--accink);border-color:var(--acc)}
.k-card-actie{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.k-card-actie button{min-height:44px}
@media(max-width:700px){.jh-vinden{grid-template-columns:1fr}.jh-vergelijk-lijst{grid-template-columns:1fr}.k-card-actie button{flex:1}}
`;
module.exports={...maakVinden(),script,markup,css};
