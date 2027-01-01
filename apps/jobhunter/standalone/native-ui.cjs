'use strict';
// Local native shell adapter. No Google WebView sign-in, no remote page, no
// tracking data in storage. Demo is explicit and session-only.
const {reviewFlow}=require('./review-flow.cjs');
function nativeUI(win,doc,flow=reviewFlow()){
  const demo=win.location.hash==='#demo';let screen='jobs';
  const review=flow.make(demo);const favorites=new Set();let render=()=>{},restoreKey=null,openKey=null,tab='brief',authConfigured=false,authBusy=false;
  const get=id=>doc.getElementById(id);
  const api=()=>win.__TAURI__?.core?.invoke;
  const demoRecords=()=>[
    {id:'demo-a',titel:'Logistiek coördinator',bedrijf:'Fictieve Haven',gemeente:'Voorbeeldstad',status:'concept_wacht',score:5,reistijd_min:18,loon_van:3400,loon_tot:4100,kanaal:'Formulier',deadline:'FORMULIER: fictieve route · deadline 2027-01-10',brief:'Fictief concept: ik wil bijdragen aan een overzichtelijke, veilige logistieke planning.'},
    {id:'demo-b',titel:'Procesplanner',bedrijf:'Voorbeeld Atelier',gemeente:'Demodorp',status:'concept_wacht',score:4,reistijd_min:26,loon_van:3200,loon_tot:3900,kanaal:'Mail',deadline:'2027-01-15',brief:'Fictief concept: graag bespreek ik de planning en samenwerking binnen het voorbeeldteam.\n\nMet vriendelijke groet,\nDemo',demoMail:{subject:'Fictief: sollicitatie Procesplanner',recipient:'recruitment@example.invalid',attachments:['CV-DEMO.pdf (niet aanwezig, alleen metadata)']}},
    {id:'demo-c',titel:'Teamcoach distributie',bedrijf:'Proefbedrijf Noord',gemeente:'Testgemeente',status:'concept_wacht',score:4,reistijd_min:34,loon_van:3100,loon_tot:3700,kanaal:'Formulier',deadline:'2027-01-18',brief:'Dit is alleen een illustratief mailconcept.'},
    {id:'demo-d',titel:'Operations assistent',bedrijf:'Fictieve Werkplaats',gemeente:'Demodorp',status:'zelf_invullen',score:3,reistijd_min:42,loon_van:2900,kanaal:'site',deadline:null},
    {id:'demo-e',titel:'Voorraadbeheerder',bedrijf:'Demomagazijn',gemeente:'Voorbeeldstad',status:'concept_wacht',score:3,reistijd_min:22,loon_tot:3100,kanaal:'Formulier'},
    {id:'demo-h',titel:'Afgeronde voorbeeldfunctie',bedrijf:'Proefbedrijf',status:'vervallen',score:3}
  ];
  // The committed owner-source state (not an in-flight IPC result) is the
  // only authority for connection status. A late reply after timeout cannot
  // revive the badge or make a failed read look connected.
  function setStatus(s,badge='Niet gekoppeld',connected=false){
    get('jn-native-state').textContent=s;
    get('jn-mode-badge').textContent=demo?'DEMO · geen sync':badge;
    get('jn-mode-badge').setAttribute('aria-label',s);
    doc.documentElement.setAttribute('data-jn-connected',String(!demo&&connected));
    get('jn-demo-toggle').textContent=demo?'Stop demo':'Open demo';
    doc.documentElement.setAttribute('data-jn-demo',demo?'true':'false');
  }
  function geldigeLeestijd(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))return false;
    const date=new Date(value);return Number.isFinite(date.getTime())&&date.toISOString()===value;
  }
  function leesStand(stand){
    if(demo){setStatus('DEMO · fictieve vacatures · geen sync');return;}
    if(stand?.toestand==='bezig'){
      const old=geldigeLeestijd(stand.gelezen_op);
      setStatus(old?'Tracker verversen · vorige leesstand, niet actueel':'Tracker laden · wachten op Google','Verversen…');return;
    }
    if(stand?.toestand==='gelijk'&&stand.ok===true&&stand.alleen_lezen===true&&geldigeLeestijd(stand.gelezen_op)){
      const time=new Date(stand.gelezen_op).toLocaleString('nl-BE',{dateStyle:'short',timeStyle:'short'});
      setStatus('Privé · Alleen lezen · Tracker gelezen op '+time,stand.noodstop?'Noodstop · gelezen':'Tracker gelezen',true);return;
    }
    const messages={
      AUTH_REQUIRED:['Niet aangemeld · open Instellingen','Aanmelden nodig'],
      GEEN_TOEGANG:['Geen eigenaarstoegang · alleen lezen','Geen toegang'],
      CONFIG:['Niet gekoppeld · trackerconfiguratie ontbreekt','Niet gekoppeld'],
      BUSY:['Google-koppeling nog bezig · probeer opnieuw','Even geduld'],
      TIMEOUT:['Tracker antwoordde niet op tijd · ververs opnieuw','Time-out'],
      LOCAL_CREDENTIAL_ERASE_FAILED:['Opgeslagen machtiging kon niet veilig worden gewist · open Instellingen','Machtiging wissen'],
      LEZEN:['Tracker niet bereikbaar · geen echte gegevens','Leesfout'],
    };
    const msg=messages[stand?.code]||messages.LEZEN;setStatus(msg[0],msg[1]);
  }
  async function lees(){
    review.close();
    if(demo)return {ok:true,alleen_lezen:true,score_max:5,noodstop:false,items:demoRecords()};
    const invoke=api();
    if(typeof invoke!=='function')return {ok:false,code:'CONFIG'};
    try{
      const data=await invoke('lees_vacatures');
      if(data?.ok===true&&data.alleen_lezen===true&&Array.isArray(data.items)&&typeof data.noodstop==='boolean'&&[5,10,100].includes(data.score_max)&&geldigeLeestijd(data.gelezen_op))return data;
      if(data?.ok===false&&['AUTH_REQUIRED','GEEN_TOEGANG','CONFIG','BUSY','TIMEOUT','LOCAL_CREDENTIAL_ERASE_FAILED'].includes(data.code))return {ok:false,code:data.code};
    }catch{}
    return {ok:false,code:'LEZEN'};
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
    get('jn-page-title').textContent={jobs:'Vacatures',favorites:'Favorieten',compare:'Vergelijken',history:'Geschiedenis',settings:'Instellingen'}[next];
    get('jn-page-sub').textContent=next==='favorites'?'Tijdelijk bewaard · alleen deze sessie':next==='history'?'Afgehandelde trackerstatussen, geen logboek':next==='compare'?'Maximaal twee actuele vacatures · alleen deze sessie':'Jouw privéwerkbank';
    render();get('k-main').scrollTop=0;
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
  function filterScreen(lijst){return screen==='favorites'?lijst.filter(r=>favorites.has(safeIdentity(r))):lijst;}
  function isUnique(item,active){const k=safeIdentity(item);return k!==null&&validKeys(active).get(k)===1;}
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
      update();
      if(screen==='favorites'&&!favorites.has(k)){
        if(!get('k-detail').classList.contains('hidden'))get('k-detail-sluit').click();
        render();get('jh-nav-favorites').focus();
      }else naKaarten();
    };update();return b;
  }
  function markOpen(button,item,active){
    const k=safeIdentity(item);button._jnKey=k;button.disabled=!isUnique(item,active);
    if(button.disabled){button.textContent='Dossier niet uniek';button.title='Deze trackerprojectie is niet uniek herkenbaar';}
  }
  function openen(item){review.close();openKey=safeIdentity(item);tab='brief';}
  function sluiten(){review.close();restoreKey=openKey;openKey=null;}
  function naKaarten(){
    const n=doc.querySelectorAll('#k-vacatures .k-card[data-jn-favorite="true"]').length;
    get('jn-fav-empty').hidden=n!==0;
    get('jn-fav-count').textContent=String(favorites.size);
    get('jn-compare-count').textContent=(get('jh-vergelijk-kop').textContent.match(/\((\d)\/2\)/)||[])[1]||'0';
    get('jn-feedback').textContent=get('jh-vergelijk-melding').textContent;
    if(restoreKey!==null){const b=[...doc.querySelectorAll('#k-vacatures .k-mail-knop')].find(x=>x._jnKey===restoreKey);if(b&&!b.disabled)b.focus();else get('jn-page-title').focus?.();restoreKey=null;}
  }
  function setTab(next){
    tab=next==='data'?'data':'brief';
    for(const id of ['brief','data']){
      const btn=get('jn-tab-'+id);btn.setAttribute('aria-selected',String(id===tab));btn.tabIndex=id===tab?0:-1;
    }
    get('jn-mail-panel').hidden=tab!=='brief';get('k-detail-brief').hidden=tab!=='brief';get('jn-detail-data').hidden=tab!=='data';
  }
  function detail(item,max,statusTekst,focus){
    const panel=get('jn-detail-data');panel.replaceChildren();
    for(const [label,value] of win.JHVinden.samenvatting(item,max,statusTekst)){
      const dt=doc.createElement('dt'),dd=doc.createElement('dd');dt.textContent=label;dd.textContent=value;panel.append(dt,dd);
    }
    toonMail(item);setTab(tab);if(focus)get('k-detail-titel').focus({preventScroll:true});
  }
  function toonMail(item,focusNext=false){
    const key=safeIdentity(item),p=flow.preview(item,demo),current=review.open(item,key);
    const envelope=get('jn-mail-envelope'),actions=get('jn-mail-actions');
    envelope.replaceChildren();actions.replaceChildren();
    function line(label,value){
      const dt=doc.createElement('dt'),dd=doc.createElement('dd');
      dt.textContent=label;dd.textContent=value;envelope.append(dt,dd);
    }
    get('jn-mail-heading').textContent=p.mail?'Mailvoorbeeld':'Beschikbaar concept';
    line('Onderwerp',p.subject??'Niet beschikbaar in de huidige projectie');
    line('Ontvanger',p.recipient??'Niet beschikbaar in de huidige projectie');
    line('Bijlagen',p.attachments===null?'Onbekend':p.attachments.length?p.attachments.join(' · '):'Geen (volgens het voorbeeld)');
    get('jn-mail-note').textContent=p.mail?'Beschikbare tekst zoals aangeleverd. Ontbrekende mailgegevens worden niet aangevuld.':'Geen bevestigde mailroute. Beschikbare concepttekst is geen complete uitgaande mail.';
    const status=doc.createElement('p');status.setAttribute('role','status');
    if(!demo){
      status.textContent='Alleen lezen. Echt goedkeuren, afwijzen en verzenden zijn uitgeschakeld; de volledige mail en een afzonderlijke verzendbevestiging zijn vereist.';
      actions.append(status);return;
    }
    if(!p.complete||!current||review.rejectedInfo(item,key)){
      status.textContent='DEMO · geen compleet fictief mailpakket of afgewezen. Goedkeuren niet mogelijk.';actions.append(status);return;
    }
    const step={preview:['1/3 · Bekijk de volledige fictieve mail hierboven.','Gelezen · verder','read'],
      read:['2/3 · Beoordeel exact deze fictieve mail.','Keur voorstel goed (demo)','approve'],
      proposal:['3/3 · Extra bevestiging; er wordt niets verstuurd.','Bevestig simulatie (demo)','confirm'],
      simulated:['DEMO · beide bevestigingen afgerond; niets verstuurd of opgeslagen.']}[current.phase];
    status.textContent=step[0];actions.append(status);
    if(step[1]){
      const b=doc.createElement('button');b.type='button';b.textContent=step[1];b.id='jn-review-step';
      b.onclick=()=>{if(!b.isConnected||tab!=='brief'||openKey!==key||!review.advance(step[2],current,item,key))return;toonMail(item,true);};
      actions.append(b);if(focusNext)b.focus();
    }else if(focusNext){status.tabIndex=-1;status.focus();}
  }
  function rejectPanel(item,active,card){
    const panel=doc.createElement('div');panel.className='jn-reject-panel';
    if(!demo||!isUnique(item,active))return panel;
    const key=safeIdentity(item),expected=review.stamp(item,key);
    function show(){
      panel.replaceChildren();
      const saved=review.rejectedInfo(item,key);
      if(saved){
        const label=doc.createElement('span');label.textContent='DEMO afgewezen · '+saved.reason+(saved.note?' · '+saved.note:'');panel.append(label);
        const remaining=saved.until-Date.now();
        if(remaining>0){
          const undo=doc.createElement('button');undo.type='button';undo.textContent='Ongedaan maken';undo.onclick=e=>{e.stopPropagation();if(undo.isConnected&&card.isConnected&&review.undo(item,key,saved,Date.now())){render();}};panel.append(undo);
          win.setTimeout(()=>{if(undo.isConnected)undo.remove();},remaining);
        }
        return;
      }
      const open=doc.createElement('button');open.type='button';open.className='jn-reject-open';open.textContent='Afwijzen';open.setAttribute('aria-label','Afwijzen (demo): '+(item.titel||'vacature'));open.setAttribute('aria-expanded','false');
      panel.append(open);
      open.onclick=e=>{
        e.stopPropagation();if(!open.isConnected||!card.isConnected)return;if(open.getAttribute('aria-expanded')==='true'){show();panel.querySelector('button')?.focus();return;}
        open.setAttribute('aria-expanded','true');
        const choices=doc.createElement('div');choices.className='jn-reject-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label','Reden afwijzing');
        let reason=null;
        const note=doc.createElement('textarea');note.placeholder='Optionele toelichting';note.maxLength=240;note.setAttribute('aria-label','Toelichting afwijzing');
        const confirm=doc.createElement('button');confirm.type='button';confirm.disabled=true;confirm.textContent='Bevestig afwijzing (demo)';
        function update(){confirm.disabled=reason===null||(reason==='Anders'&&!note.value.trim());}
        for(const value of flow.reasons){
          const b=doc.createElement('button');b.type='button';b.textContent=value;b.setAttribute('aria-pressed','false');
          b.onclick=e=>{e.stopPropagation();reason=value;for(const c of choices.children)c.setAttribute('aria-pressed',String(c===b));update();};choices.append(b);
        }
        note.oninput=update;confirm.onclick=e=>{e.stopPropagation();if(!card.isConnected||!confirm.isConnected||confirm.disabled)return;if(review.reject(item,key,expected,reason,note.value,Date.now())){render();get('jn-feedback').textContent='DEMO: Afwijzing gesimuleerd. Niets opgeslagen.';}};
        panel.append(choices,note,confirm);choices.querySelector('button')?.focus();
      };
    }
    panel.onclick=e=>e.stopPropagation();show();return panel;
  }
  async function authStatus(){
    const invoke=api(),note=get('jn-auth-status'),start=get('jn-auth-start'),resume=get('jn-auth-resume'),logout=get('jn-auth-logout');
    if(demo||typeof invoke!=='function'){
      authConfigured=false;start.disabled=true;resume.hidden=true;resume.disabled=true;logout.disabled=true;
      note.textContent=demo?'Sluit de fictieve demo voor echte aanmelding.':'Native aanmeldconfig nog niet beschikbaar.';
      get('jn-remember-label').hidden=true;return;
    }
    try{
      const a=await invoke('native_auth_status');authConfigured=a?.configured===true;
      get('jn-remember-label').hidden=!authConfigured||a?.remember_supported!==true;
      start.disabled=!authConfigured||authBusy;resume.hidden=a?.remember_supported!==true;resume.disabled=authBusy||a?.can_resume!==true||a?.authorized===true||a?.cleanup_failed===true;logout.disabled=authBusy||!(a?.remember_supported===true||a?.authorized===true);
      note.textContent=a?.cleanup_failed===true?'Opgeslagen machtiging kon niet veilig worden gewist; hervatten uitgeschakeld.':!authConfigured?'Private native OAuth-clientregistratie/config ontbreekt.':a?.authorized===true?(a.remembered?'Aangemeld · machtiging veilig onthouden.':'Aangemeld · alleen huidige sessie.'):'Gereed om met Google aan te melden.';
    }catch{authConfigured=false;start.disabled=true;logout.disabled=true;note.textContent='Native aanmeldconfig nog niet beschikbaar.';}
  }
  async function authStart(){
    if(demo||authBusy||!authConfigured)return;
    const invoke=api();if(typeof invoke!=='function')return;
    authBusy=true;get('jn-auth-start').disabled=true;get('jn-auth-resume').disabled=true;get('jn-auth-logout').disabled=true;
    get('jn-auth-status').textContent='Volg de Google-aanmelding buiten deze app.';
    let success=false;
    try{
      const r=await invoke('native_auth_start',{remember:!get('jn-remember-label').hidden&&get('jn-remember').checked});
      if(r?.ok===true){success=true;return;}
      get('jn-auth-status').textContent=({OWNER:'Verkeerd Google-account geweigerd.',SCOPE:'Onverwachte Google-machtigingen geweigerd.',
        CONFIG:'Private native OAuth-config ontbreekt.',CANCELLED:'Aanmelding geannuleerd.',TIMEOUT:'Aanmelding verlopen.',
        LOCAL_CREDENTIAL_ERASE_FAILED:'Opgeslagen machtiging kon niet veilig worden gewist.',
      })[r?.code]||'Aanmelding niet voltooid; niets gekoppeld.';
    }catch{get('jn-auth-status').textContent='Aanmelding niet voltooid; niets gekoppeld.';}
    finally{authBusy=false;get('jn-auth-start').disabled=!authConfigured;get('jn-auth-logout').disabled=false;if(success)await authStatus();get('k-ververs-btn').click();}
  }
  async function authResume(){
    if(demo||authBusy||!authConfigured||get('jn-auth-resume').disabled)return;
    const invoke=api();if(typeof invoke!=='function')return;
    authBusy=true;get('jn-auth-start').disabled=true;get('jn-auth-resume').disabled=true;get('jn-auth-logout').disabled=true;
    let success=false;
    try{
      const r=await invoke('native_auth_resume');
      if(r?.ok===true){success=true;return;}
      get('jn-auth-status').textContent=r?.code==='LOCAL_CREDENTIAL_ERASE_FAILED'?'Opgeslagen machtiging kon niet veilig worden gewist.':'Hervatten mislukt; meld opnieuw aan.';
    }catch{get('jn-auth-status').textContent='Hervatten mislukt; meld opnieuw aan.';}
    finally{authBusy=false;get('jn-auth-start').disabled=!authConfigured;get('jn-auth-logout').disabled=false;if(success)await authStatus();get('k-ververs-btn').click();}
  }
  async function authLogout(){
    if(demo||authBusy)return;
    const invoke=api();if(typeof invoke!=='function')return;
    authBusy=true;get('jn-auth-start').disabled=true;get('jn-auth-logout').disabled=true;
    let reloading=false;
    try{
      const r=await invoke('native_auth_logout');
      if(r?.ok===true){reloading=true;doc.documentElement.setAttribute('data-jn-reloading','true');win.location.reload();return;}
      get('jn-auth-status').textContent='Lokale machtiging kon niet volledig gewist worden.';
    }catch{get('jn-auth-status').textContent='Lokale afmelding niet voltooid.';}
    finally{if(!reloading){authBusy=false;get('jn-auth-start').disabled=!authConfigured;get('jn-auth-logout').disabled=false;get('k-ververs-btn').click();}}
  }
  function install(){
    // Theme controls were initialized by the shared theme before this call.
    for(const id of ['jobs','favorites','compare','history','settings'])get('jh-nav-'+id).onclick=()=>show(id);
    get('jn-settings-gear').onclick=()=>{show('settings');void authStatus();};
    get('jh-nav-settings').onclick=()=>{show('settings');void authStatus();};
    get('jn-auth-start').onclick=()=>void authStart();get('jn-auth-resume').onclick=()=>void authResume();get('jn-auth-logout').onclick=()=>void authLogout();
    for(const id of ['brief','data']){
      const b=get('jn-tab-'+id);b.onclick=()=>setTab(id);b.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?'brief':e.key==='End'?'data':id==='brief'?'data':'brief';setTab(next);get('jn-tab-'+next).focus();}};
    }
    get('jn-demo-toggle').onclick=()=>{
      // New local page lifecycle, not mixed data. Clear DOM while reloading
      // and use a harmless mode fragment (never credentials or record IDs).
      doc.documentElement.setAttribute('data-jn-reloading','true');
      win.location.hash=demo?'':'demo';win.location.reload();
    };
    get('jn-demo-entry').onclick=()=>get('jn-demo-toggle').onclick();
    doc.addEventListener('click',event=>{
      const link=event.target?.closest?.('a.k-link');
      if(!link)return;
      event.preventDefault();
      // No arbitrary URL IPC in this disconnected preview. Future native
      // opening requires a record-bound allowlist; never navigate the WebView.
      get('jn-feedback').textContent='Externe vacaturelinks zijn in deze native preview nog niet gekoppeld.';
    },true);
    const app=win.__TAURI__?.app;
    if(/Android/i.test(win.navigator?.userAgent||'')&&typeof app?.onBackButtonPress==='function'&&typeof app?.exit==='function'){
      void app.onBackButtonPress(()=>{
        if(!get('k-detail').classList.contains('hidden'))get('k-detail-sluit').click();
        else if(screen!=='jobs')show('jobs');
        else void app.exit(0).catch(()=>{});
      }).catch(()=>{});
    }
    if(typeof win.MutationObserver==='function'){
      const ob=new win.MutationObserver(naKaarten);
      ob.observe(get('jh-vergelijk-kop'),{childList:true,subtree:true,characterData:true});
      ob.observe(get('jh-vergelijk-melding'),{childList:true,subtree:true,characterData:true});
    }
    show('jobs');naKaarten();void authStatus();
  }
  setStatus(demo?'DEMO · fictieve vacatures · geen sync':'Niet gekoppeld · geen echte trackerdata');
  return {lees,leesStand,install,favoriteButton,herstelFavorieten,naKaarten,filterScreen,isUnique,markOpen,openen,sluiten,detail,rejectPanel,setRender:fn=>{render=fn;}};
}
const script='window.JHNativeUI = ('+nativeUI.toString()+')(window,document,('+reviewFlow.toString()+')());';
const navIcons={jobs:'<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16"/>',favorites:'<path d="m12 3 2.8 5.9 6.5 1-4.7 4.7 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.7-4.7 6.5-1z"/>',compare:'<path d="M4 5h6v14H4zM14 5h6v14h-6zM10 12h4"/>',history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M10 3h4l1 3 3 1 3 3v4l-3 3-3 1-1 3h-4l-1-3-3-1-3-3v-4l3-3 3-1z"/>',filters:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
const ico=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+navIcons[id]+'</svg>';
const nav='<nav class="jh-rail jn-rail" aria-label="JobHunter navigatie"><span class="jh-rail-logo" aria-hidden="true">JH</span>'+
 [['jobs','Vacatures'],['favorites','Favorieten'],['compare','Vergelijken'],['history','Geschiedenis'],['settings','Instellingen']].map(([id,label])=>'<button type="button" class="jh-nav" id="jh-nav-'+id+'" title="'+label+'" aria-label="'+label+'">'+ico(id)+'<span>'+label+'</span>'+(id==='favorites'?'<b id="jn-fav-count" class="jn-count">0</b>':id==='compare'?'<b id="jn-compare-count" class="jn-count">0</b>':'')+'</button>').join('')+'</nav>';
const mobileGear='<button id="jn-settings-gear" type="button" title="Instellingen" aria-label="Instellingen">'+ico('settings')+'</button>';
module.exports={script,nav,mobileGear,nativeUI};
