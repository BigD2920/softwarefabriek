'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const source=html.match(/<script>([\s\S]*)<\/script>/)[1];
const context={module:{exports:{}}};
vm.runInNewContext(source,context);
const A=context.module.exports;
const ids=items=>Array.from(items,x=>x.id);
const day='2027-01-03T11:00:00Z';
const arr=v=>Array.from(v);
test('één zelfvoorzienende HTML, vier thema’s, geen netwerk of echte tracker',()=>{
 assert.doesNotThrow(()=>new vm.Script(source));
 assert.deepEqual(Object.keys(A.THEMES),['folio','signal','nordic','lounge']);
 assert.match(html,/connect-src 'none'/);
 assert.match(html,/form-action 'none'/);
 assert.doesNotMatch(html,/<script\b[^>]*src=|<link\b[^>]*href=https?:|\bfetch\s*\(|XMLHttpRequest|mailto:|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
 assert.equal((html.match(/id="mascot"/g)||[]).length,1);
 assert.doesNotMatch(html,/Hallo, ik ben Lola/i);
 assert.ok(A.JOBS.every(j=>j.id.startsWith('DEMO-')));
});
test('zoek, loon, OV, status en fit/deadline-sort zonder onbekende waarden te gokken',()=>{
 const jobs=A.listJobs(A.defaultPrefs());
 assert.equal(A.filterJobs(jobs).length,6);
 assert.deepEqual(ids(A.filterJobs(jobs,{q:'IT-SUPPORT'})),['DEMO-02']);
 assert.deepEqual(ids(A.filterJobs(jobs,{salary:3000})),['DEMO-01','DEMO-05']);
 assert.deepEqual(ids(A.filterJobs(jobs,{travel:25})),['DEMO-01','DEMO-03']);
 assert.deepEqual(ids(A.filterJobs(jobs,{salary:3000,travel:30})),['DEMO-01']);
 assert.deepEqual(ids(A.filterJobs(jobs,{status:'attention'})),['DEMO-04']);
 assert.deepEqual(ids(A.filterJobs(jobs,{status:'rejected'})),['DEMO-09']);
 assert.deepEqual(ids(A.filterJobs(jobs,{sort:'deadline'})),['DEMO-01','DEMO-02','DEMO-06','DEMO-03','DEMO-04','DEMO-05']);
 assert.equal(A.deadlineGroup(jobs[0]),'Vandaag of eerder');
 assert.equal(A.deadlineGroup(jobs[1]),'Deze week · komende 7 dagen');
 assert.equal(A.deadlineGroup(jobs[3]),'Later');
 assert.equal(A.deadlineGroup(jobs[4]),'Geen deadline opgegeven');
 assert.equal(A.salaryText(jobs[3]),'Onbekend');
 assert.equal(A.travelText(jobs[4]),'Onbekend');
});
test('exact twee vergelijken, derde keuze geweigerd, onbekende feiten expliciet',()=>{
 let r=A.toggleCompare([],'DEMO-01');assert.equal(r.ok,true);
 r=A.toggleCompare(r.ids,'DEMO-02');assert.deepEqual(arr(r.ids),['DEMO-01','DEMO-02']);
 const blocked=A.toggleCompare(r.ids,'DEMO-03');assert.equal(blocked.ok,false);assert.equal(blocked.code,'limit');
 assert.deepEqual(arr(blocked.ids),['DEMO-01','DEMO-02']);
 assert.deepEqual(arr(A.toggleCompare(r.ids,'DEMO-01').ids),['DEMO-02']);
 assert.equal(A.toggleCompare([],'not-a-job').ok,false);
 assert.match(A.comparison(A.JOBS[3],A.JOBS[4]).join(' '),/Loonvergelijking onzeker/);
 assert.match(A.comparison(A.JOBS[0],A.JOBS[4]).join(' '),/Reistijdvergelijking onzeker/);
});
test('bewuste lokale afwijzing met reden, aparte historie, herstel van oorspronkelijke status',()=>{
 const p=A.defaultPrefs();
 assert.equal(A.rejectJob(p,'DEMO-01',null,'',day).ok,false);
 let r=A.rejectJob(p,'DEMO-02','distance','Eigen toelichting',day);
 assert.equal(r.ok,true);assert.equal(p.rejections['DEMO-02'],undefined);
 assert.equal(A.filterJobs(A.listJobs(r.prefs)).length,5);
 assert.deepEqual(ids(A.filterJobs(A.listJobs(r.prefs),{status:'rejected'})),['DEMO-02','DEMO-09']);
 assert.equal(r.prefs.events[0].reason,'distance');assert.equal(r.prefs.events[0].text,'Eigen toelichting');
 assert.equal(A.rejectJob(r.prefs,'DEMO-02','salary','',day).ok,false);
 assert.equal(A.rejectJob(r.prefs,'DEMO-07','salary','',day).ok,false);
 r=A.undoReject(r.prefs,'DEMO-02',day);
 assert.equal(r.ok,true);assert.equal(A.listJobs(r.prefs).find(j=>j.id==='DEMO-02').status,'self');
 assert.equal(A.filterJobs(A.listJobs(r.prefs)).length,6);
 assert.deepEqual(arr(r.prefs.events.map(x=>x.kind)),['reject','undo']);
 assert.equal(A.undoReject(r.prefs,'DEMO-02',day).ok,false);
});
test('ongeldige opslag kan geen thema, job-id, status of onbeperkte feedback introduceren',()=>{
 const p=A.normalizePrefs({theme:'bad',favorites:['folio','bad','folio'],mascot:false,feedback:{folio:{rating:9,text:'x'.repeat(800)},unknown:{rating:5,text:'y'}},rejections:{'DEMO-01':{reason:'other',text:'z'.repeat(300),at:day},'DEMO-07':{reason:'other',at:day},'bad':{reason:'other',at:day}},events:[{id:'bad',kind:'reject',reason:'other',at:day}]});
 assert.equal(p.theme,'folio');assert.deepEqual(arr(p.favorites),['folio']);assert.equal(p.mascot,false);
 assert.equal(p.feedback.folio.rating,null);assert.equal(p.feedback.folio.text.length,600);
 assert.equal(p.feedback.unknown,undefined);assert.equal(p.rejections['DEMO-01'].text.length,220);
 assert.equal(p.rejections['DEMO-07'],undefined);assert.equal(p.events.length,0);
 assert.equal(A.normalizePrefs('broken').theme,'folio');
});
function luminance(c){
 const rgb=c.slice(1).match(/.{2}/g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
test('belangrijkste tekst- en statustokens per thema voldoen aan contrast 4,5:1',()=>{
 const style=html.match(/<style>([\s\S]*?)<\/style>/)[1];
 const roots=Array.from(style.matchAll(/:root(?:\[data-theme=\w+\])?\{([^}]+)\}/g),m=>m[1]);
 assert.equal(roots.length,4);
 for(const [i,root] of roots.entries()){
   const t=Object.fromEntries(Array.from(root.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})(?=;|$)/gi),m=>[m[1],m[2]]));
   const pairs=[['ink','bg'],['ink','surface'],['ink','surface-2'],['muted','bg'],['muted','surface'],['muted','surface-2'],['accent','surface'],['accent','bg'],['accent','accent-soft'],['on-accent','accent'],['ok','ok-bg'],['warn','warn-bg'],['bad','bad-bg']];
   for(const [fg,bg] of pairs)assert.ok(contrast(t[fg],t[bg])>=4.5,'theme '+i+' '+fg+'/'+bg+'='+contrast(t[fg],t[bg]).toFixed(2));
 }
});
test('UI-simulatie: klikken op filters, thema, vergelijking, brief, afwijzing en undo',()=>{
 const nodes=new Map(), listeners={};let memory={};
 class El{
  constructor(){this.value='';this.checked=false;this.hidden=false;this.dataset={};this.attrs={};this.innerHTML='';this.textContent='';this.listeners={};this.isConnected=true;this.classList={contains:()=>false,toggle(){}}}
  addEventListener(name,fn){this.listeners[name]=fn}
  setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}focus(){}
  querySelector(){return null}showModal(){this.open=true}close(){this.open=false}
 }
 const doc={documentElement:{dataset:{}},getElementById(id){if(!nodes.has(id))nodes.set(id,new El());return nodes.get(id)},querySelectorAll(){return[]},querySelector(){return null},addEventListener(k,fn){listeners[k]=fn},activeElement:null};
 const win={localStorage:{getItem:k=>memory[k]||null,setItem:(k,v)=>memory[k]=v},matchMedia:()=>({matches:false}),scrollTo(){}};
 const sandbox={document:doc,window:win,Intl,Date};
 vm.runInNewContext(source,sandbox);
 const get=id=>doc.getElementById(id);
 const click=(dataset)=>listeners.click({target:{closest:()=>({dataset,disabled:false})}});
 const input=(id,value)=>{const el=get(id);el.value=value;el.listeners.input?.({target:el});};
 assert.match(get('jobList').innerHTML,/Planningcoördinator/);
 assert.match(get('resultCount').textContent,/6 fictieve/);
 get('theme').value='nordic';get('theme').listeners.change({target:get('theme')});
 assert.equal(doc.documentElement.dataset.theme,'nordic');
 get('status').value='action';get('sort').value='fit';
 input('search','IT-support');assert.match(get('resultCount').textContent,/1 fictieve/);
 click({action:'reset'});assert.match(get('resultCount').textContent,/6 fictieve/);
 click({action:'compare',id:'DEMO-01'});click({action:'compare',id:'DEMO-02'});click({action:'compare',id:'DEMO-03'});
 click({view:'compare'});assert.match(get('compareContent').innerHTML,/Planningcoördinator/);assert.match(get('compareContent').innerHTML,/Junior IT-support/);assert.doesNotMatch(get('compareContent').innerHTML,/Logistiek medewerker/);
 click({action:'full-detail',id:'DEMO-01'});assert.equal(get('detailDialog').open,true);assert.match(get('detailBody').innerHTML,/Voorbeeldbrief/);
 click({view:'jobs'});click({action:'reject',id:'DEMO-01'});
 assert.match(get('jobList').innerHTML,/Bevestig afwijzing[^<]*</);assert.match(get('jobList').innerHTML,/confirm-reject[^>]* disabled/);
 click({action:'reason',id:'DEMO-01',reason:'other'});listeners.input({target:{id:'reject-note',value:'<b>Mijn eigen reden</b>'}});
 click({action:'confirm-reject',id:'DEMO-01'});assert.match(get('resultCount').textContent,/5 fictieve/);assert.match(get('notice').innerHTML,/Ongedaan maken/);
 click({view:'history'});assert.match(get('historyContent').innerHTML,/Andere reden/);assert.match(get('historyContent').innerHTML,/&lt;b&gt;Mijn eigen reden&lt;\/b&gt;/);assert.doesNotMatch(get('historyContent').innerHTML,/<b>Mijn eigen reden<\/b>/);
 click({action:'undo',id:'DEMO-01'});assert.match(get('historyContent').innerHTML,/ongedaan gemaakt/);
 click({view:'jobs'});assert.match(get('resultCount').textContent,/6 fictieve/);
 click({view:'design'});get('rating').value='5';get('feedback').value='Meer rustige kaarten';
 get('saveFeedback').listeners.click();const prefs=JSON.parse(memory['jh-ontwerp-demo-v1']);assert.equal(prefs.feedback.nordic.rating,5);assert.equal(prefs.feedback.nordic.text,'Meer rustige kaarten');
});
