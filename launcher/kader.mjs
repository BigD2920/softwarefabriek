// Afgeschermd kader van de launcher: een app openen in een sandboxed iframe met de veilige brug (#473, L4).
import { isGeldigAppId, koppelBrug, maakAfgeschermdKader, maakGeheugenOpslag } from "./brug.mjs";

/** Opslaglaag voor de brug: localStorage als het kan, anders geheugen. */
export function maakOpslagLaag(local) {
  try {
    if (!local) throw new Error("geen opslag");
    const proef = "sf-proef";
    local.setItem(proef, "1");
    local.removeItem(proef);
    return {
      getItem: (k) => local.getItem(k),
      setItem: (k, v) => local.setItem(k, String(v)),
      removeItem: (k) => local.removeItem(k),
    };
  } catch {
    return maakGeheugenOpslag();
  }
}

/**
 * Maakt het kader in het element `plek`.
 * `opTeller(appId, getal)`, `opThema()`, `opTerugNaar()` doen het launcher-werk.
 * Een app die vastloopt, raakt alleen dit iframe: `sluit()` werkt altijd.
 */
export function maakKader({ doc, windowObj, plek, opslag, opTeller, opThema, opTerugNaar } = {}) {
  const laag = opslag ?? maakOpslagLaag(windowObj?.localStorage);
  let actief = null;

  function open(app, adres, { test = false } = {}) {
    if (!doc || !plek || !app || !isGeldigAppId(app.id) || typeof adres !== "string" || !adres) return false;
    sluit();
    const iframe = maakAfgeschermdKader(doc, adres, app.naam || "App");
    const brug = koppelBrug({
      windowObj,
      iframe,
      app: { ...app, id: test ? `${app.id}-test` : app.id },
      opslag: laag,
      opTeller: (getal) => opTeller?.(app.id, getal),
      opThema: () => opThema?.() ?? "donker",
      opTerug: () => opTerugNaar?.(),
    });
    actief = { app, iframe, brug };
    plek.replaceChildren(iframe);
    return true;
  }

  function sluit() {
    if (!actief) return false;
    const { iframe, brug } = actief;
    actief = null;
    try { brug.ontkoppel(); } catch { /* mag nooit breken */ }
    try { iframe.src = "about:blank"; } catch { /* mag nooit breken */ }
    try { plek.replaceChildren(); } catch { /* mag nooit breken */ }
    return true;
  }

  return { open, sluit, isOpen: () => Boolean(actief), app: () => actief?.app ?? null };
}
