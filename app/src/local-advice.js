// Lokale modellen adviseren - ES-module, geen imports
// Licenties gecontroleerd op de modelpagina van Ollama (bestand `license` in de tag): Apache-2.0.

const LOCAL_MODELS = Object.freeze([
  {
    tag: "qwen3.5:4b",
    maker: "Alibaba",
    taak: "Snelle, eenvoudige taken",
    downloadGB: 3.3,
    geheugenGB: 4.5,
    licentie: "Apache-2.0",
    bron: "https://ollama.com/library/qwen3.5",
    gecontroleerd: "2026-12-29"
  },
  {
    tag: "qwen3.5:9b",
    maker: "Alibaba",
    taak: "Agenttaken en code",
    downloadGB: 6.6,
    geheugenGB: 8,
    licentie: "Apache-2.0",
    bron: "https://ollama.com/library/qwen3.5",
    gecontroleerd: "2026-12-29"
  },
  {
    tag: "gemma4:12b",
    maker: "Google",
    taak: "Controleren en tekst",
    downloadGB: 7.7,
    geheugenGB: 10,
    licentie: "Apache-2.0",
    bron: "https://ollama.com/library/gemma4",
    gecontroleerd: "2026-12-29"
  }
]);

const isKnown = (value) => Number.isFinite(value) && value >= 0;

// Pc-gegevens zoals de app ze op deze pc leest: werkgeheugen, videogeheugen en vrije schijfruimte.
// Onbekend, leeg of ongeldig blijft undefined, zodat de indeling "onbekend" zegt en nooit gokt.
function normaliseerPcGegevens(ruw) {
  const bron = ruw && typeof ruw === "object" ? ruw : {};
  const kies = (...namen) => {
    for (const naam of namen) {
      const waarde = bron[naam];
      if (typeof waarde === "number" && Number.isFinite(waarde) && waarde >= 0) return waarde;
    }
    return undefined;
  };
  return {
    ramGB: kies("ramGB", "ram_gb"),
    vramGB: kies("vramGB", "vram_gb"),
    freeDiskGB: kies("freeDiskGB", "vrije_schijf_gb", "free_disk_gb")
  };
}

// Deelt een model in voor deze pc. Onbekend geheugen geeft "onbekend", geen gok.
function classifyModel(model, pc) {
  const { ramGB, vramGB, freeDiskGB } = pc;
  const { downloadGB, geheugenGB } = model;

  if (isKnown(freeDiskGB) && freeDiskGB < downloadGB) return "past niet";
  if (isKnown(vramGB) && vramGB >= geheugenGB) return "past goed";
  if (!isKnown(ramGB)) return "onbekend";
  // 4 GB extra voor Windows en andere programma's.
  if (ramGB >= geheugenGB + 4) return "kan traag zijn";
  if (!isKnown(vramGB)) return "onbekend";
  return "past niet";
}
function adviseModels(pc) {
  const result = [];
  for (const model of LOCAL_MODELS) {
    const status = classifyModel(model, pc);
    result.push({ ...model, status });
  }
  return result;
}

// Werker en Controleur komen altijd van verschillende makers.
function suggestDuo(pc) {
  const passend = adviseModels(pc)
    .filter((model) => model.status === "past goed")
    .sort((a, b) => b.geheugenGB - a.geheugenGB);
  const werker = passend.find((model) => model.maker === "Alibaba");
  const controleur = passend.find((model) => model.maker !== "Alibaba");
  return werker && controleur ? { werker: werker.tag, controleur: controleur.tag } : null;
}

// Korte adviesregel voor het Duo-scherm. Zonder pc-gegevens geen gok.
function duoAdvies(pc) {
  const p = normaliseerPcGegevens(pc);
  if (!isKnown(p.ramGB) && !isKnown(p.vramGB) && !isKnown(p.freeDiskGB)) {
    return "Pc-gegevens onbekend: nog geen advies welk duo op deze pc past.";
  }
  const duo = suggestDuo(p);
  return duo
    ? `Advies voor deze pc: Werker ${duo.werker}, Controleur ${duo.controleur}.`
    : "Geen duo van twee verschillende makers past goed op deze pc.";
}

export { LOCAL_MODELS, classifyModel, adviseModels, suggestDuo, normaliseerPcGegevens, duoAdvies };
