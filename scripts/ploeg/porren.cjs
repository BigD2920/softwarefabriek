// De knop "Por alle AI's". Zorgt voor twee managers, geeft elke andere AI in Orchestrator op deze pc een werkprompt
// en kijkt daarna of ze ECHT begint. Beantwoordt nooit goedkeuringsvragen.
//   node porren.cjs --managers                 de knop: eerst twee managers, dan de rest
//   node porren.cjs --managers --zonder-ploeg  elk uur vanzelf: Claude krijgt dan nooit een bericht, Kilo en OpenCode alleen als manager
// Per pc instelbaar in <thuis>/ao/porren.json, bijvoorbeeld {"managers":["opencode","kilocode"],"geheugenMB":600}. Zonder bestand: Claude en Antigravity.
//   "kiloChat": true     Kilo is hier aangemeld, dus zijn gesprekken in chatweergave werken wel
//   "omBeurt": true      weinig geheugen: wie het langst wachtte eerst, stilstaande AI's gaan slapen om plaats te maken, en de vaste Orchestrator-gesprekken blijven met rust
//   "maxBezig": 4        nooit meer AI's tegelijk aan het werk, de rest komt bij de volgende klik (de twee managers komen er altijd bij)
//   node porren.cjs                            een manager vraagt het: alleen de bouwers, de managers blijven met rust
const { spawnSync } = require("node:child_process"), os = require("node:os"), fs = require("node:fs"), path = require("node:path");
const SF = "https://github.com/BigD2920/softwarefabriek", HL = "https://github.com/BigD2920/HeyLola", WACHT = 120000, BEURT = "komt bij een volgende klik aan de beurt, er werken er genoeg voor deze pc";
const LIMIET = /limit|quota|Sign up for free|come back later|upgrade your plan|add credits/i, AANMELD = /not (logged|signed) in|please (log|sign) ?in|unauthorized|authentication|invalid (api )?key/i;
const klok = (ms) => new Date(ms).toLocaleString("nl-BE", { ...(ms - Date.now() > 72e6 && { day: "numeric", month: "long", year: "numeric" }), hour: "2-digit", minute: "2-digit" });
const ts = (s) => Date.parse(String(s).replace(/^(\S+) (\d\d:\d\d:\d\d)(\.\d{1,3})?\d* \+0000 UTC$/, "$1T$2$3Z"));

function uitleg(t, nu = Date.now()) { // fouttekst -> gewone taal
  if (LIMIET.test(t)) {
    const duur = /(?:resets?|try again) in ((?:\d+[dhms]\s*)+)/i.exec(t)?.[1], dag = /try again at (\w+ \d+)\w*,? (\d{4}) (\d+:\d+ [AP]M)/i.exec(t);
    if (duur) { let ms = 0; for (const [, n, e] of duur.matchAll(/(\d+)([dhms])/g)) ms += n * { d: 864e5, h: 36e5, m: 6e4, s: 1e3 }[e]; return `limiet op tot ${klok(nu + ms)}`; }
    if (dag) return `limiet op tot ${klok(Date.parse(`${dag[1]} ${dag[2]} ${dag[3]}`))}`;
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
  const rang = ["claude-code", "agy", "kiro", "opencode", "opencode-v2", "kilocode", "cline", "codex"], plaats = (s) => {
    const v = vast.indexOf(s.h), i = rang.indexOf(s.h); return v >= 0 ? v : vorige.includes(s.id) ? 50 : 51 + (i < 0 ? 99 : i);
  };
  const gezien = new Set();
  return [...sessies].sort((a, b) => plaats(a) - plaats(b) || /^manager/i.test(b.n || "") - /^manager/i.test(a.n || "") || (a.id < b.id ? 1 : -1)).filter((s) => !gezien.has(s.h) && gezien.add(s.h));
}
const managerPrompt = (naam, rol) => `Jij bent ${naam} en nu manager ${rol} van 2 van De Softwarefabriek: ${SF}. Rond eerst je lopende bouwtaak af: push je werk en meld het klaar, of geef de taak vrij met node scripts/ploeg/neem-taak.mjs ${naam} vrij <taak>. Haal dan de laatste versie op met git fetch origin main en lees git show origin/main:skills/manager/STARTEN.md. ${rol === 1
  ? "Jij verdeelt het werk. Doe nu een ronde: stand bekijken, opdrachten geven, wat goedgekeurd is samenvoegen, daarna por."
  : `Jij kijkt werk na met node scripts/ploeg/neem-taak.mjs ${naam} en neemt over als manager 1 stilvalt. Geeft dat script je een bouwtaak omdat er niets na te kijken is, bouw die dan gewoon.`} Je eigen werk keur je nooit goed. Hey Lola (${HL}) gaat voor. Zet niets op main.`;
function werkPrompt(s) {
  const naam = naamVan(s);
  if (s.p === "drive") return `Jij bent ${naam} en werkt in het project Drive. Alles blijft in deze map op deze pc: zet niets op GitHub of online en verstuur niets. Lees REGELS, PROFIEL, TAKEN en AL-GEDAAN in deze map. Dit is een nieuwe beurt. Werk eerst je open taak af, neem anders de volgende uit TAKEN en zet je resultaat in resultaten/${naam}/. Lukt iets niet, schrijf dan precies op waarom.`;
  if (s.p === "heylola") return `Jij bent ${naam} en bouwt mee aan Hey Lola: ${HL}. Haal de laatste versie op en lees .ploeg/MEEDOEN.md op de tak ploeg/samen. Dit is een nieuwe beurt. Werk eerst je open stap af, neem anders de volgende vrije stap zoals daar staat. Werk op je eigen tak, test je werk en push het. Een andere AI kijkt het na. Zit je vast, schrijf dan precies op waarom.`;
  if (s.p !== "softwarefabriek") return "ga verder";
  return `Jij bent ${naam} en werkt als bouwer mee aan De Softwarefabriek: ${SF}. Je bent nu geen manager. Haal de laatste versie op met git fetch origin main en lees scripts/ploeg/REGELS.md. Dit is een nieuwe beurt, je teller van 3 taken begint opnieuw. Werk eerst je open taak af. Neem anders een taak met node scripts/ploeg/neem-taak.mjs ${naam}: dat script kiest zelf de juiste, Hey Lola (${HL}) gaat voor, en geeft ook werk van een andere AI om na te kijken of een idee om uit te werken. Werk op je eigen tak, test, push en meld klaar. Geef een taak niet te snel op: is ze echt geblokkeerd, schrijf dan precies op waarom en wat je probeerde voor je ze loslaat.`;
}
module.exports = { uitleg, naamVan, claudeStand, volgorde, managerPrompt, werkPrompt, ts };

async function main() {
  const { DatabaseSync } = require("node:sqlite"), thuis = os.homedir(), map = path.join(thuis, "ao");
  const ao = [process.env.LOCALAPPDATA + "\\Programs", process.env.ProgramFiles].map((b) => b + "\\agent-orchestrator\\resources\\daemon\\ao.exe").find((f) => fs.existsSync(f));
  if (!ao) throw new Error("Orchestrator staat niet op deze pc.");
  const heeft = (v) => process.argv.includes(v), proef = heeft("--proef"), stil = heeft("--zonder-ploeg"), PLOEG = ["kilocode", "opencode"];
  const d = new DatabaseSync(thuis + "\\.ao\\data\\ao.db", { readOnly: true }), start = Date.now(), bewaard = path.join(map, "managers.json");
  // Twee keer klikken mag geen twee rondes tegelijk starten: dat kan een kleine pc niet aan.
  const slot = path.join(map, "porren.slot");
  try { const pid = +fs.readFileSync(slot, "utf8"); if (pid !== process.pid && Date.now() - fs.statSync(slot).mtimeMs < 18e5) { process.kill(pid, 0); console.log("Er loopt al een ronde. Wacht tot die klaar is."); return; } } catch {}
  try { fs.unlinkSync(slot); } catch {}
  try { fs.writeFileSync(slot, String(process.pid), { flag: "wx" }); } catch { console.log("Er loopt al een ronde. Wacht tot die klaar is."); return; } // wx: van twee klikken op hetzelfde moment wint er één
  process.on("exit", () => { try { fs.unlinkSync(slot); } catch {} });
  const groepen = { "MANAGERS": [], "WERKT": [], "WERKT NIET": [], "OVERGESLAGEN": [] }, zet = (g, naam, t) => groepen[g].push(`${naam}: ${t}`), titel = (s) => `${(s.n || s.id).slice(0, 45)} (${s.h})`;
  let inst = {}; try { inst = JSON.parse(fs.readFileSync(path.join(map, "porren.json"), "utf8")); } catch {}
  let vorige = []; try { vorige = JSON.parse(fs.readFileSync(bewaard, "utf8")).managers.map((m) => m.id); } catch {}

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
    if (t.state === "failed" || (tekst.length < 400 && LIMIET.test(tekst))) return ["WERKT NIET", uitleg(t.e + " " + tekst), true];
    if (stappen) return ["WERKT", `is echt begonnen (${stappen} stappen gezien)`, true];
    if (!["running", "pending", "queued"].includes(t.state)) return ["WERKT NIET", `antwoordde maar begon niet: "${tekst.replace(/\s+/g, " ").trim().slice(0, 140)}"`, true];
    return null;
  }
  function tui(s, sinds) { // Kilo en OpenCode bewaren hun gesprek zelf
    const n = s.h === "kilocode" ? "kilo" : "opencode", bij = `${thuis}\\.local\\share\\${n}\\`, k = new DatabaseSync(bij + n + ".db", { readOnly: true });
    try {
      const berichten = k.prepare("select id, data from message where time_created>=? and json_extract(data,'$.agent')=? order by time_created").all(sinds, "ao-" + s.id).map((m) => ({ id: m.id, ...JSON.parse(m.data) })).filter((m) => m.role === "assistant");
      const delen = berichten.flatMap((m) => k.prepare("select data from part where message_id=?").all(m.id).map((p) => JSON.parse(p.data))), stappen = delen.filter((p) => p.type === "tool").length, laatste = berichten.at(-1);
      if (laatste?.error) return ["WERKT NIET", uitleg(JSON.stringify(laatste.error)), true];
      if (stappen) return ["WERKT", `is echt begonnen (${stappen} stappen gezien)`, true];
      if (laatste?.finish === "stop") return ["WERKT NIET", `antwoordde maar begon niet: "${(delen.filter((p) => p.type === "text").at(-1)?.text ?? "").replace(/\s+/g, " ").slice(0, 140)}"`, true];
    } finally { k.close(); }
    const f = bij + "log\\opencode.log", g = fs.statSync(f).size, b = Buffer.alloc(Math.min(g, 3e6)), h = fs.openSync(f);
    fs.readSync(h, b, 0, b.length, g - b.length); fs.closeSync(h);
    const nieuw = b.toString().split("\n").filter((r) => Date.parse(r.slice(10, 34)) >= sinds && r.includes("level=ERROR"));
    const fout = nieuw.filter((r) => r.includes("agent=ao-" + s.id)).at(-1) ?? nieuw.filter((r) => /usage limit reached/i.test(r)).at(-1); // de gratis limiet geldt voor het hele programma
    return fout ? ["WERKT NIET", uitleg(/error\.error=(.*)/.exec(fout)?.[1] ?? fout), false] : null;
  }
  function codex(s, sinds) {
    const basis = thuis + "\\.codex\\sessions", f = s.g && fs.readdirSync(basis, { recursive: true }).find((x) => x.endsWith(s.g + ".jsonl"));
    if (!f) return null;
    const regels = fs.readFileSync(path.join(basis, f), "utf8").split("\n").filter(Boolean).slice(-200).map((r) => { try { return JSON.parse(r); } catch { return {}; } }).filter((r) => Date.parse(r.timestamp) >= sinds);
    const fout = regels.map((r) => r.payload?.error?.message).filter(Boolean).at(-1), n = regels.filter((r) => /function_call|exec|tool/.test(r.payload?.type ?? "")).length;
    if (fout) return ["WERKT NIET", uitleg(fout), true];
    if (n) return ["WERKT", `is echt begonnen (${n} stappen gezien)`, true];
    return regels.some((r) => r.payload?.type === "task_complete") ? ["WERKT NIET", "antwoordde maar begon niet", true] : null;
  }
  const kijk = (s, sinds) => { try { return s.m === "chat" ? chat(s, sinds) : PLOEG.includes(s.h) ? tui(s, sinds) : s.h === "codex" ? codex(s, sinds) : null; } catch { return null; } };
  // Laat stilstaande AI's slapen. Hun gesprek en werkmap blijven, de knop maakt ze later weer wakker. Wie werkt of op een antwoord wacht blijft wakker.
  function maakPlaats(voor, krap) {
    for (const x of alle) {
      if (!krap()) return;
      if (x === voor || x.sinds || x.h === "claude-code" || managers.some((m) => m.id === x.id)) continue;
      const nu = d.prepare("select activity_state a from sessions where id=?").get(x.id)?.a;
      if (nu !== "idle" || kijk(x, Date.now() - 180000)?.[0] === "WERKT") continue;
      if (spawnSync(ao, ["session", "exit-agent", x.id], { windowsHide: true, timeout: 45000 }).status === 0) { x.a = "exited"; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500); }
    }
  }
  function stuur(s, tekst, manager) { // geeft de reden terug als het niet lukte
    if (!["idle", "exited", "active"].includes(s.a)) return "wacht op jouw antwoord, kijk in Orchestrator";
    // Wie al tien minuten geen stap meer zette hangt, en houdt geen plaats bezet.
    const bezig = () => alle.filter((x) => {
      const nu = d.prepare("select activity_state a from sessions where id=?").get(x.id)?.a, net = x.sinds > Date.now() - 45000;
      return net || (nu === "active" && !(x.m === "chat" && !x.sinds && !kijk(x, Date.now() - 600000)));
    }).length;
    if (inst.maxBezig && !manager && s.a !== "active" && bezig() >= inst.maxBezig) return BEURT;
    const krap = () => os.freemem() < (inst.geheugenMB ?? 900) * 2 ** 20, slaap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    if (inst.omBeurt && krap()) maakPlaats(s, krap);
    for (let i = 0; i < 12 && krap(); i++) slaap(5000);
    if (krap()) return "niet aangesproken, te weinig vrij geheugen: sluit iets en klik opnieuw";
    console.log(`${titel(s)} aanspreken...`);
    if (s.a === "exited") { spawnSync(ao, ["session", "resume-agent", s.id], { windowsHide: true, timeout: 45000 }); slaap(6000); }
    s.sinds = Date.now() - 1000;
    let r; for (let i = 0; i < 4; i++) { // een herstarte AI is soms pas na een halve minuut klaar
      r = spawnSync(ao, ["send", "--session", s.id, "--message", tekst], { encoding: "utf8", windowsHide: true, timeout: 45000 });
      if (r.status === 0 || !/NOT_READY|AGENT_EXITED/.test(r.stderr + r.stdout)) break; slaap(10000);
    }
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

  const alle = d.prepare("select id, project_id p, harness h, session_mode m, activity_state a, display_name n, agent_session_id g from sessions where is_terminated=0 and (kind<>'orchestrator' or ?=0) order by project_id='softwarefabriek' desc, id").all(inst.omBeurt ? 1 : 0);
  if (inst.omBeurt) { const beurt = new Map(d.prepare("select id, coalesce(latest_user_prompt_at, '') t from sessions").all().map((x) => [x.id, ts(x.t) || 0])); alle.sort((a, b) => beurt.get(a.id) - beurt.get(b.id)); }
  const oudeChat = (s) => s.m === "chat" && PLOEG.includes(s.h) && !(inst.kiloChat && s.h === "kilocode"), klaar = new Set(), managers = [];
  if (heeft("--managers") && !proef) {
    const c = d.prepare("select c.updated_at u, c.rate_limit_primary_percent p, c.rate_limit_secondary_percent w, c.rate_limit_primary_resets_in pr, c.rate_limit_secondary_resets_in wr from conversations c join sessions s on s.id=c.current_session_id where s.harness='claude-code' and (c.rate_limit_primary_percent is not null or c.rate_limit_secondary_percent is not null) order by c.updated_at desc limit 1").get();
    const lim = d.prepare("select max(t.usage_limit_resets_at) x from conversation_turns t join sessions s on s.id=t.handled_by_session_id where s.harness='claude-code'").get()?.x;
    const claude = claudeStand({ ...c, limiet: lim }), kandidaten = volgorde(alle.filter((s) => s.p === "softwarefabriek" && !oudeChat(s)), vorige, inst.managers);
    if (!inst.managers && !kandidaten.some((s) => s.h === "claude-code")) zet("WERKT NIET", "Claude", "heeft geen gesprek in het project Softwarefabriek, dus telt als afwezig");
    for (const s of kandidaten) {
      if (managers.length === 2) break;
      const rol = managers.length + 1, naam = titel(s);
      if (s.h === "claude-code" && !claude.er) { klaar.add(s.id); zet("WERKT NIET", naam, claude.waarom); continue; }
      klaar.add(s.id);
      if (s.h === "claude-code" && stil) { managers.push({ id: s.id, naam, rol }); zet("MANAGERS", `${rol}. ${naam}`, `${claude.waarom}, krijgt vanzelf geen bericht`); continue; }
      if (s.a === "active" && vorige.includes(s.id) && kijk(s, start - 180000)?.[0] === "WERKT") { managers.push({ id: s.id, naam, rol }); zet("MANAGERS", `${rol}. ${naam}`, "was al manager en is bezig"); continue; }
      const mis = stuur(s, managerPrompt(naamVan(s), rol), true), r = mis ? ["WERKT NIET", mis] : (await volg([s])).get(s);
      if (r[0] === "WERKT") { managers.push({ id: s.id, naam, rol }); zet("MANAGERS", `${rol}. ${naam}`, `${rol === 1 ? "verdeelt het werk" : "kijkt na en neemt over"}, ${r[1]}`); } else zet("WERKT NIET", naam, r[1]);
    }
    if (managers.length < 2) zet("MANAGERS", "LET OP", `er ${managers.length ? "werkt nu maar één AI" : "werkt nu geen enkele AI"} die manager kan zijn`);
    fs.writeFileSync(bewaard, JSON.stringify({ t: new Date().toISOString(), managers })); vorige = managers.map((m) => m.id);
  }

  const wacht = [];
  for (const s of alle) {
    const naam = titel(s);
    if (klaar.has(s.id)) continue;
    if (vorige.includes(s.id)) { zet("OVERGESLAGEN", naam, "is manager"); continue; }
    if (s.h === "claude-code") { zet("OVERGESLAGEN", naam, "Claude kost je weekverbruik"); continue; }
    if (oudeChat(s)) { zet("OVERGESLAGEN", naam, "oud gesprek in chatweergave, dat blijft hangen"); continue; }
    if (stil && PLOEG.includes(s.h)) continue; // die bouwen al aan Hey Lola en delen die limiet
    if (s.a === "active") {
      const r = kijk(s, start - 180000);
      if (r) zet(r[0], naam, r[0] === "WERKT" ? "was al bezig, laatste 3 minuten nog stappen gezien" : r[1]);
      else zet("WERKT NIET", naam, "zegt bezig te zijn, maar deed de laatste 3 minuten niets zichtbaars: misschien vastgelopen");
      continue;
    }
    if (proef) { zet("OVERGESLAGEN", naam, `proef, zou krijgen: ${werkPrompt(s)}`); continue; }
    const mis = stuur(s, werkPrompt(s));
    if (mis) zet(mis === BEURT ? "OVERGESLAGEN" : "WERKT NIET", naam, mis); else wacht.push(s);
  }
  if (wacht.length) console.log("\nNu kijken of ze echt beginnen (hoogstens 2 minuten)...");
  for (const [s, r] of await volg(wacht)) zet(r[0], titel(s), r[1]);
  const uit = Object.entries(groepen).filter(([g, r]) => r.length || g !== "MANAGERS").map(([g, r]) => `${g} (${r.length})\n${r.map((x) => "  - " + x).join("\n")}\n`).join("\n") + `
ZELF OPENEN (daar kan deze knop geen bericht naartoe sturen)
  Freebuff: open het programma en plak deze zin:
    ${werkPrompt({ p: "softwarefabriek", h: "freebuff" })}
  De app van Kilo: niet nodig, die deelt zijn limiet met Kilo hierboven.
`;
  fs.writeFileSync(path.join(map, "porren.log"), new Date().toString() + "\n" + uit); console.log("\n" + uit);
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
