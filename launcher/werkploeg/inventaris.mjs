// Adapter voor bestaande porren.cjs standbestanden en refs/aanbieders/* commitberichten.
// Alleen metadata lezen/projecteren; GEEN hostnaam, sessie-id, waarom-tekst of bewijs dat een worker draait.
// De echte host moet commit/blob of lokale bron authentiek verifiëren vóór deze functie; bronSha is alleen verwijzing.
const id=x=>typeof x==="string"&&x.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const tijd=x=>Number.isSafeInteger(x)&&x>=Date.UTC(2000,0,1)&&x<=Date.UTC(9999,11,31);
const sha=x=>typeof x==="string"&&x.length===40&&/^[a-f0-9]{40}$/.test(x);
const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const states=["vrij","bezig","limiet","fout"];
export function leesAanbiedersStand(inhoud,bronSha,observedAt,now){
  if(typeof inhoud!=="string"||inhoud.length>256*1024||new TextEncoder().encode(inhoud).length>256*1024||
    !sha(bronSha)||!tijd(observedAt)||!tijd(now)||observedAt>now)return null;
  let o;try{o=JSON.parse(inhoud);}catch{return null;}
  if(!record(o)||Object.keys(o).length>200)return null;
  const providers=[];
  for(const [providerId,p] of Object.entries(o)){
    if(!id(providerId)||!record(p)||!Object.keys(p).every(k=>["stand","tot","t","waarom"].includes(k))||
      !states.includes(p.stand)||!(p.tot===0||tijd(p.tot))||
      (Object.hasOwn(p,"t")&&(!tijd(p.t)||p.t>observedAt)))return null;
    // Raw uitleg can contain sensitive local error logs. Never copy it.
    providers.push({providerId,reportedStatus:p.stand,reportedUntil:p.tot===0?null:p.tot,reportedAt:p.t??observedAt,
      sourceCommit:bronSha,liveWorker:false});
  }
  return {schemaVersion:1,mode:"historical-provider-observation",observedAt,stale:now-observedAt>5*60_000,providers};
}
