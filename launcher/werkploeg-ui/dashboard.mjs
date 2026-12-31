// Presentation boundary. Never calls a provider, claims work or writes state.
const ID=/^[a-z0-9][a-z0-9-]{0,63}$/;
const ENUM=(...v)=>new Set(v);
const deviceKinds=ENUM('laptop','desktop','cloud','phone');
const deviceStates=ENUM('unknown','observed','online','stale');
const workerStates=ENUM('unknown','offline','stale','idle','busy','blocked','limited');
const managerStates=ENUM('vacant','available','blocked');
const quotaStates=ENUM('unknown','available','limited','exhausted');
const taskStates=ENUM('queued','reserved','sent','running','review','done','blocked','reconcile');
const nextStates=ENUM('voorstel','wacht','reconcile','geblokkeerd');
const safeId=x=>typeof x==='string'&&ID.test(x);
const optionalId=x=>x===null||safeId(x);
const int=x=>Number.isSafeInteger(x)&&x>=0;
const timestamp=x=>x===null||int(x)&&x<=8640000000000000;
const unique=(items,key)=>new Set(items.map(x=>x[key])).size===items.length;
const list=(x,n)=>Array.isArray(x)&&x.length<=n;
const reason=x=>safeId(x)||x===null;
const sha=x=>x===null||typeof x==='string'&&/^[a-f0-9]{40,64}$/.test(x);
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const assert=x=>{if(!x)throw Error('Ongeldig werkploegbeeld');};
const STATUS=Object.freeze({
  unknown:'Onbekend',observed:'Gezien · niet live',online:'Online bevestigd',stale:'Verouderd',offline:'Offline',idle:'Vrij bevestigd',busy:'Werkt',blocked:'Geblokkeerd',limited:'Beperkt',vacant:'Niet bevestigd',available:'Beschikbaar',exhausted:'Opgebruikt',queued:'Wachtrij',reserved:'Gereserveerd',sent:'Verzoek verstuurd · niet gestart',running:'In uitvoering',review:'Nakijken',done:'Afgerond',reconcile:'Verifiëren',voorstel:'Voorstel',wacht:'Wachten',geblokkeerd:'Geblokkeerd'
});
const KIND={laptop:'Laptop',desktop:'Desktop',cloud:'Cloud',phone:'Telefoon'};
const labels={control:'Control Room',folio:'Folio Studio',nordic:'Nordic Werkbank'};
const REASONS={unknown:'Nog geen bewijs',offline:'Toestel niet verbonden',stale:'Laatste bewijs is te oud',quota:'Quotum begrenst deze AI','quota-exhausted':'Quotum opgebruikt','quota-limited':'Quotum beperkt','no-worker':'Geen geschikte uitvoerder bevestigd','no-task':'Geen taak bevestigd','lease-expired':'Werklease verstreken','no-heartbeat':'Geen actuele heartbeat','heartbeat-ontbreekt':'Geen actuele heartbeat','heartbeat-verouderd':'Heartbeat verouderd','verzoek-in-overdracht':'Overdracht van verzoek nog onbevestigd','uitkomst-verzoek-onzeker':'Uitkomst verzoek onzeker · verifiëren','verzoek-verstuurd':'Porstokverzoek verstuurd; start nog onbevestigd','manager-geverifieerd':'Managerrol bevestigd','heartbeat-en-vrij':'Heartbeat bevestigd; vrij voor werk','capability-voorstel':'Voorstel op basis van bewezen vaardigheden','handover':'Overdracht vraagt verificatie','review':'Wacht op onafhankelijke review','blocked':'Blokkade gemeld'};
export const statusLabel=x=>STATUS[x]??'Onbekend';
const safeReason=x=>x===null?'Geen bronreden opgegeven':REASONS[x]??'Bronreden gemeld · details nog niet beschikbaar';
const word=x=>x.split('-').map(t=>t.charAt(0).toUpperCase()+t.slice(1)).join(' ');
const moment=(t)=>t===null?'Onbekend':new Intl.DateTimeFormat('nl-BE',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'}).format(new Date(t))+' UTC';
const elapsed=(t,now)=>t===null?'Geen bewijs':Math.max(0,Math.floor((now-t)/1000))<60?'Minder dan een minuut geleden':Math.floor(Math.max(0,now-t)/60000)+' min geleden';

export function leesBeeld(beeld,{now=Date.now(),synthetic=false,maxAgeMs=120000}={}){
  if(beeld===null||beeld===undefined)return {staat:'geen-bron',synthetic:false,devices:[],managers:[],workers:[],tasks:[],next:null,asOf:null,revision:null};
  try{
    assert(timestamp(now)&&now!==null&&int(maxAgeMs)&&maxAgeMs>0&&plain(beeld)&&beeld.schemaVersion===1&&timestamp(beeld.asOf)&&beeld.asOf!==null&&beeld.asOf<=now&&int(beeld.revision));
    assert(synthetic?beeld.mode==='synthetic':beeld.mode==='local-observed');
    assert(list(beeld.devices,40)&&list(beeld.managers,2)&&list(beeld.workers,200)&&list(beeld.tasks,500));
    for(const d of beeld.devices)assert(plain(d)&&safeId(d.id)&&deviceKinds.has(d.kind)&&deviceStates.has(d.status)&&timestamp(d.inventoryAt)&&timestamp(d.heartbeatAt)&&list(d.workerIds,200)&&d.workerIds.every(safeId)&&new Set(d.workerIds).size===d.workerIds.length);
    for(const m of beeld.managers)assert(plain(m)&&[1,2].includes(m.seat)&&optionalId(m.workerId)&&managerStates.has(m.status)&&reason(m.reden)&&(m.fallbackWorkerId===undefined||optionalId(m.fallbackWorkerId)));
    for(const w of beeld.workers){
      assert(plain(w)&&safeId(w.id)&&safeId(w.deviceId)&&safeId(w.family)&&list(w.roles,2)&&w.roles.every(r=>['manager','worker'].includes(r))&&new Set(w.roles).size===w.roles.length&&list(w.capabilities,30)&&(w.projectIds===undefined||list(w.projectIds,40)&&w.projectIds.every(safeId)&&new Set(w.projectIds).size===w.projectIds.length)&&timestamp(w.heartbeatAt)&&quotaStates.has(w.quotaStatus)&&timestamp(w.quotaResetAt)&&workerStates.has(w.status)&&optionalId(w.activeTaskId)&&reason(w.reden));
      for(const c of w.capabilities)assert(plain(c)&&safeId(c.skill)&&int(c.evidenceCount)&&(c.score===null||typeof c.score==='number'&&Number.isFinite(c.score)&&c.score>=0&&c.score<=100)&&timestamp(c.verifiedAt));
    }
    for(const t of beeld.tasks)assert(plain(t)&&safeId(t.id)&&safeId(t.projectId)&&list(t.requiredSkills,30)&&t.requiredSkills.every(safeId)&&taskStates.has(t.state)&&optionalId(t.workerId)&&optionalId(t.deviceId)&&sha(t.checkpointSha)&&reason(t.reden));
    assert(plain(beeld.next)&&nextStates.has(beeld.next.actie)&&optionalId(beeld.next.taskId)&&optionalId(beeld.next.workerId)&&reason(beeld.next.reden));
    assert(unique(beeld.devices,'id')&&unique(beeld.managers,'seat')&&unique(beeld.workers,'id')&&unique(beeld.tasks,'id'));
    const devices=new Map(beeld.devices.map(d=>[d.id,d])), workers=new Map(beeld.workers.map(w=>[w.id,w])),tasks=new Map(beeld.tasks.map(t=>[t.id,t]));
    for(const d of devices.values())assert(d.workerIds.every(id=>workers.get(id)?.deviceId===d.id));
    for(const w of workers.values())assert(devices.get(w.deviceId)?.workerIds.includes(w.id));
    for(const m of beeld.managers){assert(m.workerId===null||workers.get(m.workerId)?.roles.includes('manager'));assert(m.fallbackWorkerId===undefined||m.fallbackWorkerId===null||(m.fallbackWorkerId!==m.workerId&&workers.get(m.fallbackWorkerId)?.roles.includes('manager')));}
    assert(new Set(beeld.managers.filter(m=>m.workerId!==null).map(m=>m.workerId)).size===beeld.managers.filter(m=>m.workerId!==null).length);
    for(const t of tasks.values())assert((t.workerId===null||workers.has(t.workerId))&&(t.deviceId===null||devices.has(t.deviceId))&&(t.workerId===null||t.deviceId===null||workers.get(t.workerId).deviceId===t.deviceId));
    assert((beeld.next.taskId===null||tasks.has(beeld.next.taskId))&&(beeld.next.workerId===null||workers.has(beeld.next.workerId)));
    const dates=[...beeld.devices.flatMap(d=>[d.heartbeatAt,d.inventoryAt]),...beeld.workers.flatMap(w=>[w.heartbeatAt,...w.capabilities.map(c=>c.verifiedAt)])];
    assert(dates.every(t=>t===null||t<=beeld.asOf));
    const oud=now-beeld.asOf>maxAgeMs;
    // A snapshot can be structurally valid but semantically contradictory. Never
    // display live or available based solely on a source status string.
    const recent=t=>t!==null&&t<=beeld.asOf&&beeld.asOf-t<=maxAgeMs;
    const deviceLive=d=>!!d&&d.status==='online'&&recent(d.heartbeatAt);
    const workerLive=w=>!!w&&recent(w.heartbeatAt)&&deviceLive(devices.get(w.deviceId));
    const deviceStatus=d=>oud?'stale':d.status==='online'&&!recent(d.heartbeatAt)?(d.heartbeatAt===null?'unknown':'stale'):d.status;
    const runningByWorker=new Map();
    for(const t of tasks.values())if(t.state==='running'&&t.workerId!==null)runningByWorker.set(t.workerId,(runningByWorker.get(t.workerId)??0)+1);
    const confirmedBusy=w=>{if(!w)return false;const t=tasks.get(w.activeTaskId);return w.status==='busy'&&workerLive(w)&&runningByWorker.get(w.id)===1&&t?.state==='running'&&t.workerId===w.id&&t.deviceId===w.deviceId;};
    const availableManager=w=>!!w&&workerLive(w)&&w.status==='idle'&&w.quotaStatus==='available'&&!runningByWorker.has(w.id);
    const workerStatus=w=>{
      if(oud)return 'stale';
      if(w.status==='busy'||w.status==='idle'){
        if(!workerLive(w)){const d=devices.get(w.deviceId);return (w.heartbeatAt!==null&&!recent(w.heartbeatAt)||deviceStatus(d)==='stale')?'stale':'unknown';}
        if(w.status==='busy'&&!confirmedBusy(w)||w.status==='idle'&&runningByWorker.has(w.id))return 'unknown';
      }
      return w.status;
    };
    const projectie={
      asOf:beeld.asOf,revision:beeld.revision,staat:oud?'oud':synthetic?'demo':'actueel',synthetic,
      devices:beeld.devices.map(d=>({id:d.id,kind:d.kind,status:deviceStatus(d),inventoryAt:d.inventoryAt,heartbeatAt:d.heartbeatAt,workerIds:[...d.workerIds]})),
      managers:beeld.managers.map(m=>({seat:m.seat,workerId:m.workerId,status:(oud&&m.workerId!==null)||(m.status==='available'&&!availableManager(workers.get(m.workerId)))?'unknown':m.status,fallbackWorkerId:oud||!availableManager(workers.get(m.fallbackWorkerId))?null:m.fallbackWorkerId??null,reden:m.status==='available'&&(oud||!availableManager(workers.get(m.workerId)))?'Beschikbaarheid niet actueel bevestigd':safeReason(m.reden)})),
      workers:beeld.workers.map(w=>{
        const status=workerStatus(w);
        const quotaStatus=oud||w.quotaStatus==='available'&&!workerLive(w)?'unknown':w.quotaStatus;
        return {id:w.id,deviceId:w.deviceId,family:w.family,roles:[...w.roles],projectIds:[...(w.projectIds??[])],status,activeTaskId:status==='busy'?w.activeTaskId:null,heartbeatAt:w.heartbeatAt,quotaStatus,quotaResetAt:quotaStatus==='unknown'?null:w.quotaResetAt,reden:status!==w.status&&['busy','idle'].includes(w.status)?'Actieve taak of beschikbaarheid niet onafhankelijk bevestigd':safeReason(w.reden),capabilities:w.capabilities.map(c=>({skill:c.skill,evidenceCount:c.evidenceCount,score:c.score,verifiedAt:c.verifiedAt}))};
      }),
      tasks:beeld.tasks.map(t=>({id:t.id,projectId:t.projectId,requiredSkills:[...t.requiredSkills],state:(oud&&['reserved','sent','running'].includes(t.state))||(t.state==='running'&&(!confirmedBusy(workers.get(t.workerId))||workers.get(t.workerId)?.activeTaskId!==t.id||workers.get(t.workerId)?.deviceId!==t.deviceId))?'reconcile':t.state,workerId:t.workerId,deviceId:t.deviceId,checkpointSha:t.checkpointSha,reden:safeReason(t.reden)})),
      next:oud?null:{actie:beeld.next.actie,taskId:beeld.next.taskId,workerId:beeld.next.workerId,reden:safeReason(beeld.next.reden)}
    };
    return projectie;
  }catch{return {staat:'ongeldig',synthetic:false,devices:[],managers:[],workers:[],tasks:[],next:null,asOf:null,revision:null};}
}
export function filterBeeld(beeld,{device='',project='',zoek=''}={}){
  const q=String(zoek).slice(0,100).toLocaleLowerCase('nl').trim();
  const match=(...v)=>!q||v.some(x=>typeof x==='string'&&x.toLocaleLowerCase('nl').includes(q));
  const taken=beeld.tasks.filter(t=>(!device||t.deviceId===device)&&(!project||t.projectId===project));
  const byProject=new Set(taken.map(t=>t.workerId));
  const workers=beeld.workers.filter(w=>(!device||w.deviceId===device)&&(!project||byProject.has(w.id)||w.projectIds.includes(project))&&match(w.id,w.family,...w.capabilities.map(c=>c.skill),w.activeTaskId));
  const tasks=taken.filter(t=>match(t.id,t.projectId,t.workerId,...t.requiredSkills));
  return {workers,tasks,devices:beeld.devices.filter(d=>!device||d.id===device)};
}
const SVG_NS='http://www.w3.org/2000/svg';
function ico(doc,type){
  const s=doc.createElementNS(SVG_NS,'svg');s.setAttribute('viewBox','0 0 32 32');s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.6');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');
  const patterns={manager:['M11 13a5 5 0 1 1 10 0a5 5 0 0 1-10 0','M10.8 10.5q5-4 10.4-1.5M13 13h.1M19 13h.1M14 16q2 1 4 0','M4 28v-5l7-4 5 8 5-8 7 4v5z','M12 19l4 4 4-4M14.4 24l1.6-2 1.6 2-1.6 4z','M8 21l3 2-2 3M24 21l-3 2 2 3M22 25h3'],worker:['M11 12a5 5 0 1 1 10 0a5 5 0 0 1-10 0','M5 28v-5c0-6 22-6 22 0v5z'],laptop:['M6 7h20v15H6z','M3 25h26l-2 3H5z'],desktop:['M3 5h26v19H3z','M16 24v4M10 28h12'],cloud:['M8 24a6 6 0 1 1 1-12 8 8 0 0 1 15-1 6 6 0 0 1-1 13z'],phone:['M10 3h12v26H10z','M15 25h2']};
  for(const d of patterns[type]??patterns.worker){const p=doc.createElementNS(SVG_NS,'path');p.setAttribute('d',d);s.append(p);}return s;
}
let volgendeMount=0;
export function monteerWerkploeg(root,{beeld=null,synthetic=false,variant='control',klok=()=>Date.now(),maxAgeMs=120000,timer=true}={}){
  if(!root?.ownerDocument)throw Error('Dashboard vereist een lokaal DOM-element');
  if(!Object.hasOwn(labels,variant))variant='control';
  const doc=root.ownerDocument;const instantie='wp-'+(++volgendeMount);const media=doc.defaultView?.matchMedia?.('(max-width:760px)');const open={managers:false,porstok:false};let filters={device:'',project:'',zoek:''},por={device:'',project:'',worker:'',task:''},disposed=false,lastState=null;
  const el=(tag,cls,txt)=>{const a=doc.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a;};
  const add=(parent,...children)=>{parent.append(...children);return parent;};
  const status=(state,txt)=>{const a=el('span','wp-status',txt??statusLabel(state));a.dataset.state=state;return a;};
  const element=(tag,cls,txt)=>el(tag,cls,txt);
  function cardHead(name,sub,kind){const a=el('div','wp-cardhead');const avatar=el('span','wp-avatar');avatar.append(ico(doc,kind));const copy=add(el('div','wp-copy'),el('h3','',name),el('p','wp-muted',sub));return add(a,avatar,copy);}
  function section(title,sub){const outer=el('section','wp-panel');add(outer,add(el('header','wp-panelhead'),el('h2','',title),el('p','wp-muted',sub)));return outer;}
  function empty(txt){return el('p','wp-empty',txt);}
  function render(){
    if(disposed)return;const now=klok(),p=leesBeeld(beeld,{now,synthetic,maxAgeMs});lastState=p.staat;
    const active=doc.activeElement?.dataset?.wpFocus;const smal=media?.matches===true;
    root.replaceChildren();root.dataset.werkploegUi='';root.dataset.variant=variant;root.dataset.bron=p.staat;
    const head=el('header','wp-top');
    const brand=add(el('div','wp-brand'),el('span','wp-mark','SF'),add(el('div'),el('p','wp-kicker','SOFTWAREFABRIEK'),el('h1','','AI-werkploeg')));
    const state=p.staat==='demo'?'DEMO · fictieve momentopname':p.staat==='actueel'?'Lokale momentopname · geen live verbinding':p.staat==='oud'?(p.synthetic?'DEMO · verouderde fictieve momentopname':'Verouderde momentopname · geen live status'):p.staat==='ongeldig'?'Bron geweigerd · gegevens onbekend':'Geen bron verbonden · status onbekend';
    add(head,brand,add(el('div','wp-source'),el('strong','',state),el('span','wp-muted',p.asOf===null?'Geen tijdstempel':moment(p.asOf)+' · revisie '+p.revision)));
    root.append(head);
    const nav=el('nav','wp-nav');nav.setAttribute('aria-label','Spring naar dashboardsectie');
    const navTargets=[['Overzicht','overview'],['Uitvoerders','people'],['Werkstroom','flow'],['Toestellen','machines'],['Porstok','porstok']];
    for(const [label,key] of navTargets){const b=el('button','wp-navbtn',label);b.type='button';b.dataset.wpFocus='nav-'+key;b.onclick=()=>{if(key==='porstok'&&smal&&!open.porstok){open.porstok=true;render();}const target=root.querySelector('[data-wp-section="'+key+'"]');target?.scrollIntoView?.({block:'start'});target?.focus?.({preventScroll:true});};nav.append(b);}
    const designs=el('div','wp-designs');designs.setAttribute('role','group');designs.setAttribute('aria-label','Ontwerprichting');
    for(const [id,title] of Object.entries(labels)){const b=el('button','wp-design',title);b.type='button';b.dataset.wpFocus='variant-'+id;b.setAttribute('aria-pressed',String(variant===id));b.onclick=()=>{variant=id;render();};designs.append(b);}
    root.append(add(el('div','wp-commandbar'),nav,designs));
    const bar=el('div','wp-filters');
    function select(key,label,values){
      const wrap=el('label','wp-field');wrap.append(el('span','',label));const s=el('select');s.dataset.wpFocus=key;
      for(const [k,v] of [['','Alle '+(key==='device'?'toestellen':'projecten')],...values]){const o=el('option','',v);o.value=k;s.append(o);}s.value=filters[key];s.onchange=()=>{filters[key]=s.value;render();};wrap.append(s);return wrap;
    }
    const ids=[...new Set([...p.tasks.map(t=>t.projectId),...p.workers.flatMap(w=>w.projectIds)])].sort();
    if(filters.device&&!p.devices.some(d=>d.id===filters.device))filters.device='';
    if(filters.project&&!ids.includes(filters.project))filters.project='';
    const f=filterBeeld(p,filters);
    bar.append(select('device','Toestel',p.devices.map(d=>[d.id,KIND[d.kind]+' · '+word(d.id)])),select('project','Project',ids.map(id=>[id,word(id)])));
    const search=el('label','wp-field');search.append(el('span','','Zoeken'));const inp=el('input');inp.type='search';inp.placeholder='AI, taak of vaardigheid';inp.value=filters.zoek;inp.maxLength=100;inp.dataset.wpFocus='zoek';inp.oninput=()=>{filters.zoek=inp.value;const start=inp.selectionStart;render();const i=root.querySelector('[data-wp-focus="zoek"]');if(i&&start!==null)try{i.setSelectionRange(start,start);}catch{}};search.append(inp);bar.append(search);
    const reset=el('button','wp-reset','Wis filters');reset.type='button';reset.dataset.wpFocus='reset';reset.onclick=()=>{filters={device:'',project:'',zoek:''};render();};bar.append(reset);root.append(bar);
    const summary=el('div','wp-summary');summary.setAttribute('aria-live','polite');summary.dataset.wpSection='overview';summary.tabIndex=-1;
    for(const [n,title,caption] of [[p.staat==='actueel'||p.staat==='demo'?f.workers.filter(w=>w.roles.includes('worker')&&w.status==='busy').length:'—','Bevestigd werk','Met heartbeat en gekoppelde taak'],[p.staat==='geen-bron'||p.staat==='ongeldig'?'—':f.workers.filter(w=>w.roles.includes('worker')).length,'Uitvoerders','Binnen gekozen filters'],[p.staat==='geen-bron'||p.staat==='ongeldig'?'—':f.tasks.filter(t=>['queued','reserved','sent'].includes(t.state)).length,'Wachtrij','Nog niet in uitvoering'],[p.staat==='geen-bron'||p.staat==='ongeldig'?'—':f.tasks.filter(t=>['review','blocked','reconcile'].includes(t.state)).length,'Aandacht','Review, blokkade of overdracht']]){
      summary.append(add(el('div','wp-metric'),el('span','wp-num',String(n)),el('strong','',title),el('small','wp-muted',caption)));
    }root.append(summary);
    const managers=section('Managers','Twee aangewezen stoelen · geen bevoegdheidsverlening');managers.dataset.wpExpanded=String(!smal||open.managers);
    const managerGrid=el('div','wp-manager-grid');managerGrid.id=instantie+'-managers';managerGrid.hidden=smal&&!open.managers;
    for(const seat of [1,2]){
      const m=p.managers.find(y=>y.seat===seat),w=p.workers.find(y=>y.id===m?.workerId);
      const c=add(el('article','wp-manager'),cardHead(w?word(w.id):'Manager '+seat,'Stoel '+seat+(w?' · '+word(w.family):''),'manager'),status(m?.status??'unknown'));
      c.append(el('p','wp-muted',m?.reden??'Geen toewijzing bevestigd'));
      if(w)c.append(el('p','wp-muted','Toestel '+word(w.deviceId)+' · '+elapsed(w.heartbeatAt,now)));if(m?.fallbackWorkerId)c.append(el('p','wp-muted','Voorgesteld alternatief: '+word(m.fallbackWorkerId)+' · geen promotie'));
      managerGrid.append(c);
     }const managersToggle=el('button','wp-coord-toggle',open.managers?'Verberg managers':(p.staat==='geen-bron'||p.staat==='ongeldig'?'2 stoelen · onbekend':'Bekijk '+p.managers.filter(m=>m.workerId!==null).length+'/2 toegewezen'));managersToggle.type='button';managersToggle.dataset.wpFocus='managers-toggle';managersToggle.setAttribute('aria-controls',managerGrid.id);managersToggle.setAttribute('aria-expanded',String(!smal||open.managers));managersToggle.onclick=()=>{open.managers=!open.managers;render();};managers.append(managersToggle,managerGrid);
    const porstok=section('Porstok','Kies een exact doel · verzending nog vergrendeld');porstok.dataset.wpSection='porstok';porstok.dataset.wpExpanded=String(!smal||open.porstok);porstok.tabIndex=-1;
    const porForm=el('div','wp-por-form');porForm.id=instantie+'-por-form';porForm.hidden=smal&&!open.porstok;
    const deviceOptions=p.devices.map(d=>[d.id,KIND[d.kind]+' · '+word(d.id)]);
    if(!deviceOptions.some(([id])=>id===por.device))por.device='';
    const projectOptions=ids.map(id=>[id,word(id)]);
    if(!projectOptions.some(([id])=>id===por.project))por.project='';
    const workerOptions=p.workers.filter(w=>w.roles.includes('worker')&&por.device&&w.deviceId===por.device&&por.project&&w.projectIds.includes(por.project)).map(w=>[w.id,word(w.id)]);
    if(!workerOptions.some(([id])=>id===por.worker))por.worker='';
    const taskOptions=p.tasks.filter(t=>por.project&&t.projectId===por.project&&['queued','reserved'].includes(t.state)&&(t.workerId===null||t.workerId===por.worker)&&(t.deviceId===null||t.deviceId===por.device)).map(t=>[t.id,word(t.id)]);
    if(!taskOptions.some(([id])=>id===por.task))por.task='';
    function porSelect(key,title,options,placeholder){const wrap=el('label','wp-field');wrap.append(el('span','',title));const sel=el('select');sel.dataset.wpFocus='por-'+key;for(const [v,l] of [['',placeholder],...options]){const opt=el('option','',l);opt.value=v;sel.append(opt);}sel.value=por[key];sel.disabled=!options.length;sel.onchange=()=>{por[key]=sel.value;if(key==='device'||key==='project'){por.worker='';por.task='';}else if(key==='worker')por.task='';render();};wrap.append(sel);return wrap;}
    porForm.append(porSelect('device','Toestel',deviceOptions,'Kies toestel'),porSelect('project','Project',projectOptions,'Kies project'),porSelect('worker','AI',workerOptions,'Kies toegewezen AI'),porSelect('task','Taak',taskOptions,'Kies taak'));
    const porBtn=el('button','wp-por-button','Porstok');porBtn.type='button';porBtn.disabled=true;porBtn.setAttribute('aria-describedby',instantie+'-por-help');
    const porHelp=el('p','wp-muted',synthetic?'DEMO · geen opdracht wordt verstuurd.':'Vergrendeld: geen geverifieerde uitvoerroute of autorisatie gekoppeld.');porHelp.id=instantie+'-por-help';
    porForm.append(porBtn,porHelp);const porToggle=el('button','wp-coord-toggle',open.porstok?'Verberg selectie':'Vergrendeld · kies doel');porToggle.type='button';porToggle.dataset.wpFocus='porstok-toggle';porToggle.setAttribute('aria-controls',porForm.id);porToggle.setAttribute('aria-expanded',String(!smal||open.porstok));porToggle.onclick=()=>{open.porstok=!open.porstok;render();};porstok.append(porToggle,porForm);
    root.append(add(el('div','wp-coordination'),managers,porstok));
    const deck=el('div','wp-deck');
    const people=section('Uitvoerders','Gelijkwaardige collega’s · aantoonbare sterktes');people.dataset.wpSection='people';people.tabIndex=-1;
    const workerList=el('div','wp-workers');const groups=new Map();
    for(const d of f.devices){const group=el('div','wp-device-group');const title=add(el('div','wp-grouphead'),ico(doc,d.kind),el('h3','',KIND[d.kind]+' · '+word(d.id)),status(d.status));group.append(title);groups.set(d.id,group);}
    for(const w of f.workers.filter(w=>w.roles.includes('worker'))){
      const d=p.devices.find(x=>x.id===w.deviceId),t=p.tasks.find(x=>x.id===w.activeTaskId);
      const c=add(el('article','wp-worker'),cardHead(word(w.id),word(w.family)+' · '+(d?KIND[d.kind]:'Toestel onbekend'),'worker'),status(w.status));
      const info=el('dl','wp-facts');
      for(const [k,v] of [['Werk',t?word(t.projectId)+' · '+word(t.id):'Geen actief werk bevestigd'],['Heartbeat',elapsed(w.heartbeatAt,now)],['Credits',statusLabel(w.quotaStatus)+(w.quotaResetAt!==null?' · reset '+moment(w.quotaResetAt):'')]])info.append(el('dt','',k),el('dd','',v));
      c.append(info);if(w.projectIds.length)c.append(el('p','wp-muted','Projecten: '+w.projectIds.map(word).join(', ')));if(w.status==='blocked'||w.status==='limited'||w.status==='unknown'||w.status==='stale')c.append(el('p','wp-muted',w.reden));
      const chips=el('ul','wp-capabilities');chips.setAttribute('aria-label','Vaardigheden uit bronbewijs');
      for(const cap of w.capabilities)chips.append(el('li','',word(cap.skill)+' · '+cap.evidenceCount+' bewijzen'+(cap.score===null?'':' · score '+cap.score)));
      if(w.capabilities.length)c.append(chips);else c.append(el('p','wp-muted','Geen vaardigheden bevestigd'));
      groups.get(w.deviceId)?.append(c);
    }for(const group of groups.values())if(group.childNodes.length>1)workerList.append(group);if(!workerList.childNodes.length)workerList.append(empty('Geen uitvoerders bevestigd binnen deze filters.'));people.append(workerList);
    const flow=section('Werkstroom','Bevestigde taken · geen automatische uitvoering');flow.dataset.wpSection='flow';flow.tabIndex=-1;
    const queue=el('div','wp-queue');
    for(const t of f.tasks){
      const row=el('article','wp-task');row.dataset.state=t.state;
      row.append(add(el('div','wp-taskhead'),el('h3','',word(t.id)),status(t.state)),el('p','wp-muted',word(t.projectId)+' · '+(t.workerId?word(t.workerId):'Niet toegewezen')+(t.deviceId?' · '+word(t.deviceId):'')),el('p','',t.reden));
      if(t.requiredSkills.length)row.append(el('small','wp-muted','Vaardigheden: '+t.requiredSkills.map(word).join(', ')));
      if(t.checkpointSha)row.append(el('small','wp-checkpoint','Checkpoint '+t.checkpointSha.slice(0,12)));
      queue.append(row);
    }if(!queue.childNodes.length)queue.append(empty('Geen taken bevestigd binnen deze filters.'));flow.append(queue);
    if(p.next){const next=add(el('aside','wp-next'),el('p','wp-kicker','VOLGENDE STAP · ALLEEN VOORSTEL'),el('h3','',statusLabel(p.next.actie)),el('p','',p.next.reden));if(p.next.taskId)next.append(el('p','wp-muted',word(p.next.taskId)+(p.next.workerId?' · '+word(p.next.workerId):'')));flow.append(next);}
    const machines=section('Toestellen','Inventaris ≠ live heartbeat');machines.dataset.wpSection='machines';machines.tabIndex=-1;
    const machineList=el('div','wp-devices');
    for(const d of f.devices){const row=add(el('article','wp-device'),cardHead(word(d.id),KIND[d.kind],d.kind),status(d.status),el('p','wp-muted','Inventaris: '+moment(d.inventoryAt)),el('p','wp-muted','Heartbeat: '+elapsed(d.heartbeatAt,now)),el('p','wp-muted',d.workerIds.length+' AI-instanties volgens inventaris'));machineList.append(row);}
    if(!machineList.childNodes.length)machineList.append(empty('Geen toestelinventaris bevestigd.'));machines.append(machineList);
    deck.append(people,flow,machines);root.append(deck);
    root.append(el('footer','wp-footer','Alleen lezen · deze component start, stopt of verplaatst geen AI. Beschikbaarheid en credits worden niet geraden.'));
    if(active)root.querySelector('[data-wp-focus="'+active+'"]')?.focus();
  }
  render();const mediaChange=()=>render();media?.addEventListener?.('change',mediaChange);
  const handle=timer?setInterval(()=>{if(!disposed&&leesBeeld(beeld,{now:klok(),synthetic,maxAgeMs}).staat!==lastState)render();},15000):null;
  return Object.freeze({update(nieuw){if(disposed)return;beeld=nieuw;render();},destroy(){disposed=true;media?.removeEventListener?.('change',mediaChange);if(handle!==null)clearInterval(handle);root.replaceChildren();delete root.dataset.werkploegUi;delete root.dataset.variant;delete root.dataset.bron;},getVariant(){return variant;}});
}
