// Zuivere gsm-logica van de launcher: geen scherm, geen netwerk, los te testen in Node.
import { veiligAdres } from "./kern.mjs";

const ID = /^[a-z0-9-]+$/;
const SCHORTCUTS = ["jobhunter", "studybuddy", "sneakpeak", "webshop-projectplanner", "hey-lola"];
const MAX_TEKST = 500;

/** Webmanifest voor installatie op de gsm: snelkoppelingen en delen naar JobHunter.
 *  Er staan geen privé-adressen in: een snelkoppeling verwijst naar ?app=<id>,
 *  en het adres van die app blijft op het toestel van de eigenaar. */
export function manifest(apps) {
  const bekend = new Set(apps.map((a) => a.id));
  const shortcuts = SCHORTCUTS.filter((id) => bekend.has(id)).map((id) => {
    const app = apps.find((a) => a.id === id);
    return {
      name: app.naam,
      short_name: app.naam.length > 12 ? app.naam.split(" ").pop() : app.naam,
      url: `./?app=${id}`,
      icons: [{ src: "./icoon-192.png", sizes: "192x192", type: "image/png" }],
    };
  });
  return {
    name: "De Softwarefabriek",
    short_name: "Fabriek",
    description: "Al je apps op één plek",
    lang: "nl",
    start_url: "./",
    scope: "./",
    display: "standalone",
    background_color: "#0B1220",
    theme_color: "#0B1220",
    icons: [
      { src: "./icoon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
      { src: "./icoon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
    ],
    shortcuts,
    share_target: {
      action: "./",
      method: "GET",
      enctype: "application/x-www-form-urlencoded",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}

/** Een gedeelde link uit de browser (Web Share Target). Alleen openbare https, geen lokaal adres.
 *  Sommige deelbronnen zetten de link in text of title in plaats van url. */
function isLokaalAdres(adres) {
  try {
    const host = new URL(adres).hostname;
    return host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "[::1]";
  } catch {
    return true;
  }
}

export function gedeeldeLink(params) {
  const tekstRuw = params instanceof URLSearchParams ? params.get("text") ?? params.get("title") : params?.text ?? params?.title;
  const tekst = typeof tekstRuw === "string" ? tekstRuw.trim().slice(0, MAX_TEKST) : "";
  const ruw = params instanceof URLSearchParams ? params.get("url") : params?.url;
  let kandidaat = typeof ruw === "string" ? ruw.trim() : "";
  if (!kandidaat) {
    const gevonden = `${tekst} ${params instanceof URLSearchParams ? params.get("title") ?? "" : params?.title ?? ""}`.match(/https:\/\/[^\s<>"']+/);
    kandidaat = gevonden ? gevonden[0].replace(/[.,;!?]+$/, "") : "";
  }
  const adres = veiligAdres(kandidaat);
  if (!adres || !adres.startsWith("https://") || isLokaalAdres(adres)) return null;
  return { url: adres, tekst: tekst.replace(kandidaat, "").trim() };
}

/** Wat moet er meteen openen na een snelkoppeling of een gedeelde link? */
export function doelApp(params, apps, stand) {
  const gedeeld = gedeeldeLink(params);
  if (gedeeld && apps.some((a) => a.id === "jobhunter")) return { id: "jobhunter", gedeeld };
  const id = params instanceof URLSearchParams ? params.get("app") : params?.app;
  if (typeof id !== "string" || !ID.test(id)) return null;
  const app = apps.find((a) => a.id === id);
  if (!app) return null;
  const adres = veiligAdres(stand?.adressen?.[app.id] ?? app.start);
  return adres ? { id: app.id, adres, gedeeld: null } : { id: app.id, adres: null, gedeeld: null };
}

/** De Android-terugknop: eerst een open venster sluiten, dan naar Mijn apps, dan pas sluiten. */
export function terugActie({ dialoogOpen, appActief }) {
  if (dialoogOpen) return "sluit-dialoog";
  if (appActief) return "naar-mijn-apps";
  return "sluit-app";
}

/** Beperkte, veilige opslag van de huidige plek zodat een telefoontje niets kwijtmaakt. */
export function onthoudWeergave({ zoek = "", scroll = 0, app = "", dialoog = "" }) {
  return JSON.stringify({
    zoek: String(zoek ?? "").slice(0, 100),
    scroll: Number.isFinite(scroll) ? Math.max(0, Math.round(scroll)) : 0,
    app: ID.test(String(app ?? "")) ? String(app) : "",
    dialoog: ID.test(String(dialoog ?? "")) ? String(dialoog) : "",
  });
}

export function herstelWeergave(tekst) {
  try {
    const v = JSON.parse(String(tekst ?? ""));
    if (!v || typeof v !== "object") return null;
    return {
      zoek: typeof v.zoek === "string" ? v.zoek.slice(0, 100) : "",
      scroll: Number.isFinite(v.scroll) ? Math.max(0, Math.round(v.scroll)) : 0,
      app: ID.test(String(v.app ?? "")) ? String(v.app) : "",
      dialoog: ID.test(String(v.dialoog ?? "")) ? String(v.dialoog) : "",
    };
  } catch {
    return null;
  }
}

/** Wat moet na een onderbreking (telefoontje) terugkomen? */
export function herstelActie(weergave) {
  if (!weergave) return { toonTerug: false, dialoog: "" };
  return { toonTerug: !!weergave.app, dialoog: weergave.dialoog || "" };
}

/** Hoeveel moet het scherm scrollen zodat het toetsenbord geen invoerveld bedekt? */
export function invoerZichtbaar(veld, zichtbareHoogte, marge = 24) {
  const boven = Number(veld?.boven);
  const onder = Number(veld?.onder);
  const hoogte = Number(zichtbareHoogte);
  if (!Number.isFinite(boven) || !Number.isFinite(onder) || !Number.isFinite(hoogte) || hoogte <= 0) return { bedekt: false, verschuif: 0 };
  if (onder > hoogte - marge) return { bedekt: true, verschuif: Math.ceil(onder - (hoogte - marge)) };
  if (boven < marge) return { bedekt: true, verschuif: Math.floor(boven - marge) };
  return { bedekt: false, verschuif: 0 };
}
