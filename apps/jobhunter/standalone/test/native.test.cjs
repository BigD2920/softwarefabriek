'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {maakNative,controleerDist}=require('../build.cjs');
const {nativeUI}=require('../native-ui.cjs');
const read=p=>fs.readFileSync(path.resolve(__dirname,p),'utf8');
test('native bundle uses exact owner source and only local static resources',()=>{
  const a=maakNative({html:read('../../kaarten/kaarten.html'),css:read('../../kaarten/kaarten.css'),logica:read('../../kaarten/logica.js'),scherm:read('../../kaarten/kaarten.js'),client:read('../../server/eigenaar/client.js')},read('../native.css'));
  assert.match(a.html,/<script src="app.js"><\/script>/);
  assert.match(a.html,/<link rel="stylesheet" href="style.css">/);
  assert.doesNotMatch(a.html,/<script>(?:[\s\S]*)<\/script>|\b(?:src|href)="https?:/);
  assert.match(a.js,/maakBron\(window\.JHNativeUI\.lees\)/);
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
  let h=mock();assert.deepEqual(await nativeUI(h.win,h.doc).lees(),{ok:false,code:'CONFIG'});
  assert.match(h.m.get('jn-native-state').textContent,/geen echte gegevens/);
  let calls=[];h=mock('',async(cmd)=>{calls.push(cmd);return {ok:false,code:'CONFIG',items:[]};});
  const result=await nativeUI(h.win,h.doc).lees();
  assert.equal(result.ok,false);assert.deepEqual(calls,['lees_vacatures']);assert.match(h.m.get('jn-native-state').textContent,/Niet gekoppeld/);
});
test('explicit synthetic demo never invokes native RPC; real source never accepts writeable payload',async()=>{
  let calls=0,h=mock('#demo',async()=>{calls++;throw Error('must not call');});
  const data=await nativeUI(h.win,h.doc).lees();
  assert.equal(calls,0);assert.equal(data.alleen_lezen,true);assert.ok(data.items.every(r=>r.id.startsWith('demo-')));
  assert.equal(data.items.some(r=>r.link),false);
  h=mock('',async()=>({ok:true,alleen_lezen:false,items:[{id:'synthetic'}]}));
  assert.equal((await nativeUI(h.win,h.doc).lees()).ok,false);
  h=mock('',async()=>({ok:true,alleen_lezen:true,noodstop:false,score_max:5,items:[{id:'synthetic'}]}));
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
