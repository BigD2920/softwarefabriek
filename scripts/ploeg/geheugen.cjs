// Geheugenrem voor de ploeg: leest vrij RAM en vrij uitdeelbaar geheugen (Win32_OperatingSystem).
// Twee grenzen per soort (stoppen en hoger hervatten) voorkomen schakelen. Kan het niet lezen, dan telt het als vol.
// Grenzen per pc instelbaar in <thuis>/ao/porren.json, bijvoorbeeld:
//   {"geheugenMB": 900, "geheugenHervatMB": 1400, "virtueelStopMB": 1500, "virtueelHervatMB": 2500}
//   of {"geheugen": {"ramStopMB": 900, "ramHervatMB": 1400, "vrijStopMB": 1500, "vrijHervatMB": 2500}}
const { spawnSync, execFile } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const STANDAARD = Object.freeze({
  ramStopMB: 900,
  ramHervatMB: 1400,
  vrijStopMB: 1500,
  vrijHervatMB: 2500,
});
const PS_CMD = "$o = Get-CimInstance Win32_OperatingSystem; if ($o) { \"$($o.FreePhysicalMemory) $($o.FreeVirtualMemory)\" }";
const LOKAAL = /(ollama|hermes|lokaal|local|qwen)/i;

function num(v, fallback) {
  const n = Number(v);
  return v !== null && v !== undefined && v !== "" && Number.isFinite(n) && n > 0 ? n : fallback;
}

function grenzen(inst = {}) {
  const g = inst?.geheugen && typeof inst.geheugen === "object" ? inst.geheugen : {};
  const ramStopMB = num(g.ramStopMB ?? inst?.ramStopMB ?? inst?.geheugenMB, STANDAARD.ramStopMB);
  const ramHervatMB = Math.max(
    ramStopMB,
    num(g.ramHervatMB ?? inst?.ramHervatMB ?? inst?.geheugenHervatMB, Math.max(STANDAARD.ramHervatMB, ramStopMB + 500)),
  );
  const vrijStopMB = num(g.vrijStopMB ?? inst?.vrijStopMB ?? inst?.virtueelStopMB, STANDAARD.vrijStopMB);
  const vrijHervatMB = Math.max(
    vrijStopMB,
    num(g.vrijHervatMB ?? inst?.vrijHervatMB ?? inst?.virtueelHervatMB, Math.max(STANDAARD.vrijHervatMB, vrijStopMB + 1000)),
  );
  return { ramStopMB, ramHervatMB, vrijStopMB, vrijHervatMB };
}

function parseMeting(uit) {
  const tekst = String(uit ?? "").trim();
  if (!tekst) return { ok: false, ramMB: 0, vrijMB: 0, fout: "geen uitvoer" };
  let ramKB, vrijKB;
  if (tekst.startsWith("{")) {
    try {
      const j = JSON.parse(tekst);
      ramKB = Number(j.FreePhysicalMemory);
      vrijKB = Number(j.FreeVirtualMemory);
    } catch {
      return { ok: false, ramMB: 0, vrijMB: 0, fout: "ongeldige JSON" };
    }
  } else {
    const m = /(\d+)\s+(\d+)/.exec(tekst);
    if (!m) return { ok: false, ramMB: 0, vrijMB: 0, fout: "getallen ontbreken" };
    ramKB = Number(m[1]);
    vrijKB = Number(m[2]);
  }
  if (!Number.isFinite(ramKB) || !Number.isFinite(vrijKB) || ramKB < 0 || vrijKB < 0) {
    return { ok: false, ramMB: 0, vrijMB: 0, fout: "ongeldige waarden" };
  }
  return { ok: true, ramMB: Math.floor(ramKB / 1024), vrijMB: Math.floor(vrijKB / 1024) };
}

function leesGeheugen(opties = {}) {
  if ((opties.platform ?? process.platform) !== "win32") {
    return { ok: false, ramMB: 0, vrijMB: 0, fout: "alleen Windows wordt ondersteund" };
  }
  const r = spawnSync("powershell.exe", ["-NoProfile", "-Command", PS_CMD], {
    encoding: "utf8",
    windowsHide: true,
    timeout: opties.timeout ?? 15_000,
  });
  if (r.error || r.status !== 0) {
    return { ok: false, ramMB: 0, vrijMB: 0, fout: r.error?.message || (r.stderr || "").trim() || `exit ${r.status}` };
  }
  return parseMeting(r.stdout);
}

function leesGeheugenAsync(opties = {}) {
  if ((opties.platform ?? process.platform) !== "win32") {
    return Promise.resolve({ ok: false, ramMB: 0, vrijMB: 0, fout: "alleen Windows wordt ondersteund" });
  }
  return new Promise((klaar) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-Command", PS_CMD],
      { encoding: "utf8", windowsHide: true, timeout: opties.timeout ?? 15_000 },
      (err, stdout) => {
        if (err) return klaar({ ok: false, ramMB: 0, vrijMB: 0, fout: err.message });
        klaar(parseMeting(stdout));
      },
    );
  });
}

function standaardInstPad() {
  return path.join(os.homedir(), "ao", "porren.json");
}

function leesInstellingen(pad = standaardInstPad()) {
  try {
    return JSON.parse(fs.readFileSync(pad, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return {};
  }
}

function leesStaat(pad) {
  if (!pad) return false;
  try {
    const j = JSON.parse(fs.readFileSync(pad, "utf8").replace(/^\uFEFF/, ""));
    return j?.krap === true;
  } catch {
    return false;
  }
}

function schrijfStaat(pad, data) {
  if (!pad) return;
  try {
    fs.writeFileSync(pad, JSON.stringify(data));
  } catch { /* schrijfprobleem mag de geheugenrem nooit uitschakelen */ }
}

function beslis(g, m, wasKrap = false) {
  if (!m || m.ok !== true || !Number.isFinite(m.ramMB) || !Number.isFinite(m.vrijMB) || m.ramMB < 0 || m.vrijMB < 0) {
    return true;
  }
  if (m.ramMB < g.ramStopMB || m.vrijMB < g.vrijStopMB) return true;
  if (wasKrap && (m.ramMB < g.ramHervatMB || m.vrijMB < g.vrijHervatMB)) return true;
  return false;
}

function redenVan(g, m, krap) {
  if (!krap) return "";
  if (!m || m.ok !== true) return "geheugen niet leesbaar";
  return `te weinig geheugen (RAM ${m.ramMB} MB, uitdeelbaar ${m.vrijMB} MB; grenzen ${g.ramStopMB}/${g.ramHervatMB} en ${g.vrijStopMB}/${g.vrijHervatMB} MB)`;
}

function maakBewaker({ lees = leesGeheugen, inst, instPad, staatPad, alleenLezen = false, cacheMs = 0, nu = Date.now } = {}) {
  let wasKrap = leesStaat(staatPad);
  let laatst = null;
  let laatstTijd = 0;

  const huidigeGrenzen = () => grenzen(instPad ? { ...inst, ...leesInstellingen(instPad) } : inst);

  function verwerk(m) {
    const g = huidigeGrenzen();
    wasKrap = beslis(g, m, wasKrap);
    laatst = {
      krap: wasKrap,
      ok: Boolean(m?.ok),
      ramMB: m?.ok ? m.ramMB : 0,
      vrijMB: m?.ok ? m.vrijMB : 0,
      grenzen: g,
      reden: redenVan(g, m, wasKrap),
    };
    laatstTijd = nu();
    if (!alleenLezen) schrijfStaat(staatPad, { krap: wasKrap, ramMB: laatst.ramMB, vrijMB: laatst.vrijMB, tijd: laatstTijd });
    return laatst;
  }

  function meet(vers = false) {
    if (!vers && laatst && cacheMs > 0 && nu() - laatstTijd < cacheMs) return laatst;
    return verwerk(lees());
  }

  return {
    meet,
    verwerk,
    krap: (vers = false) => meet(vers).krap,
    stand: () => laatst ?? meet(false),
    resetCache: () => { laatstTijd = 0; },
  };
}

function isLokaalGesprek(s) {
  return LOKAAL.test(`${s?.h ?? ""} ${s?.n ?? ""}`);
}

const LOKAAL_VERS_MS = 60_000;

// Fail-closed controle voor het loslaten van het lokale Ollama-model:
// vereist expliciete toestemming, een verse tijdstempel en expliciet geen lopende vraag of taak.
function magLokaalSlapen(status, nu = Date.now(), toegestaan = false) {
  if (toegestaan !== true) return false;
  if (!status || typeof status !== "object") return false;
  if (!Number.isFinite(status.tijd) || !Number.isFinite(nu)) return false;
  const leeftijd = nu - status.tijd;
  if (leeftijd < 0 || leeftijd >= LOKAAL_VERS_MS) return false;
  if (status.pauze === true) return false;
  if (status.vraagLoopt !== false) return false;
  if (status.bezig === true || Boolean(status.taak)) return false;
  return true;
}

// Laat stilstaande AI's één voor één slapen zolang het geheugen krap is: alleen bij expliciete opt-in (`toegestaan: true`).
// Zonder toestemming blijft deze functie strikt read-only en stopt ze niets. Bezige of onbekende AI's worden nooit gestopt.
async function maakPlaats({
  krap,
  sessies = [],
  isBezig = () => true,
  magSlapen = () => false,
  laatSlapen,
  slaapLokaal,
  wacht,
  hercheckPogingen = 1,
  toegestaan = false,
} = {}) {
  const gestopt = [];
  let lokaalGestopt = false;
  let nogKrap = Boolean(krap(true));
  if (!nogKrap) return { gestopt, lokaalGestopt, krap: false };
  if (toegestaan !== true) return { gestopt, lokaalGestopt, krap: true, overgeslagen: "geen-toestemming" };

  const veiligBezig = (x) => {
    try { return Boolean(isBezig(x)); } catch { return true; }
  };
  const veiligMagSlapen = (x) => {
    try { return Boolean(magSlapen(x)); } catch { return false; }
  };
  const pogingen = Math.max(1, Math.floor(Number(hercheckPogingen) || 1));
  async function wachtOpRuimte() {
    for (let i = 0; i < pogingen; i++) {
      if (wacht) await wacht();
      nogKrap = Boolean(krap(true));
      if (!nogKrap) return false;
    }
    return true;
  }

  if (slaapLokaal) {
    lokaalGestopt = Boolean(await slaapLokaal());
    if (lokaalGestopt) {
      if (!(await wachtOpRuimte())) return { gestopt, lokaalGestopt, krap: false };
    }
  }

  const kandidaten = sessies
    .filter((x) => !veiligBezig(x) && veiligMagSlapen(x))
    .sort((a, b) => Number(isLokaalGesprek(b)) - Number(isLokaalGesprek(a)));

  for (const x of kandidaten) {
    if (!nogKrap) break;
    if (veiligBezig(x) || !veiligMagSlapen(x)) continue;
    if (laatSlapen && (await laatSlapen(x))) {
      gestopt.push(x);
      await wachtOpRuimte();
    }
  }
  return { gestopt, lokaalGestopt, krap: nogKrap };
}

module.exports = {
  STANDAARD,
  LOKAAL_VERS_MS,
  grenzen,
  parseMeting,
  leesGeheugen,
  leesGeheugenAsync,
  standaardInstPad,
  leesInstellingen,
  beslis,
  redenVan,
  maakBewaker,
  isLokaalGesprek,
  magLokaalSlapen,
  maakPlaats,
};
