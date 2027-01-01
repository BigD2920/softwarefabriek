// De knop "Por alle AI's". Een verdeelsysteem: per aanbieder (Kilo, OpenCode, Kiro...) houdt het bij wie vrij, bezig of op zijn limiet is.
// Wie bezig is of misschien bezig is, krijgt nooit een bericht. Twee managers eerst, dan bouwers tot het maximum, en de sterkste vrije
// aanbieder blijft achter de hand. Valt er een uit, dan komt de volgende. Beantwoordt nooit goedkeuringsvragen.
//   node porren.cjs --managers --proef         toont alleen wat het zou doen
//   node porren.cjs --managers                 de knop: eerst twee managers, dan de rest
//   node porren.cjs --managers --zonder-ploeg  elk uur vanzelf: Claude krijgt dan nooit een bericht, Kilo en OpenCode alleen als manager
// Per pc instelbaar in <thuis>/ao/porren.json, bijvoorbeeld {"managers":["opencode","kilocode"],"geheugenMB":900,"geheugenHervatMB":1400,"virtueelStopMB":1500,"virtueelHervatMB":2500,"tegelijk":3,"licht":["kilocode","cline"],"eigenAccount":["kilocode"]}.
//   tegelijk = hoeveel aanbieders samen werken, licht = wie eerst het lichte werk krijgt, eigenAccount = deelt zijn limiet NIET met de andere pc.
//   "kiloChat": true     Kilo is hier aangemeld, dus zijn gesprekken in chatweergave werken wel
//   "omBeurt": true      weinig geheugen: wie het langst wachtte eerst, stilstaande AI's gaan slapen om plaats te maken, en de vaste Orchestrator-gesprekken blijven met rust
//   "maxBezig": 4        nooit meer AI's tegelijk aan het werk, de rest komt bij de volgende klik (de twee managers komen er altijd bij)
// Stand: <thuis>/ao/aanbieders.json. De twee pc's delen die stand via refs/aanbieders/<pc> op GitHub, want ze gebruiken dezelfde accounts.
//   node porren.cjs                            een manager vraagt het: alleen de bouwers, de managers blijven met rust
// Kopieer op de laptop zowel porren.cjs (als porren.js) als geheugen.cjs naar <thuis>/ao/; zonder geheugen.cjs sluit de geheugenrem veilig dicht.
const { spawnSync } = require("node:child_process"), os = require("node:os"), fs = require("node:fs"), path = require("node:path");
function laadGeheugenModule({ dir = __dirname, laad = require } = {}) {
  const kandidaten = [
    path.join(dir, "geheugen.cjs"),
    path.join(dir, "scripts", "ploeg", "geheugen.cjs"),
    path.join(process.cwd(), "scripts", "ploeg", "geheugen.cjs"),
  ];
  for (const pad of kandidaten) {
    try { return laad(pad); } catch (e) { if (e?.code !== "MODULE_NOT_FOUND") throw e; }
  }
  const reden = "geheugen.cjs ontbreekt naast porren.js — kopieer ook scripts/ploeg/geheugen.cjs";
  return {
    maakBewaker: () => {
      const stand = { krap: true, ok: false, ramMB: 0, vrijMB: 0, grenzen: null, reden };
      return { meet: () => stand, verwerk: () => stand, krap: () => true, stand: () => stand, resetCache: () => {} };
    },
    magLokaalSlapen: () => false,
    maakPlaats: async () => ({ gestopt: [], lokaalGestopt: false, krap: true, overgeslagen: "module-ontbreekt" }),
  };
}
const { maakBewaker, magLokaalSlapen, maakPlaats: maakGeheugenPlaats } = laadGeheugenModule();
const SF = "https://github.com/BigD2920/softwarefabriek", HL = "https://github.com/BigD2920/HeyLola", WACHT = 120000, BEURT = "komt bij een volgende klik aan de beurt, er werken er genoeg voor deze pc";
// Versie van deze knop: bij elke wijziging ophogen. De ronde vergelijkt hem met main en waarschuwt als de lokale kopie achterloopt.
const VERSIE = "2027-01-01b", VERSIE_URL = "https://raw.githubusercontent.com/BigD2920/softwarefabriek/main/scripts/ploeg/porren.cjs";
const LIMIET = /limit|quota|Sign up for free|come back later|upgrade your plan|add credits/i, AANMELD = /not (logged|signed) in|please (log|sign) ?in|unauthorized|authentication|invalid (api )?key/i;
const klok = (ms) => new Date(ms).toLocaleString("nl-BE", { ...(ms - Date.now() > 72e6 && { day: "numeric", month: "long", year: "numeric" }), hour: "2-digit", minute: "2-digit" });
const ts = (s) => Date.parse(String(s).replace(/^(\S+) (\d\d:\d\d:\d\d)(\.\d{1,3})?\d* \+0000 UTC$/, "$1T$2$3Z"));

// Tot wanneer iemand op zijn limiet zit. Zegt het programma het niet, dan proberen we over een uur opnieuw, bij een maandlimiet over een dag.
function limietTot(t, nu = Date.now()) {
  if (!LIMIET.test(t)) return 0;
  const duur = /(?:resets?|try again) in ((?:\d+[dhms]\s*)+)/i.exec(t)?.[1], dag = /try again at (\w+ \d+)\w*,? (\d{4}) (\d+:\d+ [AP]M)/i.exec(t);
  if (duur) { let ms = 0; for (const [, n, e] of duur.matchAll(/(\d+)([dhms])/g)) ms += n * { d: 864e5, h: 36e5, m: 6e4, s: 1e3 }[e]; return nu + ms; }
  return (dag && Date.parse(`${dag[1]} ${dag[2]} ${dag[3]}`)) || nu + (/monthly/i.test(t) ? 864e5 : 36e5);
}
// Is een gesprek bezig? Bij twijfel ja, want een bezige AI storen kost werk en limiet. m = laatste bericht {begin, laatst, af}.
function isBezig(s, m, nu = Date.now()) {
  if (!s || s.a === "active") return true;
  if (m?.onbekend === true) return true;
  const laatstActief = ts(s.l);
  if (!Number.isFinite(laatstActief) || nu - laatstActief < 180000) return true;
  if (!m) return false;
  if (!Number.isFinite(m.laatst)) return true;
  return nu - m.laatst < 300000 || (!m.af && nu - m.laatst < 1800000);
}
// Het verdeelsysteem. A = aanbieders op volgorde van sterkte: {h, stand: vrij|bezig|limiet|fout}. probeer(aanbieder, rol, nr) stuurt een bericht, zet zijn stand en zegt of hij werkt.
async function verdeel(A, wasManager, max, probeer) {
  const vrij = () => A.filter((x) => x.stand === "vrij" && !x.gehad), managers = A.filter((x) => x.stand === "bezig" && wasManager.includes(x.h)).slice(0, 2), bouwers = [];
  while (managers.length < 2 && vrij().length) { const k = vrij()[0]; k.gehad = true; if (await probeer(k, "manager", managers.length + 1)) managers.push(k); }
  while (vrij().length > 1 && A.filter((x) => x.stand === "bezig").length < max) { const k = vrij().at(-1); k.gehad = true; if (await probeer(k, "bouwer")) bouwers.push(k); } // de sterkste vrije blijft over
  return { managers, bouwers, reserve: vrij() };
}

function uitleg(t, nu = Date.now()) { // fouttekst -> gewone taal
  if (LIMIET.test(t)) {
    if (/(?:resets?|try again) (?:in \d|at \w+ \d)/i.test(t)) return `limiet op tot ${klok(limietTot(t, nu))}`;
    return /monthly/i.test(t) ? "maandlimiet is op (het programma zegt niet tot wanneer)" : "limiet op (het programma zegt niet tot wanneer)";
  }
  if (AANMELD.test(t)) return "niet aangemeld, meld je zelf aan in dat programma";
  return `gaf een fout: ${t.replace(/\s+/g, " ").trim().slice(0, 140)}`;
}
// De naam waaronder een AI taken neemt: het stuk voor het streepje in de titel.
function naamVan(s) {
  const kaal = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30), voor = kaal((s.n || "").split(" - ")[0]);
  return / - /.test(s.n || "") && voor.length > 1 && voor !== "manager" ? voor : kaal(s.h);
}
// Claude is er alleen als Orchestrator een vers weekverbruik onder 75% kent en er geen limiet loopt. Kost geen verbruik.
function claudeStand(r, nu = Date.now()) {
  if (r?.limiet && ts(r.limiet) > nu) return { er: false, waarom: `limiet op tot ${klok(ts(r.limiet))}` };
  const oud = nu - ts(r?.u), week = [[r?.p, r?.pr], [r?.w, r?.wr]].find(([p, rest]) => p != null && rest > 21600);
  if (!week || !(oud < 864e5)) return { er: false, waarom: "zijn verbruik is hier niet betrouwbaar te zien, dus telt hij als afwezig" };
  const pct = ts(r.u) + week[1] * 1000 < nu ? 0 : week[0];
  return pct < 75 ? { er: true, waarom: `${pct}% van de week gebruikt` } : { er: false, waarom: `${pct}% van de week gebruikt, vanaf 75% neemt een ander over` };
}
// Claude, Antigravity, dan wie al inviel, dan de rest. Van elk programma hoogstens één sessie.
function volgorde(sessies, vorige = [], vast = ["claude-code", "agy"]) {
  const rang = ["claude-code", "agy", "codex", "kiro", "opencode", "opencode-v2", "kilocode", "cline"], plaats = (s) => {
    const v = vast.indexOf(s.h), i = rang.indexOf(s.h); return v >= 0 ? v : vorige.includes(s.id) ? 50 : 51 + (i < 0 ? 99 : i);
  };
  const gezien = new Set();
  return [...sessies].sort((a, b) => plaats(a) - plaats(b) || /^manager/i.test(b.n || "") - /^manager/i.test(a.n || "") || (a.id < b.id ? 1 : -1)).filter((s) => !gezien.has(s.h) && gezien.add(s.h));
}
const managerPrompt = (naam, rol) => `Jij bent ${naam} en nu manager ${rol} van 2 van De Softwarefabriek: ${SF}. Rond eerst je lopende bouwtaak af: push je werk en meld het klaar, of geef de taak vrij met node scripts/ploeg/neem-taak.mjs ${naam} vrij <taak>. Haal dan de laatste versie op met git fetch origin main en lees git show origin/main:skills/manager/STARTEN.md en git show origin/main:apps/hey-lola/OVERNEMEN.md (startpunt nu Claude weg is: wat draait waar, volgorde, veiligheidsregels, eerste opdracht). ${rol === 1
  ? "Jij verdeelt het werk. Doe nu een ronde: stand bekijken, opdrachten geven, wat goedgekeurd is samenvoegen, daarna por."
  : `Jij kijkt werk na met node scripts/ploeg/neem-taak.mjs ${naam} en neemt over als manager 1 stilvalt. Geeft dat script je een bouwtaak omdat er niets na te kijken is, bouw die dan gewoon.`} Je eigen werk keur je nooit goed. Hey Lola (${HL}) gaat voor. Zet niets op main.`;
function werkPrompt(s, licht) {
  const naam = naamVan(s);
  if (s.p === "drive") return `Jij bent ${naam} en werkt in het project Drive. Alles blijft in deze map op deze pc: zet niets op GitHub of online en verstuur niets. Lees REGELS, PROFIEL, TAKEN en AL-GEDAAN in deze map. Dit is een nieuwe beurt. Werk eerst je open taak af, neem anders de volgende uit TAKEN en zet je resultaat in resultaten/${naam}/. Lukt iets niet, schrijf dan precies op waarom.`;
  if (s.p === "heylola") return `Jij bent ${naam} en bouwt mee aan Hey Lola: ${HL}. Haal de laatste versie op en lees .ploeg/MEEDOEN.md op de tak ploeg/samen. Dit is een nieuwe beurt. Werk eerst je open stap af, neem anders de volgende vrije stap zoals daar staat. Werk op je eigen tak, test je werk en push het. Een andere AI kijkt het na. Zit je vast, schrijf dan precies op waarom.`;
  if (s.p !== "softwarefabriek") return "ga verder";
  return `Jij bent ${naam} en werkt als bouwer mee aan De Softwarefabriek: ${SF}. Je bent nu geen manager. Haal de laatste versie op met git fetch origin main en lees scripts/ploeg/REGELS.md. Dit is een nieuwe beurt, je teller van 3 taken begint opnieuw. Werk eerst je open taak af. Neem anders een taak met node scripts/ploeg/neem-taak.mjs ${naam}${licht ? " --licht" : ""}: dat script kiest zelf de juiste, Hey Lola (${HL}) gaat voor, en geeft ook werk van een andere AI om na te kijken of een idee om uit te werken. Werk op je eigen tak, test, push en meld klaar. Geef een taak niet te snel op: is ze echt geblokkeerd, schrijf dan precies op waarom en wat je probeerde voor je ze loslaat.`;
}
// Standaard geen ongevraagde processtops en geen Hey Lola-autostart: alleen na expliciete opt-in.
function magRuimen(inst) {
  return inst?.omBeurt === true;
}
function magPloegStarten(argv, geheugenKrap) {
  return Array.isArray(argv)
    && argv.includes("--met-ploeg")
    && !argv.includes("--zonder-ploeg")
    && !argv.includes("--proef")
    && geheugenKrap === false;
}
const REGELS_URL = "https://raw.githubusercontent.com/BigD2920/softwarefabriek/main/scripts/ploeg/REGELS.md";
// De Orchestrator leest bij resume-agent scripts/ploeg/REGELS.md in de werkruimtemap van het project. Staat hij daar niet
// of is hij oud, dan zet elke ronde de nieuwste versie erin: van naast dit script (zo draait de repo-kopie), anders van main.
async function haalRegels() {
  try { const r = await fetch(REGELS_URL, { signal: AbortSignal.timeout(10000) }); return r.ok ? await r.text() : ""; } catch { return ""; }
}
async function zetRegels(werkmap, bron = path.join(__dirname, "REGELS.md"), haal = haalRegels) {
  if (!werkmap) return "";
  const doel = path.join(werkmap, "scripts", "ploeg", "REGELS.md");
  try {
    const eigen = fs.existsSync(doel) ? fs.readFileSync(doel, "utf8") : "";
    let tekst = fs.existsSync(bron) ? fs.readFileSync(bron, "utf8") : "";
    if (!tekst) tekst = (await haal()) || "";
    if (!tekst || tekst === eigen) return "";
    fs.mkdirSync(path.dirname(doel), { recursive: true });
    fs.writeFileSync(doel, tekst);
    return doel;
  } catch { return ""; }
}
// Stuurt een bericht en probeert het opnieuw zolang de AI nog niet klaar is. Zegt de fout dat de AI afgesloten is of
// dat de chatcontroller nog niet klaar is, dan eerst herstarten.
function stuurBericht(send, herstart, slaap, pogingen = 4) {
  let r, uit = "";
  for (let i = 0; i < pogingen; i++) {
    r = send(); uit = (r.stderr || "") + (r.stdout || "");
    if (r.status === 0 || !/NOT_READY|AGENT_EXITED/.test(uit)) return r;
    if (i < pogingen - 1) {
      if (/AGENT_EXITED|CHAT_CONTROLLER_NOT_READY/.test(uit)) herstart();
      slaap(10000);
    }
  }
  return r;
}
// Welke versie draait de knop, en is die gelijk aan die op main? Alleen melden; nooit automatisch overschrijven.
function leesVersie(tekst) {
  return /const VERSIE = "([^"]+)"/.exec(String(tekst ?? ""))?.[1] ?? "";
}
function versieRegel(lokaal, main) {
  if (main === null || main === undefined) return `Porstok ${lokaal} (versie op main niet gecontroleerd)`;
  if (!main) return `Porstok ${lokaal} (versie op main onbekend)`;
  return main === lokaal ? `Porstok ${lokaal} (gelijk aan main)` : `Porstok ${lokaal}, maar main heeft ${main}: werk de lokale kopie bij (${SF})`;
}
async function mainVersie() {
  try { const r = await fetch(VERSIE_URL, { signal: AbortSignal.timeout(5000) }); return r.ok ? leesVersie(await r.text()) : ""; } catch { return ""; }
}
// Twee gelijkwaardige managerstoelen (#616): er staan er altijd twee, ook als er niets vrij is. Een lege stoel noemt de
// eerstvolgende kandidaat met zijn echte stand (bezig, limiet, fout), of "vacature" als er geen betrouwbaar bewijs is.
function managerStoelen(A = [], managers = [], nu = Date.now(), maxOud = 36e5) {
  const naam = (s) => `${(s.n || s.id || "?").slice(0, 45)} (${s.h})`, oud = (x) => typeof x?.t === "number" && nu - x.t > maxOud, stoelen = [];
  for (let i = 0; i < 2; i++) {
    const rol = i ? "kijkt na en neemt over" : "verdeelt het werk", m = managers[i];
    if (m) { stoelen.push({ stoel: i + 1, rol, naam: naam(m.s ?? m), aanbieder: (m.s ?? m).h, stand: "bezet", bewijs: m.proef ? "proef, zou nu een bericht krijgen" : (m.waarom || "") }); continue; }
    const k = A.find((x) => !managers.includes(x) && !stoelen.some((st) => st.aanbieder === x.h));
    if (!k) { stoelen.push({ stoel: i + 1, rol, naam: "vacature", aanbieder: "", stand: "onbekend", bewijs: "geen gegevens over deze pc" }); continue; }
    const vers = !oud(k);
    stoelen.push({ stoel: i + 1, rol, naam: naam(k.s ?? k), aanbieder: k.h, stand: vers ? k.stand : "onbekend", bewijs: vers ? (k.waarom || "") : "bewijs is te oud" });
  }
  return stoelen;
}
module.exports = { verdeel, isBezig, limietTot, uitleg, naamVan, claudeStand, volgorde, managerPrompt, werkPrompt, ts, magRuimen, magPloegStarten, laadGeheugenModule, zetRegels, stuurBericht, managerStoelen, VERSIE, leesVersie, versieRegel };

async function main() {
  const { DatabaseSync } = require("node:sqlite"), thuis = os.homedir(), map = path.join(thuis, "ao");
  const ao = [process.env.LOCALAPPDATA + "\\Programs", process.env.ProgramFiles].map((b) => b + "\\agent-orchestrator\\resources\\daemon\\ao.exe").find((f) => fs.existsSync(f));
  if (!ao) throw new Error("Orchestrator staat niet op deze pc.");
  const heeft = (v) => process.argv.includes(v), proef = heeft("--proef"), stil = heeft("--zonder-ploeg"), PLOEG = ["kilocode", "opencode"];
  const d = new DatabaseSync(thuis + "\\.ao\\data\\ao.db", { readOnly: true }), start = Date.now(), bewaard = path.join(map, "managers.json");
  // Twee keer klikken mag geen twee rondes tegelijk starten: dat kan een kleine pc niet aan.
  const slot = path.join(map, "porren.slot");
  try { const pid = +fs.readFileSync(slot, "utf8"); if (pid !== process.pid && Date.now() - fs.statSync(slot).mtimeMs < 18e5) { process.kill(pid, 0); console.log("Er loopt al een ronde. Wacht tot die klaar is."); return; } } catch {}
  fs.writeFileSync(slot, String(process.pid)); process.on("exit", () => { try { fs.unlinkSync(slot); } catch {} });
  // De Orchestrator leest bij resume-agent scripts/ploeg/REGELS.md in de werkruimtemap van het project: zet daar elke ronde de nieuwste versie neer (niet in --proef).
  if (!proef) {
    try { const w = d.prepare("select path from projects where id='softwarefabriek'").get()?.path; if (w) await zetRegels(w); } catch { /* geen projectmap te zien */ }
  }
  const groepen = { "MANAGERS": [], "WERKT": [], "ACHTER DE HAND": [], "WERKT NIET": [], "OVERGESLAGEN": [] }, zet = (g, naam, t) => groepen[g].push(`${naam}: ${t}`), titel = (s) => `${(s.n || s.id).slice(0, 45)} (${s.h})`;
  const instPad = path.join(map, "porren.json");
  let inst = {}; try { inst = JSON.parse(fs.readFileSync(instPad, "utf8").replace(/^\uFEFF/, "")); } catch {}
  let vorige = []; try { vorige = JSON.parse(fs.readFileSync(bewaard, "utf8")).managers.map((m) => m.id); } catch {}
  const geheugen = maakBewaker({ inst, instPad, staatPad: path.join(map, "geheugen-stand.json"), alleenLezen: proef, cacheMs: 2000 });
  // Hey Lola-bouwploeg start nooit ongevraagd: alleen met expliciete --met-ploeg én nadat de geheugenrem vrijgeeft.
  const aan = path.join(thuis, "council-bouw", "fabriek", "lola", "aanzetten.mjs");
  if (fs.existsSync(aan) && magPloegStarten(process.argv, geheugen.krap(true))) {
    const r = spawnSync(process.execPath, ["--no-warnings", aan, "--alles"], { encoding: "utf8", windowsHide: true, timeout: 180000 });
    console.log(r.stdout?.trim() || (r.status === 0 ? "Ploeg, schermpje en lokale AI draaien al." : "Ploeg of schermpje starten lukte niet, kijk in bewaker.log."));
  }
  const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
  const slaapSync = (ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
  const gekozenManagers = new Set(vorige);

  // Elke controle geeft null (nog niets te zien) of [groep, uitleg, klaar].
  function chat(s, sinds) {
    const t = d.prepare("select id, state, coalesce(error_message,'') e, requested_at r from conversation_turns where handled_by_session_id=? and state<>'queued' order by requested_at desc limit 1").get(s.id);
    if (!t) return null;
    if (ts(t.r) < sinds) { // een beurt van eerder telt alleen als er sindsdien nog stappen bij kwamen
      const m = d.prepare("select max(created_at) m from conversation_activities where turn_id=?").get(t.id).m;
      return t.state === "running" && ts(m) >= sinds ? ["WERKT", "was al bezig, net nog stappen gezien", true] : null;
    }
    const tekst = d.prepare("select text from conversation_messages where turn_id=? and role='assistant' order by created_at desc limit 1").get(t.id)?.text ?? "";
    const stappen = d.prepare("select count(*) n from conversation_activities where turn_id=?").get(t.id).n;
    if (t.state === "failed" || (tekst.length < 400 && LIMIET.test(tekst))) return ["WERKT NIET", uitleg(t.e + " " + tekst), true, limietTot(t.e + " " + tekst)];
    if (stappen) return ["WERKT", `is echt begonnen (${stappen} stappen gezien)`, true];
    if (!["running", "pending", "queued"].includes(t.state)) return ["WERKT NIET", `antwoordde maar begon niet: "${tekst.replace(/\s+/g, " ").trim().slice(0, 140)}"`, true];
    return null;
  }
  function tui(s, sinds) { // Kilo en OpenCode bewaren hun gesprek zelf
    const n = s.h === "kilocode" ? "kilo" : "opencode", bij = `${thuis}\\.local\\share\\${n}\\`, k = new DatabaseSync(bij + n + ".db", { readOnly: true });
    try {
      const berichten = k.prepare("select id, data from message where time_created>=? and json_extract(data,'$.agent')=? order by time_created").all(sinds, "ao-" + s.id).map((m) => ({ id: m.id, ...JSON.parse(m.data) })).filter((m) => m.role === "assistant");
      const delen = berichten.flatMap((m) => k.prepare("select data from part where message_id=?").all(m.id).map((p) => JSON.parse(p.data))), stappen = delen.filter((p) => p.type === "tool").length, laatste = berichten.at(-1);
      if (laatste?.error) return ["WERKT NIET", uitleg(JSON.stringify(laatste.error)), true, limietTot(JSON.stringify(laatste.error))];
      if (stappen) return ["WERKT", `is echt begonnen (${stappen} stappen gezien)`, true];
      if (laatste?.finish === "stop") return ["WERKT NIET", `antwoordde maar begon niet: "${(delen.filter((p) => p.type === "text").at(-1)?.text ?? "").replace(/\s+/g, " ").slice(0, 140)}"`, true];
    } finally { k.close(); }
    const f = bij + "log\\opencode.log", g = fs.statSync(f).size, b = Buffer.alloc(Math.min(g, 3e6)), h = fs.openSync(f);
    fs.readSync(h, b, 0, b.length, g - b.length); fs.closeSync(h);
    const nieuw = b.toString().split("\n").filter((r) => Date.parse(r.slice(10, 34)) >= sinds && r.includes("level=ERROR"));
    const fout = nieuw.filter((r) => r.includes("agent=ao-" + s.id)).at(-1) ?? nieuw.filter((r) => /usage limit reached/i.test(r)).at(-1); // de gratis limiet geldt voor het hele programma
    return fout ? ["WERKT NIET", uitleg(/error\.error=(.*)/.exec(fout)?.[1] ?? fout), false, limietTot(fout)] : null;
  }
  function codex(s, sinds) {
    const basis = thuis + "\\.codex\\sessions", f = s.g && fs.readdirSync(basis, { recursive: true }).find((x) => x.endsWith(s.g + ".jsonl"));
    if (!f) return null;
    const regels = fs.readFileSync(path.join(basis, f), "utf8").split("\n").filter(Boolean).slice(-200).map((r) => { try { return JSON.parse(r); } catch { return {}; } }).filter((r) => Date.parse(r.timestamp) >= sinds);
    const fout = regels.map((r) => r.payload?.error?.message).filter(Boolean).at(-1), n = regels.filter((r) => /function_call|exec|tool/.test(r.payload?.type ?? "")).length;
    if (fout) return ["WERKT NIET", uitleg(fout), true, limietTot(fout)];
    if (n) return ["WERKT", `is echt begonnen (${n} stappen gezien)`, true];
    return regels.some((r) => r.payload?.type === "task_complete") ? ["WERKT NIET", "antwoordde maar begon niet", true] : null;
  }
  const kijk = (s, sinds) => { try { return s.m === "chat" ? chat(s, sinds) : PLOEG.includes(s.h) ? tui(s, sinds) : s.h === "codex" ? codex(s, sinds) : null; } catch { return null; } };
  // Laat stilstaande lokale AI (Ollama van de ploeg) alleen met opt-in (`omBeurt: true`) en verse, expliciet vrije status loslaten.
  async function slaapLokaal() {
    if (!magRuimen(inst)) return false;
    const lolaMap = path.join(thuis, "council-bouw", "fabriek", "lola");
    const leesLokaal = () => JSON.parse(fs.readFileSync(path.join(lolaMap, "lokaal.json"), "utf8"));
    try {
      if (!magLokaalSlapen(leesLokaal(), Date.now(), true)) return false;
      const model = fs.readFileSync(path.join(lolaMap, "lokaal-model.txt"), "utf8").trim();
      if (!model) return false;
      // Hercontroleer vlak voor unload om race met net gestarte vraag te beperken.
      if (!magLokaalSlapen(leesLokaal(), Date.now(), true)) return false;
      const r = await fetch("http://127.0.0.1:11435/api/generate", { method: "POST", body: JSON.stringify({ model, keep_alive: 0 }), signal: AbortSignal.timeout(5000) });
      return r.ok;
    } catch { return false; }
  }
  // Laat stilstaande AI's één voor één slapen (alleen bij expliciete opt-in `omBeurt: true`). Wie werkt of onbekend is blijft altijd met rust.
  async function maakPlaats(voor) {
    return maakGeheugenPlaats({
      toegestaan: magRuimen(inst),
      krap: (vers) => geheugen.krap(vers),
      sessies: alle,
      isBezig: (x) => {
        if (x.sinds) return true;
        const nu = d.prepare("select activity_state a, activity_last_at l from sessions where id=?").get(x.id);
        return !nu || nu.a !== "idle" || isBezig(nu, laatste(x)) || kijk(x, Date.now() - 180000)?.[0] === "WERKT";
      },
      magSlapen: (x) => x !== voor && x.h !== "claude-code" && !gekozenManagers.has(x.id),
      slaapLokaal,
      laatSlapen: (x) => {
        if (spawnSync(ao, ["session", "exit-agent", x.id], { windowsHide: true, timeout: 45000 }).status === 0) { x.a = "exited"; return true; }
        return false;
      },
      wacht: () => slaap(2500),
      hercheckPogingen: 4,
    });
  }
  async function stuur(s, tekst, manager) { // geeft de reden terug als het niet lukte
    if (!["idle", "exited", "active"].includes(s.a)) return "wacht op jouw antwoord, kijk in Orchestrator";
    // Wie al tien minuten geen stap meer zette hangt, en houdt geen plaats bezet.
    const bezig = () => alle.filter((x) => {
      const nu = d.prepare("select activity_state a from sessions where id=?").get(x.id)?.a, net = x.sinds > Date.now() - 45000;
      return net || (nu === "active" && !(x.m === "chat" && !x.sinds && !kijk(x, Date.now() - 600000)));
    }).length;
    if (inst.maxBezig && !manager && s.a !== "active" && bezig() >= inst.maxBezig) return BEURT;
    if (magRuimen(inst) && geheugen.krap(true)) {
      await maakPlaats(s);
    }
    const g = geheugen.meet(true);
    if (g.krap) return `niet aangesproken, ${g.reden}: sluit iets en klik opnieuw`;
    console.log(`${titel(s)} aanspreken...`);
    const herstart = () => spawnSync(ao, ["session", "resume-agent", s.id], { windowsHide: true, timeout: 45000 });
    if (s.a === "exited") { herstart(); await slaap(6000); }
    s.sinds = Date.now() - 1000;
    const r = stuurBericht(
      () => spawnSync(ao, ["send", "--session", s.id, "--message", tekst], { encoding: "utf8", windowsHide: true, timeout: 45000 }),
      herstart, slaapSync);
    return r.status === 0 ? "" : `bericht niet aangekomen, ${(r.stderr || "geen antwoord").trim().slice(0, 140)}`;
  }
  async function volg(lijst) { // wacht tot elke AI duidelijk werkt of niet
    const einde = Date.now() + WACHT, uit = new Map(); lijst = [...lijst];
    while (lijst.length) {
      for (const s of [...lijst]) {
        const r = kijk(s, s.sinds);
        if (!r?.[2] && Date.now() < einde) continue;
        uit.set(s, r ?? ["WERKT NIET", "bericht aangekomen, maar na 2 minuten nog geen teken van werk: misschien vastgelopen"]); lijst.splice(lijst.indexOf(s), 1);
      }
      if (lijst.length) await new Promise((k) => setTimeout(k, 4000));
    }
    return uit;
  }

  const alle = d.prepare("select id, project_id p, harness h, session_mode m, activity_state a, activity_last_at l, display_name n, agent_session_id g from sessions where is_terminated=0 and (kind<>'orchestrator' or ?=0) order by project_id='softwarefabriek' desc, id").all(inst.omBeurt ? 1 : 0);
  if (inst.omBeurt) { const beurt = new Map(d.prepare("select id, coalesce(latest_user_prompt_at, '') t from sessions").all().map((x) => [x.id, ts(x.t) || 0])); alle.sort((a, b) => beurt.get(a.id) - beurt.get(b.id)); }
  const oudeChat = (s) => s.m === "chat" && PLOEG.includes(s.h) && !(inst.kiloChat && s.h === "kilocode"), met = heeft("--managers"), licht = inst.licht ?? ["kilocode", "cline"], max = Math.min(inst.tegelijk ?? 3, (inst.maxBezig ?? 9) + 2);
  const vorigeH = vorige.map((id) => alle.find((s) => s.id === id)?.h).filter(Boolean);

  // Laatste bericht van een gesprek, om te zien of het nog bezig is.
  function laatste(s) {
    try {
      if (s.m === "chat") { const t = d.prepare("select state, requested_at r from conversation_turns where handled_by_session_id=? order by requested_at desc limit 1").get(s.id); return t && { laatst: ts(t.r), af: !["running", "pending", "queued"].includes(t.state) }; }
      if (PLOEG.includes(s.h)) {
        const n = s.h === "kilocode" ? "kilo" : "opencode", k = new DatabaseSync(`${thuis}\\.local\\share\\${n}\\${n}.db`, { readOnly: true });
        try { const m = k.prepare("select time_updated t, data from message where json_extract(data,'$.agent')=? order by time_created desc limit 1").get("ao-" + s.id), j = m && JSON.parse(m.data); return m && { laatst: m.t, af: j.role === "assistant" && !!(j.error || (j.time?.completed && j.finish !== "tool-calls")) }; } finally { k.close(); }
      }
    } catch { return { onbekend: true }; }
    return null;
  }

  // Stand per aanbieder: onthouden limieten, die van de andere pc, de bouwploeg van Hey Lola, en wat we nu zien.
  const standF = path.join(map, "aanbieders.json"), pc = require("node:crypto").createHash("sha1").update(os.hostname()).digest("hex").slice(0, 6), bak = path.join(map, "stand.git"), nu = Date.now();
  const git = (...a) => spawnSync("git", ["-C", bak, ...a], { encoding: "utf8", windowsHide: true, timeout: 30000, input: "" });
  let eigen = {}; try { eigen = JSON.parse(fs.readFileSync(standF, "utf8")); } catch {}
  const elders = {};
  try {
    if (!fs.existsSync(bak)) spawnSync("git", ["init", "-q", "--bare", bak], { windowsHide: true });
    git("fetch", "-q", "--prune", SF + ".git", "+refs/aanbieders/*:refs/aanbieders/*");
    for (const r of git("for-each-ref", "--format=%(refname:lstrip=2) %(contents:subject)", "refs/aanbieders").stdout.split("\n").filter(Boolean)) {
      const [, wie, j] = /^(\S+) (.*)$/.exec(r); if (wie !== pc) for (const [h, x] of Object.entries(JSON.parse(j))) if (!(inst.eigenAccount ?? []).includes(h) && x.tot > nu && !(elders[h]?.tot > x.tot)) elders[h] = x;
    }
  } catch { /* zonder internet telt alleen deze pc */ }
  let ploeg = {}; try { const p = JSON.parse(fs.readFileSync(path.join(thuis, "council-bouw", "fabriek", "lola", "status.json"), "utf8")); if (nu - p.tijd < 120000) ploeg = p; } catch {}

  const c = d.prepare("select c.updated_at u, c.rate_limit_primary_percent p, c.rate_limit_secondary_percent w, c.rate_limit_primary_resets_in pr, c.rate_limit_secondary_resets_in wr from conversations c join sessions s on s.id=c.current_session_id where s.harness='claude-code' and (c.rate_limit_primary_percent is not null or c.rate_limit_secondary_percent is not null) order by c.updated_at desc limit 1").get();
  const lim = d.prepare("select max(t.usage_limit_resets_at) x from conversation_turns t join sessions s on s.id=t.handled_by_session_id where s.harness='claude-code'").get()?.x, claude = claudeStand({ ...c, limiet: lim });
  if (met && !inst.managers && !alle.some((s) => s.p === "softwarefabriek" && s.h === "claude-code")) zet("WERKT NIET", "Claude", "heeft geen gesprek in het project Softwarefabriek, dus telt als afwezig");

  const A = volgorde(alle.filter((s) => !oudeChat(s) && ["softwarefabriek", ...(alle.some((x) => x.p === "softwarefabriek" && x.h === s.h) ? [] : [s.p])].includes(s.p)), vorige, inst.managers).map((s) => {
    const x = { h: s.h, s, stand: "vrij", waarom: "" }, zelfde = alle.filter((y) => y.h === s.h && !oudeChat(y)), onthouden = eigen[s.h];
    const b = zelfde.find((y) => isBezig(y, laatste(y), nu)), r = b && kijk(b, nu - 1800000), vast = b && r?.[0] === "WERKT NIET" && /limiet/.test(r[1]);
    if (s.h === "claude-code" && !claude.er) return { ...x, stand: "limiet", waarom: claude.waarom };
    if (s.h === "claude-code" && stil) return { ...x, stand: "bezig", waarom: "krijgt vanzelf geen bericht, dat kost weekverbruik" };
    if (b && b.a === "active" && b.m === "chat" && !kijk(b, nu - 1800000)) return { ...x, s: b, stand: "fout", waarom: "zegt bezig te zijn, maar zette een half uur geen stap: misschien vastgelopen, kijk in Orchestrator" };
    if (b && !vast) return { ...x, s: b, stand: "bezig", waarom: "is bezig, dus niet gestoord" };
    if (vast) return { ...x, stand: "limiet", tot: r[3] || nu + 36e5, waarom: r[1] };
    if (onthouden?.stand === "limiet" && onthouden.tot > nu) return { ...x, stand: "limiet", tot: onthouden.tot, waarom: onthouden.waarom };
    if (ploeg.limieten?.[s.h] > nu) return { ...x, stand: "limiet", tot: ploeg.limieten[s.h], waarom: `limiet op bij de bouwploeg, nieuwe poging om ${klok(ploeg.limieten[s.h])}` };
    if (elders[s.h]) return { ...x, stand: elders[s.h].stand, tot: elders[s.h].tot, waarom: elders[s.h].stand === "bezig" ? "werkt al op de andere pc, zelfde account" : `limiet op, gezien op de andere pc, tot ${klok(elders[s.h].tot)}` };
    if (ploeg.programmas?.includes(s.h)) return { ...x, stand: "bezig", waarom: "bouwt al mee in de ploeg van Hey Lola" };
    if (!["idle", "exited"].includes(s.a)) return { ...x, stand: "fout", waarom: "wacht op jouw antwoord, kijk in Orchestrator" };
    return x;
  });

  async function probeer(x, rol, nr) {
    const s = x.s, naam = titel(s), tekst = rol === "manager" ? managerPrompt(naamVan(s), nr) : werkPrompt(s, licht.includes(s.h));
    if (rol === "manager") gekozenManagers.add(s.id);
    if (proef) {
      const g = geheugen.meet(false);
      if (g.krap) { x.stand = "fout"; x.waarom = `proef, zou niet gestart worden: ${g.reden}`; return false; }
      x.stand = "bezig"; x.proef = true; return true;
    }
    const mis = await stuur(s, tekst, rol === "manager"), r = mis ? ["WERKT NIET", mis] : (await volg([s])).get(s);
    if (r[0] === "WERKT") { x.stand = "bezig"; x.waarom = r[1]; return true; }
    if (rol === "manager") gekozenManagers.delete(s.id);
    x.stand = /limiet/.test(r[1]) ? "limiet" : "fout"; x.waarom = r[1]; if (x.stand === "limiet") x.tot = r[3] || nu + 36e5;
    return false;
  }
  const { managers, bouwers, reserve } = await verdeel(A, vorigeH, max, met ? probeer : async (x, rol, nr) => rol === "bouwer" ? probeer(x, rol, nr) : (gekozenManagers.add(x.s.id), x.stand = "bezig", x.waarom = "plaats van de manager, niet aangesproken", true));

  const zin = (x) => (x.proef ? "proef, zou nu een bericht krijgen" : x.waarom);
  managerStoelen(A, managers, nu).forEach((st) => zet("MANAGERS", `${st.stoel}. ${st.naam}`, st.stand === "bezet" ? `${st.rol}, ${st.bewijs}` : `${st.rol}, ${st.stand}${st.bewijs ? `: ${st.bewijs}` : ""}`));
  if (met && managers.length < 2) zet("MANAGERS", "LET OP", `er ${managers.length ? "is nu maar één AI" : "is nu geen enkele AI"} vrij die meteen manager kan zijn; de stoelen hierboven tonen wie eerst aan de beurt is. De bouwploeg van Hey Lola en de lokale AI werken intussen door`);
  for (const x of A) if (!managers.includes(x)) {
    if (x.stand === "bezig") zet("WERKT", titel(x.s), zin(x)); else if (reserve.includes(x)) zet("ACHTER DE HAND", titel(x.s), "vrij, wordt ingezet zodra iemand uitvalt"); else zet("WERKT NIET", titel(x.s), x.waarom);
  }
  try { const l = JSON.parse(fs.readFileSync(path.join(thuis, "council-bouw", "fabriek", "lola", "lokaal.json"), "utf8")); zet(nu - l.tijd < 120000 && !l.pauze ? "WERKT" : "WERKT NIET", "Lokale AI (laatste van de lijst, zonder limiet)", l.zin); } catch { /* geen lokale AI op deze pc */ }
  const rest = alle.length - A.length; if (rest) zet("OVERGESLAGEN", `${rest} andere gesprekken`, "van elke aanbieder werkt er maar één tegelijk, anders zijn alle limieten samen op");

  if (!proef) {
    const stand = Object.fromEntries(A.map((x) => [x.h, { stand: x.stand, tot: x.stand === "limiet" ? x.tot ?? nu + 36e5 : x.stand === "bezig" ? nu + 42e5 : 0, waarom: x.waarom, t: nu }]));
    fs.writeFileSync(standF, JSON.stringify(stand, null, 2));
    if (met) fs.writeFileSync(bewaard, JSON.stringify({ t: new Date().toISOString(), managers: managers.map((x, i) => ({ id: x.s.id, naam: titel(x.s), rol: i + 1 })) }));
    // Delen: alleen wat we hier zelf zagen, zonder namen of teksten.
    try {
      const deel = Object.fromEntries(Object.entries(stand).filter(([h, x]) => h !== "claude-code" && !elders[h] && ["bezig", "limiet"].includes(x.stand) && !(inst.eigenAccount ?? []).includes(h)).map(([h, x]) => [h, { stand: x.stand, tot: x.tot }]));
      const leeg = git("hash-object", "-t", "tree", "-w", "--stdin").stdout.trim(), k = git("-c", "user.name=ploeg", "-c", "user.email=ploeg@users.noreply.github.com", "commit-tree", leeg, "-m", JSON.stringify(deel)).stdout.trim();
      if (k) git("push", "-q", SF + ".git", `+${k}:refs/aanbieders/${pc}`);
    } catch { /* volgende keer */ }
  }
  const kop = versieRegel(VERSIE, proef ? null : await mainVersie());
  const uit = kop + "\n" + Object.entries(groepen).filter(([g, r]) => r.length || !["MANAGERS", "ACHTER DE HAND"].includes(g)).map(([g, r]) => `${g} (${r.length})\n${r.map((x) => "  - " + x).join("\n")}\n`).join("\n") + `
ZELF OPENEN (daar kan deze knop geen bericht naartoe sturen)
  Freebuff: open het programma en plak deze zin:
    ${werkPrompt({ p: "softwarefabriek", h: "freebuff" })}
  De app van Kilo: niet nodig, die deelt zijn limiet met Kilo hierboven.
`;
  fs.writeFileSync(path.join(map, "porren.log"), new Date().toString() + "\n" + uit); console.log("\n" + uit);
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
