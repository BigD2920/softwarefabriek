// Native-only, foreground manual navigation. No provider/claim/dispatch transport.
import { monteerWerkploeg, leesBeeld } from "./werkploeg-ui/dashboard.mjs";

const TAKENLIJST = "https://github.com/BigD2920/softwarefabriek/issues/357";
const HEY_LOLA = "https://github.com/BigD2920/HeyLola/issues";
const PROJECTEN = new Set(["softwarefabriek","launcher","jobhunter","studybuddy","sneakpeak","webshop-projectplanner","tradebot","the-council","hey-lola"]);

/** Local copyable proposal only; never infer a GitHub issue from an opaque task ID.
 * Even a structurally valid view grants no authority to claim, run or send work.
 */
export function maakHandmatigeOpdracht(beeld, keuze, now=Date.now()){
  const p=leesBeeld(beeld,{now,synthetic:false});
  if(p.staat!=="actueel"||!keuze||!PROJECTEN.has(keuze.project))return null;
  const device=p.devices.find(d=>d.id===keuze.device);
  const worker=p.workers.find(w=>w.id===keuze.worker);
  const task=p.tasks.find(t=>t.id===keuze.task);
  if(!device||device.status!=="online"||!worker||worker.deviceId!==device.id||
    worker.status!=="idle"||worker.activeTaskId!==null||worker.quotaStatus!=="available"||
    !worker.roles.includes("worker")||!worker.projectIds.includes(keuze.project)||
    !task||task.projectId!==keuze.project||task.state!=="queued"||
    (task.workerId!==null&&task.workerId!==worker.id)||(task.deviceId!==null&&task.deviceId!==device.id)||
    !task.requiredSkills.every(skill=>worker.capabilities.some(c=>c.skill===skill&&c.evidenceCount>0&&c.score!==null)))return null;
  const url=keuze.project==="hey-lola"?HEY_LOLA:TAKENLIJST;
  const prompt=[
    "Handmatige werkbon — uitsluitend een voorstel, geen dispatch of machtiging.",
    "Project: "+keuze.project+". Taak-ID uit lokale projectie: "+task.id+".",
    "Lees eerst de actuele AGENTS.md en de canonieke taakvolgorde: "+TAKENLIJST+".",
    "Zoek de exacte taak op in het bestaande taakregister. Het lokale taak-ID is geen bewezen GitHub-issuenummer.",
    "Verifieer vóór elk effect de toegewezen uitvoerder, actuele claim, scope, capability, bestaande rechten en nul extra kosten.",
    "Neem alleen de bestaande atomaire claimroute en eigen werkbranch. Bij onbekende of gewijzigde claim, limiet, kosten of identiteit: stop; geen dubbele opdracht.",
    "Werk volgens de taakacceptatie, test en rapporteer exact bewijs voor onafhankelijke review. Niet zelf mergen, publiceren, betalen of privégegevens gebruiken."
  ].join("\n");
  // The prompt contains no device/access/route IDs, private data or free-form user input.
  return {url,prompt};
}
export function installeerWerkploeg(win,doc,{host,onTerug=()=>{},openRepo,readBeeld=null,klok=()=>Date.now(),mount=monteerWerkploeg}={}){
  if(!host||doc.getElementById("native-werkploeg-paneel"))return null;
  const el=(tag,txt,cls)=>{const a=doc.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a;};
  const knop=(txt,fn)=>{const b=el("button",txt,"knop");b.type="button";b.onclick=fn;return b;};
  const panel=el("section","","native-werkploeg-paneel");panel.id="native-werkploeg-paneel";panel.hidden=true;
  const bar=el("div","","native-werkploeg-nav");
  const terug=knop("← Mijn apps",()=>{sluit();onTerug();});
  const ververs=knop("Ververs status",()=>void vernieuw());
  const taaklijst=knop("Open takenlijst",()=>void open(TAKENLIJST));
  const status=el("p","Geen gekoppelde bron; status onbekend.","native-werkploeg-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  bar.append(terug,ververs,taaklijst,status);
  const dashboard=el("div","","native-werkploeg-dashboard");
  const handmatig=el("section","","native-werkploeg-handmatig");
  handmatig.append(el("h2","Handmatige werkbon"),el("p","Kies een exact toestel, project, uitvoerder en taak in Porstok. Deze actie bereidt alleen tekst en een vaste openbare repolink voor, ze start niets."));
  const tekst=el("textarea");tekst.readOnly=true;tekst.rows=8;tekst.setAttribute("aria-label","Handmatige opdracht");tekst.hidden=true;
  const openTaak=knop("Open taakregister",()=>{const p=keuzeActueel();if(p)void open(p.url);});
  const kopie=knop("Kopieer opdracht",()=>void kopieer());
  openTaak.disabled=true;kopie.disabled=true;
  const uitleg=el("p","Geen geverifieerde selectie beschikbaar.","native-werkploeg-status");uitleg.setAttribute("role","status");
  handmatig.append(tekst,openTaak,kopie,uitleg);panel.append(bar,dashboard,handmatig);
  host.append(panel);
  let instance=null,observer=null,beeld=null,generation=0,active=false,disposed=false,opslagVariant="control";
  function lokaleKeuze(){
    const val=k=>dashboard.querySelector('[data-wp-focus="por-'+k+'"]')?.value??"";
    return {device:val("device"),project:val("project"),worker:val("worker"),task:val("task")};
  }
  function keuzeActueel(){return active&&!disposed?maakHandmatigeOpdracht(beeld,lokaleKeuze(),klok()):null;}
  function toonOpdracht(){
    const p=keuzeActueel();tekst.value=p?.prompt??"";tekst.hidden=!p;
    openTaak.disabled=!p||typeof openRepo!=="function";kopie.disabled=!p;
    uitleg.textContent=p?"Lokaal voorbereid · nog niets verzonden of geclaimd.":"Geen geverifieerde selectie beschikbaar.";
  }
  const gewijzigd=()=>Promise.resolve().then(()=>{if(active&&!disposed)toonOpdracht();});
  dashboard.addEventListener("change",gewijzigd);dashboard.addEventListener("click",gewijzigd);
  async function open(url){
    if(!active||disposed||typeof openRepo!=="function"||![TAKENLIJST,HEY_LOLA].includes(url))return false;
    const token=generation;
    try{const ok=await openRepo(url);if(active&&!disposed&&token===generation)status.textContent=ok?"Openbare taaklijst geopend · geen opdracht verstuurd.":"Taaklijst kon niet worden geopend.";return ok===true;}
    catch{if(active&&!disposed&&token===generation)status.textContent="Taaklijst kon niet worden geopend.";return false;}
  }
  async function kopieer(){
    const p=keuzeActueel();if(!p)return;
    const token=generation;
    try{if(typeof win.navigator?.clipboard?.writeText!=="function")throw Error("Niet beschikbaar");await win.navigator.clipboard.writeText(p.prompt);if(active&&!disposed&&token===generation)uitleg.textContent="Handmatige opdracht gekopieerd · niets verstuurd.";}
    catch{if(active&&!disposed&&token===generation){tekst.focus();tekst.select();uitleg.textContent="Selecteer en kopieer de tekst zelf. Niets verstuurd.";}}
  }
  function openPaneel(){
    if(active||disposed)return;active=true;generation++;panel.hidden=false;
    beeld=null;status.textContent="Geen gekoppelde bron; status onbekend.";
    // Timer only downgrades a snapshot visually while this visible view is mounted.
    // No remote polling/scheduler/agent start. Snapshot is manually requested.
    try{instance=mount(dashboard,{beeld:null,synthetic:false,variant:opslagVariant,klok,timer:true});}catch{status.textContent='Dashboard kon niet worden geopend; geen bron of actie.';instance=null;}
    if(typeof win.MutationObserver==='function'){observer=new win.MutationObserver(gewijzigd);observer.observe(dashboard,{childList:true,subtree:true});}
    toonOpdracht();terug.focus();
  }
  async function vernieuw(){
    if(!active||disposed)return;const token=++generation;
    beeld=null;instance?.update(null);toonOpdracht();status.textContent="Geen gekoppelde bron; status onbekend.";
    if(typeof readBeeld!=="function")return;
    status.textContent="Lokale bron wordt gecontroleerd.";
    try{
      const data=await readBeeld();
      if(!active||disposed||token!==generation)return;
      const p=leesBeeld(data,{now:klok(),synthetic:false});
      if(p.staat!=="actueel"){status.textContent="Bron ontbreekt, is geweigerd of verouderd; status onbekend.";return;}
      beeld=data;instance?.update(data);toonOpdracht();status.textContent="Gevalideerde lokale momentopname · geen live verbinding.";
    }catch{if(active&&!disposed&&token===generation)status.textContent="Lokale bron niet beschikbaar; status onbekend.";}
  }
  function sluit(){
    if(!active)return;active=false;generation++;beeld=null;
    opslagVariant=instance?.getVariant()??opslagVariant;observer?.disconnect();observer=null;instance?.destroy();instance=null;
    tekst.value="";tekst.hidden=true;openTaak.disabled=true;kopie.disabled=true;panel.hidden=true;
  }
  const weg=()=>{
    if(disposed)return;sluit();disposed=true;
    dashboard.removeEventListener("change",gewijzigd);dashboard.removeEventListener("click",gewijzigd);
    win.removeEventListener?.("pagehide",weg);panel.remove();
  };
  win.addEventListener?.("pagehide",weg,{once:true});
  return Object.freeze({open:openPaneel,close:sluit,refresh:vernieuw,destroy:weg});
}
