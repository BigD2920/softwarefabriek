// Zuivere logica van de launcher: geen scherm, geen netwerk. Zo is alles los te testen.
export const SLEUTEL = "softwarefabriek-launcher-v1";

/** Geeft een veilig adres terug, of null. */
export function veiligAdres(tekst) {
  let url;
  try {
    url = new URL(String(tekst ?? "").trim());
  } catch {
    return null;
  }
  const lokaal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.username || url.password) return null;
  if (url.protocol === "https:" || (url.protocol === "http:" && lokaal)) return url.href;
  return null;
}

/** Leest bewaarde stand of een ingelezen bestand. Alles wat niet klopt, valt weg. */
export function leesStand(tekst) {
  let ruw;
  try {
    ruw = JSON.parse(tekst);
  } catch {
    return null;
  }
  if (!ruw || typeof ruw !== "object" || ruw.soort !== SLEUTEL) return null;
  const adressen = {};
  for (const [id, adres] of Object.entries(ruw.adressen ?? {})) {
    const goed = /^[a-z0-9-]+$/.test(id) && typeof adres === "string" ? veiligAdres(adres) : null;
    if (goed) adressen[id] = goed;
  }
  const laatst = Array.isArray(ruw.laatst) ? ruw.laatst.filter((id) => /^[a-z0-9-]+$/.test(String(id))).slice(0, 20) : [];
  return { soort: SLEUTEL, adressen, laatst };
}

export const legeStand = () => ({ soort: SLEUTEL, adressen: {}, laatst: [] });

/** Eigen adres van de gebruiker gaat voor op het vaste adres van de app. */
export const adresVan = (app, stand) => stand.adressen[app.id] ?? veiligAdres(app.start) ?? null;

/** Laatst gebruikt eerst, daarna volgens voorrang. */
export function sorteer(apps, stand) {
  const plek = (id) => {
    const i = stand.laatst.indexOf(id);
    return i < 0 ? Infinity : i;
  };
  return [...apps].sort((a, b) => {
    const x = plek(a.id);
    const y = plek(b.id);
    return x === y ? a.voorrang - b.voorrang : x - y;
  });
}

export const gebruikt = (stand, id) => ({ ...stand, laatst: [id, ...stand.laatst.filter((x) => x !== id)].slice(0, 20) });
