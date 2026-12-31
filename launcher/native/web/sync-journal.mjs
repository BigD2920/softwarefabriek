// Local-only, versioned preference journal for #672. No network, credentials,
// provider API, account login, OS persistence or native mount. The caller must
// establish the account subject and device-local opaque client ID independently.
import { SYNC_SOORT, leesVoorkeurProfiel, leesSyncSnapshot, planProfielSync } from "./sync-contract.mjs";

export const JOURNAAL_SOORT="softwarefabriek-native-profieljournaal-v1";
export const RECEIPT_SOORT="softwarefabriek-native-profielreceipt-v1";
export const MAX_WACHTRIJ=64;
export const MAX_JOURNAAL_BYTES=64*1024;
const MAX_TELLER=Number.MAX_SAFE_INTEGER-1;
const VELDEN=["thema","taal","tekstgrootte","minderBeweging","appVolgorde"];
const AFHANDELINGEN=[null,"waargenomen-gelijk","receipt-bevestigd","niet-gecommit","conflict-keuze"];
const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const teller=(x,min=0)=>Number.isSafeInteger(x)&&x>=min&&x<=MAX_TELLER;
const gelijk=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const contextOK=c=>exact(c,["subjectHash","clientId"])&&typeof c.subjectHash==="string"&&/^[a-f0-9]{64}$/.test(c.subjectHash)&&typeof c.clientId==="string"&&/^device-[a-f0-9]{32}$/.test(c.clientId);
const verzoekId=(client,n)=>client+"-r"+n;
const snapshot=(j,profiel)=>({soort:SYNC_SOORT,schemaVersion:1,subjectHash:j.subjectHash,revision:j.basis.revision,profiel});
const einde=j=>j.afgehandeld+j.wachtrij.length;
const geblokkeerd=reden=>({actie:"geblokkeerd",reden});
function schoonVeld(veld,waarde,basis){
 if(!VELDEN.includes(veld))return null;
 const p=leesVoorkeurProfiel({...basis,[veld]:waarde});
 return p?{veld,waarde:p[veld]}:null;
}
function lokaalProfiel(j,tot=einde(j)){
 let p=leesVoorkeurProfiel(j.basis.profiel);
 for(const op of j.wachtrij){if(op.volgnummer>tot)break;p=leesVoorkeurProfiel({...p,[op.veld]:op.waarde});}
 return p;
}
function plan(j,remote,tot=einde(j)){
 return planProfielSync({basis:j.basis,lokaal:snapshot(j,lokaalProfiel(j,tot)),remote,verwachtSubjectHash:j.subjectHash});
}
function leesObject(x,c){
 if(!contextOK(c)||!exact(x,["soort","schemaVersion","subjectHash","clientId","generatie","basis","laatstGezien","afgehandeld","volgendVerzoek","wachtrij","pending","conflict","laatsteAfhandeling"])||
    x.soort!==JOURNAAL_SOORT||x.schemaVersion!==1||x.subjectHash!==c.subjectHash||x.clientId!==c.clientId||
    !teller(x.generatie)||!teller(x.afgehandeld)||!teller(x.volgendVerzoek,1)||!Array.isArray(x.wachtrij)||
    x.wachtrij.length>MAX_WACHTRIJ||x.afgehandeld+x.wachtrij.length>=MAX_TELLER||!AFHANDELINGEN.includes(x.laatsteAfhandeling))return null;
 const basis=leesSyncSnapshot(x.basis,c.subjectHash),laatstGezien=leesSyncSnapshot(x.laatstGezien,c.subjectHash);
 if(!basis||!laatstGezien||!teller(basis.revision)||!teller(laatstGezien.revision)||laatstGezien.revision<basis.revision||
    (laatstGezien.revision===basis.revision&&!gelijk(laatstGezien.profiel,basis.profiel)))return null;
 const wachtrij=[];
 for(const [i,raw] of x.wachtrij.entries()){
   if(!exact(raw,["volgnummer","veld","waarde"])||raw.volgnummer!==x.afgehandeld+i+1)return null;
   const op=schoonVeld(raw.veld,raw.waarde,basis.profiel);if(!op)return null;
   wachtrij.push({volgnummer:raw.volgnummer,...op});
 }
 const j={soort:JOURNAAL_SOORT,schemaVersion:1,subjectHash:c.subjectHash,clientId:c.clientId,generatie:x.generatie,
   basis,laatstGezien,afgehandeld:x.afgehandeld,volgendVerzoek:x.volgendVerzoek,wachtrij,pending:null,conflict:null,laatsteAfhandeling:x.laatsteAfhandeling};
 if(x.pending!==null){
   const p=x.pending;
   if(!exact(p,["verzoekId","remote","totVolgnummer","profiel"])||x.volgendVerzoek<2||
      p.verzoekId!==verzoekId(c.clientId,x.volgendVerzoek-1)||!teller(p.totVolgnummer,1)||
      p.totVolgnummer<=j.afgehandeld||p.totVolgnummer>einde(j))return null;
   const remote=leesSyncSnapshot(p.remote,c.subjectHash),profiel=leesVoorkeurProfiel(p.profiel);
   if(!remote||!teller(remote.revision)||remote.revision>=MAX_TELLER||!profiel||!gelijk(remote,laatstGezien))return null;
   const resultaat=plan(j,remote,p.totVolgnummer);
   if(resultaat.actie!=="voorstel-cas"||!gelijk(resultaat.profiel,profiel))return null;
   j.pending={verzoekId:p.verzoekId,remote,totVolgnummer:p.totVolgnummer,profiel};
 }
 if(x.conflict!==null){
   if(j.pending||!exact(x.conflict,["remote","velden"])||!Array.isArray(x.conflict.velden))return null;
   const remote=leesSyncSnapshot(x.conflict.remote,c.subjectHash);if(!remote||!teller(remote.revision)||!gelijk(remote,laatstGezien))return null;
   const resultaat=plan(j,remote);
   if(resultaat.actie!=="conflict"||!gelijk(resultaat.velden,x.conflict.velden))return null;
   j.conflict={remote,velden:[...resultaat.velden]};
 }
 return j;
}
export function leesJournaal(tekst,context){
 if(typeof tekst!=="string"||tekst.length>MAX_JOURNAAL_BYTES)return null;
 try{if(new TextEncoder().encode(tekst).length>MAX_JOURNAAL_BYTES)return null;return leesObject(JSON.parse(tekst),context);}catch{return null;}
}
export function maakJournaal(basis,context){
 if(!contextOK(context))return null;
 const b=leesSyncSnapshot(basis,context.subjectHash);if(!b||!teller(b.revision))return null;
 return leesObject({soort:JOURNAAL_SOORT,schemaVersion:1,...context,generatie:0,basis:b,laatstGezien:b,
   afgehandeld:0,volgendVerzoek:1,wachtrij:[],pending:null,conflict:null,laatsteAfhandeling:null},context);
}
const contextVan=j=>({subjectHash:j.subjectHash,clientId:j.clientId});
function wijzig(j,velden,actie){
 if(j.generatie>=MAX_TELLER)return geblokkeerd("tellerlimiet");
 const next=leesObject({...j,...velden,generatie:j.generatie+1},contextVan(j));
 return next?{actie,journaal:next}:geblokkeerd("ongeldige-overgang");
}
function ongewijzigd(j,actie){return {actie,journaal:j};}
export function voorkeurWijzig(raw,context,op){
 const j=leesObject(raw,context);
 if(!j||!exact(op,["volgnummer","veld","waarde"])||!teller(op.volgnummer,1))return geblokkeerd("ongeldige-wijziging");
 const schoon=schoonVeld(op.veld,op.waarde,j.basis.profiel);if(!schoon)return geblokkeerd("ongeldige-wijziging");
 // Old operation numbers can never mutate state again, even after long restarts.
 if(op.volgnummer<=j.afgehandeld)return ongewijzigd(j,"al-afgehandeld");
 const bestaand=j.wachtrij.find(v=>v.volgnummer===op.volgnummer);
 if(bestaand)return gelijk(bestaand,{volgnummer:op.volgnummer,...schoon})?ongewijzigd(j,"al-in-wachtrij"):geblokkeerd("dubbel-volgnummer");
 if(op.volgnummer!==einde(j)+1||j.wachtrij.length>=MAX_WACHTRIJ||op.volgnummer>=MAX_TELLER)return geblokkeerd("wachtrij-vol-of-volgnummer");
 // Later edits may queue behind an uncertain in-flight request. Do not clear pending.
 return wijzig(j,{wachtrij:[...j.wachtrij,{volgnummer:op.volgnummer,...schoon}],conflict:null},"lokaal-in-wachtrij");
}
export function planJournaal(raw,context,remoteSnapshot){
 const j=leesObject(raw,context);if(!j)return geblokkeerd("ongeldig-journaal");
 // An uncertain request must be reconciled by its existing idempotency key.
 // A new remote snapshot alone is NOT evidence that it did or did not commit.
 if(j.pending)return ongewijzigd(j,"reconcile-pending");
 const remote=leesSyncSnapshot(remoteSnapshot,context.subjectHash);
 if(!remote||!teller(remote.revision)||remote.revision<j.laatstGezien.revision||
    (remote.revision===j.laatstGezien.revision&&!gelijk(remote.profiel,j.laatstGezien.profiel)))return geblokkeerd("account-of-revisie-onbekend");
 const resultaat=plan(j,remote);
 if(resultaat.actie==="conflict"){
   const conflict={remote,velden:[...resultaat.velden]};
   return gelijk(j.conflict,conflict)?ongewijzigd(j,"conflict"):wijzig(j,{conflict,laatstGezien:remote},"conflict");
 }
 if(resultaat.actie==="download-of-gelijk"){
   if(!j.wachtrij.length&&!j.conflict&&gelijk(remote,j.basis))return ongewijzigd(j,"gelijk");
   return wijzig(j,{basis:remote,laatstGezien:remote,afgehandeld:einde(j),wachtrij:[],conflict:null,laatsteAfhandeling:"waargenomen-gelijk"},"download-of-gelijk");
 }
 if(resultaat.actie!=="voorstel-cas"||remote.revision>=MAX_TELLER||j.volgendVerzoek>=MAX_TELLER)return geblokkeerd("account-of-revisie-onbekend");
 const pending={verzoekId:verzoekId(j.clientId,j.volgendVerzoek),remote,totVolgnummer:einde(j),profiel:resultaat.profiel};
 return wijzig(j,{pending,laatstGezien:remote,conflict:null,volgendVerzoek:j.volgendVerzoek+1},"voorstel-cas");
}
// This envelope describes a *proposal*, not authorization or dispatch. A future
// verified transport must independently enforce identity/CAS/idempotency and
// persist receipts. Only expose after the local adapter's atomic persistence.
function envelop(j){
 const p=j.pending;
 return p?{soort:SYNC_SOORT,schemaVersion:1,subjectHash:j.subjectHash,clientId:j.clientId,verzoekId:p.verzoekId,
   verwachtRevision:p.remote.revision,totVolgnummer:p.totVolgnummer,profiel:leesVoorkeurProfiel(p.profiel)}:null;
}
/** Only call with a receipt already authenticated/bound by the future transport.
 * This pure parser is not an authoritative receipt verifier or provider API.
 */
function leesVoorstel(x,context){
 if(!contextOK(context)||!exact(x,["soort","schemaVersion","subjectHash","clientId","verzoekId","verwachtRevision","totVolgnummer","profiel"])||
    x.soort!==SYNC_SOORT||x.schemaVersion!==1||x.subjectHash!==context.subjectHash||x.clientId!==context.clientId||
    typeof x.verzoekId!=="string"||!teller(x.verwachtRevision)||!teller(x.totVolgnummer,1))return null;
 const profiel=leesVoorkeurProfiel(x.profiel);return profiel?{soort:SYNC_SOORT,schemaVersion:1,subjectHash:context.subjectHash,clientId:context.clientId,
   verzoekId:x.verzoekId,verwachtRevision:x.verwachtRevision,totVolgnummer:x.totVolgnummer,profiel}:null;
}
export function verwerkReceipt(raw,context,receipt){
 const j=leesObject(raw,context);if(!j||!j.pending)return geblokkeerd("geen-pending");
 const p=j.pending;
 if(!exact(receipt,["soort","subjectHash","clientId","verzoekId","status","terminal","voorstel","snapshot"])||receipt.soort!==RECEIPT_SOORT||
    receipt.subjectHash!==j.subjectHash||receipt.clientId!==j.clientId||receipt.verzoekId!==p.verzoekId||receipt.terminal!==true||
    !["committed","terminal-not-committed"].includes(receipt.status)||
    !gelijk(leesVoorstel(receipt.voorstel,context),envelop(j)))return geblokkeerd("receipt-niet-passend");
 const remote=leesSyncSnapshot(receipt.snapshot,j.subjectHash);
 if(!remote||!teller(remote.revision))return geblokkeerd("receipt-niet-passend");
 if(receipt.status==="committed"){
   if(remote.revision!==p.remote.revision+1||!gelijk(remote.profiel,p.profiel))return geblokkeerd("receipt-niet-passend");
   return wijzig(j,{basis:remote,laatstGezien:remote,afgehandeld:p.totVolgnummer,wachtrij:j.wachtrij.filter(op=>op.volgnummer>p.totVolgnummer),
     pending:null,laatsteAfhandeling:"receipt-bevestigd"},"receipt-bevestigd");
 }
 // terminal-not-committed means the authenticated server has permanently
 // sealed this exact request key/payload as never able to commit later.
 // A timeout, pending/unknown or retryable denial is NOT terminal evidence.
 if(remote.revision<p.remote.revision||(remote.revision===p.remote.revision&&!gelijk(remote.profiel,p.remote.profiel)))return geblokkeerd("receipt-niet-passend");
 return wijzig(j,{pending:null,laatstGezien:remote,laatsteAfhandeling:"niet-gecommit"},"niet-gecommit-herplan");
}
export function kiesConflict(raw,context,besluit){
 const j=leesObject(raw,context);
 if(!j||!j.conflict||j.pending||!exact(besluit,["verwachtGeneratie","verwachtRemote","keuzes"])||
    besluit.verwachtGeneratie!==j.generatie||!gelijk(leesSyncSnapshot(besluit.verwachtRemote,context.subjectHash),j.conflict.remote))return geblokkeerd("conflict-keuze-verouderd");
 const keuzes=besluit.keuzes;
 if(!exact(keuzes,j.conflict.velden)||!Object.values(keuzes).every(v=>["lokaal","remote"].includes(v)))return geblokkeerd("conflict-keuze-ontbreekt");
 const r=j.conflict.remote,local=lokaalProfiel(j),p={...r.profiel},afgehandeld=einde(j),wachtrij=[];
 // Explicit local resolution supersedes the old sequence, not a remote receipt.
 for(const veld of VELDEN){
   if(!gelijk(local[veld],j.basis.profiel[veld])&&(!j.conflict.velden.includes(veld)||keuzes[veld]==="lokaal"))p[veld]=local[veld];
   if(!gelijk(p[veld],r.profiel[veld]))wachtrij.push({volgnummer:afgehandeld+wachtrij.length+1,veld,waarde:p[veld]});
 }
 return wijzig(j,{basis:r,laatstGezien:r,afgehandeld,wachtrij,conflict:null,laatsteAfhandeling:"conflict-keuze"},"conflict-opgelost");
}
export function journaalBeeld(raw,context){
 const j=leesObject(raw,context);if(!j)return null;
 return {profiel:lokaalProfiel(j),wachtrij:j.wachtrij.length,staat:j.pending?"reconcile":j.conflict?"conflict":j.wachtrij.length?"lokaal-in-wachtrij":"lokaal-geen-wachtrij",
   basisRevision:j.basis.revision,volgendVolgnummer:einde(j)+1,conflictVelden:j.conflict?[...j.conflict.velden]:[],
   conflictWaarneming:j.conflict?{verwachtGeneratie:j.generatie,verwachtRemote:leesSyncSnapshot(j.conflict.remote,j.subjectHash)}:null,
   laatsteAfhandeling:j.laatsteAfhandeling};
}

// Persistence boundary: read() returns string|null. compareAndSwap(old,new)
// must be an atomic exact-byte transaction; true = durable commit, false = race.
// No localStorage shim, no automatic retry after uncertain storage/transport.
// Source adapters must provide verified normalized snapshots/receipts. There is
// deliberately no default verifier or provider: tests use synthetic fixtures.
// Client ID and request counter must survive native backup/restart atomically.
// Lost/rolled-back storage requires a fresh verified client identity or backend
// ledger reconciliation before staging; never silently reuse the old counter.
// Actual native storage and trusted account/receipt adapter are separate work.
const opslagOK=a=>a&&typeof a.read==="function"&&typeof a.compareAndSwap==="function";
export async function initialiseerJournaal(adapter,context,basis,{bron=null}={}){
 if(!opslagOK(adapter)||!contextOK(context)||typeof bron?.verifieerSnapshot!=="function")return geblokkeerd("opslag-of-account");
 try{
   const huidig=await adapter.read();
   if(huidig!==null)return leesJournaal(huidig,context)?{actie:"bestaat"}:geblokkeerd("opslag-of-account");
   let bevestigd;try{bevestigd=await bron.verifieerSnapshot(basis,context);}catch{return geblokkeerd("bron-niet-geverifieerd");}
   const j=maakJournaal(bevestigd,context);
   if(!j)return geblokkeerd("account-of-bron");
   // Missing/erased journal must never recycle a client identity or request
   // counter. Require evidence of an already verified fresh client registration;
   // this planner does not create/register an identity or open any connection.
   if(typeof bron.verifieerNieuwClient!=="function")return geblokkeerd("client-identiteit-niet-nieuw");
   try{if(await bron.verifieerNieuwClient(context)!==true)return geblokkeerd("client-identiteit-niet-nieuw");}catch{return geblokkeerd("client-identiteit-niet-nieuw");}
   const ok=await adapter.compareAndSwap(null,JSON.stringify(j));
   return ok===true?{actie:"lokaal-geinitialiseerd",journaal:j}:ok===false?{actie:"opslag-conflict"}:{actie:"opslag-onzeker"};
 }catch{return {actie:"opslag-onzeker"};}
}
export async function pasJournaalMutatie(adapter,context,mutatie,{bron=null}={}){
 if(!opslagOK(adapter)||!contextOK(context)||!record(mutatie))return geblokkeerd("opslag-of-account");
 try{
   const tekst=await adapter.read(),j=leesJournaal(tekst,context);if(!j)return geblokkeerd("opslag-of-account");
   let uit;
   if(mutatie.type==="wijzig"&&exact(mutatie,["type","op"]))uit=voorkeurWijzig(j,context,mutatie.op);
   else if(mutatie.type==="plan"&&exact(mutatie,["type","remote"])){
     if(j.pending)uit=planJournaal(j,context,null); // reconcile local durable marker, not a new effect
     else{if(typeof bron?.verifieerSnapshot!=="function")return geblokkeerd("bron-niet-geverifieerd");
       let bevestigd;try{bevestigd=await bron.verifieerSnapshot(mutatie.remote,context);}catch{return geblokkeerd("bron-niet-geverifieerd");}
       uit=planJournaal(j,context,bevestigd);}
   }else if(mutatie.type==="receipt"&&exact(mutatie,["type","receipt"])){
     if(!j.pending)return geblokkeerd("geen-pending");
     if(typeof bron?.verifieerReceipt!=="function")return geblokkeerd("bron-niet-geverifieerd");
     let bevestigd;try{bevestigd=await bron.verifieerReceipt(mutatie.receipt,context,envelop(j));}catch{return geblokkeerd("bron-niet-geverifieerd");}
     uit=verwerkReceipt(j,context,bevestigd);
   }
   else if(mutatie.type==="conflict-keuze"&&exact(mutatie,["type","besluit"]))uit=kiesConflict(j,context,mutatie.besluit);
   else return geblokkeerd("ongeldige-mutatie");
   if(!uit.journaal)return uit;
   if(uit.journaal.generatie!==j.generatie){
     const ok=await adapter.compareAndSwap(tekst,JSON.stringify(uit.journaal));
     if(ok!==true)return ok===false?{actie:"opslag-conflict"}:{actie:"opslag-onzeker"};
   }
   // Pending-reconciliation describes the same durable request, never sends.
   if(["voorstel-cas","reconcile-pending"].includes(uit.actie))return {...uit,voorstel:envelop(uit.journaal)};
   return uit;
 }catch{return {actie:"opslag-onzeker"};}
}
