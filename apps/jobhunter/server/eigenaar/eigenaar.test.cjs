'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { bundel } = require('./bouw.cjs');
const { maakBron, googleRpc, kaartScore, actieveItems, historieItems, statusTekst } = require('./client.js');
const read = (p) => fs.readFileSync(path.resolve(__dirname,p),'utf8');

function bundle() {
  return bundel({
    html: read('../../kaarten/kaarten.html'), css: read('../../kaarten/kaarten.css'),
    logica: read('../../kaarten/logica.js'), scherm: read('../../kaarten/kaarten.js'), client: read('./client.js'),
  });
}
function context({ toegang = true, configFout = false, noodstop = 'NEE', kapot = false, kopFout = false, uitvoerder = true, datumTest = false, scoreMax } = {}) {
  const eigenaar = 'eigenaar@example.invalid';
  const props = {
    OWNER_EMAIL:eigenaar, SPREADSHEET_ID:'voorbeeld-id', NOODSTOP_CEL:'Stop!B1',
    NOODSTOP_UIT_WAARDE:'NEE', BLAD_GOEDKEUREN:'Goed', BLAD_SOLLICITATIES:'Sol', BLAD_LOGBOEK:'Log',
    KOLOMMEN:JSON.stringify({
      goedkeuren:{goedkeuring:'Ja',afwijzing:'Nee',id:'Nr',bedrijf:'Bedrijf',soort:'Soort',verstuurd_op:'Verstuurd',functie:'Rol',deadline:'Deadline',loon_van:'Loon min',loon_tot:'Loon max',score:'Score',reistijd_min:'Reistijd'},
      sollicitaties:{id:'Nr',bedrijf:'Bedrijf',status:'Status'},
      logboek:{tijdstip:'Tijd',wie:'Wie',actie:'Actie',details:'Details',resultaat:'Resultaat'},
    }),
  };
  if (configFout) delete props.SPREADSHEET_ID;
  if (scoreMax !== undefined) props.SCORE_MAX = scoreMax;
  const data = [
    {values:[['Ja','Nee','Nr','Bedrijf','Soort','Verstuurd','Rol','Deadline','Loon min','Loon max','Score','Reistijd'],[false,false,'101','Voorbeeld BV','Sollicitatie','','Testfunctie','','','','','']]},
    {values:[['Nr','Bedrijf','Status'],['101','Voorbeeld BV','Concept – wacht op OK']]},
    {values:[['Tijd','Wie','Actie','Details','Resultaat']]},
    {values:[[noodstop]]},
  ];
  if (kopFout) data[0].values[0][0] = 'Verkeerd';
  if (datumTest) {
    const serial = (ms) => (ms - Date.UTC(1899,11,30))/86400000;
    data[0].values[1] = [false,false,101,'Voorbeeld BV','Sollicitatie',serial(Date.UTC(2026,11,31,13,15,30)),'Testfunctie',serial(Date.UTC(2027,0,15)),1234.5,2345.67,4,36];
    data[0].values.push([true,false,102,'Test BV','Sollicitatie','','Testfunctie 2',serial(Date.UTC(2027,0,16,23,59,59)),3456.7,4567.89,5,50]);
    data[1].values.push(['102','Test BV','Concept – wacht op OK']);
  }
  let leesPogingen=0;
  const sandbox = vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperties:()=>props})},
    Session:{getEffectiveUser:()=>({getEmail:()=>uitvoerder?eigenaar:'ander@example.invalid'}),getActiveUser:()=>({getEmail:()=>toegang===true?eigenaar:toegang||''})},
    Sheets:{Spreadsheets:{Values:{batchGet:(id, opts)=>{
      leesPogingen++;
      assert.equal(id,'voorbeeld-id');
      assert.equal(opts.ranges.length,4);
      assert.deepEqual(Array.from(opts.ranges),["'Goed'","'Sol'","'Log'!1:1","Stop!B1"]);
      assert.equal(opts.valueRenderOption,'UNFORMATTED_VALUE');
      assert.equal(opts.dateTimeRenderOption,'SERIAL_NUMBER');
      if (kapot) throw new Error('technisch detail');
      return {valueRanges:data};
    }}}},
    HtmlService:{createHtmlOutput:s=>({inhoud:s}),createHtmlOutputFromFile:s=>({bestand:s,setTitle(){return this;},addMetaTag(naam,waarde){this.meta={naam,waarde};return this;}})},
  });
  vm.runInContext(read('../logica.js'),sandbox);
  vm.runInContext(read('./Code.gs'),sandbox);
  return {sandbox,reads:()=>leesPogingen};
}

test('manifest is owner-only en uitsluitend identiteit en read-only Sheets',()=>{
  const m=JSON.parse(read('./appsscript.json'));
  assert.equal(m.webapp.access,'MYSELF');
  assert.equal(m.webapp.executeAs,'USER_ACCESSING');
  assert.deepEqual(m.oauthScopes,['https://www.googleapis.com/auth/spreadsheets.readonly','https://www.googleapis.com/auth/userinfo.email']);
  assert.equal(m.dependencies.enabledAdvancedServices[0].serviceId,'sheets');
});

test('blanco of andere gebruiker ziet niets, doet geen Sheets-aanroep',()=>{
  for (const toegang of ['', 'ander@example.invalid']) {
    const {sandbox,reads}=context({toegang});
    assert.equal(sandbox.doGet().inhoud,'Geen toegang.');
    assert.equal(sandbox.jhLijstVoorEigenaar().code,'GEEN_TOEGANG');
    assert.equal(reads(),0);
  }
  const onjuist=context({uitvoerder:false});
  assert.equal(onjuist.sandbox.jhLijstVoorEigenaar().code,'GEEN_TOEGANG');
  assert.equal(onjuist.reads(),0);
});

test('eigenaar gebruikt echte lijstcontract alleen-lezen, zonder schrijf-RPC',()=>{
  const {sandbox,reads}=context();
  const html=sandbox.doGet();
  assert.equal(html.bestand,'JobHunter');
  assert.equal(html.meta.naam,'viewport');
  assert.equal(html.meta.waarde,'width=device-width,initial-scale=1,viewport-fit=cover');
  assert.equal(reads(),0);
  const r=sandbox.jhLijstVoorEigenaar();
  assert.equal(r.ok,true);
  assert.equal(r.alleen_lezen,true);
  assert.equal(r.noodstop,false);
  assert.equal(r.score_max,5);
  assert.equal(r.items[0].id,'101');
  assert.equal('geschiedenis' in r.items[0],false);
  assert.equal('notitie' in r.items[0],false);
  assert.equal(reads(),1);
  assert.equal(typeof sandbox.doPost,'undefined');
  assert.equal(typeof sandbox.jhBeslisVoorEigenaar,'undefined');
  // Apps Script maakt uitsluitend top-level functies zonder underscore beschikbaar.
  const exposed=Object.keys(sandbox).filter(k=>typeof sandbox[k]==='function' && !k.endsWith('_')).sort();
  assert.deepEqual(exposed,['doGet','jhLijstVoorEigenaar']);
});

test('raw Google-serials normaliseren alleen gemapte datumvelden; loon/score/OV blijven numeriek en boolean werkt',()=>{
  const {sandbox}=context({datumTest:true});
  const lijst=sandbox.jhLijstVoorEigenaar();
  assert.equal(lijst.ok,true);
  const [a,b]=lijst.items;
  assert.equal(a.id,'101');
  assert.equal(a.status,'verstuurd');
  assert.equal(a.deadline,'2027-01-15');
  assert.equal(a.loon_van,1234.5);
  assert.equal(a.loon_tot,2345.67);
  assert.equal(a.score,4);
  assert.equal(a.reistijd_min,36);
  assert.equal(b.id,'102');
  assert.equal(b.status,'goedgekeurd');
  assert.equal(b.deadline,'2027-01-16 23:59:59');
  assert.equal(b.loon_van,3456.7);
  assert.equal(sandbox.eigenaarSerialDatum_((Date.UTC(2026,11,31,13,15,30)-Date.UTC(1899,11,30))/86400000),'2026-12-31 13:15:30');
  assert.equal(sandbox.eigenaarSerialDatum_('CONCEPT KLAAR'),'CONCEPT KLAAR');
  assert.equal(sandbox.eigenaarSerialDatum_(true),true);
  assert.equal(sandbox.eigenaarSerialDatum_(0),'Datum onbekend');
  assert.equal(sandbox.eigenaarSerialDatum_(0.5),'Datum onbekend');
});

test('noodstop en fouten worden geweigerd of alleen-lezen zonder technische gegevens',()=>{
  const aan=context({noodstop:'JA'}).sandbox.jhLijstVoorEigenaar();
  assert.equal(aan.noodstop,true);
  assert.equal(aan.alleen_lezen,true);
  const mis=context({configFout:true});
  assert.equal(mis.sandbox.jhLijstVoorEigenaar().code,'CONFIG');
  assert.equal(mis.reads(),0);
  const verkeerd=context({kopFout:true});
  assert.equal(verkeerd.sandbox.jhLijstVoorEigenaar().code,'CONFIG');
  assert.equal(verkeerd.reads(),1);
  const stuk=context({kapot:true}).sandbox.jhLijstVoorEigenaar();
  assert.equal(stuk.code,'LEZEN');
  assert.equal(JSON.stringify(stuk).includes('technisch detail'),false);
});

test('owner-score gebruikt expliciete schaal; historie blijft beschikbaar, niet in actieve telling',()=>{
  assert.equal(kaartScore({score:4},5).tekst,'4/5');
  assert.equal(kaartScore({score:4},5).klasse,'ok');
  assert.equal(kaartScore({score:5},5).klasse,'ok');
  assert.equal(kaartScore({score:3},5).klasse,'m');
  assert.equal(kaartScore({score:4},10).klasse,'l');
  assert.equal(kaartScore({score:95},100).klasse,'ok');
  assert.equal(kaartScore({score:6},5).bekend,false);
  const items = ['concept_wacht','vervallen','overgeslagen','concept_klaar','verstuurd','zelf_invullen','aandacht','aanbod'].map((status,i)=>({id:i,status}));
  assert.deepEqual(actieveItems(items).map(i=>i.status),['concept_wacht','zelf_invullen','aandacht','aanbod']);
  assert.deepEqual(historieItems(items).map(i=>i.status),['vervallen','overgeslagen','concept_klaar','verstuurd']);
  assert.match(statusTekst('vervallen'),/Vervallen/);
  const groot=context({scoreMax:'10'});
  assert.equal(groot.sandbox.jhLijstVoorEigenaar().score_max,10);
  const leeg=context({scoreMax:'   '});
  assert.equal(leeg.sandbox.jhLijstVoorEigenaar().score_max,5);
  const fout=context({scoreMax:'7'});
  assert.equal(fout.sandbox.jhLijstVoorEigenaar().code,'CONFIG');
  assert.equal(fout.reads(),0);
});

test('RPC alleen lijst, beslis gebruikt geen RPC; fout wist data, geen demo',async()=>{
  let succes, fout, lijstPogingen=0;
  const runner={
    withSuccessHandler(fn){succes=fn;return this;},
    withFailureHandler(fn){fout=fn;return this;},
    jhLijstVoorEigenaar(){
      lijstPogingen++;
      if(lijstPogingen===1) succes({ok:true,items:[{id:'demo-test'}],noodstop:false,alleen_lezen:true});
      else fout(new Error('privé-fout'));
    },
  };
  const b=maakBron(googleRpc({script:{run:runner}}));
  assert.equal(b.stand().alleen_lezen,true);
  assert.equal((await b.lees()).alleen_lezen,true);
  assert.equal(b.stand().items.length,1);
  assert.equal((await b.beslis('demo-test','goedkeuren')).code,'ALLEEN_LEZEN');
  assert.equal(lijstPogingen,1);
  const r=await b.lees();
  assert.equal(r.toestand,'fout');
  assert.equal(r.items.length,0);
  assert.equal(JSON.stringify(r).includes('privé-fout'),false);
  assert.equal((await maakBron(googleRpc(null)).lees()).items.length,0);
});

test('bundel hergebruikt de kaarten; geen externe scripts of nep-bron',()=>{
  const html=bundle();
  assert.match(html,/Privé · Alleen lezen · Echte tracker, geen voorbeeldgegevens/);
  assert.match(html,/#k-actiebalk\{display:none!important\}/);
  assert.doesNotMatch(html,/<script\b[^>]*\bsrc\s*=/);
  assert.doesNotMatch(html,/Verzonnen begeleidende brief|JHNepBron/);
  const code=html.match(/<script>([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(()=>new vm.Script(code));
});

test('de gebundelde echte kaart-UI toont mocklijst en laat goedkeuren uit',async()=>{
  class El {
    constructor(){this.children=[];this.dataset={};this.style={};this.className='';this.value='';this.classList={add(){},remove(){}};}
    setAttribute(k,v){this[k]=String(v);}
    append(...x){this.children.push(...x);}
    appendChild(x){this.children.push(x);return x;}
    set innerHTML(x){this.children=[];}
    get innerHTML(){return '';}
  }
  const elementen=new Map();
  const document={hidden:false,documentElement:{setAttribute(){}},getElementById(id){if(!elementen.has(id))elementen.set(id,new El());return elementen.get(id);},createElement:()=>new El(),addEventListener(){}};
  let succes;
  const runner={withSuccessHandler(fn){succes=fn;return this;},withFailureHandler(){return this;},
    jhLijstVoorEigenaar(){succes({ok:true,alleen_lezen:true,noodstop:false,score_max:5,items:[{id:'demo-test',titel:'Voorbeeldfunctie',bedrijf:'Voorbeeld BV',status:'concept_wacht',score:4,link:'https://example.invalid/job'},{id:'demo-oud',titel:'Verlopen voorbeeld',bedrijf:'Voorbeeld BV',status:'vervallen',score:5}]});}};
  const sandbox=vm.createContext({document,google:{script:{run:runner}},setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},addEventListener(){},URL});
  sandbox.window=sandbox;
  const code=bundle().match(/<script>([\s\S]*)<\/script>/)[1];
  vm.runInContext(code,sandbox);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(document.getElementById('k-teller').textContent,'1 te bekijken');
  assert.equal(document.getElementById('k-btn-goed').disabled,true);
  assert.equal(document.getElementById('k-btn-af').disabled,true);
  const kaart=document.getElementById('k-vacatures').children[0];
  assert.equal(document.getElementById('k-vacatures').children.length,1);
  assert.equal(kaart.children[0].children[1].textContent,'4/5');
  assert.match(kaart.children[0].children[1].className,/ok/);
  assert.equal(document.getElementById('k-eigenaar-historie-teller').textContent,'Niet te beoordelen · 1');
  assert.equal(document.getElementById('k-eigenaar-historie-lijst').children.length,1);
  assert.match(document.getElementById('k-eigenaar-historie-lijst').children[0].textContent,/Verlopen voorbeeld.*Vervallen/);
});

test('vier thema’s, veilige style-only opslag en sessiefallback, werkende navigatie',()=>{
  const {THEMES,initTheme}=require('./thema.cjs');
  assert.deepEqual(THEMES.map(t=>t.id),['folio','signal','nordic','lounge']);
  const els=new Map(), attr={}, writes=[];
  const doc={documentElement:{setAttribute(k,v){attr[k]=v;}},getElementById(id){
    if(!els.has(id))els.set(id,{open:false,checked:false,textContent:'',classList:{contains:()=>false},focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;},querySelector(){return this;}});
    return els.get(id);
  }};
  const win={localStorage:{getItem:k=>'signal',setItem:(k,v)=>writes.push([k,v])}};
  initTheme(win,doc);
  assert.equal(attr['data-jh-theme'],'signal');
  assert.equal(doc.getElementById('jh-theme-signal').checked,true);
  for(const id of THEMES.map(t=>t.id)){
    doc.getElementById('jh-theme-'+id).onchange();
    assert.equal(attr['data-jh-theme'],id);
    assert.deepEqual(writes.at(-1),['jobhunter.eigenaar.thema.v1',id]);
    assert.equal(THEMES.filter(t=>doc.getElementById('jh-theme-'+t.id).checked).length,1);
  }
  doc.getElementById('jh-nav-history').onclick();
  assert.equal(doc.getElementById('k-eigenaar-historie').open,true);
  assert.equal(doc.getElementById('k-eigenaar-historie').scrolled,true);
  doc.getElementById('jh-nav-settings').onclick();
  assert.equal(doc.getElementById('jh-settings').focused,true);
  initTheme({get localStorage(){throw new Error('opslag geblokkeerd');}},doc);
  assert.equal(attr['data-jh-theme'],'folio');
  doc.getElementById('jh-theme-nordic').onchange();
  assert.equal(attr['data-jh-theme'],'nordic');
  assert.match(doc.getElementById('jh-theme-status').textContent,/sessie/);
  initTheme({localStorage:{getItem:()=>'<script>'}},doc);
  assert.equal(attr['data-jh-theme'],'folio');
  const html=bundle();
  assert.equal((html.match(/class="jh-lola"/g)||[]).length,1);
  assert.equal((html.match(/name="jh-theme"/g)||[]).length,4);
  assert.match(html,/@media\(max-width:700px\)/);
  assert.match(html,/\.k-filter-box summary\{min-height:44px;/);
  assert.doesNotMatch(html,/https?:\/\/[^\s'"]+\.(?:woff2?|ttf|css|js)/i);
});
test('thematische tekst-, status-, actie- en focuskleuren voldoen aan WCAG AA',()=>{
  const {THEMES,css}=require('./thema.cjs');
  function lum(hex){return hex.match(/[0-9a-f]{2}/gi).map(h=>parseInt(h,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);}
  function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
  for(const t of THEMES){
    const block=css.split('html[data-jh-theme='+t.id+']{')[1].split('}')[0];
    const vars=Object.fromEntries([...block.matchAll(/--([a-z]+):(#(?:[a-f0-9]{6}|[a-f0-9]{3}))(?:;|$)/gi)].map(m=>[m[1],m[2].length===4?'#'+m[2].slice(1).split('').map(v=>v+v).join(''):m[2]]));
    for(const [a,b] of [['ink','bg'],['ink','card'],['muted','bg'],['muted','card'],['muted','chip'],['acc','card'],['acc','chip'],['acc','accink'],['ok','card'],['warn','card'],['bad','card'],['link','bg']]){
      assert.ok(ratio(vars[a],vars[b])>=4.5,t.id+' '+a+'/'+b+' '+ratio(vars[a],vars[b]));
    }
  }
});

test('zoeken is accentongevoelig en sorteert uitsluitend bekende getypeerde waarden',()=>{
  const {filterSorteer,deadline}=require('./vinden.cjs');
  const a={id:'a',titel:'Coördinator',bedrijf:'Voorbeeld A',gemeente:'Schoten',score:4,reistijd_min:21,loon_van:3000,deadline:'2027-01-19'};
  const b={id:'b',titel:'Fictieve planner',bedrijf:'Voorbeeld B',gemeente:'Antwerpen',score:5,reistijd_min:35,loon_tot:5000,deadline:'2027-01-16 12:15:00'};
  const c={id:'c',titel:'Testfunctie',bedrijf:'Voorbeeld C',gemeente:'Schoten',score:'5',reistijd_min:null,loon_van:'9000',deadline:'01/02/2027'};
  const d={id:'d',titel:'Testrol',bedrijf:'Voorbeeld D',gemeente:null,score:9,reistijd_min:10,loon_van:3200,deadline:'2027-02-30'};
  const rows=[a,b,c,d],ids=x=>x.map(r=>r.id);
  assert.deepEqual(ids(filterSorteer(rows,'coordinator schoten')),['a']);
  assert.deepEqual(ids(filterSorteer(rows,'voorbeeld b')),['b']);
  assert.deepEqual(ids(filterSorteer(rows,'schoten')),['a','c']);
  assert.deepEqual(ids(filterSorteer(rows,'','fit',5)),['b','a','d','c']);
  assert.deepEqual(ids(filterSorteer(rows,'','reistijd',5)),['d','a','b','c']);
  assert.deepEqual(ids(filterSorteer(rows,'','loon',5)),['d','a','b','c']);
  assert.deepEqual(ids(filterSorteer(rows,'','deadline',5)),['b','a','d','c']);
  assert.equal(deadline('2027-02-29'),null);assert.equal(deadline('2028-02-29 23:59:59')===null,false);
  assert.equal(deadline('ASAP'),null);assert.equal(deadline('2027-01-01 24:00'),null);
  assert.deepEqual(ids(rows),['a','b','c','d']);
});
test('vergelijker bewaart alleen twee unieke projecties in geheugen, haalt altijd actuele data op',()=>{
  const {maakVergelijker,samenvatting}=require('./vinden.cjs');
  const a={id:'1',bedrijf:'Fictief A',titel:'Rol',score:4,loon_tot:3500};
  const b={id:'1',bedrijf:'Fictief B',titel:'Rol',score:null};
  const c={id:'2',bedrijf:'Fictief C',titel:'Test',score:5};
  const v=maakVergelijker();
  assert.equal(v.wissel(a,[a,b,c]).ok,true);
  assert.equal(v.wissel(b,[a,b,c]).ok,true);
  assert.equal(v.wissel(c,[a,b,c]).ok,false);
  assert.deepEqual(v.rijen([{...a,score:5},b,c]).map(r=>r.score),[5,null]);
  assert.equal(v.rijen([b,c]).length,1);
  assert.equal(v.kanKiezen(b,[b,{...b,score:3}]),false);
  assert.equal(v.rijen([b,{...b,score:3}]).length,0);
  assert.equal(v.wissel(a,[a,{...a}]).ok,false);
  assert.equal(v.wissel(c,[c]).ok,true);assert.equal(v.rijen([]).length,0);
  assert.equal(v.rijen([c]).length,0); // don't restore stale selection after a failed read
  const summary=Object.fromEntries(samenvatting(a,5,()=> 'Te beoordelen'));
  assert.equal(summary['Loon (tracker)'],'tot €3500');assert.equal(summary.Score,'4/5');
  assert.match(summary.Deadline,/Onbekend/);
});
test('gebundelde owner-UI zoekt, sorteert, combineert filters, vergelijkt en wist bij RPC-fout',async()=>{
  class El{
    constructor(){this.children=[];this.dataset={};this.style={};this.className='';this.value='';this.attrs={};this.classList={add(){},remove(){},contains(){return false;}};}
    append(...v){this.children.push(...v);}
    appendChild(v){this.children.push(v);return v;}
    set innerHTML(v){this.children=[];}
    get innerHTML(){return '';}
    setAttribute(k,v){this.attrs[k]=String(v);}
    focus(){this.focused=true;}
  }
  const elementen=new Map(),doc={hidden:false,documentElement:{setAttribute(){}},getElementById(id){if(!elementen.has(id))elementen.set(id,new El());return elementen.get(id);},createElement:()=>new El(),addEventListener(){}};
  const get=id=>doc.getElementById(id);
  const items=[
    {id:'a',titel:'Coördinator',bedrijf:'Fictief A',gemeente:'Schoten',status:'concept_wacht',score:4,reistijd_min:21,loon_van:3000,deadline:'FORMULIER: fictieve route · deadline 2027-01-11'},
    {id:'b',titel:'Planner',bedrijf:'Fictief B',gemeente:'Antwerpen',status:'concept_wacht',score:5,reistijd_min:35,loon_van:3100,deadline:'FORMULIER: fictieve route · deadline 2027-01-16'},
    {id:'c',titel:'Testrol',bedrijf:'Fictief C',gemeente:'Schoten',status:'concept_wacht',score:3,reistijd_min:10},
    {id:'d',titel:'Verlopen',bedrijf:'Fictief D',status:'vervallen',score:5},
  ];
  let success,failure,reads=0,broken=false;
  const rpc={withSuccessHandler(fn){success=fn;return rpc;},withFailureHandler(fn){failure=fn;return rpc;},
    jhLijstVoorEigenaar(){reads++;if(broken)failure(new Error('privé'));else success({ok:true,alleen_lezen:true,score_max:5,items});}};
  const sandbox=vm.createContext({document:doc,google:{script:{run:rpc}},setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},addEventListener(){},URL});
  sandbox.window=sandbox;
  vm.runInContext(bundle().match(/<script>([\s\S]*)<\/script>/)[1],sandbox);
  await new Promise(resolve=>setImmediate(resolve));
  const cards=()=>get('k-vacatures').children;
  const ids=()=>cards().map(c=>c.dataset.id);
  const cmp=i=>cards()[i].children[3].children[1];
  assert.deepEqual(ids(),['b','a','c']);
  get('jh-sorteer').value='deadline';get('jh-sorteer').onchange();assert.deepEqual(ids(),['a','b','c']);
  get('jh-sorteer').value='reistijd';get('jh-sorteer').onchange();assert.deepEqual(ids(),['c','a','b']);
  get('jh-zoek').value='coordinator';get('jh-zoek').oninput();assert.deepEqual(ids(),['a']);
  get('f-reistijd').value='10';get('k-filter-btn').onclick();assert.match(cards()[0].children[0].textContent,/Geen vacatures voor/);
  get('jh-reset').onclick();assert.deepEqual(ids(),['b','a','c']);
  assert.equal(get('jh-zoek').value,'');assert.equal(get('jh-sorteer').value,'fit');
  cmp(0).onclick({stopPropagation(){}});assert.equal(cmp(0).attrs['aria-pressed'],'true');assert.equal(cmp(0).focused,true);
  cmp(1).onclick({stopPropagation(){}});assert.match(get('jh-vergelijk-kop').textContent,/2\/2/);
  cmp(2).onclick({stopPropagation(){}});assert.match(get('jh-vergelijk-melding').textContent,/maximaal twee/);
  assert.equal(get('jh-vergelijk-lijst').children.length,2);
  get('jh-zoek').value='Testrol';get('jh-zoek').oninput();assert.deepEqual(ids(),['c']);
  assert.equal(get('jh-vergelijk-lijst').children.length,2);
  assert.equal(get('k-btn-goed').disabled,true);assert.equal(get('k-btn-af').disabled,true);
  assert.equal(reads,1); // search/compare do not invoke the tracker
  broken=true;get('k-ververs-btn').onclick();await new Promise(resolve=>setImmediate(resolve));
  assert.match(get('jh-vergelijk-kop').textContent,/0\/2/);assert.equal(get('jh-vergelijk-lijst').children.length,1);
  assert.match(get('jh-vergelijk-lijst').children[0].textContent,/Kies Vergelijk/);
  assert.equal(reads,2);
  assert.match(bundle(),/\.k-detail>\*\{width:100%;max-width:1280px\}/);
});

test('eenduidig gelabelde trackerdeadline sorteert op expliciete datum, nooit op willekeurige of conflicterende tekst',()=>{
  const {filterSorteer,deadline,deadlineLabel,samenvatting}=require('./vinden.cjs');
  const r=(id,d)=>({id,titel:'Fictieve functie',bedrijf:'Fictief BV',deadline:d,score:4});
  const rows=[
    r('a','FORMULIER: fictieve route A · deadline 2027-01-19'),
    r('b','MAIL: fictieve route B · deadline 2027-01-10'),
    r('c','FORMULIER: fictieve route C · deadline 2027-01-16'),
    r('d','SITE · deadline 2027-01-12'),
    r('e','2027-01-11'),
    r('f','Voorbeeld 2027-01-01'),
    r('g','FORMULIER: Permanent · deadline 2027-01-02')
  ];
  assert.deepEqual(filterSorteer(rows,'','deadline',5).map(x=>x.id),['b','e','d','c','a','f','g']);
  assert.equal(deadlineLabel(rows[1].deadline),'2027-01-10');
  assert.equal(deadlineLabel('FORMULIER: fictieve route · DEADLINE 2028-02-29'),'2028-02-29');
  assert.equal(deadlineLabel('2027-01-16 12:15:00'),'2027-01-16 12:15:00');
  assert.equal(deadlineLabel('· deadline 2027-01-02'),'2027-01-02');
  assert.equal(deadlineLabel('FORMULIER: fictieve start-portal ref ABC · deadline 2027-01-02'),'2027-01-02');
  for(const d of [
    'Start 2027-01-01','Voorbeeld 2027-01-01','deadline 2027-01-02',
    'Startdatum 2027-01-01 · deadline 2027-01-02',
    'Start 01/01/2027 · deadline 2027-01-02',
    'Onbekend · deadline 2027-01-02','Permanent · deadline 2027-01-02',
    'Doorlopend · deadline 2027-01-02','Geen deadline · deadline 2027-01-02',
    'Geen vervaldatum · deadline 2027-01-02','Tot ingevuld · deadline 2027-01-02',
    'Start 1 januari 2027 · deadline 2027-01-02','Geen uiterste datum · deadline 2027-01-02',
    'Voorbeeld 1 maart 2027 · deadline 2027-01-02','Voorbeeld 2027/01/01 · deadline 2027-01-02',
    'Zonder termijn · deadline 2027-01-02','Open tot nader order · deadline 2027-01-02',
    'Deadline 2027-01-01 · deadline 2027-01-02',
    'Voorbeeld · deadline 2027-01-02 · deadline 2027-01-03',
    'Voorbeeld · deadline 2027-02-29','Voorbeeld · deadline 2027-01-02 extra',
    'Voorbeeld · deadline 2027-01-02 12:00','Willekeurige beschrijving · deadline 2027-01-02'
  ]){
    assert.equal(deadline(d),null,d);assert.equal(deadlineLabel(d),null,d);
    // Even a supported channel prefix must not override conflicting text.
    if(!d.startsWith('Willekeurige beschrijving'))assert.equal(deadline('FORMULIER: '+d),null,'Kanaal: '+d);
  }
  assert.equal(Object.fromEntries(samenvatting(rows[0],5,()=> 'Te beoordelen')).Deadline,'2027-01-19');
  assert.equal(Object.fromEntries(samenvatting(rows[6],5,()=> 'Te beoordelen')).Deadline,'Onbekend / niet eenduidig');
});

 test('leescontract weigert ontbrekende of onjuiste alleen-lezen bevestiging', async () => {
  for (const vlag of [undefined, false, 'true']) {
    const b = maakBron(async () => ({ok:true, alleen_lezen:vlag, items:[{id:'voorbeeld'}]}));
    const r = await b.lees();
    assert.equal(r.ok,false);
    assert.equal(r.code,'LEZEN');
    assert.deepEqual(r.items,[]);
  }
});
