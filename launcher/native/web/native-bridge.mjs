import { veiligAdres } from "./kern.mjs";

export const NATIVE_STATUS = "Geïnstalleerd programma · Lokaal op dit toestel · Synchronisatie nog niet gekoppeld";

/** Zelfde beleid als de browserlauncher, plus bounds en blokkade van interne native endpoints. */
export function veiligNativeAdres(raw) {
  if (typeof raw !== "string" || raw.length > 2048 || /[\s\x00-\x1f\x7f\\]/u.test(raw)) return null;
  const adres = veiligAdres(raw);
  if (!adres) return null;
  const host = new URL(adres).hostname;
  return ["tauri.localhost", "ipc.localhost"].includes(host) ? null : adres;
}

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
  return Object.freeze({ open, mode: typeof invoke === "function" ? "native" : "unavailable" });
}
