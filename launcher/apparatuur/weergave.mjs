// Read-only view for the Apparatuur tab (#676). Turns a projection from launcher/apparatuur/kern.mjs
// into compact rows and meters. It never measures, opens, shares, starts or changes anything: the
// caller supplies the already validated projection, and a missing or unknown projection stays unknown.
const RESOURCE_NAAM = Object.freeze({
  display: "Scherm", input: "Toetsenbord & muis", audio: "Audio",
  microphone: "Microfoon", camera: "Camera", connection: "Verbinding",
});
const METRIEK_NAAM = Object.freeze({
  ramPct: "RAM", diskPct: "Schijf", cpuPct: "CPU", gpuPct: "GPU",
  cpuTempC: "CPU-temperatuur", gpuTempC: "GPU-temperatuur",
});
const STAND_LABEL = Object.freeze({ online: "online", verouderd: "verouderd", onbekend: "onbekend", geweigerd: "geweigerd", demo: "alleen demo" });

export function standLabel(stand) {
  return Object.hasOwn(STAND_LABEL, stand) ? STAND_LABEL[stand] : STAND_LABEL.onbekend;
}

// Only effective evidence can be online. Inventory, capability and a known
// permission without effective evidence never claim the resource works.
function resourceStand(r) {
  if (r?.versheid === "demo") return "demo";
  if (r?.versheid === "stale") return "verouderd";
  if (r?.versheid !== "fresh" || !r?.bewijs || r.bewijs === "none") return "onbekend";
  if (r.permission === "denied" || r.activity === "blocked") return "geweigerd";
  return r.bewijs === "effective" ? "online" : "onbekend";
}

function resourceDetail(r, stand) {
  if (stand === "onbekend") {
    if (r?.versheid !== "fresh" || !r?.bewijs || r.bewijs === "none") return "geen bewezen status";
    if (r.bewijs === "inventory") return "alleen geïnstalleerd, werking niet bevestigd";
    if (r.bewijs === "capability") return "alleen mogelijk, werking niet bevestigd";
    return "toegang bekend, werking niet bevestigd";
  }
  if (stand === "verouderd") return "bewijs is te oud";
  if (stand === "demo") return "voorbeeldwaarden, niet van dit toestel";
  if (stand === "geweigerd") return "toegang geweigerd";
  const delen = [];
  if (r.activity === "active") delen.push("actief");
  else if (r.activity === "inactive") delen.push("niet actief");
  else if (r.activity === "blocked") delen.push("geblokkeerd");
  if (r.capture === "on") delen.push("wordt opgenomen");
  else if (r.capture === "off") delen.push("niet opgenomen");
  if (r.scope === "shared") delen.push("gedeeld met het andere toestel");
  else if (r.scope === "local") delen.push("alleen dit toestel");
  return delen.join(", ") || "gemeten";
}

function metriekStand(m) {
  if (m?.versheid === "demo") return "demo";
  if (m?.versheid === "stale") return "verouderd";
  if (m?.versheid !== "fresh" || typeof m?.value !== "number" || !Number.isFinite(m.value)) return "onbekend";
  return "online";
}

function legeRij(kind) {
  return { kind, naam: RESOURCE_NAAM[kind] ?? kind, stand: "onbekend", label: standLabel("onbekend"), detail: "geen bewezen status" };
}

/** Compact projection for the Apparatuur tab. Only read-only fields are exposed. */
export function maakApparatuurBeeld(projectie) {
  const p = projectie && typeof projectie === "object" ? projectie : null;
  const staat = p?.staat === "observed" ? "online" : p?.staat === "stale" ? "verouderd" : p?.staat === "demo" ? "demo" : "onbekend";
  const resources = Array.isArray(p?.resources) ? p.resources : [], metrics = Array.isArray(p?.metrics) ? p.metrics : [];
  const rijen = Object.keys(RESOURCE_NAAM).map((kind) => {
    const r = resources.find((x) => x?.kind === kind);
    if (!r) return legeRij(kind);
    const stand = resourceStand(r);
    return { kind, naam: RESOURCE_NAAM[kind], stand, label: standLabel(stand), detail: resourceDetail(r, stand) };
  });
  const meters = Object.keys(METRIEK_NAAM).map((kind) => {
    const m = metrics.find((x) => x?.kind === kind), stand = m ? metriekStand(m) : "onbekend";
    return {
      kind, naam: METRIEK_NAAM[kind], stand, label: standLabel(stand),
      waarde: stand === "online" ? m.value : null, eenheid: typeof m?.unit === "string" ? m.unit : "",
    };
  });
  return {
    staat, label: standLabel(staat),
    toelichting: staat === "online" ? "Gemeten met een verse bron."
      : staat === "verouderd" ? "Laatste bewijs is te oud; niets wordt als actueel getoond."
      : staat === "demo" ? "Alleen voorbeeldwaarden; niet van dit toestel." : "Geen bewezen bron; status onbekend.",
    bron: typeof p?.source === "string" ? p.source : "unavailable",
    toestel: p?.device === "this-device" ? "dit toestel" : p?.device === "paired-peer" ? "het andere toestel" : p?.device === "demo" ? "voorbeeld" : "onbekend",
    asOf: Number.isFinite(p?.asOf) ? p.asOf : null,
    live: p?.live === true, bediening: false,
    rijen, meters,
  };
}

/** Same rows for a screen reader or a plain text log. */
export function apparatuurTekst(beeld) {
  const b = beeld && typeof beeld === "object" ? beeld : maakApparatuurBeeld(null);
  const regels = [`Apparatuur (${b.label}): ${b.toelichting}`];
  for (const r of b.rijen ?? []) regels.push(`${r.naam}: ${r.label} — ${r.detail}`);
  for (const m of b.meters ?? []) regels.push(`${m.naam}: ${m.waarde === null ? m.label : `${m.waarde}${m.eenheid}`}`);
  return regels.join("\n");
}
