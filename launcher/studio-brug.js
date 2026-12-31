// Client-kant van de veilige brug voor apps binnen De Softwarefabriek (#473, L4).
// Apps praten alleen via deze functies met de launcher: opslag, teller, thema, terug, net.

export const BRUG_SOORT = "studio-brug-v1";
const STANDAARD_TIMEOUT_MS = 10_000;

/**
 * Maakt het `studio`-object voor een app in een afgeschermd kader.
 * Werkt zowel in de browser (window + window.parent) als in tests met doorgegeven vensters.
 */
export function maakStudioBrug({
  windowObj = globalThis.window,
  parentObj = globalThis.window?.parent,
  timeoutMs = STANDAARD_TIMEOUT_MS,
} = {}) {
  let volgnummer = 0;
  const openVerzoeken = new Map();

  const opAntwoord = (event) => {
    if (parentObj && event.source && event.source !== parentObj) return;
    const d = event.data;
    if (!d || typeof d !== "object" || d.soort !== BRUG_SOORT || typeof d.id !== "string") return;
    const wachtend = openVerzoeken.get(d.id);
    if (!wachtend) return;
    openVerzoeken.delete(d.id);
    clearTimeout(wachtend.timer);
    if (d.ok) wachtend.resolve(d.waarde);
    else wachtend.reject(new Error(d.fout || "Brug weigerde het verzoek."));
  };

  if (windowObj && typeof windowObj.addEventListener === "function") {
    windowObj.addEventListener("message", opAntwoord);
  }

  function stuur(actie, gegevens) {
    if (!parentObj || typeof parentObj.postMessage !== "function") {
      return Promise.reject(new Error("Geen launcher-brug beschikbaar."));
    }
    const id = `sb-${++volgnummer}-${Date.now().toString(36)}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        openVerzoeken.delete(id);
        reject(new Error("Geen antwoord van de launcher (time-out)."));
      }, timeoutMs);
      openVerzoeken.set(id, { resolve, reject, timer });
      parentObj.postMessage({ soort: BRUG_SOORT, id, actie, gegevens }, "*");
    });
  }

  return {
    opslag: {
      lees: (sleutel) => stuur("opslag.lees", { sleutel }),
      schrijf: (sleutel, waarde) => stuur("opslag.schrijf", { sleutel, waarde }),
    },
    teller: (getal) => stuur("teller", { getal }),
    thema: () => stuur("thema", {}),
    terug: () => stuur("terug", {}),
    net: (verzoek) => stuur("net", typeof verzoek === "string" ? { url: verzoek } : verzoek),
    ontkoppel: () => {
      if (windowObj && typeof windowObj.removeEventListener === "function") {
        windowObj.removeEventListener("message", opAntwoord);
      }
      for (const [, wachtend] of openVerzoeken) {
        clearTimeout(wachtend.timer);
        wachtend.reject(new Error("Brug is ontkoppeld."));
      }
      openVerzoeken.clear();
    },
  };
}

// Automatisch beschikbaar als `window.studio` wanneer een app dit script in de browser laadt.
if (typeof globalThis.window !== "undefined" && !globalThis.window.studio) {
  globalThis.window.studio = maakStudioBrug();
}
