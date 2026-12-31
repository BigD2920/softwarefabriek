'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {bundel,MAPPER_BLOB,controleerManifest,controleerUitvoer}=require('./bouw.cjs');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8');
const mapper=read('../logica.js'),template=read('Code.gs.template'),manifestSource=read('appsscript.json'),manifest=JSON.parse(manifestSource);
const built=bundel(mapper,template,manifestSource);
const OWNER='owner@example.invalid';
const expectedFields=['id','titel','bedrijf','gemeente','reistijd_min','loon_van','loon_tot','kanaal','score','deadline','status','brief','link'];
function fixture(opts={}){
  const properties={
    OWNER_EMAIL:OWNER, SPREADSHEET_ID:'synthetic-id', NOODSTOP_CEL:'Stop!B1', NOODSTOP_UIT_WAARDE:'NEE',
    BLAD_GOEDKEUREN:'Goed',BLAD_SOLLICITATIES:'Sol',BLAD_LOGBOEK:'Log',
    KOLOMMEN:JSON.stringify({goedkeuren:{goedkeuring:'Ja',afwijzing:'Nee',id:'Nr',bedrijf:'Bedrijf',soort:'Soort',
      verstuurd_op:'Verstuurd',functie:'Rol',deadline:'Deadline',loon_van:'Loon min',loon_tot:'Loon max',
      score:'Score',reistijd_min:'Reistijd',brief:'Brief',link:'Link',waarom:'Notitie'},
      sollicitaties:{id:'Nr',bedrijf:'Bedrijf',status:'Status',notities:'Notities'},
      logboek:{tijdstip:'Tijd',wie:'Wie',actie:'Actie',details:'Details',resultaat:'Resultaat'}}),
    UNRELATED:'synthetic secret sentinel',
  };
  Object.assign(properties,opts.properties||{});
  if(opts.remove)delete properties[opts.remove];
  const serial=ms=>(ms-Date.UTC(1899,11,30))/86400000;
  const raw=[
    {majorDimension:'ROWS',values:[['Ja','Nee','Nr','Bedrijf','Soort','Verstuurd','Rol','Deadline','Loon min','Loon max','Score','Reistijd','Brief','Link','Notitie'],
      [false,false,101,'Voorbeeld BV','Sollicitatie',serial(Date.UTC(2026,11,31,13,15,30)),'Test',serial(Date.UTC(2027,0,15)),1234.5,2345.67,4,36,'Voorbeeldbrief','https://example.invalid','PRIVATE_NOTE_SENTINEL']]},
    {values:[['Nr','Bedrijf','Status','Notities'],[101,'Voorbeeld BV','Concept – wacht op OK','PRIVATE_SOL_SENTINEL']]},
    {values:[['Tijd','Wie','Actie','Details','Resultaat']]},
    {values:[[opts.stop===undefined?'NEE':opts.stop]]},
  ];
  if(opts.modify)opts.modify(raw);
  const calls={properties:[],reads:0,writes:0};
  const trap=()=>{calls.writes++;throw new Error('Forbidden write or token method');};
  const ctx=vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>{calls.properties.push(k);return properties[k]??null;},getProperties:trap,
      setProperty:trap,setProperties:trap,deleteProperty:trap})},
    Session:{getActiveUser:()=>({getEmail:()=>opts.active===undefined?OWNER:opts.active}),
      getEffectiveUser:()=>({getEmail:()=>opts.effective===undefined?OWNER:opts.effective})},
    Sheets:{Spreadsheets:{Values:{batchGet:(id,params)=>{
      calls.reads++;assert.equal(id,properties.SPREADSHEET_ID);
      const q=JSON.parse(JSON.stringify(params));assert.deepEqual(q,{ranges:["'Goed'","'Sol'","'Log'!1:1","'Stop'!B1"],
        valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'SERIAL_NUMBER'});
      if(opts.throwRead)throw new Error('PRIVATE_READ_SENTINEL');
      return {valueRanges:raw};
    },update:trap,append:trap,batchUpdate:trap},batchUpdate:trap,create:trap}},
    GmailApp:{sendEmail:trap},MailApp:{sendEmail:trap},ScriptApp:{getOAuthToken:trap,getIdentityToken:trap},
    UrlFetchApp:{fetch:trap},HtmlService:{createHtmlOutput:trap},Logger:{log:trap},
  });
  const globals=Object.keys(ctx).slice();
  vm.runInContext(built,ctx,{timeout:1000});
  const exposed=Object.keys(ctx).filter(x=>!globals.includes(x));
  const result=(...args)=>JSON.parse(JSON.stringify(ctx.jhNativeLijst(...args)));
  return {ctx,calls,result,exposed};
}
function assertError(r,code){assert.deepEqual(r,{schema_version:1,ok:false,code,alleen_lezen:true});}
test('manifest uses only the exact existing read+identity scopes, owner-only executionApi, no webapp',()=>{
  assert.deepEqual(manifest.executionApi,{access:'MYSELF'});
  assert.equal(manifest.webapp,undefined);
  assert.deepEqual(manifest.oauthScopes,['https://www.googleapis.com/auth/spreadsheets.readonly','https://www.googleapis.com/auth/userinfo.email']);
  assert.deepEqual(manifest.dependencies.enabledAdvancedServices,[{userSymbol:'Sheets',version:'v4',serviceId:'sheets'}]);
  assert.equal(manifest.exceptionLogging,'NONE');
});
test('pinned read-only sections, one callable, no global mapper/helper/config/HTML/decision exports',()=>{
  assert.match(MAPPER_BLOB,/^[a-f0-9]{40}$/);
  assert.throws(()=>bundel(mapper+'\n// drift',template,manifestSource),/Mapperbron gewijzigd/);
  assert.throws(()=>bundel(mapper,template.replace('/*__JH_READ_MAPPER__*/',''),manifestSource),/Template gewijzigd/);
  assert.throws(()=>bundel(mapper,template+'\nfunction escaped(){return "x";}',manifestSource),/Template gewijzigd/);
  const f=fixture();assert.deepEqual(f.exposed,['jhNativeLijst']);
  for(const name of ['doGet','doPost','globalThis.JHServerLogica','logica','eigenaarToegang_','serialDatum','PropertiesService.getOAuthToken','verwerkBeslis']){
    // Check script exports, excluding Google-injected services.
    if(!name.includes('.'))assert.equal(typeof f.ctx[name],'undefined',name);
  }
  assert.doesNotMatch(built,/function\s+(?:doGet|doPost|verwerkBeslis|verwerkVerzoek|planActie|voerActiesUit|schrijfLog|bewaarVerzoek)\b/);
  assert.equal(f.calls.writes,0);
});
test('invalid arguments fail before property, Sheets or identity access',()=>{
  const f=fixture();
  for(const a of [null,undefined,{},[],{action:'beslis',sheet:'synthetic'},'jhNativeLijst'])assertError(f.result(a),'ONGELDIGE_AANVRAAG');
  assert.deepEqual(f.calls.properties,[]);assert.equal(f.calls.reads,0);assert.equal(f.calls.writes,0);
});
test('active AND effective owner both required before reading any tracker properties',()=>{
  for(const opts of [{active:''},{active:'other@example.invalid'},{effective:''},{effective:'other@example.invalid'},{active:'invalid'},{remove:'OWNER_EMAIL'}]){
    const f=fixture(opts);assertError(f.result(),'GEEN_TOEGANG');
    assert.deepEqual(f.calls.properties,['OWNER_EMAIL']);assert.equal(f.calls.reads,0);assert.equal(f.calls.writes,0);
  }
});
test('missing or unsafe configuration fail closed with no Sheets calls',()=>{
  for(const opts of [{remove:'SPREADSHEET_ID'},{remove:'KOLOMMEN'},{properties:{SPREADSHEET_ID:'https://example.invalid'}},
    {properties:{NOODSTOP_CEL:'Stop!A1:B2'}},{properties:{NOODSTOP_CEL:'Stop!B2,Sol!A1'}},
    {properties:{BLAD_SOLLICITATIES:'Goed'}},{properties:{SCORE_MAX:'7'}},{properties:{NOODSTOP_UIT_WAARDE:'JA'}}]){
    const f=fixture(opts);assertError(f.result(),'CONFIG');assert.equal(f.calls.reads,0);assert.equal(f.calls.writes,0);
  }
});
test('fixed source returned minimal canonical fields, types and deadline normalization',()=>{
  const f=fixture(),r=f.result();
  assert.equal(r.schema_version,1);assert.equal(r.ok,true);assert.equal(r.alleen_lezen,true);assert.equal(r.noodstop,false);
  assert.equal(r.score_max,5);assert.match(r.gelezen_op,/Z$/);assert.equal(r.items.length,1);
  assert.deepEqual(Object.keys(r).sort(),['alleen_lezen','gelezen_op','items','noodstop','ok','schema_version','score_max']);
  assert.deepEqual(Object.keys(r.items[0]),expectedFields);
  assert.equal(r.items[0].id,'101');assert.equal(r.items[0].status,'verstuurd');assert.equal(r.items[0].deadline,'2027-01-15');
  assert.equal(r.items[0].score,4);assert.equal(r.items[0].reistijd_min,36);assert.equal(r.items[0].loon_van,1234.5);
  assert.doesNotMatch(JSON.stringify(r),/PRIVATE_NOTE|PRIVATE_SOL|synthetic-id|OWNER_EMAIL|example\.invalid.*owner/i);
  assert.equal(f.calls.properties.includes('UNRELATED'),false);assert.equal(f.calls.properties.includes('SLEUTEL'),false);
  assert.equal(f.calls.reads,1);assert.equal(f.calls.writes,0);
});
test('noodstop true or unreadable stays read-only and no write call',()=>{
  for(const stop of ['JA','',true,null]){
    const f=fixture({stop});const r=f.result();assert.equal(r.ok,true);assert.equal(r.noodstop,true);
    assert.equal(r.alleen_lezen,true);assert.equal(f.calls.writes,0);
  }
  const f=fixture({modify:r=>delete r[3].values});const r=f.result();assert.equal(r.noodstop,true);assert.equal(r.alleen_lezen,true);
});
test('malformed sheets or headers and exceptions never return partial/raw errors',()=>{
  const tests=[
    [{modify:r=>r.pop()},'LEZEN'],[{modify:r=>r[0].majorDimension='COLUMNS'},'LEZEN'],
    [{modify:r=>r[0].values[1][0]={injected:true}},'LEZEN'],[{modify:r=>r[0].values[1][0]=NaN},'LEZEN'],
    [{modify:r=>r[0].values[0][0]='Onjuiste kop'},'CONFIG'],[{throwRead:true},'LEZEN'],
  ];
  for(const [opts,code] of tests){const f=fixture(opts);const r=f.result();assertError(r,code);assert.equal(f.calls.writes,0);}
});
test('bounded data and output: no truncation, no leaked excessive data',()=>{
  for(const opts of [
    {modify:r=>r[0].values.push(...Array(1500).fill([false,false,'x','synthetic']))},
    {modify:r=>r[1].values[1]=Array(129).fill('x')},
    {modify:r=>r[2].values.push(['extra log row'])},
    {modify:r=>r[0].values[1][12]='x'.repeat(50001)},
    {modify:r=>r[0].values.push(...Array(30).fill([false,false,'x','synthetic','Sollicitatie','','','','','','','','x'.repeat(40000)]))},
  ]){
    const f=fixture(opts);assertError(f.result(),'LIMIET');assert.equal(f.calls.writes,0);
  }
});
test('private config reader cannot leak unknown property even when backend throws',()=>{
  const f=fixture({throwRead:true});assertError(f.result(),'LEZEN');assert.equal(f.calls.properties.includes('UNRELATED'),false);
  assert.equal(f.calls.writes,0);
});

test('exact template pin rejects lexical and nonenumerable functions BEFORE VM evaluation',()=>{
  for(const append of ['\nconst escaped=()=> "x";','\nObject.defineProperty(globalThis,"hidden",{value:()=> "x"});','\nthrow Error("must not execute")']){
    assert.throws(()=>bundel(mapper,template+append,manifestSource),/Template gewijzigd/);
  }
  assert.equal(bundel(mapper.replace(/\n/g,'\r\n'),template.replace(/\n/g,'\r\n'),manifestSource.replace(/\n/g,'\r\n')),built);
});
test('manifest verified inside builder; broader scope, public access or extra webapp rejected',()=>{
  const mutated=[
    {...manifest,executionApi:{access:"ANYONE"}},
    {...manifest,oauthScopes:[...manifest.oauthScopes,"https://www.googleapis.com/auth/spreadsheets"]},
    {...manifest,webapp:{access:"MYSELF",executeAs:"USER_ACCESSING"}},
  ];
  for(const m of mutated){const text=JSON.stringify(m,null,2);assert.throws(()=>controleerManifest(text),/Manifest gewijzigd/);assert.throws(()=>bundel(mapper,template,text),/Manifest gewijzigd/);}
  assert.equal(controleerManifest(manifestSource),manifestSource);
});
test('output validation resolves the actual parent, rejecting symlink-to-repo (mock realpath)',()=>{
  const root=path.resolve('synthetic-repo'),outside=path.resolve('synthetic-out'),alias=path.resolve('synthetic-alias');
  const real=p=>p===alias?root:p;
  assert.throws(()=>controleerUitvoer(path.join(root,'build'),root,real),/buiten de repo/);
  assert.throws(()=>controleerUitvoer(path.join(alias,'build'),root,real),/buiten de repo/);
  assert.equal(controleerUitvoer(path.join(outside,'build'),root,real),path.join(outside,'build'));
});

test('optional native SCORE_MAX absent or blank defaults to 5; canonical explicit scales remain strict',()=>{
  const cases=[[undefined,5],[null,5],['',5],['   ',5],['5',5],['10',10],['100',100],[' 10 ',10],['7',null],['abc',null],['0',null],['0x5',null],[5,null]];
  for(const [raw,expected] of cases){
    const f=fixture({properties:{SCORE_MAX:raw}}),r=f.result();
    if(expected===null){assertError(r,'CONFIG');assert.equal(f.calls.reads,0);}
    else{assert.equal(r.ok,true);assert.equal(r.alleen_lezen,true);assert.equal(r.score_max,expected);assert.equal(f.calls.reads,1);}
    assert.equal(f.calls.writes,0);
    const denied=fixture({active:'other@example.invalid',properties:{SCORE_MAX:raw}});assertError(denied.result(),'GEEN_TOEGANG');assert.deepEqual(denied.calls.properties,['OWNER_EMAIL']);assert.equal(denied.calls.reads,0);assert.equal(denied.calls.writes,0);
  }
});
