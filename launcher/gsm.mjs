// Gsm-laag van de launcher: PWA-terugknop, snelkoppeling, delen, herstel en toetsenbord.
// Wordt vóór scherm.mjs geladen en raakt geen van zijn variabelen.
import { SLEUTEL, adresVan, leesStand, legeStand, veiligAdres } from "./kern.mjs";
import { doelApp, gedeeldeLink, herstelActie, herstelWeergave, invoerZichtbaar, onthoudWeergave, terugActie } from "./gsm-kern.mjs";

const $ = (id) => document.getElementById(id);
const WEERGAVE = "softwarefabriek-gsm-weergave-v1";
const echteOpen = window.open.bind(window);
const echteFetch = window.fetch.bind(window);
const CACHE = "softwarefabriek-gsm-v1";
let apps = [];
let doelGeopend = false;
let appActief = false;
let actieveApp = "";
let stand = legeStand();

function leesStandNu() {
  try { stand = leesStand(localStorage.getItem(SLEUTEL)) ?? legeStand(); }
  catch { stand = legeStand(); }
  return stand;
}
leesStandNu();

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
      app: appActief ? (actieveApp || stand.laatst[0] || "app") : "",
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
  const actie = herstelActie(v);
  appActief = actie.toonTerug;
  toonTerug(appActief);
  if (actie.dialoog) {
    const d = $(actie.dialoog);
    if (d && d.tagName === "DIALOG" && !d.open) {
      try { d.showModal(); } catch { /* dialoog kan niet open */ }
    }
  }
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
    // Alleen een app-stap terugzetten als er ook echt een app actief was.
    if (appActief) history.pushState({ gsm: "app" }, "");
    return;
  }
  if (actie === "naar-mijn-apps") {
    appActief = false;
    actieveApp = "";
    toonTerug(false);
    history.replaceState({ gsm: "mijn-apps" }, "");
    bewaarPlek();
    return;
  }
  // Geen dialoog en geen app: de browser/PWA sluit of gaat terug.
  appActief = false;
  actieveApp = "";
  toonTerug(false);
});

// Elke app die vanuit de launcher opent, krijgt een terugstap naar Mijn apps.
// Een onveilig adres wordt geweigerd, nooit doorgegeven aan de browser.
// Alleen JobHunter krijgt een gedeelde vacaturelink, en de stand wordt elke keer opnieuw gelezen.
window.open = (...args) => {
  const adres = veiligAdres(args[0]);
  if (!adres) return null;
  const standNu = leesStandNu();
  const gedeeld = gedeeldeLink(new URLSearchParams(location.search));
  const app = apps.find((a) => adresVan(a, standNu) === adres || standNu.testadressen?.[a.id] === adres);
  let doel = adres;
  if (gedeeld && app?.id === "jobhunter") {
    const url = new URL(adres);
    if (!url.searchParams.has("vacaturelink")) url.searchParams.set("vacaturelink", gedeeld.url);
    doel = url.href;
  }
  appActief = true;
  actieveApp = app?.id ?? actieveApp;
  toonTerug(true);
  if (history.state?.gsm !== "app") history.pushState({ gsm: "app" }, "");
  bewaarPlek();
  // De launcher (scherm.mjs) opent de app in een afgeschermd kader als dat kan.
  const test = Boolean(app && standNu.testadressen?.[app.id] === adres);
  if (typeof window.sfOpenApp === "function" && window.sfOpenApp({ adres: doel, app, test })) return null;
  return echteOpen(doel, ...args.slice(1));
};

$("gsm-terug")?.addEventListener("click", () => {
  if (appActief) history.back();
});

// Snelkoppeling (?app=<id>) of gedeelde vacaturelink (?url=https://…, ?text=… of ?title=…) meteen openen.
// De app-lijst komt uit dezelfde fetch als scherm.mjs, dus er is geen extra request.
function openDoel() {
  if (doelGeopend || !apps.length) return;
  const params = new URLSearchParams(location.search);
  if (!params.has("app") && !gedeeldeLink(params)) return;
  const standNu = leesStandNu();
  const doel = doelApp(params, apps, standNu);
  if (!doel) return;
  const app = apps.find((a) => a.id === doel.id);
  const adres = adresVan(app, standNu);
  if (!adres) {
    $("melding").textContent = `Stel eerst het adres van ${app?.naam ?? doel.id} in om deze snelkoppeling te gebruiken.`;
    return; // Laat de query staan, zodat de koppeling na het instellen alsnog werkt.
  }
  doelGeopend = true;
  window.open(adres, "_blank", "noopener,noreferrer");
  // Verwijder de query zodat een herlaad niet opnieuw de app opent.
  history.replaceState({ gsm: "app" }, "", location.pathname);
}

// De app-lijst (../apps/overzicht.json) ligt buiten de SW-scope (/launcher/).
// De service worker precacht ze; bij geen netwerk lezen we die cache hier terug.
window.fetch = async (...args) => {
  const url = String(args[0]?.url ?? args[0] ?? "");
  const isLijst = url.includes("apps/overzicht.json");
  try {
    const res = await echteFetch(...args);
    if (res.ok && isLijst) {
      try {
        apps = (await res.clone().json()).filter((a) => a.id !== "launcher");
        if (typeof caches !== "undefined") {
          const cache = await caches.open(CACHE);
          await cache.put(url, res.clone());
        }
        openDoel();
      } catch { /* scherm.mjs toont de melding */ }
    }
    return res;
  } catch (fout) {
    if (isLijst && typeof caches !== "undefined") {
      const uitCache = await caches.match(url);
      if (uitCache) {
        try { apps = (await uitCache.clone().json()).filter((a) => a.id !== "launcher"); openDoel(); } catch { /* negeer */ }
        return uitCache;
      }
    }
    throw fout;
  }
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
