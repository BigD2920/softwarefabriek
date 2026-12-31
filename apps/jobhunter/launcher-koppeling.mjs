// Koppeling tussen JobHunter en de launcher van De Softwarefabriek (#465, J5).
// Zuivere logica: schermkeuze (gsm vs desktop), veilige koppeling-opslag met wissen en tegel-teller.

export const SMAL_GRENS_PX = 768;
export const KOPPELING_SLEUTEL = "jobhunter-koppeling-v1";

/** Kiest kaarten op een smal scherm (gsm) en de desktopversie op een breed scherm. */
export function kiesWeergave(breedtePx, voorkeur = null) {
  if (voorkeur === "kaarten") return "kaarten/kaarten.html";
  if (voorkeur === "desktop") return "app/index.html";
  return Number(breedtePx) < SMAL_GRENS_PX ? "kaarten/kaarten.html" : "app/index.html";
}

/** Alleen echte https://script.google.com/... adressen zijn toegestaan als script-adres. */
export function geldigScriptAdres(adres) {
  try {
    const u = new URL(String(adres ?? "").trim());
    if (u.protocol !== "https:" || u.username || u.password) return null;
    if (u.hostname !== "script.google.com" && u.hostname !== "script.googleusercontent.com") return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Telt hoeveel vacatures op een beslissing wachten en meldt dat aan studio.teller(). */
export async function meldWachtendeTeller(items, studio = globalThis.window?.studio) {
  const lijst = Array.isArray(items) ? items : [];
  const aantal = lijst.filter((it) => it && !it.beslissing && it.status !== "afgehandeld").length;
  if (studio && typeof studio.teller === "function") {
    await studio.teller(aantal);
  }
  return aantal;
}

/**
 * Bewaart, leest en wist het script-adres en de sleutel via studio.opslag (of lokale opslag).
 * Geeft nooit de sleutel terug in foutmeldingen of logteksten.
 */
export function maakKoppelingOpslag({ studio = globalThis.window?.studio, local = globalThis.localStorage } = {}) {
  async function leesRuw() {
    if (studio?.opslag?.lees) return studio.opslag.lees(KOPPELING_SLEUTEL);
    try {
      return local ? local.getItem(KOPPELING_SLEUTEL) : null;
    } catch {
      return null;
    }
  }

  async function schrijfRuw(waarde) {
    if (studio?.opslag?.schrijf) {
      await studio.opslag.schrijf(KOPPELING_SLEUTEL, waarde);
      return;
    }
    if (local) local.setItem(KOPPELING_SLEUTEL, waarde);
  }

  return {
    async lees() {
      const ruw = await leesRuw();
      if (!ruw) return null;
      try {
        const d = typeof ruw === "string" ? JSON.parse(ruw) : ruw;
        const adres = geldigScriptAdres(d?.adres);
        const sleutel = typeof d?.sleutel === "string" ? d.sleutel.trim() : "";
        if (!adres || !sleutel) return null;
        return { adres, sleutel };
      } catch {
        return null;
      }
    },
    async bewaar(adresIn, sleutelIn) {
      const adres = geldigScriptAdres(adresIn);
      if (!adres) throw new Error("Vul een geldig https://script.google.com-adres in.");
      const sleutel = String(sleutelIn ?? "").trim();
      if (sleutel.length < 8) throw new Error("Sleutel is te kort.");
      await schrijfRuw(JSON.stringify({ adres, sleutel }));
      return { adres, ingesteld: true };
    },
    async wis() {
      await schrijfRuw("");
      return true;
    },
  };
}
