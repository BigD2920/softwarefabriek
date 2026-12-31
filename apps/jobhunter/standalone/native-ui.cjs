'use strict';
// Local native shell adapter. No Google WebView sign-in, no remote page, no
// tracking data in storage. Demo is explicit and session-only.
function nativeUI(win,doc){
  const demo=win.location.hash==='#demo';let screen='jobs';
  const favorites=new Set();
  const get=id=>doc.getElementById(id);
  const api=()=>win.__TAURI__?.core?.invoke;
  const demoRecords=()=>[
    {id:'demo-a',titel:'Logistiek coördinator',bedrijf:'Fictieve Haven',gemeente:'Voorbeeldstad',status:'concept_wacht',score:5,reistijd_min:18,loon_van:3400,loon_tot:4100,kanaal:'Formulier',deadline:'FORMULIER: fictieve route · deadline 2027-01-10',brief:'Fictief concept: ik wil bijdragen aan een overzichtelijke, veilige logistieke planning.'},
    {id:'demo-b',titel:'Procesplanner',bedrijf:'Voorbeeld Atelier',gemeente:'Demodorp',status:'concept_wacht',score:4,reistijd_min:26,loon_van:3200,loon_tot:3900,kanaal:'Mail',deadline:'2027-01-15',brief:'Fictief concept: graag bespreek ik de planning en samenwerking binnen het voorbeeldteam.'},
    {id:'demo-c',titel:'Teamcoach distributie',bedrijf:'Proefbedrijf Noord',gemeente:'Testgemeente',status:'concept_wacht',score:4,reistijd_min:34,loon_van:3100,loon_tot:3700,kanaal:'Formulier',deadline:'2027-01-18',brief:'Dit is alleen een illustratief mailconcept.'},
    {id:'demo-d',titel:'Operations assistent',bedrijf:'Fictieve Werkplaats',gemeente:'Demodorp',status:'zelf_invullen',score:3,reistijd_min:42,loon_van:2900,kanaal:'site',deadline:null},
    {id:'demo-e',titel:'Voorraadbeheerder',bedrijf:'Demomagazijn',gemeente:'Voorbeeldstad',status:'concept_wacht',score:3,reistijd_min:22,loon_tot:3100,kanaal:'Formulier'},
    {id:'demo-h',titel:'Afgeronde voorbeeldfunctie',bedrijf:'Proefbedrijf',status:'vervallen',score:3}
  ];
  function setStatus(s){
    get('jn-native-state').textContent=s;
    get('jn-demo-toggle').textContent=demo?'Demonstratie sluiten':'Open fictieve demo';
    doc.documentElement.setAttribute('data-jn-demo',demo?'true':'false');
  }
  async function lees(){
    if(demo)return {ok:true,alleen_lezen:true,score_max:5,noodstop:false,items:demoRecords()};
    const invoke=api();
    if(typeof invoke!=='function'){setStatus('Native koppeling niet beschikbaar · geen echte gegevens');return {ok:false,code:'CONFIG'};}
    try{
      const data=await invoke('lees_vacatures');
      if(data?.ok===true&&data.alleen_lezen===true&&Array.isArray(data.items)){
        setStatus('Privé · Alleen lezen · Echte gesynchroniseerde tracker');
        return data;
      }
    }catch{}
    setStatus('Niet gekoppeld · geen echte trackerdata · alleen lezen');
    return {ok:false,code:'CONFIG'};
  }
  function show(next){
    if(!['jobs','favorites','compare','history','settings'].includes(next))next='jobs';
    screen=next;doc.documentElement.setAttribute('data-jn-screen',next);
    if(!get('k-detail')?.classList.contains('hidden'))get('k-detail-sluit')?.click();
    for(const id of ['jobs','favorites','compare','history','settings']){
      const b=get('jh-nav-'+id);if(!b)continue;
      if(id===screen)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    }
    const mobileGear=get('jn-settings-gear');
    if(next==='settings')mobileGear.setAttribute('aria-current','page');else mobileGear.removeAttribute('aria-current');
    if(next==='settings')get('jh-settings').open=true;
    if(next==='history')get('k-eigenaar-historie').open=true;
    get('k-main').scrollTop=0;
    const target=next==='settings'?get('jh-settings').querySelector('summary'):next==='history'?get('k-eigenaar-historie').querySelector('summary'):next==='compare'?get('jh-vergelijk-kop'):get('k-vacatures');
    target?.focus({preventScroll:true});
  }
  function safeIdentity(r){
    return win.JHVinden?.sleutel(r)??null;
  }
  function validKeys(active){
    const map=new Map();
    for(const r of active||[]){const k=safeIdentity(r);if(k!==null)map.set(k,(map.get(k)||0)+1);}
    return map;
  }
  function herstelFavorieten(active){
    const map=validKeys(active);for(const k of favorites)if(map.get(k)!==1)favorites.delete(k);
  }
  function favoriteButton(item,active,card){
    const k=safeIdentity(item),allowed=k!==null&&validKeys(active).get(k)===1;
    const b=doc.createElement('button');b.type='button';b.className='jn-save';
    b.setAttribute('aria-label','Bewaar tijdelijk: '+(item.titel||'vacature')+' bij '+(item.bedrijf||'bedrijf onbekend'));
    b.disabled=!allowed;
    function update(){
      const on=allowed&&favorites.has(k);card.dataset.jnFavorite=String(on);
      b.textContent=on?'★ Bewaard':'☆ Bewaar';b.setAttribute('aria-pressed',String(on));
    }
    b.onclick=e=>{
      e.stopPropagation();if(!allowed)return;
      if(favorites.has(k))favorites.delete(k);else favorites.add(k);
      update();naKaarten();
      if(screen==='favorites'&&!favorites.has(k))get('jh-nav-favorites').focus();
    };update();return b;
  }
  function naKaarten(){
    const n=doc.querySelectorAll('#k-vacatures .k-card[data-jn-favorite="true"]').length;
    get('jn-fav-empty').hidden=n!==0;
    get('jn-fav-count').textContent=String(favorites.size);
    get('jn-compare-count').textContent=(get('jh-vergelijk-kop').textContent.match(/\((\d)\/2\)/)||[])[1]||'0';
    get('jn-feedback').textContent=get('jh-vergelijk-melding').textContent;
  }
  function install(){
    // Theme controls were initialized by the shared theme before this call.
    for(const id of ['jobs','favorites','compare','history','settings'])get('jh-nav-'+id).onclick=()=>show(id);
    get('jn-settings-gear').onclick=()=>show('settings');
    get('jh-nav-filters').onclick=()=>{show('jobs');get('k-filter-box').open=true;get('k-filter-box').querySelector('summary')?.focus();};
    get('jn-demo-toggle').onclick=()=>{
      // New local page lifecycle, not mixed data. Clear DOM while reloading
      // and use a harmless mode fragment (never credentials or record IDs).
      doc.documentElement.setAttribute('data-jn-reloading','true');
      win.location.hash=demo?'':'demo';win.location.reload();
    };
    doc.addEventListener('click',event=>{
      const link=event.target?.closest?.('a.k-link');
      if(!link)return;
      event.preventDefault();
      if(demo)return;
      const invoke=api();if(typeof invoke==='function')void invoke('open_vacature_link',{url:link.href}).catch(()=>{get('jn-feedback').textContent='Vacaturelink kon niet in de systeembrowser worden geopend.';});
    },true);
    if(typeof win.MutationObserver==='function'){
      const ob=new win.MutationObserver(naKaarten);
      ob.observe(get('jh-vergelijk-kop'),{childList:true,subtree:true,characterData:true});
      ob.observe(get('jh-vergelijk-melding'),{childList:true,subtree:true,characterData:true});
    }
    setStatus(demo?'DEMONSTRATIE · uitsluitend fictieve vacatures · geen synchronisatie':'Niet gekoppeld · geen echte trackerdata · alleen lezen');
    show('jobs');naKaarten();
  }
  return {lees,install,favoriteButton,herstelFavorieten,naKaarten};
}
const script='window.JHNativeUI = ('+nativeUI.toString()+')(window,document);';
const navIcons={jobs:'<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16"/>',favorites:'<path d="m12 3 2.8 5.9 6.5 1-4.7 4.7 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.7-4.7 6.5-1z"/>',compare:'<path d="M4 5h6v14H4zM14 5h6v14h-6zM10 12h4"/>',history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M10 3h4l1 3 3 1 3 3v4l-3 3-3 1-1 3h-4l-1-3-3-1-3-3v-4l3-3 3-1z"/>',filters:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
const ico=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+navIcons[id]+'</svg>';
const nav='<nav class="jh-rail jn-rail" aria-label="JobHunter navigatie"><span class="jh-rail-logo" aria-hidden="true">JH</span>'+
 [['jobs','Vacatures'],['favorites','Favorieten'],['compare','Vergelijken'],['history','Geschiedenis'],['settings','Instellingen'],['filters','Filters']].map(([id,label])=>'<button type="button" class="jh-nav" id="jh-nav-'+id+'" title="'+label+'" aria-label="'+label+'">'+ico(id)+'<span>'+label+'</span>'+(id==='favorites'?'<b id="jn-fav-count" class="jn-count">0</b>':id==='compare'?'<b id="jn-compare-count" class="jn-count">0</b>':'')+'</button>').join('')+'</nav>';
const mobileGear='<button id="jn-settings-gear" type="button" title="Instellingen" aria-label="Instellingen">'+ico('settings')+'</button>';
module.exports={script,nav,mobileGear,nativeUI};
