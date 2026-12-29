// Gsm-laag van de launcher: PWA-terugknop, snelkoppeling, delen, herstel en toetsenbord.
// Wordt vóór scherm.mjs geladen en raakt geen van zijn variabelen.
import { veiligAdres } from "./kern.mjs";
import { doelApp, gedeeldeLink, herstelWeergave, invoerZichtbaar, onthoudWeergave, terugActie } from "./gsm-kern.mjs";

const $ = (id) => document.getElementById(id);
const WEERGAVE = "softwarefabriek-gsm-weergave-v1";
const echteOpen = window.open.bind(window);
const echteFetch = window.fetch.bind(window);
let apps = [];
let doelGeopend = false;
let appActief = false;

function openDialoog() {
  return document.querySelector("dialog[open]");
}

function toonTerug(aan) {
  const knop = $("gsm-terug");
  if (knop) knop.hidden = !aan;
}

function bewaarPlek() {
  try {
    sessionStorage.setItem(WEERGAVE, onthoudWeergave({
      zoek: $("zoek")?.value ?? "",
      scroll: window.scrollY,
      app: appActief ? "app" : "",
      dialoog: openDialoog()?.id ?? "",
    }));
  } catch {
    // Geen sessieopslag: niets onthouden, de launcher blijft werken.
  }
}

function herstelPlek() {
  let v;
  try { v = herstelWeergave(sessionStorage.getItem(WEERGAVE)); } catch { return; }
  if (!v) return;
  const zoek = $("zoek");
  if (zoek && zoek.value !== v.zoek) {
    zoek.value = v.zoek;
    zoek.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (v.scroll) requestAnimationFrame(() => window.scrollTo(0, v.scroll));
}

// De Android-terugknop: eerst een open venster sluiten, dan naar Mijn apps, dan pas sluiten.
history.replaceState({ ...(history.state || {}), gsm: "mijn-apps" }, "");
window.addEventListener("popstate", () => {
  const actie = terugActie({ dialoogOpen: !!openDialoog(), appActief });
  if (actie === "sluit-dialoog") {
    openDialoog().close();
    history.pushState({ gsm: "app" }, "");
    return;
  }
  if (actie === "naar-mijn-apps") {
    appActief = false;
    toonTerug(false);
    history.replaceState({ gsm: "mijn-apps" }, "");
    bewaarPlek();
    return;
  }
  // Geen dialoog en geen app: de browser/PWA sluit of gaat terug.
  appActief = false;
  toonTerug(false);
});

// Elke app die vanuit de launcher opent, krijgt een terugstap naar Mijn apps.
window.open = (...args) => {
  const adres = veiligAdres(args[0]);
  if (adres) {
    appActief = true;
    toonTerug(true);
    if (history.state?.gsm !== "app") history.pushState({ gsm: "app" }, "");
    bewaarPlek();
    const params = new URL(adres).searchParams;
    const gedeeld = gedeeldeLink(new URLSearchParams(location.search));
    if (gedeeld && !params.has("vacaturelink")) {
      const metLink = new URL(adres);
      metLink.searchParams.set("vacaturelink", gedeeld.url);
      args = [metLink.href, ...args.slice(1)];
    }
  }
  return echteOpen(...args);
};

$("gsm-terug")?.addEventListener("click", () => {
  if (appActief) history.back();
});

// Snelkoppeling (?app=<id>) of gedeelde vacaturelink (?url=https://…) meteen openen.
// De app-lijst komt uit dezelfde fetch als scherm.mjs, dus er is geen extra request.
function openDoel() {
  if (doelGeopend || !apps.length) return;
  const params = new URLSearchParams(location.search);
  if (!params.has("app") && !params.has("url")) return;
  doelGeopend = true;
  const stand = (() => { try { return JSON.parse(localStorage.getItem("softwarefabriek-launcher-v1")); } catch { return null; } })();
  const doel = doelApp(params, apps, stand);
  if (!doel) return;
  const app = apps.find((a) => a.id === doel.id);
  const adres = stand?.adressen?.[doel.id] ?? veiligAdres(app?.start);
  if (!adres) {
    $("melding").textContent = `Stel eerst het adres van ${app?.naam ?? doel.id} in om deze snelkoppeling te gebruiken.`;
    return;
  }
  window.open(adres, "_blank", "noopener,noreferrer");
  // Verwijder de query zodat een herlaad niet opnieuw de app opent.
  history.replaceState({ gsm: "app" }, "", location.pathname);
}

window.fetch = async (...args) => {
  const res = await echteFetch(...args);
  const url = String(args[0]?.url ?? args[0] ?? "");
  if (res.ok && url.includes("apps/overzicht.json")) {
    try { apps = (await res.clone().json()).filter((a) => a.id !== "launcher"); openDoel(); } catch { /* scherm.mjs toont de melding */ }
  }
  return res;
};

// Herstel na een telefoontje of wissel van app (back-forward cache / zichtbaarheid).
window.addEventListener("pageshow", () => setTimeout(herstelPlek, 0));
window.addEventListener("focus", bewaarPlek);
window.addEventListener("blur", bewaarPlek);
window.addEventListener("pagehide", bewaarPlek);
document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? bewaarPlek() : setTimeout(herstelPlek, 0)));
document.addEventListener("input", (e) => { if (e.target?.id === "zoek") bewaarPlek(); }, true);

// Toetsenbord bedekt nooit een invoerveld; hou rekening met de rand en de onderbalk.
const vv = window.visualViewport;
function corrigeerInvoer() {
  const veld = document.activeElement;
  if (!veld || !/^(INPUT|TEXTAREA|SELECT)$/.test(veld.tagName)) return;
  const r = veld.getBoundingClientRect();
  const { bedekt, verschuif } = invoerZichtbaar({ boven: r.top, onder: r.bottom }, vv ? vv.height : window.innerHeight);
  if (bedekt && verschuif) window.scrollBy(0, verschuif);
}
window.addEventListener("focusin", () => setTimeout(corrigeerInvoer, 60));
window.addEventListener("resize", corrigeerInvoer);
if (vv) {
  vv.addEventListener("resize", corrigeerInvoer);
  vv.addEventListener("scroll", corrigeerInvoer);
}

// Offline en snel starten op een gewone gsm.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  navigator.serviceWorker.register("./sw.mjs", { scope: "./" }).catch(() => {});
}
