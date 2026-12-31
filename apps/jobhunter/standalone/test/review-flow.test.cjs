'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reviewFlow}=require('../review-flow.cjs');
const flow=reviewFlow(), k='exact-key';
const item={id:'demo-a',titel:'Proef',bedrijf:'Voorbeeld',status:'concept_wacht',kanaal:'Mail',brief:'  <img src=x>\nEchte tekst  ',demoMail:{subject:'Fictief onderwerp',recipient:'test@example.invalid',attachments:['demo.pdf']}};
test('real projection preserves exact provided body and never invents or accepts envelope extras',()=>{
 const p=flow.preview(item,false);assert.equal(p.body,item.brief);assert.equal(p.subject,null);assert.equal(p.recipient,null);assert.equal(p.attachments,null);assert.equal(p.complete,false);
 const real=flow.make(false),s=real.open(item,k);assert.equal(real.advance('read',s,item,k),false);assert.equal(real.reject(item,k,real.stamp(item,k),'Te ver','',1),false);
});
test('fictional mail complete, ordered one-shot phases, no send capability',()=>{
 const demo=flow.make(true);let s=demo.open(item,k);
 assert.equal(flow.preview(item,true).complete,true);assert.equal(demo.advance('approve',s,item,k),false);assert.equal(demo.advance('confirm',s,item,k),false);
 assert.equal(demo.advance('read',s,item,k),true);assert.equal(demo.advance('read',s,item,k),false);s=demo.state();
 assert.equal(demo.advance('approve',s,item,k),true);s=demo.state();assert.equal(s.phase,'proposal');
 assert.equal(demo.advance('confirm',s,item,k),true);assert.equal(demo.state().phase,'simulated');assert.equal(demo.advance('confirm',s,item,k),false);
 assert.equal('send' in demo,false);assert.equal('write' in demo,false);
});
test('changed item, key, envelope, body, status or attachments invalidate previously viewed snapshot',()=>{
 const demo=flow.make(true),s=demo.open(item,k);assert.equal(demo.advance('read',s,item,k),true);let prev=demo.state();
 for(const x of [{...item,id:'demo-b'},{...item,brief:'anders'},{...item,status:'verstuurd'},{...item,demoMail:{...item.demoMail,subject:'nieuw'}},{...item,demoMail:{...item.demoMail,recipient:'andere@example.invalid'}},{...item,demoMail:{...item.demoMail,attachments:[]}}])assert.equal(demo.advance('approve',prev,x,k),false);
 assert.equal(demo.advance('approve',prev,item,'wrong-key'),false);
 demo.open({...item,brief:'gewijzigd'},k);assert.equal(demo.state().phase,'preview');assert.equal(demo.advance('approve',prev,item,k),false);
});
test('closing or refreshing review invalidates stale callback even on exact same snapshot',()=>{
 const demo=flow.make(true);const s=demo.open(item,k);demo.close();const n=demo.open(item,k);assert.notEqual(s.generation,n.generation);assert.equal(demo.advance('read',s,item,k),false);
 assert.equal(demo.advance('read',n,item,k),true);
});
test('missing or malformed parts, unknown attachment state, non-mail or real-like fixture cannot approve',()=>{
 for(const r of [{...item,brief:''},{...item,demoMail:{...item.demoMail,subject:''}},{...item,demoMail:{...item.demoMail,recipient:null}},{...item,demoMail:{...item.demoMail,attachments:null}},{...item,demoMail:{...item.demoMail,attachments:[{}]}},{...item,kanaal:'Formulier'},{...item,id:'real-a'}]){
 const demo=flow.make(true),s=demo.open(r,k);assert.equal(flow.preview(r,true).complete,false);assert.equal(demo.advance('read',s,r,k),false);
 }
});
test('reject reason is deliberate and bounded; local exact card undo within 10 seconds only',()=>{
 const demo=flow.make(true),s=demo.open(item,k),v=demo.stamp(item,k);
 assert.equal(demo.reject(item,k,'old','Te ver','',0),false);
 assert.equal(demo.reject(item,k,v,'random','',0),false);
 assert.equal(demo.reject(item,k,v,'Anders',' ',0),false);
 assert.equal(demo.reject(item,k,v,'Te ver','x'.repeat(241),0),false);
 assert.equal(demo.reject(item,k,v,'Anders','eigen tekst',0),true);
 assert.equal(demo.state(),null);const old=demo.rejectedInfo(item,k);assert.equal(old.note,'eigen tekst');
 assert.equal(demo.advance('read',s,item,k),false);assert.equal(demo.undo(item,k,old,10000),false);
 assert.equal(demo.undo(item,k,old,9999),true);assert.equal(demo.rejectedInfo(item,k),null);
 assert.equal(demo.reject(item,k,v,'Loon te laag','',10000),true);const current=demo.rejectedInfo(item,k);
 assert.equal(demo.undo(item,k,old,10001),false);assert.equal(demo.undo(item,k,current,10001),true);
 assert.equal(demo.reject(item,k,v,'Te ver','',20000),true);const newer=demo.rejectedInfo(item,k);
 assert.equal(demo.undo(item,'different',newer,20001),false);assert.equal(demo.undo(item,k,newer,19999),false);
 assert.equal(demo.undo(item,k,newer,30000),false);
});
