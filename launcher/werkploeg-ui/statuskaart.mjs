// Gelijk statusscherm voor laptop en pc (#617): één regel per AI, met het toestel er rechts naast
// en het bewijs (vers, verouderd of onbekend). Alleen lezen: geen bron, geen start, geen dispatch.
import { leesBeeld } from "./dashboard.mjs";

const TOESTEL = Object.freeze({ laptop: "laptop", desktop: "pc", phone: "telefoon", cloud: "cloud" });
const MAX_LEEFTIJD = 120000;

/** Rijen uit een werkploegbeeld; hetzelfde beeld geeft op elk toestel dezelfde lijst. */
export function maakStatuskaart(beeld, { now = Date.now(), maxAgeMs = MAX_LEEFTIJD } = {}) {
  const p = leesBeeld(beeld, { now, synthetic: beeld?.mode === "synthetic", maxAgeMs });
  const rijen = p.workers.map((w) => {
    const d = p.devices.find((x) => x.id === w.deviceId), leeftijd = w.heartbeatAt === null ? null : now - w.heartbeatAt;
    return {
      id: w.id, naam: w.id, aanbieder: w.family,
      toestel: d ? TOESTEL[d.kind] ?? "onbekend" : "onbekend",
      toestelStand: d ? d.status : "unknown",
      stand: w.status,
      bewijs: p.staat === "oud" || leeftijd === null || leeftijd < 0 ? "onbekend" : leeftijd > maxAgeMs ? "verouderd" : "vers",
      reden: w.reden ?? null,
    };
  });
  return { staat: p.staat, synthetic: p.synthetic, asOf: p.asOf, rijen: rijen.sort((a, b) => a.toestel.localeCompare(b.toestel) || a.naam.localeCompare(b.naam)) };
}

export function statuskaartTekst(kaart) {
  const regels = [`Status (${kaart?.staat ?? "onbekend"}): ${kaart?.rijen?.length ?? 0} AI's`];
  for (const r of kaart?.rijen ?? []) regels.push(`${r.naam} — ${r.toestel}: ${r.stand}, bewijs ${r.bewijs}`);
  return regels.join("\n");
}
