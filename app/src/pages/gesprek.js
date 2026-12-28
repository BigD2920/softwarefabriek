// Gesprek-pagina: rustige spraakassistent met wekwoord, lokale spraakherkenning en invallers.
// De lus blijft draaien als een andere pagina open is; tekenen gebeurt alleen als Gesprek zichtbaar is.

import { esc as standaardEsc } from "../ui/components.js";
import { isSubmitEnter } from "../a11y.js";
import {
  createVoiceRuntime,
  speakText as spreekMetStem,
  cancelSpeech as stopStem,
} from "../voice.js";
import { makeAsk, personalContext } from "../council-chat.js";
import { messagesToPrompt } from "../council-round.js";
import { refreshConnections } from "../connections.js";
import { matchWake } from "../assistent/wekwoord.js";
import { startMic as startMicEcht, transcribe as transcribeEcht } from "../assistent/microfoon.js";

const VERVOLG_MS = 20000;
const TOESTANDEN = ["uit", "slaapt", "luistert", "denkt", "spreekt"];
const MODULE_FUNCTIES = [
  "ensureAssistent", "candidates", "scoreModel", "rankStandIns", "pickStandIn",
  "managerAvailable", "noteManagerResult", "parseAgyUsage", "noteAgyUsage", "answerQuestion",
  "recordThumb", "recordEffort", "effortOf", "classifyQuestion", "buildMessages",
];

export function luistertBijOpstarten(assist) {
  if (!assist || typeof assist !== "object") return false;
  if (assist.aan && typeof assist.aan === "object") return assist.aan.luisterenBijOpstarten === true;
  return assist.automatischLuisteren === true || assist.autoStart === true ||
    assist.autoListen === true || assist.automatisch === true;
}

export function zetLuistertBijOpstarten(assist, aan) {
  if (!assist || typeof assist !== "object") return;
  if (assist.aan && typeof assist.aan === "object") {
    assist.aan.luisterenBijOpstarten = !!aan;
    return;
  }
  const sleutel = ["automatischLuisteren", "autoStart", "autoListen", "automatisch"].find(k => k in assist);
  if (sleutel) {
    assist[sleutel] = !!aan;
    return;
  }
  assist.aan = { stem: true, luisterenBijOpstarten: !!aan, wakkerWoord: true };
}

export function createGesprek(deps = {}) {
  return {
    deps: { ...deps },
    toestand: "uit",
    sessie: 0,
    naam: "Nova",
    laatsteVraag: "",
    laatsteAntwoord: "",
    laatsteDoor: "",
    laatsteLid: null,
    niveau: "",
    melding: "",
    invaller: "",
    fout: "",
    stappen: [],
    historie: [],
    duim: null,
    vervolgTimer: null,
    mic: null,
    micLevel: 0,
    sampleRate: 16000,
    sttStatus: null,
    sttLaden: false,
    sttBezig: false,
    sttProgress: "",
    sttFout: "",
    agyUsage: null,
    agyBezig: false,
    agyFout: "",
    typDraft: "",
    transcribeBezig: false,
    modules: {},
    modulesReady: false,
    modulesLoading: null,
    modulesLoadingDone: false,
    modulesLaadVersie: 0,
    spraakRt: createVoiceRuntime(),
    stopSpraak: null,
  };
}

function moduleFn(rt, naam) {
  const d = rt?.deps || {};
  if (typeof d[naam] === "function") return d[naam];
  if (typeof rt?.modules?.[naam] === "function") return rt.modules[naam];
  return null;
}

async function ensureModules(rt) {
  const d = rt.deps || {};
  rt.modules ??= {};
  if (rt.modulesLoadingDone) return rt.modules;
  const ontbreekt = MODULE_FUNCTIES.filter(k => typeof d[k] !== "function" && typeof rt.modules[k] !== "function");
  if (!ontbreekt.length) {
    rt.modulesLoadingDone = true;
    rt.modulesReady = true;
    return rt.modules;
  }
  if (!rt.modulesLoading) {
    rt.modulesLoading = (async () => {
      try {
        const [router, bezetting, motor] = await Promise.all([
          import("../assistent/router.js"),
          import("../assistent/bezetting.js"),
          import("../assistent/motor.js"),
        ]);
        let geladen = 0;
        for (const mod of [router, bezetting, motor]) {
          for (const [k, v] of Object.entries(mod)) {
            if (typeof v === "function") {
              rt.modules[k] = v;
              geladen++;
            }
          }
        }
        if (geladen) rt.modulesLaadVersie = (rt.modulesLaadVersie || 0) + 1;
      } catch {
        // In een losse test kunnen de andere assistent-modules ontbreken; de UI blijft werken.
      }
      rt.modulesLoadingDone = true;
      rt.modulesReady = true;
    })();
  }
  await rt.modulesLoading;
  return rt.modules;
}

function isZichtbaar(rt) {
  const d = rt?.deps || {};
  if (typeof d.isVisible === "function") return !!d.isVisible();
  if (typeof document === "undefined") return true;
  return !!document.querySelector("#gesprek-root");
}

/** Het microfoonniveau verandert vele keren per seconde: alleen de meter aanpassen, niet het hele scherm. */
function toonNiveau(niveau) {
  if (typeof document === "undefined") return;
  const meter = document.querySelector(".gesprek-niveau");
  if (!meter) return;
  const breedte = Math.min(100, Math.max(0, Math.round(niveau)));
  meter.setAttribute("aria-valuenow", String(breedte));
  const balk = meter.querySelector("i");
  if (balk) balk.style.width = `${breedte}%`;
}

/** Managers lopen via het zuinige commando; gratis modellen via de gewone weg. */
export function maakAsk(invoke) {
  const gewoon = makeAsk(invoke);
  return (member, messages) => member.kind === "cli"
    ? invoke("assistent_cli", { tool: member.tool, prompt: messagesToPrompt(messages) })
    : gewoon(member, messages);
}

async function zorgVoorVerbindingen(rt) {
  const { runtime, invoke } = rt.deps || {};
  if (!runtime || runtime.loaded || typeof invoke !== "function") return;
  rt.verbindenBezig ??= refreshConnections(runtime, invoke).catch(() => {}).finally(() => { rt.verbindenBezig = null; });
  await rt.verbindenBezig;
}

/** Leest het tegoed van Antigravity. Staat alles op 0%, dan krijgt hij rust tot de einddatum en geen nieuwe vragen. */
async function haalAgyTegoed(rt) {
  const { invoke, save } = rt.deps || {};
  if (rt.agyBezig) return;
  rt.agyBezig = true;
  rt.agyFout = "";
  rt.agyGelezen = Date.now();
  tekenOpnieuw(rt);
  try {
    if (typeof invoke !== "function") throw new Error("Niet beschikbaar.");
    rt.agyUsage = agyLijst(rt, await invoke("agy_usage"));
    const data = typeof rt.deps.getData === "function" ? rt.deps.getData() : rt.deps.data;
    moduleFn(rt, "noteAgyUsage")?.(data, rt.agyUsage);
    save?.();
  } catch (e) {
    rt.agyFout = "Tegoed ophalen mislukt: " + String(e?.message ?? e);
  }
  rt.agyBezig = false;
  tekenOpnieuw(rt);
}

function tekenOpnieuw(rt) {
  const d = rt?.deps || {};
  if (typeof d.rerender !== "function") return;
  if (isZichtbaar(rt)) d.rerender();
}

function assistVan(data, rt) {
  const ensure = moduleFn(rt, "ensureAssistent");
  if (ensure && data && typeof data === "object") {
    try {
      const res = ensure(data);
      if (res && typeof res === "object") return res;
    } catch { /* val terug op eigen controle */ }
  }
  if (!data || typeof data !== "object") return { naam: "Nova", maxPerDag: 10, agyToegestaan: false, managersGebruik: {}, managerRust: {}, inzet: {}, duim: {} };
  data.assistent = data.assistent && typeof data.assistent === "object" && !Array.isArray(data.assistent) ? data.assistent : {};
  const a = data.assistent;
  if (typeof a.naam !== "string" || !a.naam.trim()) a.naam = "Nova";
  if (!Number.isInteger(a.maxPerDag) || a.maxPerDag < 1) a.maxPerDag = 10;
  if (typeof a.agyToegestaan !== "boolean") a.agyToegestaan = false;
  a.aan ??= { stem: true, luisterenBijOpstarten: false, wakkerWoord: true };
  a.managersGebruik ??= { dag: "", claude: 0, agy: 0 };
  a.managerRust ??= { claude: "", agy: "" };
  a.inzet ??= {};
  a.duim ??= {};
  return a;
}

function vandaagDag(now) {
  const d = new Date(now);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function gebruikVandaag(assist, id, now) {
  const g = assist.managersGebruik || {};
  const dag = String(g.dag || "");
  if (dag && dag !== vandaagDag(now)) return 0;
  return Number(g[id]) || 0;
}

function rustTot(assist, id) {
  const raw = assist.managerRust?.[id];
  const ms = typeof raw === "number" ? raw : Date.parse(String(raw || ""));
  return Number.isFinite(ms) ? ms : 0;
}

function cliBeschikbaar(runtime, id) {
  const lijst = Array.isArray(runtime?.cli) ? runtime.cli : [];
  const cli = lijst.find(c => c && c.tool === id);
  return !!cli?.available;
}

function managerStand(rt, data, assist, id, runtime, now) {
  const fn = moduleFn(rt, "managerAvailable");
  if (fn) {
    try {
      const res = fn(data, id, runtime, now);
      if (res && typeof res === "object") return { ok: !!res.ok, reden: String(res.reden || "") };
      if (typeof res === "boolean") return { ok: res, reden: "" };
    } catch { /* val terug */ }
  }
  if (!cliBeschikbaar(runtime, id)) return { ok: false, reden: "" };
  if (rustTot(assist, id) > now) return { ok: false, reden: "" };
  const max = Math.max(1, Number(assist.maxPerDag) || 10);
  if (gebruikVandaag(assist, id, now) >= max) return { ok: false, reden: "" };
  if (id === "agy" && !assist.agyToegestaan) return { ok: false, reden: "" };
  return { ok: true, reden: "Beschikbaar." };
}

function datumKort(ts) {
  return new Date(ts).toLocaleString("nl-BE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function scoreNummer(scoreObj) {
  if (typeof scoreObj === "number") return Number.isFinite(scoreObj) ? scoreObj : 0;
  if (!scoreObj || typeof scoreObj !== "object") return 0;
  const n = Number(scoreObj.score ?? scoreObj.totaal ?? scoreObj.waarde ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function scoreOnderdelen(scoreObj) {
  if (!scoreObj || typeof scoreObj !== "object") return [];
  const bron = scoreObj.onderdelen && typeof scoreObj.onderdelen === "object" ? scoreObj.onderdelen : scoreObj;
  const overslaan = new Set(["score", "totaal", "waarde", "onderdelen", "metingen", "mediaanMs"]);
  return Object.entries(bron)
    .filter(([k, v]) => typeof v === "number" && Number.isFinite(v) && !overslaan.has(k))
    .map(([k, v]) => [k, Math.round(v * 10) / 10]);
}

function memberLabel(m) {
  if (!m || typeof m !== "object") return "Model";
  return String(m.label || (m.model ? `${m.model}${m.provider ? " · " + m.provider : ""}` : m.id || "Model"));
}

function standInLijst(rt, data, runtime, now) {
  let lijst = [];
  const candFn = moduleFn(rt, "candidates");
  if (candFn) {
    try { lijst = candFn(data, runtime, now) || []; } catch { lijst = []; }
  }
  const rankFn = moduleFn(rt, "rankStandIns");
  if (rankFn) {
    try {
      const gerangschikt = rankFn(data, runtime, now);
      if (Array.isArray(gerangschikt) && gerangschikt.length) lijst = gerangschikt;
    } catch { /* gebruik kandidaten */ }
  }
  const scoreFn = moduleFn(rt, "scoreModel");
  const items = (Array.isArray(lijst) ? lijst : []).map(m => {
    const raw = m && typeof m === "object" && m.member && typeof m.member === "object" ? m.member : m;
    let scoreObj = null;
    if (m && typeof m === "object" && m.score !== undefined) {
      scoreObj = { score: m.score, onderdelen: m.onderdelen || m };
    } else if (scoreFn) {
      try { scoreObj = scoreFn(data, raw || m); } catch { scoreObj = null; }
    }
    return { member: raw || m, scoreObj: scoreObj ?? {} };
  });
  items.sort((a, b) => scoreNummer(b.scoreObj) - scoreNummer(a.scoreObj));
  return items.slice(0, 5);
}

function vindLidVoorLabel(rt, data, runtime, label, now) {
  const schoon = String(label ?? "").trim();
  if (!schoon) return null;
  if (schoon === "Claude" || schoon === "Antigravity") {
    const tool = schoon === "Antigravity" ? "agy" : "claude";
    return { kind: "cli", tool, provider: "cli", model: tool, label: schoon };
  }
  const fn = moduleFn(rt, "rankStandIns");
  if (fn) {
    try {
      const lijst = fn(data, runtime, now) || [];
      for (const raw of lijst) {
        const m = raw?.member ?? raw;
        if (memberLabel(m) === schoon || m?.label === schoon || m?.model === schoon || m?.id === schoon) return m;
      }
    } catch { /* val terug op label */ }
  }
  return { kind: "cloud", provider: "", model: schoon };
}

function agyLijst(rt, raw) {
  const parse = moduleFn(rt, "parseAgyUsage");
  if (!parse) return [];
  let input = raw;
  if (typeof raw === "string") {
    try { input = JSON.parse(raw); } catch { return []; }
  }
  try {
    const res = parse(input);
    return Array.isArray(res) ? res : [];
  } catch {
    return [];
  }
}

function statusLabel(toestand) {
  switch (toestand) {
    case "slaapt": return "Slaapt";
    case "luistert": return "Luistert";
    case "denkt": return "Denkt na";
    case "spreekt": return "Spreekt";
    default: return "Uit";
  }
}

export function gesprekView({ data = {}, rt, esc = standaardEsc, runtime = rt?.deps?.runtime || {} } = {}) {
  const r = rt || createGesprek();
  const a = assistVan(data, r);
  const naam = String(a.naam || "Nova");
  r.naam = naam;
  const now = typeof r.deps?.now === "function" ? r.deps.now() : Date.now();
  const toestand = TOESTANDEN.includes(r.toestand) ? r.toestand : "uit";
  const maxPerDag = Math.max(1, Number(a.maxPerDag) || 10);
  const standIns = standInLijst(r, data, runtime, now);

  const managers = [
    { id: "claude", naam: "Claude" },
    { id: "agy", naam: "Antigravity" },
  ].map(m => {
    const stand = managerStand(r, data, a, m.id, runtime, now);
    const cliAanwezig = cliBeschikbaar(runtime, m.id);
    const beschikbaar = stand.ok;
    const rust = rustTot(a, m.id);
    const gebruikt = gebruikVandaag(a, m.id, now);
    let status = "niet beschikbaar";
    if (rust > now) status = `geen verbruik tot ${datumKort(rust)}`;
    else if (beschikbaar) status = "beschikbaar";
    else if (!cliAanwezig) status = "niet gevonden";
    else if (m.id === "agy" && !a.agyToegestaan) status = "uitgeschakeld";
    else if (gebruikt >= maxPerDag) status = "dagmaximum bereikt";
    else if (stand.reden) status = stand.reden.replace(/\.$/, "");
    const pillKlasse = beschikbaar ? "ok" : rust > now ? "warn" : "bad";
    return `<div class="gesprek-manager">
      <div><b>${esc(m.naam)}</b><span class="pill ${pillKlasse}">${esc(status)}</span></div>
      <small>${esc(gebruikt)} van ${esc(maxPerDag)} vandaag</small>
      ${m.id === "agy" ? `<button type="button" class="gesprek-btn" id="gesprek-agy-usage" ${r.agyBezig ? "disabled" : ""}>${r.agyBezig ? "Tegoed ophalen…" : "Tegoed bekijken"}</button>` : ""}
    </div>`;
  }).join("");

  const agyBlok = r.agyFout
    ? `<p class="gesprek-fout" role="alert">${esc(r.agyFout)}</p>`
    : Array.isArray(r.agyUsage) && r.agyUsage.length
      ? `<div class="gesprek-usage">${r.agyUsage.map(u => `<small>${esc(u?.naam ?? "Tegoed")}: ${esc(Math.round(Number(u?.procent) || 0))}%${u?.reset ? ` · weer vol op ${esc(new Date(u.reset).toLocaleString("nl-BE", { dateStyle: "short", timeStyle: "short" }))}` : ""}</small>`).join("")}</div>`
      : "";

  const stappenHtml = Array.isArray(r.stappen) && r.stappen.length
    ? `<ol class="gesprek-stappen">${r.stappen.map(s => {
      const status = ["bezig", "klaar", "fout"].includes(s?.status) ? s.status : "bezig";
      const label = status === "bezig" ? "bezig…" : status === "fout" ? "fout" : "klaar";
      const ms = Number.isFinite(Number(s?.ms)) && status !== "bezig" ? ` · ${(Number(s.ms) / 1000).toFixed(1)} s` : "";
      return `<li class="gesprek-stap ${esc(status)}"><b>${esc(s?.wie ?? "AI")}</b><span>${esc(s?.rol ?? "")}</span><em>${esc(label)}${esc(ms)}</em></li>`;
    }).join("")}</ol>`
    : `<p class="gesprek-muted">Nog geen stappen.</p>`;

  const invallersHtml = standIns.length
    ? `<ol class="gesprek-invallers">${standIns.map(({ member, scoreObj }) => {
      const score = Math.round(scoreNummer(scoreObj) * 10) / 10;
      const onderdelen = scoreOnderdelen(scoreObj);
      return `<li><div><b>${esc(memberLabel(member))}</b><span class="pill">${esc(score)}/100</span></div>${onderdelen.length ? `<small>${onderdelen.map(([k, v]) => `${esc(k)} ${esc(v)}`).join(" · ")}</small>` : ""}</li>`;
    }).join("")}</ol>`
    : `<p class="gesprek-muted">Geen invallers beschikbaar.</p>`;

  const sttBlok = r.sttFout
    ? `<p class="gesprek-fout" role="alert">${esc(r.sttFout)}</p>`
    : "";
  const sttHtml = !r.sttStatus
    ? `<div class="gesprek-stt"><small class="gesprek-muted">Lokale spraakherkenning controleren…</small></div>`
    : r.sttStatus.ready
      ? `<div class="gesprek-stt"><span class="pill ok">klaar</span><small>Lokale spraakherkenning is geïnstalleerd en werkt zonder cloud.</small></div>`
      : `<div class="gesprek-stt"><span class="pill warn">niet geïnstalleerd</span><p>Zet spraak lokaal om naar tekst, zonder cloud. De CLI en het model (±200 MB) worden één keer gedownload naar je app-map.</p><button type="button" class="gesprek-btn primary" id="gesprek-stt-install" ${r.sttBezig ? "disabled" : ""}>${r.sttBezig ? "Bezig met installeren…" : "⬇ Installeer lokaal (±200 MB)"}</button>${r.sttProgress ? `<small class="gesprek-muted">${esc(r.sttProgress)}</small>` : ""}</div>`;

  const onderbreek = toestand === "spreekt"
    ? `<button type="button" class="gesprek-btn" id="gesprek-onderbreek">✋ Onderbreken</button>`
    : `<button type="button" class="gesprek-btn" id="gesprek-onderbreek" disabled>✋ Onderbreken</button>`;

  const melding = r.melding ? `<div class="gesprek-melding" role="status">${esc(r.melding)}</div>` : "";
  const fout = r.fout ? `<div class="gesprek-fout" role="alert">${esc(r.fout)}</div>` : "";

  const laatste = r.laatsteAntwoord
    ? `<div class="gesprek-antwoord">
        <p>${esc(r.laatsteAntwoord)}</p>
        <div class="gesprek-duim">
          <button type="button" data-duim="omhoog" class="${r.duim === "omhoog" ? "sel" : ""}" aria-pressed="${r.duim === "omhoog"}" aria-label="Goed antwoord">👍</button>
          <button type="button" data-duim="omlaag" class="${r.duim === "omlaag" ? "sel" : ""}" aria-pressed="${r.duim === "omlaag"}" aria-label="Slecht antwoord">👎</button>
          <small>${esc(r.laatsteDoor || "The Council")}${r.niveau ? ` · ${esc(r.niveau)}` : ""}${r.invaller ? ` · invaller ${esc(r.invaller)}` : ""}</small>
        </div>
      </div>`
    : `<p class="gesprek-muted">Stel een vraag of zeg het wekwoord.</p>`;

  return `<div id="gesprek-root" class="gesprek-root" data-toestand="${esc(toestand)}">
  <div class="intro">
    <div><h2>Gesprek</h2><p>Praat met ${esc(naam)}. Zeg <b>“Hey ${esc(naam)}”</b> om te beginnen; na een antwoord mag je 20 seconden zonder wekwoord verder vragen.</p></div>
    <b class="pill ${toestand === "uit" ? "" : "ok"}">${esc(statusLabel(toestand))}</b>
  </div>
  ${melding}
  ${fout}
  <section class="panel gesprek-hero">
    <button type="button" id="gesprek-toggle" class="gesprek-knop ${esc(toestand)}" aria-label="${toestand === "uit" ? "Start gesprek" : "Stop gesprek"}">
      <span class="gesprek-knop-ring"></span>
      <b>${esc(statusLabel(toestand))}</b>
      <small>${toestand === "uit" ? "Klik om te starten" : toestand === "slaapt" ? `Zeg “Hey ${esc(naam)}”` : toestand === "luistert" ? "Ik luister" : toestand === "denkt" ? "Even nadenken…" : "Ik spreek"}</small>
    </button>
    <div class="gesprek-niveau" role="meter" aria-label="Microfoonniveau" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Number(r.micLevel) || 0)}">
      <i style="width:${Math.min(100, Math.max(0, Number(r.micLevel) || 0))}%"></i>
    </div>
    <div class="gesprek-acties">${onderbreek}</div>
  </section>
  <section class="panel gesprek-laatste">
    <div class="paneltitle"><h3>Laatste vraag en antwoord</h3></div>
    ${r.laatsteVraag ? `<p class="gesprek-vraag"><b>Jij:</b> ${esc(r.laatsteVraag)}</p>` : ""}
    ${laatste}
    <form id="gesprek-form" class="gesprek-typ">
      <input id="gesprek-invoer" value="${esc(r.typDraft)}" placeholder="Typ hier je vraag…" aria-label="Typ je vraag" autocomplete="off">
      <button type="submit" class="gesprek-btn primary">Stuur</button>
    </form>
  </section>
  <div class="gesprek-grid">
    <section class="panel gesprek-card">
      <div class="paneltitle"><h3>Wie doet wat</h3></div>
      ${stappenHtml}
    </section>
    <section class="panel gesprek-card">
      <div class="paneltitle"><h3>Managers</h3></div>
      ${managers}
      ${agyBlok}
    </section>
    <section class="panel gesprek-card">
      <div class="paneltitle"><h3>Invallers</h3></div>
      ${invallersHtml}
    </section>
  </div>
  <section class="panel gesprek-card">
    <div class="paneltitle"><h3>Spraakherkenning</h3></div>
    ${sttBlok}
    ${sttHtml}
  </section>
  <section class="panel gesprek-card gesprek-instellingen">
    <div class="paneltitle"><h3>Instellingen</h3></div>
    <div class="gesprek-instellingen-grid">
      <label>Naam van de assistent
        <input id="gesprek-naam" value="${esc(naam)}" maxlength="20" autocomplete="off" title="Alleen letters, maximaal 20 tekens">
      </label>
      <label>Vragen per manager per dag (maximum)
        <input id="gesprek-max" type="number" min="1" max="100" value="${esc(maxPerDag)}">
      </label>
    </div>
    <label class="gesprek-check"><input type="checkbox" id="gesprek-agy" ${a.agyToegestaan ? "checked" : ""}> Antigravity toestaan als manager
      <small>Antigravity (agy) gebruikt je Google-account en kan je tegoed opmaken. Standaard staat dit uit; alleen jij kunt het aanzetten.</small>
    </label>
    <label class="gesprek-check"><input type="checkbox" id="gesprek-auto" ${luistertBijOpstarten(a) ? "checked" : ""}> Automatisch luisteren bij opstarten
      <small>Zet de microfoon meteen aan als The Council opent. De assistent blijft slapen tot je het wekwoord zegt.</small>
    </label>
  </section>
</div>`;
}

function planSlaap(rt, sessie, ms = VERVOLG_MS) {
  if (rt.vervolgTimer) {
    clearTimeout(rt.vervolgTimer);
    rt.vervolgTimer = null;
  }
  rt.vervolgTimer = setTimeout(() => {
    rt.vervolgTimer = null;
    if (rt.sessie !== sessie || rt.toestand !== "luistert") return;
    rt.toestand = "slaapt";
    tekenOpnieuw(rt);
  }, Math.max(0, Number(ms) || 0));
}

function spreek(rt, sessie, tekst) {
  const zin = String(tekst ?? "").trim();
  if (!zin || rt.sessie !== sessie) return Promise.resolve();
  try { rt.mic?.pauzeer?.(); } catch { /* noop */ }
  rt.toestand = "spreekt";
  tekenOpnieuw(rt);
  const spraakRt = rt.spraakRt || (rt.spraakRt = createVoiceRuntime());
  const d = rt.deps || {};
  if (typeof d.voiceName === "string") spraakRt.voiceName = d.voiceName;
  if (Number.isFinite(Number(d.rate))) spraakRt.rate = Number(d.rate);
  const spreken = typeof d.speakText === "function" ? d.speakText : spreekMetStem;
  return new Promise(resolve => {
    let klaar = false;
    let vangnet = null;
    const afronden = () => {
      if (klaar) return;
      klaar = true;
      if (vangnet) {
        clearTimeout(vangnet);
        vangnet = null;
      }
      if (rt.stopSpraak === afronden) rt.stopSpraak = null;
      resolve();
    };
    rt.stopSpraak = afronden;
    // Vangnet als de spraakmotor nooit onend meldt.
    const maxMs = Math.max(4000, Math.min(90000, 2500 + zin.length * 90));
    vangnet = setTimeout(afronden, maxMs);
    const onState = () => {
      if (rt.sessie !== sessie || !spraakRt.speaking) afronden();
    };
    try {
      spreken(spraakRt, zin, onState);
    } catch {
      afronden();
      return;
    }
    if (!spraakRt.speaking) afronden();
  });
}

function onderbreekSpraak(rt) {
  if (!rt) return;
  try { (rt.deps?.cancelSpeech || stopStem)(rt.spraakRt); } catch { /* noop */ }
  try { rt.spraakRt.speaking = false; } catch { /* noop */ }
  const klaar = rt.stopSpraak;
  rt.stopSpraak = null;
  if (typeof klaar === "function") klaar();
}

async function beantwoordVraag(rt, sessie, ruweVraag) {
  const vraag = String(ruweVraag ?? "").trim();
  if (!vraag || rt.sessie !== sessie) return;
  if (rt.vervolgTimer) {
    clearTimeout(rt.vervolgTimer);
    rt.vervolgTimer = null;
  }
  try { rt.mic?.pauzeer?.(); } catch { /* noop */ }
  rt.toestand = "denkt";
  rt.stappen = [];
  rt.fout = "";
  rt.melding = "";
  rt.invaller = "";
  rt.duim = null;
  rt.laatsteVraag = vraag;
  rt.laatsteAntwoord = "";
  rt.laatsteDoor = "";
  rt.laatsteLid = null;
  rt.niveau = "";
  tekenOpnieuw(rt);

  await ensureModules(rt);
  await zorgVoorVerbindingen(rt);
  if (rt.sessie !== sessie) return;
  const d = rt.deps || {};
  const data = typeof d.getData === "function" ? d.getData() : d.data;
  const runtime = d.runtime || {};
  const answerFn = moduleFn(rt, "answerQuestion");
  let res = null;
  if (typeof answerFn !== "function") {
    rt.fout = "De assistent-module is niet geladen.";
  } else {
    try {
      const ask = typeof d.ask === "function" ? d.ask : (typeof d.invoke === "function" ? maakAsk(d.invoke) : null);
      const context = data?.profile?.sharing === "relevant" ? personalContext(data) : "";
      res = await answerFn({
        vraag,
        historie: Array.isArray(rt.historie) ? rt.historie.slice(-12) : [],
        data,
        runtime,
        ask,
        context,
        recordMetric: d.recordMetric,
        onStap: stap => {
          if (rt.sessie !== sessie || !stap || typeof stap !== "object") return;
          const kopie = { ...stap };
          const idx = rt.stappen.findIndex(s => s && s.wie === kopie.wie && s.rol === kopie.rol);
          if (idx >= 0) rt.stappen[idx] = kopie;
          else rt.stappen.push(kopie);
          tekenOpnieuw(rt);
        },
        now: typeof d.now === "function" ? d.now() : Date.now(),
        timeoutMs: Number.isFinite(Number(d.timeoutMs)) ? Number(d.timeoutMs) : 45000,
      });
    } catch (e) {
      rt.fout = "Er ging iets mis bij het antwoord: " + String(e?.message ?? e);
    }
  }
  if (rt.sessie !== sessie) return;

  const antwoord = String(res?.tekst ?? res?.text ?? "").trim();
  rt.laatsteAntwoord = antwoord;
  rt.laatsteDoor = String(res?.door ?? "");
  const labelLid = String(res?.door || res?.invaller || "");
  rt.laatsteLid = res?.member && typeof res.member === "object"
    ? res.member
    : vindLidVoorLabel(rt, data, runtime, labelLid, typeof d.now === "function" ? d.now() : Date.now());
  rt.niveau = String(res?.niveau ?? "");
  if (Array.isArray(res?.stappen) && res.stappen.length) rt.stappen = res.stappen;
  rt.invaller = String(res?.invaller ?? "");
  rt.melding = String(res?.melding ?? "");
  if (!antwoord && !rt.fout) rt.fout = "Geen antwoord ontvangen.";
  if (antwoord) {
    rt.historie.push({ role: "user", content: vraag }, { role: "assistant", content: antwoord });
    if (rt.historie.length > 12) rt.historie = rt.historie.slice(-12);
  }
  tekenOpnieuw(rt);

  // Een wissel van manager hoor je één keer, niet bij elk volgend antwoord.
  const wissel = /neemt het over/.test(rt.melding) && rt.melding !== rt.gezegdeWissel ? rt.melding : "";
  rt.gezegdeWissel = rt.melding;
  if (antwoord) await spreek(rt, sessie, wissel ? `${wissel} ${antwoord}` : antwoord);
  if (rt.sessie !== sessie) return;
  if (rt.mic) {
    rt.toestand = "luistert";
    try { rt.mic.hervat?.(); } catch { /* noop */ }
    planSlaap(rt, sessie, VERVOLG_MS);
  } else {
    rt.toestand = "uit";
  }
  tekenOpnieuw(rt);
}

async function verwerkSegment(rt, sessie, samples, rate) {
  if (rt.sessie !== sessie) return;
  if (rt.toestand === "uit" || rt.toestand === "denkt" || rt.toestand === "spreekt") return;
  if (rt.transcribeBezig) return;
  if (rt.toestand === "luistert" && rt.vervolgTimer) {
    clearTimeout(rt.vervolgTimer);
    rt.vervolgTimer = null;
  }
  rt.transcribeBezig = true;
  let tekst = "";
  try {
    await ensureModules(rt);
    if (rt.sessie !== sessie) return;
    const tr = typeof rt.deps?.transcribe === "function" ? rt.deps.transcribe : transcribeEcht;
    tekst = String(await tr(rt.deps?.invoke, samples, rate || rt.sampleRate || 16000, rt.naam || "Nova") ?? "").trim();
  } catch {
    tekst = "";
  } finally {
    rt.transcribeBezig = false;
  }
  if (rt.sessie !== sessie || rt.toestand === "uit") return;
  if (!tekst) {
    if (rt.toestand === "luistert" && rt.mic) planSlaap(rt, sessie, VERVOLG_MS);
    return;
  }

  const naam = rt.naam || "Nova";
  const wake = typeof rt.deps?.matchWake === "function" ? rt.deps.matchWake : matchWake;

  if (rt.toestand === "slaapt") {
    const { wakker, rest } = wake(tekst, naam) || { wakker: false, rest: "" };
    if (!wakker) return; // Andere tekst direct weggooien: nooit tonen of bewaren.
    if (rest) {
      await beantwoordVraag(rt, sessie, rest);
      return;
    }
    rt.laatsteVraag = "";
    rt.toestand = "luistert";
    tekenOpnieuw(rt);
    await spreek(rt, sessie, "Ja?");
    if (rt.sessie !== sessie) return;
    if (rt.mic) {
      rt.toestand = "luistert";
      try { rt.mic.hervat?.(); } catch { /* noop */ }
      planSlaap(rt, sessie, VERVOLG_MS);
    } else {
      rt.toestand = "uit";
    }
    tekenOpnieuw(rt);
    return;
  }

  if (rt.toestand === "luistert") {
    const w = wake(tekst, naam) || { wakker: false, rest: "" };
    if (w.wakker && !w.rest) {
      await spreek(rt, sessie, "Ja?");
      if (rt.sessie !== sessie) return;
      rt.toestand = rt.mic ? "luistert" : "uit";
      try { rt.mic?.hervat?.(); } catch { /* noop */ }
      if (rt.mic) planSlaap(rt, sessie, VERVOLG_MS);
      tekenOpnieuw(rt);
      return;
    }
    const vraag = w.wakker ? w.rest : tekst;
    if (vraag) await beantwoordVraag(rt, sessie, vraag);
  }
}

export async function startGesprek(rt, extraDeps = {}) {
  if (!rt) return;
  rt.deps = { ...rt.deps, ...extraDeps };
  if (rt.toestand !== "uit") return;
  await ensureModules(rt);
  const sessie = ++rt.sessie;
  rt.fout = "";
  rt.melding = "";
  rt.stappen = [];
  rt.duim = null;
  rt.toestand = "slaapt";
  tekenOpnieuw(rt);
  const d = rt.deps || {};
  try {
    const start = typeof d.startMic === "function" ? d.startMic : startMicEcht;
    const mic = await start({
      deviceId: d.deviceId || "",
      onLevel: level => {
        if (rt.sessie !== sessie) return;
        rt.micLevel = Number(level) || 0;
        toonNiveau(rt.micLevel);
      },
      onSegment: (segment, rate) => {
        if (rt.sessie !== sessie) return;
        if (Number.isFinite(Number(rate)) && Number(rate) > 0) rt.sampleRate = Number(rate);
        verwerkSegment(rt, sessie, segment, rate).catch(() => { /* fout mag de lus niet stoppen */ });
      },
    });
    if (rt.sessie !== sessie || rt.toestand === "uit") {
      try { mic?.stop?.(); } catch { /* noop */ }
      return;
    }
    rt.mic = mic;
    rt.toestand = "slaapt";
    tekenOpnieuw(rt);
  } catch (e) {
    if (rt.sessie === sessie) {
      rt.toestand = "uit";
      rt.mic = null;
      rt.fout = "Microfoon kon niet starten: " + String(e?.message ?? e);
      tekenOpnieuw(rt);
    }
  }
}

export function stopGesprek(rt, extraDeps = {}) {
  if (!rt) return;
  rt.deps = { ...rt.deps, ...extraDeps };
  rt.sessie = (Number(rt.sessie) || 0) + 1;
  rt.toestand = "uit";
  if (rt.vervolgTimer) {
    clearTimeout(rt.vervolgTimer);
    rt.vervolgTimer = null;
  }
  try { rt.mic?.stop?.(); } catch { /* noop */ }
  rt.mic = null;
  rt.micLevel = 0;
  rt.transcribeBezig = false;
  const klaar = rt.stopSpraak;
  rt.stopSpraak = null;
  try { (rt.deps?.cancelSpeech || stopStem)(rt.spraakRt); } catch { /* noop */ }
  try { rt.spraakRt.speaking = false; } catch { /* noop */ }
  if (typeof klaar === "function") klaar();
  tekenOpnieuw(rt);
}

export async function bindGesprek(deps = {}) {
  const { getData, rt, invoke, save } = deps;
  if (!rt) return;
  rt.deps = { ...rt.deps, ...deps };
  if (typeof document === "undefined") return;
  const $ = id => document.getElementById(id);
  const redraw = () => tekenOpnieuw(rt);
  const data = typeof getData === "function" ? getData() : null;
  if (data) rt.naam = String(assistVan(data, rt).naam || rt.naam || "Nova");

  // Andere assistent-modules (router/bezetting/motor) lui laden voor de panelen.
  if (!rt.modulesLoadingDone) {
    const versie = rt.modulesLaadVersie || 0;
    ensureModules(rt).then(() => {
      if ((rt.modulesLaadVersie || 0) !== versie) redraw();
    });
  }

  if (rt.deps.runtime && !rt.deps.runtime.loaded && !rt.verbindenBezig) zorgVoorVerbindingen(rt).then(redraw);

  // Bij het openen en daarna hoogstens elk half uur; "agy usage" stelt geen vraag aan een model.
  if (rt.deps.runtime && cliBeschikbaar(rt.deps.runtime, "agy") && Date.now() - (rt.agyGelezen || 0) > 30 * 60 * 1000) haalAgyTegoed(rt);

  if (typeof invoke === "function" && rt.sttStatus == null && !rt.sttLaden) {
    rt.sttLaden = true;
    Promise.resolve(invoke("stt_status"))
      .then(s => { rt.sttStatus = s || { ready: false }; rt.sttLaden = false; redraw(); })
      .catch(e => {
        rt.sttStatus = { ready: false };
        rt.sttFout = "Spraakherkenning controleren mislukt: " + String(e?.message ?? e);
        rt.sttLaden = false;
        redraw();
      });
  }

  const toggle = $("gesprek-toggle");
  if (toggle) toggle.onclick = () => {
    if (rt.toestand === "uit") startGesprek(rt).catch(e => { rt.fout = String(e?.message ?? e); redraw(); });
    else stopGesprek(rt);
  };
  const onderbreek = $("gesprek-onderbreek");
  if (onderbreek) onderbreek.onclick = () => {
    if (rt.toestand === "spreekt") onderbreekSpraak(rt);
  };

  document.querySelectorAll("[data-duim]").forEach(b => {
    b.onclick = () => {
      const richting = b.dataset.duim;
      if (richting !== "omhoog" && richting !== "omlaag") return;
      if (rt.duim === richting) return;
      const d = getData?.();
      if (d) {
        const waarde = richting === "omhoog" ? 1 : -1;
        const sleutel = rt.laatsteDoor || rt.laatsteVraag || "";
        const fn = moduleFn(rt, "recordThumb");
        const lid = rt.laatsteLid || (rt.laatsteDoor ? { kind: "cloud", provider: "", model: rt.laatsteDoor } : null);
        if (fn && lid) {
          try { fn(d, lid, waarde); } catch { /* optioneel */ }
        } else if (sleutel) {
          const a = assistVan(d, rt);
          a.duim ??= {};
          a.duim[sleutel] = (Number(a.duim[sleutel]) || 0) + waarde;
        }
      }
      rt.duim = richting;
      save?.();
      redraw();
    };
  });

  const invoer = $("gesprek-invoer");
  if (invoer) {
    invoer.oninput = () => { rt.typDraft = invoer.value; };
    invoer.onkeydown = event => {
      if (isSubmitEnter(event)) {
        event.preventDefault();
        $("gesprek-form")?.requestSubmit?.();
      }
    };
  }
  const form = $("gesprek-form");
  if (form) form.onsubmit = async event => {
    event.preventDefault();
    const tekst = String(invoer?.value ?? rt.typDraft ?? "").trim();
    if (!tekst) return;
    rt.typDraft = "";
    if (invoer) invoer.value = "";
    if (rt.toestand === "denkt" || rt.toestand === "spreekt") return;
    await beantwoordVraag(rt, rt.sessie, tekst);
  };

  const agyBtn = $("gesprek-agy-usage");
  if (agyBtn) agyBtn.onclick = () => haalAgyTegoed(rt);

  const sttBtn = $("gesprek-stt-install");
  if (sttBtn) sttBtn.onclick = async () => {
    if (rt.sttBezig) return;
    rt.sttBezig = true;
    rt.sttFout = "";
    rt.sttProgress = "Voorbereiden…";
    redraw();
    try {
      if (typeof invoke !== "function") throw new Error("Niet beschikbaar.");
      const status = await invoke("stt_prepare");
      rt.sttStatus = status || { ready: true };
      rt.sttProgress = "Klaar.";
    } catch (e) {
      rt.sttFout = "Installeren mislukt: " + String(e?.message ?? e);
      rt.sttProgress = "";
    }
    rt.sttBezig = false;
    redraw();
  };

  const zetInstelling = wijzig => {
    const d = getData?.();
    if (!d) return;
    const a = assistVan(d, rt);
    wijzig(a);
    save?.();
    redraw();
  };
  const naamVeld = $("gesprek-naam");
  if (naamVeld) naamVeld.onchange = () => {
    const schoon = String(naamVeld.value || "").replace(/[^\p{L}]/gu, "").slice(0, 20) || "Nova";
    rt.naam = schoon;
    zetInstelling(a => { a.naam = schoon; });
  };
  const maxVeld = $("gesprek-max");
  if (maxVeld) maxVeld.onchange = () => {
    const n = Math.max(1, Math.min(100, Math.round(Number(maxVeld.value) || 10)));
    zetInstelling(a => { a.maxPerDag = n; });
  };
  const agyVink = $("gesprek-agy");
  if (agyVink) agyVink.onchange = () => zetInstelling(a => { a.agyToegestaan = !!agyVink.checked; });
  const autoVink = $("gesprek-auto");
  if (autoVink) autoVink.onchange = () => zetInstelling(a => { zetLuistertBijOpstarten(a, !!autoVink.checked); });
}
