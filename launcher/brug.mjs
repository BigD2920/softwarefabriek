// Veilige brug tussen de launcher van De Softwarefabriek en afgeschermde apps (#473, L4).
// Elke app draait in een sandboxed iframe zonder toegang tot de launcher, andere apps of Tauri.

export const BRUG_SOORT = "studio-brug-v1";
export const MAX_BERICHT_BYTES = 64 * 1024;
export const MAX_NET_BYTES = 512 * 1024;
export const STANDAARD_TIMEOUT_MS = 10_000;

const APP_ID = /^[a-z0-9-]+$/;
const SLEUTEL_RE = /^[a-zA-Z0-9._-]{1,80}$/;
const VERBODEN_SLEUTELS = new Set(["__proto__", "constructor", "prototype"]);
const TOEGESTANE_ACTIES = new Set([
  "opslag.lees",
  "opslag.schrijf",
  "teller",
  "thema",
  "terug",
  "net",
]);
const TOEGESTANE_METHODEN = new Set(["GET", "POST", "HEAD"]);

// Grootte in UTF-8-bytes via TextEncoder: werkt in de browser en in Node (geen Buffer nodig).
const TEKST_ENCODER = new TextEncoder();
function tekstBytes(tekst) {
  try {
    return TEKST_ENCODER.encode(String(tekst)).length;
  } catch {
    return Infinity;
  }
}

/** Controleert of een app-id geldig is. */
export function isGeldigAppId(appId) {
  return typeof appId === "string" && APP_ID.test(appId);
}

/** Controleert of een opslagsleutel geldig en veilig is. */
export function isGeldigeSleutel(sleutel) {
  return typeof sleutel === "string" && SLEUTEL_RE.test(sleutel) && !VERBODEN_SLEUTELS.has(sleutel);
}

/**
 * Maakt een afgeschermd iframe-kader voor een app.
 * Bewust alleen `allow-scripts`: geen `allow-same-origin`, geen `allow-top-navigation`,
 * geen toegang tot localStorage van de launcher of Tauri-functies.
 */
export function maakAfgeschermdKader(doc, adres, titel = "App") {
  const iframe = doc.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.setAttribute("title", String(titel || "App"));
  iframe.src = String(adres);
  return iframe;
}

/** Controleert of een binnenkomend bericht echt uit het verwachte iframe komt. */
export function isGeldigeHerkomst(event, iframe) {
  return Boolean(event && iframe && iframe.contentWindow && event.source === iframe.contentWindow);
}

/** Schat de grootte in bytes van een JSON-serialiseerbaar bericht. */
function berichtBytes(waarde) {
  try {
    const tekst = JSON.stringify(waarde);
    if (typeof tekst !== "string") return Infinity;
    return tekstBytes(tekst);
  } catch {
    return Infinity;
  }
}

/** Valideert vorm, actie en grootte van een bericht uit een app. */
export function valideerBericht(bericht, maxBytes = MAX_BERICHT_BYTES) {
  if (!bericht || typeof bericht !== "object" || Array.isArray(bericht)) {
    return { ok: false, fout: "Ongeldig bericht." };
  }
  if (bericht.soort !== BRUG_SOORT) {
    return { ok: false, fout: "Onbekend protocol." };
  }
  if (typeof bericht.id !== "string" || bericht.id.length < 1 || bericht.id.length > 64) {
    return { ok: false, fout: "Ongeldig bericht-id." };
  }
  if (typeof bericht.actie !== "string" || !TOEGESTANE_ACTIES.has(bericht.actie)) {
    return { ok: false, fout: "Actie niet toegestaan." };
  }
  if (berichtBytes(bericht) > maxBytes) {
    return { ok: false, fout: "Bericht is te groot." };
  }
  return { ok: true };
}

/**
 * Laat alleen https-adressen toe die expliciet in `app.netwerk` staan.
 * Geen http, geen file/javascript/data, geen wachtwoorden in de URL, geen vreemde domeinen.
 */
export function isToegestaneNetUrl(urlTekst, app) {
  if (typeof urlTekst !== "string") return false;
  let doel;
  try {
    doel = new URL(urlTekst.trim());
  } catch {
    return false;
  }
  if (doel.protocol !== "https:") return false;
  if (doel.username || doel.password) return false;

  const lijst = Array.isArray(app?.netwerk) ? app.netwerk : [];
  for (const regel of lijst) {
    if (typeof regel !== "string") continue;
    let toegestaan;
    try {
      toegestaan = new URL(regel.trim());
    } catch {
      continue;
    }
    if (toegestaan.protocol !== "https:") continue;
    if (toegestaan.username || toegestaan.password) continue;
    if (doel.origin !== toegestaan.origin) continue;
    const padPrefix = toegestaan.pathname.endsWith("/")
      ? toegestaan.pathname
      : `${toegestaan.pathname}/`;
    if (
      toegestaan.pathname === "/" ||
      doel.pathname === toegestaan.pathname ||
      doel.pathname.startsWith(padPrefix)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Strikt gescheiden opslag per app: een app ziet en schrijft alleen `sf-app:<appId>:<sleutel>`.
 * Kan nooit bij gegevens van een andere app of van de launcher (`softwarefabriek-launcher-v1`).
 */
export function maakAppOpslag(appId, onderlaag) {
  if (!isGeldigAppId(appId)) {
    throw new Error("Ongeldige app-id voor afgeschermde opslag.");
  }
  const basis = onderlaag ?? maakGeheugenOpslag();
  const voorvoegsel = `sf-app:${appId}:`;

  return {
    async lees(sleutel) {
      if (!isGeldigeSleutel(sleutel)) throw new Error("Ongeldige opslagsleutel.");
      const ruw = await basis.getItem(voorvoegsel + sleutel);
      return ruw === undefined ? null : ruw;
    },
    async schrijf(sleutel, waarde) {
      if (!isGeldigeSleutel(sleutel)) throw new Error("Ongeldige opslagsleutel.");
      const tekst = typeof waarde === "string" ? waarde : JSON.stringify(waarde);
      if (typeof tekst !== "string" || tekstBytes(tekst) > MAX_BERICHT_BYTES) {
        throw new Error("Waarde is te groot of niet op te slaan.");
      }
      await basis.setItem(voorvoegsel + sleutel, tekst);
      return true;
    },
  };
}

/** Eenvoudige geheugen-opslag voor tests of omgevingen zonder localStorage. */
export function maakGeheugenOpslag() {
  const kaart = new Map();
  return {
    getItem: (k) => (kaart.has(k) ? kaart.get(k) : null),
    setItem: (k, v) => { kaart.set(k, String(v)); },
    removeItem: (k) => { kaart.delete(k); },
    keys: () => [...kaart.keys()],
  };
}

/**
 * Koppelt de echte launcher-brug aan een iframe via `windowObj.addEventListener("message", ...)`.
 * Controleert bij elk bericht afzender (`event.source === iframe.contentWindow`), vorm en grootte.
 */
export function koppelBrug({
  windowObj,
  iframe,
  app,
  opslag,
  opTeller = () => {},
  opThema = () => "donker",
  opTerug = () => {},
  fetchFn = globalThis.fetch,
  maxBytes = MAX_BERICHT_BYTES,
  maxNetBytes = MAX_NET_BYTES,
  timeoutMs = STANDAARD_TIMEOUT_MS,
}) {
  if (!windowObj || typeof windowObj.addEventListener !== "function") {
    throw new Error("windowObj met addEventListener is verplicht.");
  }
  if (!app || !isGeldigAppId(app.id)) {
    throw new Error("Geldige app met id is verplicht.");
  }
  const appOpslag = maakAppOpslag(app.id, opslag);
  let actief = true;

  function antwoord(id, ok, extra) {
    if (!actief || !iframe?.contentWindow) return;
    try {
      iframe.contentWindow.postMessage({ soort: BRUG_SOORT, id, ok, ...extra }, "*");
    } catch {
      // Iframe kan al gesloten zijn: mag de launcher nooit breken.
    }
  }

  async function verwerk(bericht) {
    const { actie, gegevens } = bericht;

    if (actie === "opslag.lees") {
      const waarde = await appOpslag.lees(gegevens?.sleutel);
      return { waarde };
    }

    if (actie === "opslag.schrijf") {
      await appOpslag.schrijf(gegevens?.sleutel, gegevens?.waarde);
      return { waarde: true };
    }

    if (actie === "teller") {
      const getal = gegevens?.getal;
      if (!Number.isInteger(getal) || getal < 0 || getal > 999_999) {
        throw new Error("Teller moet een geheel getal van 0 of meer zijn.");
      }
      await opTeller(getal, app.id);
      return { waarde: getal };
    }

    if (actie === "thema") {
      const t = await opThema();
      return { waarde: t === "licht" ? "licht" : "donker" };
    }

    if (actie === "terug") {
      await opTerug(app.id);
      return { waarde: true };
    }

    if (actie === "net") {
      const url = typeof gegevens === "string" ? gegevens : gegevens?.url;
      if (!isToegestaneNetUrl(url, app)) {
        throw new Error("Dit netwerkadres is niet toegestaan voor deze app.");
      }
      const methode = String(gegevens?.method ?? "GET").toUpperCase();
      if (!TOEGESTANE_METHODEN.has(methode)) {
        throw new Error("HTTP-methode niet toegestaan.");
      }
      if (typeof fetchFn !== "function") {
        throw new Error("Netwerkfunctie niet beschikbaar.");
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetchFn(url, {
          method: methode,
          headers: gegevens?.headers && typeof gegevens.headers === "object" ? gegevens.headers : undefined,
          body: methode === "POST" && typeof gegevens?.body === "string" ? gegevens.body : undefined,
          signal: ctrl.signal,
        });
        const tekst = await res.text();
        if (tekstBytes(tekst) > maxNetBytes) {
          throw new Error("Antwoord van server is te groot.");
        }
        return { waarde: { ok: Boolean(res.ok), status: Number(res.status), tekst } };
      } finally {
        clearTimeout(timer);
      }
    }

    throw new Error("Actie niet toegestaan.");
  }

  const luisteraar = (event) => {
    if (!actief) return;
    if (!isGeldigeHerkomst(event, iframe)) return;

    const bericht = event.data;
    const controle = valideerBericht(bericht, maxBytes);
    if (!controle.ok) {
      if (bericht && typeof bericht === "object" && typeof bericht.id === "string" && bericht.id.length <= 64) {
        antwoord(bericht.id, false, { fout: controle.fout });
      }
      return;
    }

    Promise.resolve()
      .then(() => verwerk(bericht))
      .then((res) => antwoord(bericht.id, true, res))
      .catch((err) => antwoord(bericht.id, false, { fout: err?.message || "Onbekende fout." }));
  };

  windowObj.addEventListener("message", luisteraar);

  function ontkoppel() {
    if (!actief) return;
    actief = false;
    windowObj.removeEventListener("message", luisteraar);
  }

  /** Sluit het kader direct af, ook als de app vastloopt. Terug werkt altijd. */
  function sluit() {
    ontkoppel();
    try {
      if (iframe && "src" in iframe) iframe.src = "about:blank";
    } catch {
      // Negeer fout bij reeds verwijderd kader.
    }
    opTerug(app.id);
  }

  return { ontkoppel, sluit };
}
