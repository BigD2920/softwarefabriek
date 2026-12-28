import { chairPriority } from "../response-guard.js";
import { memberKey } from "../council-round.js";

const RUST_MANAGER_MS = 60 * 60 * 1000;
// "Tijdslimiet" is een trage AI, geen AI zonder verbruik.
const LIMIET_RE = /(?<!tijds)limiet|quota|\b429\b|rate.?limit|usage limit|hit your limit|too many requests|resets?\s+(?:in|at)/i;

export function isLimietFout(error) {
  return LIMIET_RE.test(String(error ?? ""));
}

function getNow(now) {
  if (now instanceof Date) return now.getTime();
  const n = Number(now);
  return Number.isFinite(n) ? n : Date.now();
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function defaultInzet() {
  return { aantal: 0, som: 0 };
}

function defaultDuim() {
  return { aantal: 0, som: 0 };
}

function rustTotVanFout(error, nowMs) {
  const text = String(error ?? "");
  const match = text.match(/resets?\s+in\s+((?:\d+\s*h)?\s*(?:\d+\s*m)?\s*(?:\d+\s*s)?)/i);
  if (match) {
    const stuk = match[1] || "";
    const uren = Number((stuk.match(/(\d+)\s*h/i) || [])[1] || 0);
    const minuten = Number((stuk.match(/(\d+)\s*m/i) || [])[1] || 0);
    const seconden = Number((stuk.match(/(\d+)\s*s/i) || [])[1] || 0);
    const totaalMs = ((uren * 60 + minuten) * 60 + seconden) * 1000;
    if (totaalMs > 0) return nowMs + totaalMs;
  }
  return nowMs + RUST_MANAGER_MS;
}

export function ensureAssistent(data) {
  if (!data || typeof data !== "object") return null;
  const root = data.assistent && typeof data.assistent === "object" && !Array.isArray(data.assistent)
    ? data.assistent
    : (data.assistent = {});

  if (typeof root.naam !== "string" || !root.naam.trim()) root.naam = "Nova";
  root.naam = root.naam.trim().slice(0, 20);

  const aan = root.aan && typeof root.aan === "object" && !Array.isArray(root.aan) ? root.aan : (root.aan = {});
  aan.stem = aan.stem !== false;
  aan.luisterenBijOpstarten = aan.luisterenBijOpstarten === true;
  aan.wakkerWoord = aan.wakkerWoord !== false;

  const managersGebruik = root.managersGebruik && typeof root.managersGebruik === "object" && !Array.isArray(root.managersGebruik)
    ? root.managersGebruik
    : (root.managersGebruik = {});
  if (typeof managersGebruik.dag !== "string") managersGebruik.dag = "";
  managersGebruik.claude = Number.isFinite(Number(managersGebruik.claude)) ? Math.max(0, Math.floor(Number(managersGebruik.claude))) : 0;
  managersGebruik.agy = Number.isFinite(Number(managersGebruik.agy)) ? Math.max(0, Math.floor(Number(managersGebruik.agy))) : 0;

  const managerRust = root.managerRust && typeof root.managerRust === "object" && !Array.isArray(root.managerRust)
    ? root.managerRust
    : (root.managerRust = {});
  managerRust.claude = typeof managerRust.claude === "string" ? managerRust.claude : "";
  managerRust.agy = typeof managerRust.agy === "string" ? managerRust.agy : "";

  root.maxPerDag = Number.isFinite(Number(root.maxPerDag)) ? clamp(Math.floor(Number(root.maxPerDag)), 1, 100) : 10;
  root.agyToegestaan = root.agyToegestaan === true;

  const inzet = root.inzet && typeof root.inzet === "object" && !Array.isArray(root.inzet) ? root.inzet : (root.inzet = {});
  for (const [key, value] of Object.entries(inzet)) {
    const safe = value && typeof value === "object" && !Array.isArray(value) ? value : defaultInzet();
    inzet[key] = {
      aantal: Number.isFinite(Number(safe.aantal)) ? Math.max(0, Number(safe.aantal)) : 0,
      som: Number.isFinite(Number(safe.som)) ? clamp(Number(safe.som), 0, Number.MAX_SAFE_INTEGER) : 0,
    };
  }

  const duim = root.duim && typeof root.duim === "object" && !Array.isArray(root.duim) ? root.duim : (root.duim = {});
  for (const [key, value] of Object.entries(duim)) {
    const safe = value && typeof value === "object" && !Array.isArray(value) ? value : defaultDuim();
    duim[key] = {
      aantal: Number.isFinite(Number(safe.aantal)) ? Math.max(0, Math.floor(Number(safe.aantal))) : 0,
      som: Number.isFinite(Number(safe.som)) ? clamp(Number(safe.som), -9999, 9999) : 0,
    };
  }

  return root;
}

function healthIsResting(health, key, nowMs) {
  if (!health || typeof health !== "object") return false;
  const entry = health[key];
  const until = Number(entry?.until || 0);
  return Number.isFinite(until) && until > nowMs;
}

function hasProviderKey(runtime, provider) {
  const providers = asArray(runtime?.providers);
  const info = providers.find((item) => item?.id === provider);
  return !!info?.has_key;
}

function normalizeCloudMember(member) {
  if (!member || typeof member !== "object") return null;
  const provider = cleanText(member.provider);
  const model = cleanText(member.model);
  if (!provider || !model) return null;
  return { kind: "cloud", provider, model, key: `${provider}|${model}` };
}

export function candidates(data, runtime, now = Date.now()) {
  const nowMs = getNow(now);
  const prefs = data?.preferences && typeof data.preferences === "object" ? data.preferences : {};
  const health = prefs.health && typeof prefs.health === "object" ? prefs.health : {};
  const out = [];
  const seen = new Set();

  const add = (member) => {
    if (!member) return;
    const dedupeKey = member.kind === "ollama" ? `ollama|${member.model}` : member.key;
    if (seen.has(dedupeKey)) return;
    if (healthIsResting(health, dedupeKey, nowMs)) return;
    seen.add(dedupeKey);
    out.push(member);
  };

  for (const raw of asArray(prefs.councilMembers)) {
    const member = normalizeCloudMember(raw);
    if (member && hasProviderKey(runtime, member.provider)) add(member);
  }
  for (const raw of asArray(prefs.bench)) {
    const member = normalizeCloudMember(raw);
    if (member && hasProviderKey(runtime, member.provider)) add(member);
  }
  for (const modelName of asArray(runtime?.models?.ollama)) {
    const model = cleanText(modelName);
    if (!model) continue;
    add({ kind: "ollama", provider: "ollama", model, key: `ollama|${model}` });
  }

  return out;
}

export function scoreModel(data, member) {
  const key = member?.kind === "ollama" ? `ollama|${cleanText(member?.model)}` : memberKey(member || {});
  const metrics = asArray(data?.metrics)
    .filter((m) => `${m?.provider || ""}|${m?.model || ""}` === key)
    .slice(0, 30);

  const okCount = metrics.filter((m) => m?.ok).length;
  const total = metrics.length;
  const betrouwbaarheidRatio = (okCount + 3 * 0.7) / (total + 3);
  const betrouwbaarheid = clamp(betrouwbaarheidRatio * 40, 0, 40);

  const tijden = metrics.filter((m) => m?.ok && Number.isFinite(Number(m?.ms))).map((m) => Number(m.ms));
  const mediaanMs = median(tijden);
  let opTijd = 12.5;
  if (mediaanMs !== null) {
    if (mediaanMs <= 2000) opTijd = 25;
    else if (mediaanMs >= 20000) opTijd = 0;
    else opTijd = 25 * (1 - (mediaanMs - 2000) / (20000 - 2000));
  }

  const inzetState = data?.assistent?.inzet?.[key] || defaultInzet();
  const inzetGemiddelde = inzetState.aantal > 0 ? clamp(inzetState.som / inzetState.aantal, 0, 1) : 0.5;
  const inzet = inzetGemiddelde * 20;

  const kwaliteitWaarde = clamp(Number(chairPriority(member)) || 0, 0, 100);
  const kwaliteit = (kwaliteitWaarde / 100) * 15;

  const duimState = data?.assistent?.duim?.[key] || defaultDuim();
  const duim = clamp((Number(duimState.som) || 0) * 3, -9, 9);

  const score = clamp(Math.round((betrouwbaarheid + opTijd + inzet + kwaliteit + duim) * 100) / 100, 0, 100);
  return {
    score,
    onderdelen: {
      betrouwbaarheid: Math.round(betrouwbaarheid * 100) / 100,
      opTijd: Math.round(opTijd * 100) / 100,
      inzet: Math.round(inzet * 100) / 100,
      kwaliteit: Math.round(kwaliteit * 100) / 100,
      duim: Math.round(duim * 100) / 100,
      metingen: total,
      mediaanMs,
    },
  };
}

export function rankStandIns(data, runtime, now = Date.now()) {
  const list = candidates(data, runtime, now);
  return list
    .map((member) => {
      const scored = scoreModel(data, member);
      return {
        ...member,
        score: scored.score,
        onderdelen: scored.onderdelen,
        chairPriority: clamp(Number(chairPriority(member)) || 0, 0, 100),
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.chairPriority !== a.chairPriority) return b.chairPriority - a.chairPriority;
      return `${a.provider}|${a.model}`.localeCompare(`${b.provider}|${b.model}`);
    });
}

export function pickStandIn(data, runtime, now = Date.now()) {
  const ranked = rankStandIns(data, runtime, now);
  if (!ranked.length) return null;
  const besteSterke = ranked.find((item) => item.chairPriority >= 50);
  return besteSterke || ranked[0];
}

function weigeringScore(antwoord) {
  const text = cleanText(antwoord).toLowerCase();
  if (!text) return 1;
  const patronen = [
    "ik weet het niet",
    "ik kan dat niet",
    "kan ik niet",
    "geen antwoord",
    "niet zeker",
    "geen idee",
    "sorry",
  ];
  return patronen.some((p) => text.includes(p)) ? 1 : 0;
}

export function effortOf(answer, vraag = "") {
  const text = cleanText(answer);
  if (!text) return 0;

  const woorden = text ? text.split(/\s+/).length : 0;
  const zinnen = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean).length;
  const vraagWoorden = cleanText(vraag).split(/\s+/).filter(Boolean).length;

  let score = 0.15;
  score += Math.min(0.45, woorden / 80);
  score += Math.min(0.2, Math.max(0, zinnen - 1) * 0.05);
  if (vraagWoorden > 0 && woorden >= Math.min(20, vraagWoorden)) score += 0.1;
  if (/\d/.test(text) || /https?:\/\//i.test(text)) score += 0.05;
  if (woorden < 4) score -= 0.2;
  if (weigeringScore(text)) score -= 0.45;

  return clamp(Math.round(score * 1000) / 1000, 0, 1);
}

export function recordEffort(data, member, answer, vraag = "") {
  const assistent = ensureAssistent(data);
  if (!assistent || !member) return 0;
  const key = member?.kind === "ollama" ? `ollama|${cleanText(member?.model)}` : memberKey(member);
  const value = effortOf(answer, vraag);
  const current = assistent.inzet[key] || defaultInzet();
  assistent.inzet[key] = {
    aantal: current.aantal + 1,
    som: clamp(current.som + value, 0, 1000000),
  };
  return value;
}

export function recordThumb(data, member, waarde) {
  const assistent = ensureAssistent(data);
  if (!assistent || !member) return 0;
  const key = member?.kind === "ollama" ? `ollama|${cleanText(member?.model)}` : memberKey(member);
  const duim = clamp(Number(waarde) || 0, -1, 1);
  if (!duim) return assistent.duim[key]?.som || 0;
  const current = assistent.duim[key] || defaultDuim();
  assistent.duim[key] = {
    aantal: current.aantal + 1,
    som: clamp(current.som + duim, -100000, 100000),
  };
  return assistent.duim[key].som;
}

function dagString(nowMs) {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function ensureDag(data, nowMs) {
  const assistent = ensureAssistent(data);
  const vandaag = dagString(nowMs);
  if (assistent.managersGebruik.dag !== vandaag) {
    assistent.managersGebruik.dag = vandaag;
    assistent.managersGebruik.claude = 0;
    assistent.managersGebruik.agy = 0;
  }
  return assistent;
}

function managerRustMs(assistent, id) {
  const raw = assistent?.managerRust?.[id];
  const ms = Date.parse(raw || "");
  return Number.isFinite(ms) ? ms : 0;
}

export function managerAvailable(data, id, runtime, now = Date.now()) {
  const managerId = id === "agy" ? "agy" : "claude";
  const nowMs = getNow(now);
  const assistent = ensureDag(data, nowMs);

  if (managerId === "agy" && !assistent.agyToegestaan) {
    return { ok: false, reden: "Antigravity is niet toegestaan." };
  }

  const cli = asArray(runtime?.cli).find((item) => item?.tool === managerId);
  if (!cli?.available) {
    return { ok: false, reden: `${managerId === "claude" ? "Claude" : "Antigravity"} is niet beschikbaar op deze pc.` };
  }

  const rustTot = managerRustMs(assistent, managerId);
  if (rustTot > nowMs) {
    return { ok: false, reden: `Rust tot ${new Date(rustTot).toLocaleString("nl-BE")}.`, rustTot: new Date(rustTot).toISOString() };
  }

  const gebruikt = Number(assistent.managersGebruik[managerId] || 0);
  const maxPerDag = Number(assistent.maxPerDag || 10);
  if (gebruikt >= maxPerDag) {
    return { ok: false, reden: `Dagmaximum bereikt (${gebruikt}/${maxPerDag}).` };
  }

  return { ok: true, reden: "Beschikbaar." };
}

export function noteManagerResult(data, id, result = {}, now = Date.now()) {
  const managerId = id === "agy" ? "agy" : "claude";
  const nowMs = getNow(now);
  const assistent = ensureDag(data, nowMs);

  assistent.managersGebruik[managerId] = Number(assistent.managersGebruik[managerId] || 0) + 1;

  const ok = !!result?.ok;
  const error = String(result?.error ?? "");

  if (!ok && isLimietFout(error)) {
    assistent.managerRust[managerId] = new Date(rustTotVanFout(error, nowMs)).toISOString();
  } else if (ok) {
    const rustTot = managerRustMs(assistent, managerId);
    if (rustTot <= nowMs) assistent.managerRust[managerId] = "";
  }

  return {
    gebruikt: assistent.managersGebruik[managerId],
    maxPerDag: assistent.maxPerDag,
    rustTot: assistent.managerRust[managerId] || "",
  };
}

/** Leest `agy usage --json`: per modelgroep telt het krapste venster dat aan staat. */
export function parseAgyUsage(json) {
  return asArray(json?.command?.data?.groups).flatMap((group) => {
    const open = asArray(group?.buckets).filter((b) => b?.disabled !== true && Number.isFinite(b?.remaining_fraction));
    if (!open.length) return [];
    const krapst = open.reduce((a, b) => (b.remaining_fraction < a.remaining_fraction ? b : a));
    return [{
      naam: cleanText(group.name) || "Antigravity",
      procent: Math.round(clamp(krapst.remaining_fraction, 0, 1) * 100),
      reset: cleanText(krapst.reset_time),
    }];
  });
}

/**
 * Antigravity zonder tegoed krijgt rust tot het eerste moment waarop weer een modelgroep vol is.
 * Zolang één groep nog tegoed heeft, blijft hij beschikbaar. Geeft de einddatum terug, of "".
 */
export function noteAgyUsage(data, groepen, now = Date.now()) {
  const assistent = ensureAssistent(data);
  const lijst = asArray(groepen);
  if (!assistent || !lijst.length) return assistent?.managerRust.agy || "";
  const nowMs = getNow(now);
  if (lijst.some((g) => g.procent > 0)) {
    assistent.managerRust.agy = "";
    return "";
  }
  const resets = lijst.map((g) => Date.parse(g.reset)).filter((ms) => ms > nowMs);
  assistent.managerRust.agy = new Date(resets.length ? Math.min(...resets) : nowMs + RUST_MANAGER_MS).toISOString();
  return assistent.managerRust.agy;
}
