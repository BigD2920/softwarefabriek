// Zuivere logica van de launcher: geen scherm, geen netwerk. Zo is alles los te testen.
export const SLEUTEL = "softwarefabriek-launcher-v1";

const ID = /^[a-z0-9-]+$/;

/** Algemene instellingen van De Softwarefabriek: wat voor alle apps geldt. */
export const ALGEMEEN = Object.freeze({ thema: "systeem", taal: "nl", tekstgrootte: 100, minderBeweging: false, meldingen: true, stem: false });
const THEMAS = ["systeem", "licht", "donker"];
const TALEN = ["nl", "en"];
const GROOTTES = [90, 100, 112, 125];
const BESTAND = "softwarefabriek-instellingen";

/** Algemene instellingen opschonen. Onbekende of kapotte waarden laten de waarde uit `basis` staan. */
export function schoonAlgemeen(ruw, basis = ALGEMEEN) {
  const o = { ...basis };
  if (!ruw || typeof ruw !== "object" || Array.isArray(ruw)) return o;
  if (THEMAS.includes(ruw.thema)) o.thema = ruw.thema;
  if (TALEN.includes(ruw.taal)) o.taal = ruw.taal;
  if (GROOTTES.includes(ruw.tekstgrootte)) o.tekstgrootte = ruw.tekstgrootte;
  if (typeof ruw.minderBeweging === "boolean") o.minderBeweging = ruw.minderBeweging;
  if (typeof ruw.meldingen === "boolean") o.meldingen = ruw.meldingen;
  if (typeof ruw.stem === "boolean") o.stem = ruw.stem;
  return o;
}

/** Pas de algemene instellingen aan. Een ongeldige waarde verandert niets. */
export function zetAlgemeen(stand, wijziging) {
  const nu = schoonAlgemeen(stand.algemeen);
  return { ...stand, algemeen: schoonAlgemeen({ ...nu, ...(wijziging && typeof wijziging === "object" ? wijziging : {}) }, nu) };
}

/** Adres waarmee de app opent, met de onschuldige algemene instellingen in het hash-fragment.
 *  Alleen thema, taal, tekstgrootte, minder beweging, meldingen en stem gaan mee: nooit sleutels,
 *  wachtwoorden of noodstoppen. Heeft het adres al een eigen fragment, dan blijft dat staan. */
export function brugAdres(adres, algemeen) {
  const veilig = veiligAdres(adres);
  if (!veilig) return null;
  const url = new URL(veilig);
  if (url.hash) return url.href;
  const g = schoonAlgemeen(algemeen);
  const q = new URLSearchParams();
  q.set("sf-versie", "1");
  q.set("sf-thema", g.thema);
  q.set("sf-taal", g.taal);
  q.set("sf-tekst", String(g.tekstgrootte));
  q.set("sf-beweging", g.minderBeweging ? "1" : "0");
  q.set("sf-meldingen", g.meldingen ? "1" : "0");
  q.set("sf-stem", g.stem ? "1" : "0");
  url.hash = q.toString();
  return url.href;
}

/** Bewust bestand met alleen de algemene instellingen, voor een back-up. */
export function maakAlgemeenBestand(algemeen) {
  return JSON.stringify({ soort: BESTAND, algemeen: schoonAlgemeen(algemeen) }, null, 2);
}

/** Leest een back-upbestand. Onbekend of kapot geeft null; losse kapotte waarden laten `huidig` staan. */
export function leesAlgemeenBestand(tekst, huidig = ALGEMEEN) {
  let ruw;
  try {
    ruw = JSON.parse(tekst);
  } catch {
    return null;
  }
  if (!ruw || typeof ruw !== "object" || ruw.soort !== BESTAND) return null;
  if (!ruw.algemeen || typeof ruw.algemeen !== "object" || Array.isArray(ruw.algemeen)) return null;
  return schoonAlgemeen(ruw.algemeen, schoonAlgemeen(huidig));
}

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
    const goed = ID.test(id) && typeof adres === "string" ? veiligAdres(adres) : null;
    if (goed) adressen[id] = goed;
  }
  const testadressen = {};
  for (const [id, adres] of Object.entries(ruw.testadressen ?? {})) {
    const goed = ID.test(id) && typeof adres === "string" ? veiligAdres(adres) : null;
    if (goed) testadressen[id] = goed;
  }
  const tellers = {};
  for (const [id, teller] of Object.entries(ruw.tellers ?? {})) {
    if (ID.test(id) && Number.isInteger(teller) && teller >= 0) tellers[id] = teller;
  }
  const wacht = Array.isArray(ruw.wacht) ? ruw.wacht.filter((punt) => punt && typeof punt.app === "string" && ID.test(punt.app) && typeof punt.tekst === "string" && punt.tekst.trim()) : [];
  const volgorde = Array.isArray(ruw.volgorde) ? ruw.volgorde.filter((id) => ID.test(String(id))) : [];
  const laatst = Array.isArray(ruw.laatst) ? ruw.laatst.filter((id) => ID.test(String(id))).slice(0, 20) : [];
  const algemeen = schoonAlgemeen(ruw.algemeen);
  return { soort: SLEUTEL, adressen, testadressen, tellers, wacht, volgorde, laatst, algemeen };
}

export const legeStand = () => ({ soort: SLEUTEL, adressen: {}, testadressen: {}, tellers: {}, wacht: [], volgorde: [], laatst: [], algemeen: { ...ALGEMEEN } });

/** Eigen adres van de gebruiker gaat voor op het vaste adres van de app. */
export const adresVan = (app, stand) => stand.adressen[app.id] ?? veiligAdres(app.start) ?? null;

/** Test-adres van de app: een apart adres dat de eigenaar zelf invult, nooit het gewone adres. */
export const testAdresVan = (app, stand) => {
  const adres = stand.testadressen && stand.testadressen[app.id];
  const normaal = adresVan(app, stand);
  return adres && adres !== normaal ? adres : null;
};

/** Laatst gebruikt eerst, daarna volgens voorrang. Een zelf gekozen volgorde gaat voor. */
export function sorteer(apps, stand) {
  const doorId = new Map(apps.map((a) => [a.id, a]));
  const volg = (Array.isArray(stand.volgorde) ? stand.volgorde : []).filter((id) => ID.test(String(id)) && doorId.has(id)).map((id) => doorId.get(id));
  const over = apps.filter((a) => !volg.includes(a));
  const plek = (id) => { const i = stand.laatst.indexOf(id); return i < 0 ? Infinity : i; };
  over.sort((a, b) => {
    const x = plek(a.id);
    const y = plek(b.id);
    return x === y ? a.voorrang - b.voorrang : x - y;
  });
  return [...volg, ...over];
}

export const gebruikt = (stand, id) => ({ ...stand, laatst: [id, ...stand.laatst.filter((x) => x !== id)].slice(0, 20) });

/** Teller van een app: geheel getal van 0 of meer. */
export function tellerVan(stand, id) {
  const teller = stand.tellers && stand.tellers[id];
  return Number.isInteger(teller) && teller >= 0 ? teller : 0;
}

/** Verhoog de teller van een app met 1. */
export function verhoogTeller(stand, id) {
  const tellers = { ...stand.tellers };
  tellers[id] = tellerVan(stand, id) + 1;
  return { ...stand, tellers };
}

/** Alle geldige wacht-punten [{app, tekst}]. */
export function wachtpuntenVan(stand) {
  const lijst = Array.isArray(stand.wacht) ? stand.wacht : [];
  return lijst.filter((punt) => punt && typeof punt.app === "string" && ID.test(punt.app) && typeof punt.tekst === "string" && punt.tekst.trim());
}

/** Voeg een wacht-punt toe. Een lege tekst wordt niet bewaard. */
export function voegWachtPunt(stand, app, tekst) {
  const t = String(tekst ?? "").trim();
  if (!app || typeof app !== "string" || !ID.test(app) || !t) return stand;
  return { ...stand, wacht: [...wachtpuntenVan(stand), { app, tekst: t }] };
}

/** Verwijder de wacht-punten van een app. */
export function wisWachtpuntenVan(stand, app) {
  return { ...stand, wacht: wachtpuntenVan(stand).filter((punt) => punt.app !== app) };
}

/** Verplaats een app één plek omhoog (richting -1) of omlaag (richting 1) in de bewaarde volgorde.
 *  Staat de app nog niet in de volgorde, dan start de lijst bij de volledige, gesorteerde lijst van apps.
 *  Geeft een nieuwe volgorde-array terug; onveranderd als de app niet kan verplaatsen. */
export function verplaatsVolgorde(apps, stand, appId, richting) {
  let volg = Array.isArray(stand.volgorde) && stand.volgorde.includes(appId)
    ? [...stand.volgorde]
    : sorteer(apps, stand).map((a) => a.id);
  if (!volg.includes(appId)) volg.push(appId);
  const i = volg.indexOf(appId);
  const j = i + richting;
  if (j < 0 || j >= volg.length) return volg;
  const h = volg[i];
  volg[i] = volg[j];
  volg[j] = h;
  return volg;
}
