import { veiligAdres, leesStand, SLEUTEL } from "./kern.mjs";

export const NATIVE_STATUS = "Geïnstalleerd programma · Lokaal op dit toestel · Synchronisatie nog niet gekoppeld";

/** Zelfde beleid als de browserlauncher, plus bounds en blokkade van interne native endpoints. */
export function veiligNativeAdres(raw) {
  if (typeof raw !== "string" || raw.length > 2048 || /[\s\x00-\x1f\x7f\\]/u.test(raw)) return null;
  const adres = veiligAdres(raw);
  if (!adres) return null;
  const host = new URL(adres).hostname.toLowerCase().replace(/\.+$/u, "");
  return ["tauri.localhost", "ipc.localhost"].includes(host) ? null : adres;
}

export function leesBekendeApps(raw){
  if(!Array.isArray(raw)||raw.length!==1)return null;const item=raw[0];
  if(!item||Object.keys(item).length!==3||item.appId!=="jobhunter"||!["verified","unverified","unavailable"].includes(item.status))return null;
  if(item.status==="verified"?typeof item.observationId!=="string"||!/^\d{1,20}$/.test(item.observationId):item.observationId!==null)return null;
  return Object.freeze({...item});
}
export function geldigeBekendeStart(appId,observationId){return appId==="jobhunter"&&typeof observationId==="string"&&/^\d{1,20}$/.test(observationId);}

/** Injecteert uitsluitend een gecontroleerde externe app-open route, niet een browser in het privileged venster. */
export function installeerBridge(win, doc) {
  const invoke = win.__TAURI__?.core?.invoke;
  const status = doc.getElementById("melding");
  const toon = tekst => { if (status) status.textContent = tekst; };
  const open = async raw => {
    const url = veiligNativeAdres(raw);
    if (!url || typeof invoke !== "function") {
      toon("Dit adres kan niet veilig worden geopend.");
      return false;
    }
    try {
      await invoke("open_external", { url });
      toon("App-link geopend. Inloggen of laden gebeurt in de doelapp.");
      return true;
    } catch {
      toon("De app-link kon niet worden geopend.");
      return false;
    }
  };
  const discoverKnown=async()=>{if(typeof invoke!=="function")return null;try{return leesBekendeApps(await invoke("discover_known_apps"));}catch{return null;}};
  const openKnown=async(appId,observationId)=>{if(typeof invoke!=="function"||!geldigeBekendeStart(appId,observationId))return false;try{await invoke("open_known_app",{appId,observationId});return true;}catch{return false;}};
  const readLocalRamUsage=async()=>{if(typeof invoke!=="function")return null;try{const n=await invoke("read_local_ram_usage");return Number.isInteger(n)&&n>=0&&n<=100?n:null;}catch{return null;}};
  // De bestaande canonical UI gebruikt window.open; nooit terugvallen op originele pop-up.
  Object.defineProperty(win, "open", { configurable: false, writable: false, value: raw => { void open(raw); return null; } });
  // Externe tekstlinks in Eraan werken evenzeer; echte lokale downloadbestanden blijven apart.
  doc.addEventListener("click", event => {
    const a = event.target?.closest?.("a[href]");
    if (!a) return;
    const href = a.href;
    if (a.hasAttribute("download") && typeof href === "string" && href.startsWith("blob:")) return;
    if (!a.getAttribute("href")?.startsWith("#") || a.target === "_blank") {
      event.preventDefault();
      void open(href);
    }
  }, true);
  return Object.freeze({ open, discoverKnown, openKnown, readLocalRamUsage, mode: typeof invoke === "function" ? "native" : "unavailable" });
}

/** Lokaal, expliciet privéadressenbestand; géén notities, tellers, geschiedenis of synchronisatie. */
export function maakAdresBackup(inhoud) {
  const stand = leesStand(inhoud);
  if (!stand) return null;
  return JSON.stringify({ soort: SLEUTEL, adressen: stand.adressen, testadressen: stand.testadressen }, null, 2);
}

/** Vervangt uitsluitend de native export na het laden van de canonical UI.
 * De browserlauncher blijft onaangeraakt; de gebruiker kiest uitdrukkelijk een privébestand.
 */
export function beschermPriveBackup(win, doc) {
  const uit = doc.getElementById("uit");
  const inKnop = doc.getElementById("in");
  const status = doc.getElementById("melding");
  if (inKnop) inKnop.textContent = "Privé-adressen inlezen";
  if (!uit) return false;
  uit.textContent = "Privé-adressen bewaren…";
  // Disable the old canonical full-stand export before constructing the replacement UI.
  uit.onclick = null;
  const dialog = doc.createElement("dialog");
  dialog.setAttribute("aria-label", "Privé-adressen bewaren");
  const titel = doc.createElement("h2"); titel.textContent = "Privé-adressen bewaren";
  const uitleg = doc.createElement("p");
  uitleg.textContent = "Dit bestand bevat jouw app- en testadressen. Daar kunnen privélinks in staan. Bewaar het alleen persoonlijk; deel het niet. Notities en tellers gaan niet mee. Dit is geen synchronisatie.";
  const bewaren = doc.createElement("button"); bewaren.className = "knop hoofd"; bewaren.type = "button"; bewaren.textContent = "Privébestand bewaren";
  const annuleren = doc.createElement("button"); annuleren.className = "knop"; annuleren.type = "button"; annuleren.textContent = "Annuleren";
  dialog.append(titel, uitleg, bewaren, annuleren); doc.body.append(dialog);
  uit.onclick = () => dialog.showModal();
  annuleren.onclick = () => dialog.close();
  bewaren.onclick = () => {
    dialog.close();
    try {
      const inhoud = maakAdresBackup(win.localStorage.getItem(SLEUTEL));
      if (!inhoud) throw new Error("Geen lokaal adresbestand");
      const link = doc.createElement("a");
      link.href = win.URL.createObjectURL(new win.Blob([inhoud], { type: "application/json" }));
      link.download = "softwarefabriek-prive-adressen.json";
      doc.body.append(link); link.click(); link.remove();
      win.setTimeout(() => win.URL.revokeObjectURL(link.href), 30000);
      if (status) status.textContent = "Privé-export aangevraagd; controleer het bestand op dit toestel.";
    } catch {
      if (status) status.textContent = "Privé-export niet beschikbaar op dit toestel.";
    }
  };
  return true;
}

/** Sluit de exportknop vóór import van de canonical module: die zet zijn oude handler al vóór await fetch.
 * Alleen een succesvol geïnstalleerde privacy-handler mag na import opnieuw inschakelen.
 */
export function vergrendelPriveBackup(doc) {
  const uit=doc.getElementById("uit");
  if(!uit) return () => {};
  uit.disabled=true;
  uit.onclick=null;
  uit.setAttribute("aria-disabled","true");
  return veilig => {
    if(veilig===true && typeof uit.onclick==="function"){
      uit.disabled=false;
      uit.removeAttribute("aria-disabled");
    } else {
      uit.onclick=null;
      uit.disabled=true;
      uit.setAttribute("aria-disabled","true");
    }
  };
}
