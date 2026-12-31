// Nepversie van studio-brug.js om apps los (zonder launcher) te testen (#473, L4).
// Volgt dezelfde interface en dezelfde beveiligingsregels als de echte brug.

import { isGeldigeSleutel, isToegestaneNetUrl } from "./brug.mjs";

export function maakNepStudioBrug({
  app = { id: "proefapp", netwerk: [] },
  thema = "donker",
  fetchFn = globalThis.fetch,
} = {}) {
  const opslag = new Map();
  let huidigeTeller = 0;
  let terugGeklikt = 0;
  let huidigThema = thema === "licht" ? "licht" : "donker";

  const studio = {
    opslag: {
      async lees(sleutel) {
        if (!isGeldigeSleutel(sleutel)) throw new Error("Ongeldige opslagsleutel.");
        return opslag.has(sleutel) ? opslag.get(sleutel) : null;
      },
      async schrijf(sleutel, waarde) {
        if (!isGeldigeSleutel(sleutel)) throw new Error("Ongeldige opslagsleutel.");
        opslag.set(sleutel, typeof waarde === "string" ? waarde : JSON.stringify(waarde));
        return true;
      },
    },
    async teller(getal) {
      if (!Number.isInteger(getal) || getal < 0) {
        throw new Error("Teller moet een geheel getal van 0 of meer zijn.");
      }
      huidigeTeller = getal;
      return getal;
    },
    async thema() {
      return huidigThema;
    },
    async terug() {
      terugGeklikt += 1;
      return true;
    },
    async net(verzoek) {
      const url = typeof verzoek === "string" ? verzoek : verzoek?.url;
      if (!isToegestaneNetUrl(url, app)) {
        throw new Error("Dit netwerkadres is niet toegestaan voor deze app.");
      }
      const res = await fetchFn(url, { method: verzoek?.method ?? "GET" });
      return { ok: Boolean(res.ok), status: Number(res.status), tekst: await res.text() };
    },
  };

  return {
    studio,
    stand: () => ({
      teller: huidigeTeller,
      terugGeklikt,
      thema: huidigThema,
      opslag: Object.fromEntries(opslag.entries()),
    }),
    zetThema: (nieuw) => {
      huidigThema = nieuw === "licht" ? "licht" : "donker";
    },
  };
}
