import test from 'node:test';
import assert from 'node:assert/strict';
import {leesBeeld,filterBeeld,monteerWerkploeg} from '../werkploeg-ui/dashboard.mjs';
import {fictiefBeeld} from '../werkploeg-ui/fictieve-fixture.mjs';
const now=1800000000000;
const fixture=()=>fictiefBeeld(now);
const echt=()=>({...fixture(),mode:'local-observed'});
test('no source, demo and real snapshots are strictly separate',()=>{
 assert.equal(leesBeeld(null,{now}).staat,'geen-bron');
 assert.equal(leesBeeld(fixture(),{now}).staat,'ongeldig');
 assert.equal(leesBeeld(echt(),{now,synthetic:true}).staat,'ongeldig');
 const p=leesBeeld(fixture(),{now,synthetic:true});
 assert.equal(p.staat,'demo');assert.equal(p.managers.length,2);
 assert.equal(p.workers.filter(w=>w.status==='busy').length,2);
 assert.equal(leesBeeld(echt(),{now}).staat,'actueel');
});
test('stale snapshots never retain busy, quota or dispatch proposal claims',()=>{
 const p=leesBeeld(echt(),{now:now+121000});
 assert.equal(p.staat,'oud');assert.equal(p.next,null);
 assert.ok(p.workers.every(w=>w.status==='stale'&&w.activeTaskId===null&&w.quotaStatus==='unknown'));
 assert.ok(p.tasks.every(t=>t.state!=='running'&&t.state!=='reserved'&&t.state!=='sent'));
});
test('running claims need a connected device, current heartbeat and matching task',()=>{
 const variants=[
 b=>{b.workers.find(w=>w.id==='demo-ai-a').heartbeatAt=null;},
 b=>{b.workers.find(w=>w.id==='demo-ai-a').heartbeatAt=now-121000;},
 b=>{b.devices.find(d=>d.id==='demo-laptop').status='stale';},
 b=>{b.tasks.find(t=>t.id==='demo-ontwerp').state='queued';},
 b=>{b.tasks.find(t=>t.id==='demo-ontwerp').workerId='demo-manager-a';}
 ];
 for(const change of variants){const b=echt();change(b);const p=leesBeeld(b,{now});assert.equal(p.staat,'actueel');assert.notEqual(p.workers.find(w=>w.id==='demo-ai-a').status,'busy');assert.notEqual(p.tasks.find(t=>t.id==='demo-ontwerp').state,'running');}
});
test('reject invalid, unbounded and cross-device identity inputs',()=>{
 for(const mutate of [
 b=>{b.workers[0].id='../privé';},b=>{b.workers[0].family='<script>';},b=>{b.managers.push({...b.managers[0]});},b=>{b.devices[0].workerIds=[];},b=>{b.tasks[0].deviceId='demo-desktop';},b=>{b.workers[0].quotaResetAt=9e15;},b=>{b.asOf=now+1;},b=>{b.next.workerId='unknown-worker';},b=>{b.tasks[0].reden='persoonlijke tekst';},b=>{b.teams='ignored';b.workers=Array(201).fill(b.workers[0]);}
 ]){const b=echt();mutate(b);assert.equal(leesBeeld(b,{now}).staat,'ongeldig');}
});
test('projection does not carry arbitrary extra properties or source reason text',()=>{
 const b=echt();b.workers[0].prompt='SECRET-FIXTURE';b.workers[0].reden='unknown-internal-code';const p=leesBeeld(b,{now});
 assert.equal(p.staat,'actueel');assert.doesNotMatch(JSON.stringify(p),/SECRET-FIXTURE|unknown-internal-code/);
 b.workers[0].roles.push('worker');assert.deepEqual(p.workers[0].roles,['manager']);
});
test('filters preserve per-device project assignment and search capabilities',()=>{
 const p=leesBeeld(fixture(),{now,synthetic:true});
 const f=filterBeeld(p,{device:'demo-laptop',project:'demo-studio',zoek:'interface'});
 assert.deepEqual(f.workers.map(w=>w.id),['demo-ai-a']);assert.deepEqual(f.tasks.map(t=>t.id),['demo-ontwerp']);
 assert.equal(f.devices.length,1);
});
class NodeFixture{
 constructor(tag,doc){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.attributes={};this.value='';this._text='';this.className='';}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];this._text='';}
 get childNodes(){return this.children;}
 set textContent(t){this._text=String(t);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 setAttribute(k,v){this.attributes[k]=String(v);}
 getAttribute(k){return this.attributes[k]??null;}
 focus(){this.ownerDocument.activeElement=this;}
 querySelector(q){const key=q.match(/^\[data-wp-focus="([^"]+)"\]$/)?.[1];return this.all().find(n=>n.dataset.wpFocus===key)||null;}
 all(){return [this,...this.children.flatMap(x=>x.all())];}
}
function dom(mobile=false){const doc={activeElement:null,defaultView:{matchMedia:()=>({matches:mobile,addEventListener(){},removeEventListener(){}})},createElement:t=>new NodeFixture(t,doc),createElementNS:(_,t)=>new NodeFixture(t,doc)};return new NodeFixture('main',doc);}
test('DOM fixture has no synthetic defaults, live control or raw markup',()=>{
 const root=dom();const u=monteerWerkploeg(root,{klok:()=>now,timer:false});
 assert.match(root.textContent,/Geen bron verbonden/);assert.doesNotMatch(root.textContent,/Demo Ai|Model A|Werkt/);
 const h=root.all().filter(n=>n.tagName==='H1');assert.equal(h.length,1);
 assert.ok(root.all().filter(n=>n.tagName==='BUTTON').every(n=>['Control Room','Folio Studio','Nordic Werkbank','Wis filters','Overzicht','Uitvoerders','Werkstroom','Toestellen','Porstok','2 stoelen · onbekend','Vergrendeld · kies doel'].includes(n.textContent)));
 u.destroy();assert.equal(root.children.length,0);
});
test('three distinct layouts, labels, two suit icons, filters and safe update',()=>{
 const root=dom();const u=monteerWerkploeg(root,{beeld:fixture(),synthetic:true,klok:()=>now,timer:false});
 assert.equal(root.dataset.bron,'demo');assert.match(root.textContent,/DEMO · fictieve momentopname/);
 assert.equal(root.all().filter(n=>n.className==='wp-manager').length,2);
 assert.equal(root.all().filter(n=>n.className==='wp-worker').length,5);
 assert.equal(root.all().filter(n=>n.className==='wp-manager').every(n=>n.all().some(c=>c.tagName==='SVG')),true);
 for(const id of ['folio','nordic','control']){const b=root.querySelector('[data-wp-focus="variant-'+id+'"]');b.focus();b.onclick();assert.equal(root.dataset.variant,id);assert.equal(root.querySelector('[data-wp-focus="variant-'+id+'"]').getAttribute('aria-pressed'),'true');assert.equal(root.ownerDocument.activeElement.dataset.wpFocus,'variant-'+id);}
 const d=root.querySelector('[data-wp-focus="device"]');d.value='demo-laptop';d.onchange();assert.equal(root.all().filter(n=>n.className==='wp-worker').length,2);assert.equal(root.all().filter(n=>n.className==='wp-manager').length,2);
 u.update(echt());assert.equal(root.dataset.bron,'ongeldig');assert.doesNotMatch(root.textContent,/Demo Ai/);u.destroy();
});

test('sent is never running, proven project allocations and manager fallback are optional',()=>{
 const b=echt();b.workers[0].projectIds=['demo-studio'];b.managers[0].fallbackWorkerId='demo-manager-b';
 const p=leesBeeld(b,{now});assert.equal(p.staat,'actueel');assert.equal(p.tasks.find(t=>t.id==='demo-verzoek').state,'sent');assert.equal(p.workers.find(w=>w.id==='demo-ai-d').activeTaskId,null);assert.equal(p.managers[0].fallbackWorkerId,'demo-manager-b');
 assert.ok(filterBeeld(p,{project:'demo-studio'}).workers.some(w=>w.id==='demo-ai-d'));
 const bad=echt();bad.workers[0].projectIds=['../unsafe'];assert.equal(leesBeeld(bad,{now}).staat,'ongeldig');
});
test('Porstok selects a project-scoped target but never dispatches, including demos',()=>{
 const root=dom();const u=monteerWerkploeg(root,{beeld:fixture(),synthetic:true,klok:()=>now,timer:false});
 const choose=(key,value)=>{const a=root.querySelector('[data-wp-focus="por-'+key+'"]');a.value=value;a.onchange();};
 choose('device','demo-desktop');choose('project','demo-studio');choose('worker','demo-ai-d');choose('task','demo-nieuw');
 const btn=root.all().find(n=>n.className==='wp-por-button');
 assert.equal(btn.disabled,true);assert.equal(btn.onclick,undefined);assert.match(root.textContent,/geen opdracht wordt verstuurd/);
 assert.equal(root.querySelector('[data-wp-focus="por-task"]').value,'demo-nieuw');
 assert.ok(root.all().some(n=>n.className==='wp-device-group'));
 u.destroy();
});

test('mobile coordination starts collapsed; explicit accessible expansion and Porstok jump preserve worker overview',()=>{
 const root=dom(true),u=monteerWerkploeg(root,{beeld:fixture(),synthetic:true,klok:()=>now,timer:false});
 const mgr=()=>root.all().find(n=>n.className==='wp-manager-grid');
 const por=()=>root.all().find(n=>n.className==='wp-por-form');
 const toggle=key=>root.querySelector('[data-wp-focus="'+key+'"]');
 assert.equal(mgr().hidden,true);assert.equal(por().hidden,true);
 assert.equal(toggle('managers-toggle').getAttribute('aria-expanded'),'false');assert.equal(toggle('porstok-toggle').getAttribute('aria-expanded'),'false');
 assert.equal(root.all().filter(n=>n.className==='wp-worker').length,5);
 toggle('managers-toggle').onclick();assert.equal(mgr().hidden,false);assert.equal(toggle('managers-toggle').getAttribute('aria-expanded'),'true');
 toggle('managers-toggle').onclick();assert.equal(mgr().hidden,true);
 toggle('nav-porstok').onclick();assert.equal(por().hidden,false);assert.equal(toggle('porstok-toggle').getAttribute('aria-expanded'),'true');
 assert.equal(root.all().find(n=>n.className==='wp-por-button').disabled,true);
 toggle('porstok-toggle').onclick();assert.equal(por().hidden,true);u.destroy();
 const desktop=dom();const d=monteerWerkploeg(desktop,{beeld:fixture(),synthetic:true,klok:()=>now,timer:false});
 assert.equal(desktop.all().find(n=>n.className==='wp-manager-grid').hidden,false);assert.equal(desktop.all().find(n=>n.className==='wp-por-form').hidden,false);d.destroy();
});

test('conflicting simultaneous running tasks do not display either as confirmed work',()=>{
 const b=echt();const first=b.tasks.find(t=>t.id==='demo-ontwerp');
 b.tasks.push({...first,id:'demo-extra-running'});
 const p=leesBeeld(b,{now});assert.equal(p.staat,'actueel');
 const w=p.workers.find(w=>w.id==='demo-ai-a');
 assert.equal(w.status,'unknown');assert.equal(w.activeTaskId,null);
 for(const id of ['demo-ontwerp','demo-extra-running'])assert.equal(p.tasks.find(t=>t.id===id).state,'reconcile');
});
test('online and available labels require fresh device and worker heartbeats',()=>{
 for(const bad of [null,now-121000]){
  const b=echt();b.devices.find(d=>d.id==='demo-laptop').heartbeatAt=bad;
  let p=leesBeeld(b,{now});assert.equal(p.staat,'actueel');
  assert.equal(p.devices.find(d=>d.id==='demo-laptop').status,bad===null?'unknown':'stale');
  assert.notEqual(p.workers.find(w=>w.id==='demo-ai-a').status,'busy');
  assert.notEqual(p.workers.find(w=>w.id==='demo-manager-a').status,'idle');
  assert.equal(p.managers.find(m=>m.seat===1).status,'unknown');
  assert.equal(p.workers.find(w=>w.id==='demo-manager-a').quotaStatus,'unknown');
  assert.equal(p.tasks.find(t=>t.id==='demo-ontwerp').state,'reconcile');
  const c=echt();c.workers.find(w=>w.id==='demo-manager-a').heartbeatAt=bad;
  c.workers.find(w=>w.id==='demo-ai-d').heartbeatAt=bad;
  p=leesBeeld(c,{now});assert.notEqual(p.workers.find(w=>w.id==='demo-manager-a').status,'idle');
  assert.notEqual(p.workers.find(w=>w.id==='demo-ai-d').status,'idle');
  assert.equal(p.managers[0].status,'unknown');
 }
 const b=echt();b.workers.find(w=>w.id==='demo-manager-a').quotaStatus='unknown';
 assert.equal(leesBeeld(b,{now}).managers[0].status,'unknown');
});
