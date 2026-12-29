// Houdt de videokaart van de huis-pc (AMD) koel. Zelfde functies als koeling.mjs van de laptop, maar de meting komt uit warmte.json (warmte.ps1).
// AMD noemt 110 graden op het heetste punt het maximum van deze reeks. We blijven daar ruim onder.
// rust/verder: tussen twee opdrachten rusten. stop/hervat: midden in een opdracht stoppen. De heet-grenzen gelden voor het heetste punt.
// Geen verse meting = niet werken. Andere grenzen, ook om te testen: koeling.json, wordt elke meting opnieuw gelezen.
import { readFileSync } from "node:fs";
const js = (f) => { try { return JSON.parse(readFileSync(`${import.meta.dirname}/${f}`, "utf8")); } catch { return {}; } };
const STANDAARD = { rust: 70, verder: 62, stop: 78, hervat: 58, heetRust: 85, heetVerder: 75, heetStop: 95, heetHervat: 68 }, OUD_MS = 30_000;
let m = {}, heet = false, hoogste = 0;
export const grenzen = () => ({ ...STANDAARD, ...js("koeling.json") });
export const isVers = (x, nu = Date.now()) => x.ok === true && x.kaart > 0 && x.heetst > 0 && nu - x.tijd < OUD_MS;
export const beslis = (g, x, wasHeet) => x.kaart >= g.stop || x.heetst >= g.heetStop || (wasHeet && (x.kaart > g.hervat || x.heetst > g.heetHervat));
export function meetKoeling() {
  const g = grenzen(); m = js("warmte.json"); const vers = isVers(m);
  if (vers) { heet = beslis(g, m, heet); hoogste = Math.max(hoogste, m.kaart); }
  return { rust: g.rust, stop: g.stop, temp: vers ? m.kaart : 0, hoogste, vrijMB: vers ? m.vrijMB : -1, pauze: !vers ? "temperatuur niet leesbaar" : heet ? `koelt af (${m.kaart} graden)` : "" };
}
export const moetRusten = () => { const g = grenzen(); return m.kaart >= g.rust || m.heetst >= g.heetRust; };
export const magVerder = () => { const g = grenzen(); return isVers(m) && m.kaart <= g.verder && m.heetst <= g.heetVerder; };
