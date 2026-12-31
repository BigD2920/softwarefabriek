'use strict';
// Deliberately local demonstration only. No transport, persistence or authority.
// Exact snapshot is session-local comparison evidence, not a production mail hash.
function reviewFlow(){
  const reasons=Object.freeze(['Te ver','Loon te laag','Niet interessant','Anders']);
  const str=v=>typeof v==='string'&&v.trim()?v:null;
  function preview(item,demo){
    const mail=str(item?.kanaal)?.toLowerCase()==='mail';
    const body=str(item?.brief);
    // Only the explicit fictitious demo carries envelope metadata. The current
    // real read-only projection deliberately contains no subject/to/attachments.
    const fixture=demo===true&&typeof item?.id==='string'&&item.id.startsWith('demo-')&&item.demoMail;
    const subject=mail&&fixture?str(fixture.subject):null;
    const recipient=mail&&fixture?str(fixture.recipient):null;
    const attachments=mail&&fixture&&Array.isArray(fixture.attachments)&&fixture.attachments.every(x=>typeof x==='string'&&x.trim())?fixture.attachments.slice():null;
    const complete=mail&&body!==null&&subject!==null&&recipient!==null&&attachments!==null&&item?.status==='concept_wacht';
    return {mail,body,subject,recipient,attachments,complete:!!complete};
  }
  function stamp(item,key,demo){
    if(typeof key!=='string'||!key||!item||typeof item!=='object')return null;
    const p=preview(item,demo);
    return JSON.stringify([key,item.id??null,item.titel??null,item.bedrijf??null,item.status??null,item.kanaal??null,p.subject,p.recipient,p.body,p.attachments]);
  }
  function make(demo=false){
    let current=null,serial=0;const rejected=new Map();
    function close(){current=null;serial++;}
    function open(item,key){
      const version=stamp(item,key,demo);
      if(!version){close();return null;}
      if(current?.version!==version){current={key,version,phase:'preview',generation:++serial};}
      return {...current};
    }
    function state(){return current?{...current}:null;}
    function advance(action,expected,item,key){
      const version=stamp(item,key,demo),p=preview(item,demo);
      if(!current||!expected||expected.generation!==current.generation||expected.version!==current.version||!version||version!==current.version||key!==current.key)return false;
      if(demo!==true||!p.complete||rejected.has(key))return false;
      const next={preview:['read','read'],read:['approve','proposal'],proposal:['confirm','simulated']}[current.phase];
      if(!next||action!==next[0])return false;
      current={...current,phase:next[1],generation:++serial};return true;
    }
    function reject(item,key,expectedVersion,reason,note,now){
      const version=stamp(item,key,demo);
      if(demo!==true||typeof item?.id!=='string'||!item.id.startsWith('demo-')||!version||version!==expectedVersion||rejected.has(key)||!reasons.includes(reason)||typeof note!=='string'||note.length>240||!Number.isFinite(now)||(reason==='Anders'&&!note.trim()))return false;
      rejected.set(key,{version,reason,note,until:now+10000,generation:++serial});
      if(current?.key===key)close();return true;
    }
    function rejectedInfo(item,key){
      const r=rejected.get(key);
      if(!r)return null;
      if(r.version!==stamp(item,key,demo)){rejected.delete(key);return null;}
      return {...r};
    }
    function undo(item,key,expected,now){
      const r=rejectedInfo(item,key);
      if(demo!==true||!r||!expected||r.generation!==expected.generation||r.version!==expected.version||!Number.isFinite(now)||now<r.until-10000||now>=r.until)return false;
      rejected.delete(key);return true;
    }
    return {open,close,state,advance,reject,rejectedInfo,undo,stamp:(item,key)=>stamp(item,key,demo)};
  }
  return {make,preview,reasons};
}
module.exports={reviewFlow};
