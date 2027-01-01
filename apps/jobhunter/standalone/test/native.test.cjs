'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {maakNative,controleerDist}=require('../build.cjs');
const {nativeUI}=require('../native-ui.cjs');
const {maakBron}=require('../../server/eigenaar/client.js');
const read=p=>fs.readFileSync(path.resolve(__dirname,p),'utf8');
test('native bundle uses exact owner source and only local static resources',()=>{
  const a=maakNative({html:read('../../kaarten/kaarten.html'),css:read('../../kaarten/kaarten.css'),logica:read('../../kaarten/logica.js'),scherm:read('../../kaarten/kaarten.js'),client:read('../../server/eigenaar/client.js')},read('../native.css'));
  assert.match(a.html,/<script src="app.js"><\/script>/);
  assert.match(a.html,/<link rel="stylesheet" href="style.css">/);
  assert.doesNotMatch(a.html,/<script>(?:[\s\S]*)<\/script>|\b(?:src|href)="https?:/);
  assert.match(a.js,/maakBron\(window\.JHNativeUI\.lees,\{leesTimeoutMs:55000\}\)/);
  assert.doesNotMatch(a.js,/maakBron\(window\.JHEigenaarBron\.googleRpc/);
  assert.match(a.html,/Niet gekoppeld/);
  assert.match(a.html,/Open demo/);assert.match(a.html,/Google aanmelden/);assert.doesNotMatch(a.html,/jn-filter-open|jh-nav-filters/);assert.match(a.html,/jn-advanced-filters/);assert.match(a.html,/jn-mail-envelope/);
  assert.match(a.html,/<h1 id="jn-page-title"[^>]*>Vacatures/);
  assert.match(a.html,/role="tab"/);
  assert.match(a.js,/filterScreen/);
  assert.doesNotMatch(a.js,/open_vacature_link/);assert.match(a.js,/native_auth_start/);
  assert.doesNotThrow(()=>new vm.Script(a.js));
  for(const name of ['jobs','favorites','compare','history','settings'])assert.match(a.html,new RegExp('id="jh-nav-'+name+'"'));
  assert.match(a.css,/@media\(min-width:1100px\)/);
  assert.match(a.css,/52fr.*48fr/);
  assert.match(a.css,/data-jh-theme=lounge.*--bg:#f8f0e9/);
  assert.match(a.css,/data-jh-theme=signal.*--bg:#17191c/);
  assert.match(a.css,/@media\(max-width:700px\)/);
  assert.match(a.css,/#k-actiebalk\{display:none!important\}/);
});
function mock(hash='',invoke=null){
  const m=new Map(),attrs={};
  const doc={documentElement:{setAttribute(k,v){attrs[k]=v;}},getElementById(id){if(!m.has(id))m.set(id,{textContent:'',setAttribute(){}});return m.get(id);},createElement(){return {attrs:{},setAttribute(k,v){this.attrs[k]=v;}}}};
  const win={location:{hash},JHVinden:{sleutel:r=>r.id},...(invoke?{__TAURI__:{core:{invoke}}}:{})};
  return {doc,win,m,attrs};
}
test('default native transport is disconnected and never substitutes demo',async()=>{
  let h=mock();const ui=nativeUI(h.win,h.doc);assert.deepEqual(await ui.lees(),{ok:false,code:'CONFIG'});
  ui.leesStand({toestand:'fout',code:'CONFIG'});assert.match(h.m.get('jn-native-state').textContent,/trackerconfiguratie ontbreekt/);
  let calls=[];h=mock('',async(cmd)=>{calls.push(cmd);return {ok:false,code:'CONFIG',items:[]};});
  const u=nativeUI(h.win,h.doc);const result=await u.lees();u.leesStand({toestand:'fout',code:result.code});
  assert.equal(result.ok,false);assert.deepEqual(calls,['lees_vacatures']);assert.match(h.m.get('jn-native-state').textContent,/Niet gekoppeld/);
});
test('explicit synthetic demo never invokes native RPC; real source never accepts writeable payload',async()=>{
  let calls=0,h=mock('#demo',async()=>{calls++;throw Error('must not call');});
  const data=await nativeUI(h.win,h.doc).lees();
  assert.equal(calls,0);assert.equal(data.alleen_lezen,true);assert.ok(data.items.every(r=>r.id.startsWith('demo-')));
  assert.equal(data.items.some(r=>r.link),false);
  h=mock('',async()=>({ok:true,alleen_lezen:false,items:[{id:'synthetic'}]}));
  assert.equal((await nativeUI(h.win,h.doc).lees()).ok,false);
  h=mock('',async()=>({ok:true,alleen_lezen:true,noodstop:false,score_max:5,gelezen_op:'2027-01-01T10:00:00.000Z',items:[{id:'synthetic'}]}));
  assert.equal((await nativeUI(h.win,h.doc).lees()).ok,true);
});
test('native app config and capabilities have distinct identity, no remote access or JS opener grants',()=>{
  const conf=JSON.parse(read('../src-tauri/tauri.conf.json'));
  assert.equal(conf.identifier,'com.bigd2920.jobhunter');assert.equal(conf.app.windows[0].create,false);
  assert.deepEqual(conf.bundle.targets,['msi','nsis']);assert.equal(conf.build.frontendDist,'../dist');
  assert.match(conf.app.security.csp,/frame-src 'none'/);
  assert.doesNotMatch(conf.app.security.csp,/accounts\.google|script\.google|https:\/\/\*/);
  const cap=JSON.parse(read('../src-tauri/capabilities/main.json'));
  assert.deepEqual(cap.windows,['main']);assert.equal(cap.remote,undefined);
  assert.ok(cap.permissions.every(p=>p.startsWith('core:')));
});

test('native build accepts CRLF checkout and refuses stale/symlinked output',()=>{
  const keys=['html','css','logica','scherm','client'];
  const paths=['../../kaarten/kaarten.html','../../kaarten/kaarten.css','../../kaarten/logica.js','../../kaarten/kaarten.js','../../server/eigenaar/client.js'];
  const bronnen=Object.fromEntries(keys.map((k,i)=>[k,read(paths[i]).replace(/\r?\n/g,'\r\n')]));
  assert.doesNotThrow(()=>new vm.Script(maakNative(bronnen,read('../native.css')).js));
  const dir={isDirectory:()=>true,isSymbolicLink:()=>false};
  const file={isFile:()=>true,isSymbolicLink:()=>false,nlink:1};
  const io={lstatSync:p=>p.endsWith('dist')?dir:file,readdirSync:()=>['index.html','app.js','style.css']};
  assert.doesNotThrow(()=>controleerDist('dist',io));
  assert.throws(()=>controleerDist('dist',{...io,readdirSync:()=>['index.html','voorbeeld-private.txt']}),/Unexpected/);
  assert.throws(()=>controleerDist('dist',{...io,lstatSync:p=>p.endsWith('dist')?dir:{...file,isSymbolicLink:()=>true}}),/Unsafe/);
  assert.throws(()=>controleerDist('dist',{...io,lstatSync:p=>p.endsWith('dist')?dir:{...file,nlink:2}}),/Unsafe/);
});

test('native bundled initialization does not reference removed filter nav; settings owns optional controls',()=>{
  const a=maakNative({html:read('../../kaarten/kaarten.html'),css:read('../../kaarten/kaarten.css'),logica:read('../../kaarten/logica.js'),scherm:read('../../kaarten/kaarten.js'),client:read('../../server/eigenaar/client.js')},read('../native.css'));
  assert.match(a.html,/<div id="jn-advanced-filters"><details class="k-filter-box" id="k-filter-box">/);
  assert.doesNotMatch(a.html,/id="jh-nav-filters"/);
  assert.doesNotMatch(a.js,/\['filters','k-filter-box',true\]/);
  // Strict HTML-id stub catches runtime initializer access to removed nodes;
  // no visual/layout assertions or real browser claim from this small harness.
  const nodes=new Map();
  class El{
    constructor(id){this.id=id;this.textContent='';this.value='';this.classList={add(){},remove(){},contains(){return id==='k-detail';},toggle(){}};this.style={};this.dataset={};this.children=[];this.isConnected=true;}
    setAttribute(k,v){this[k]=v;}getAttribute(k){return this[k];}removeAttribute(k){delete this[k];}append(...els){this.children.push(...els);}appendChild(e){this.children.push(e);return e;}replaceChildren(...e){this.children=e;}
    querySelector(s){return new El(s);}querySelectorAll(){return [];}focus(){}addEventListener(){}
  }
  for(const m of a.html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],new El(m[1]));
  const document={getElementById(id){assert.ok(nodes.has(id),'Unknown HTML ID '+id);return nodes.get(id);},querySelectorAll(){return[]},querySelector(){return new El('q')},createElement(tag){return new El(tag)},documentElement:new El('html'),addEventListener(){},hidden:false};
  const context={document,location:{hash:''},navigator:{userAgent:''},setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){},addEventListener(){},localStorage:{getItem(){return null},setItem(){}}};
  context.window=context;context.globalThis=context;
  assert.doesNotThrow(()=>vm.runInNewContext(a.js,context));
  assert.equal(document.documentElement['data-jn-demo'],'false');assert.equal(document.documentElement['data-jn-connected'],'false');assert.equal(document.documentElement['data-jn-screen'],'jobs');
  assert.equal(typeof nodes.get('jn-demo-entry').onclick,'function');
});


test('committed read status stays failed after a late success, and recovers after a new read',async()=>{
  let resolveFirst,timeout,calls=0;
  const valid={ok:true,alleen_lezen:true,noodstop:false,score_max:5,gelezen_op:'2027-01-01T10:00:00.000Z',items:[{id:'synthetic'}]};
  const h=mock('',async()=>{calls++;if(calls===1)return new Promise(r=>resolveFirst=r);return valid;});
  const ui=nativeUI(h.win,h.doc),b=maakBron(ui.lees,{zetTimeout:fn=>{timeout=fn;return 1;},wisTimeout:()=>{}});
  b.opVerandering(ui.leesStand);
  const pending=b.lees();await Promise.resolve();
  assert.equal(h.m.get('jn-mode-badge').textContent,'Verversen…');timeout();
  const failure=await pending;assert.equal(failure.code,'TIMEOUT');assert.equal(failure.items.length,0);
  assert.equal(h.m.get('jn-mode-badge').textContent,'Time-out');assert.equal(h.attrs['data-jn-connected'],'false');
  resolveFirst(valid);await new Promise(r=>setImmediate(r));
  assert.equal(h.m.get('jn-mode-badge').textContent,'Time-out');assert.equal(b.stand().items.length,0);
  const second=await b.lees();assert.equal(second.ok,true);assert.equal(h.m.get('jn-mode-badge').textContent,'Tracker gelezen');assert.equal(h.attrs['data-jn-connected'],'true');
  assert.match(h.m.get('jn-native-state').textContent,/Tracker gelezen op/);
});

test('native differentiates authorization, config, busy and malformed read responses without exposing raw errors',async()=>{
  for(const [code,label] of [['AUTH_REQUIRED','Aanmelden nodig'],['GEEN_TOEGANG','Geen toegang'],['CONFIG','Niet gekoppeld'],['BUSY','Even geduld'],['TIMEOUT','Time-out'],['LOCAL_CREDENTIAL_ERASE_FAILED','Machtiging wissen'],['LEZEN','Leesfout']]){
    const h=mock('',async()=>({ok:false,code,private:'DO NOT DISPLAY'}));const ui=nativeUI(h.win,h.doc),b=maakBron(ui.lees);b.opVerandering(ui.leesStand);
    const read=await b.lees();assert.equal(read.code,code);assert.deepEqual(read.items,[]);assert.equal(h.m.get('jn-mode-badge').textContent,label);assert.equal(h.attrs['data-jn-connected'],'false');assert.doesNotMatch(h.m.get('jn-native-state').textContent,/DO NOT DISPLAY/);
  }
  for(const stamp of [null,'bogus','2027-02-30T00:00:00.000Z']){
    const h=mock('',async()=>({ok:true,alleen_lezen:true,noodstop:false,score_max:5,gelezen_op:stamp,items:[{id:'private-placeholder'}]}));const ui=nativeUI(h.win,h.doc),b=maakBron(ui.lees);b.opVerandering(ui.leesStand);
    assert.equal((await b.lees()).ok,false);assert.equal(h.attrs['data-jn-connected'],'false');assert.deepEqual(b.stand().items,[]);
  }
});

test('native read budget accommodates a refresh chain, web and invalid overrides stay 15 seconds',async()=>{
  for(const [options,expected] of [[{},15000],[{leesTimeoutMs:55000},55000],[{leesTimeoutMs:Infinity},15000],[{leesTimeoutMs:60001},15000],[{leesTimeoutMs:0},15000]]){
    let elapsed,timer,settle,cleared=false;
    const valid={ok:true,alleen_lezen:true,noodstop:false,score_max:5,gelezen_op:'2027-01-01T10:00:00.000Z',items:[{id:'synthetic'}]};
    const h=mock('',async()=>new Promise(r=>settle=r));
    const ui=nativeUI(h.win,h.doc),b=maakBron(ui.lees,{...options,zetTimeout:(fn,ms)=>{timer=fn;elapsed=ms;return 1;},wisTimeout:()=>{cleared=true;}});
    b.opVerandering(ui.leesStand);const read=b.lees();await Promise.resolve();
    assert.equal(elapsed,expected);
    // A native read taking 50s may still succeed; an actual timeout is covered by the late-reply test.
    if(expected===55000){settle(valid);assert.equal((await read).ok,true);assert.equal(h.attrs['data-jn-connected'],'true');}
    else {timer();assert.equal((await read).code,'TIMEOUT');settle(valid);}
    assert.ok(cleared);
  }
});
