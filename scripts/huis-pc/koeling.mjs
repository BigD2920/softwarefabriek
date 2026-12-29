// Houdt de videokaart van de huis-pc (AMD) koel. De meting komt uit warmte.json (warmte.ps1). Stelt niets bij aan ventilatoren, spanning of kloksnelheid.
// Oude pc, niet zeker of alle ventilatoren werken: daarom veel strenger dan wat AMD toelaat (110 graden op het heetste punt).
//   rust/verder   tussen twee opdrachten afkoelen
//   stop/hervat   midden in een opdracht stoppen, vanzelf verder na afkoelen
//   nood          NOODSTOP: blijft uit tot een mens Lokaal weer aanzet, ook na een herstart. Ook bij: te snelle stijging, stille ventilator op een warme kaart, een minuut geen meting.
// De heet-grenzen gelden voor het heetste punt. Andere grenzen, ook om te testen: koeling.json, wordt elke meting opnieuw gelezen.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const pad = (f) => `${import.meta.dirname}/${f}`, js = (f) => { try { return JSON.parse(readFileSync(pad(f), "utf8")); } catch { return {}; } };
const STANDAARD = { rust: 60, verder: 52, stop: 66, hervat: 50, nood: 72, heetRust: 74, heetVerder: 62, heetStop: 82, heetHervat: 60, heetNood: 90, stijging: 15, warmZonderWind: 60 }, OUD_MS = 15_000;
let m = {}, heet = false, hoogste = 0, rij = [], laatstGoed = Date.now();
export const grenzen = () => ({ ...STANDAARD, ...js("koeling.json") });
export const isVers = (x, nu = Date.now()) => x.ok === true && x.kaart > 0 && x.heetst > 0 && nu - x.tijd < OUD_MS;
export const beslis = (g, x, wasHeet) => x.kaart >= g.stop || x.heetst >= g.heetStop || (wasHeet && (x.kaart > g.hervat || x.heetst > g.heetHervat));
// rij = de metingen van de laatste 30 seconden, oudste eerst. Geeft de reden van een noodstop, of niets.
export function noodreden(g, rij) {
  const x = rij.at(-1); if (!x) return "";
  if (x.kaart >= g.nood || x.heetst >= g.heetNood) return `te heet (${x.kaart} graden, heetste punt ${x.heetst})`;
  if (x.kaart - Math.min(...rij.map((r) => r.kaart)) >= g.stijging) return `temperatuur steeg te snel (tot ${x.kaart} graden)`;
  if (rij.length >= 3 && rij.slice(-3).every((r) => r.kaart >= g.warmZonderWind && !(r.ventilator >= 200))) return `ventilator staat stil bij ${x.kaart} graden`;
  return "";
}
function noodstop(reden) { // het pauzebestand houdt de lokale AI tegen, wat er verder ook herstart
  if (existsSync(pad("lokaal.pauze"))) return;
  writeFileSync(pad("lokaal.pauze"), `noodstop: ${reden}`); const k = js("knoppen.json"); writeFileSync(pad("knoppen.json"), JSON.stringify({ por: 15, ...k, lokaal: "uit" }));
}
export function meetKoeling() {
  const g = grenzen(), nu = Date.now(); m = js("warmte.json"); const vers = isVers(m, nu);
  if (vers) {
    laatstGoed = nu; heet = beslis(g, m, heet); hoogste = Math.max(hoogste, m.kaart);
    if (rij.at(-1)?.tijd !== m.tijd) rij = [...rij, m].filter((r) => m.tijd - r.tijd <= 30_000);
    const r = noodreden(g, rij); if (r) noodstop(r);
  } else if (nu - laatstGoed > 60_000) noodstop("temperatuur een minuut niet leesbaar");
  return { rust: g.rust, stop: g.stop, temp: vers ? m.kaart : 0, hoogste, vrijMB: vers ? m.vrijMB : -1, pauze: !vers ? "temperatuur niet leesbaar" : heet ? `koelt af (${m.kaart} graden)` : "" };
}
export const moetRusten = () => { const g = grenzen(); return m.kaart >= g.rust || m.heetst >= g.heetRust; };
export const magVerder = () => { const g = grenzen(); return isVers(m) && m.kaart <= g.verder && m.heetst <= g.heetVerder; };
