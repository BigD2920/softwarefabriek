// Huis-pc: schrijft elke 10 seconden status.json voor het schermpje en laat stilstaande AI's slapen, zodat het geheugen niet volloopt.
// Leest alleen: de databank van Orchestrator, de eigen takken en het verslag van de lokale AI. Toont geen privégegevens.
import { DatabaseSync } from "node:sqlite";
import { execFile, spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
const hier = import.meta.dirname, thuis = process.env.USERPROFILE, DAG = 86_400_000;
const js = (p, x) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return x; } };
const ts = (s) => Date.parse(String(s).replace(/^(\S+) (\d\d:\d\d:\d\d).*$/, "$1T$2Z")) || 0;
const uur = (t) => new Date(t).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
const ao = ["C:\\Program Files\\agent-orchestrator", `${process.env.LOCALAPPDATA}\\Programs\\agent-orchestrator`].map((m) => `${m}\\resources\\daemon\\ao.exe`).find(existsSync);
const PROJECTEN = { softwarefabriek: "Softwarefabriek", HeyLola: "Hey Lola" };
// Kilo en OpenCode houden hun antwoorden zelf bij; Orchestrator ziet die soms pas veel later.
let eigen = {}, eigenOp = 0;
function leesEigen(nu) {
  if (nu - eigenOp < 15_000) return eigen; eigenOp = nu; const uit = {};
  for (const n of ["kilo", "opencode"]) try {
    const k = new DatabaseSync(`${thuis}\\.local\\share\\${n}\\${n}.db`, { readOnly: true });
    try { for (const r of k.prepare("select json_extract(data,'$.agent') a, max(time_updated) t from message where time_updated>? and json_extract(data,'$.role')='assistant' and json_extract(data,'$.error') is null group by 1").all(nu - 6 * 3600_000)) if (r.a?.startsWith("ao-")) uit[r.a.slice(3)] = r.t; } finally { k.close(); }
  } catch { /* programma niet aanwezig */ }
  return (eigen = uit);
}
let klaar = [], gitBezig = 0, slaapOp = 0;

// Klaar = een eigen tak op deze pc kreeg een commit die nog niet in main zat.
function leesTakken() {
  if (gitBezig) return; const nieuw = [];
  for (const [map, naam] of Object.entries(PROJECTEN)) {
    gitBezig++;
    execFile("git", ["-C", `${thuis}\\ao\\projects\\${map}`, "for-each-ref", "refs/heads", "--sort=-committerdate", "--count=40", "--no-merged=origin/main", "--format=%(committerdate:unix)|%(contents:subject)"], { windowsHide: true, timeout: 30_000, encoding: "utf8" }, (e, uit) => {
      if (!e) for (const r of uit.trim().split("\n")) { const i = r.indexOf("|"), t = Number(r.slice(0, i)) * 1000; if (t > Date.now() - DAG && !nieuw.some((n) => n.zin === r.slice(i + 1))) nieuw.push({ t, naam, zin: r.slice(i + 1).trim().slice(0, 90) }); }
      if (!--gitBezig) klaar = nieuw.sort((a, b) => b.t - a.t);
    });
  }
}
// De balk van Hey Lola: de laptop zet haar stand op GitHub. Hoogstens elke 5 minuten ophalen, lukt dat niet dan blijft de vorige staan.
let lola = {};
function leesLola() {
  const map = `${thuis}\\ao\\projects\\HeyLola`, o = { windowsHide: true, timeout: 60_000, encoding: "utf8" };
  execFile("git", ["-C", map, "fetch", "-q", "origin", "+ploeg/stand:refs/remotes/origin/ploeg/stand"], o, () =>
    execFile("git", ["-C", map, "show", "origin/ploeg/stand:stand.json"], o, (e, uit) => { try { if (!e) lola = JSON.parse(uit); } catch { /* vorige blijft */ } }));
}
function ronde() {
  const nu = Date.now(), knop = js(`${hier}\\knoppen.json`, { por: 15, lokaal: "beide" }), l = js(`${hier}\\lokaal.json`, {});
  const lokaalWerkt = knop.lokaal !== "uit" && nu - (l.tijd ?? 0) < 60_000 && !l.pauze;
  let rijen = [], stap = 0;
  if (existsSync(`${thuis}\\.ao\\data\\ao.db`)) {
    const d = new DatabaseSync(`${thuis}\\.ao\\data\\ao.db`, { readOnly: true });
    try {
      rijen = d.prepare("select id, coalesce(display_name,id) n, kind k, harness h, session_mode m, activity_state a, activity_last_at t, latest_assistant_update_at u, (select max(c.created_at) from conversation_activities c join conversation_turns b on b.id=c.turn_id where b.handled_by_session_id=sessions.id) s from sessions where is_terminated=0").all();
      stap = ts(d.prepare("select max(created_at) m from conversation_activities").get().m);
    } finally { d.close(); }
  }
  // Een AI die niets doet houdt toch zo'n 1 GB vast. Slapen bewaart gesprek en werkmap, de porstok maakt ze weer wakker.
  // Is het geheugen krap, dan sneller. Een AI die een half uur geen stap zette hangt, en gaat ook slapen.
  const vrij = js(`${hier}\\warmte.json`, {}).vrijMB ?? 9999, wacht = (knop.lokaal === "enkel" || vrij < 5000 || /geheugen/.test(l.zin ?? "") ? 4 : 20) * 60_000;
  if (ao && nu - slaapOp > 60_000) { slaapOp = nu; const x = rijen.find((r) => ((r.a === "idle" && nu - ts(r.t) > wacht) || (r.a === "active" && r.m === "chat" && nu - Math.max(ts(r.t), ts(r.s)) > 1800_000)) && !["claude-code", "codex"].includes(r.h)); if (x) spawnSync(ao, ["session", "exit-agent", x.id], { windowsHide: true, timeout: 45_000 }); }
  // Voor het organigram: tijd = laatste echte antwoord of stap. "active" alleen blijft soms hangen, dus dat telt niet als teken van leven.
  const naamVan = (n) => String(n).replace(/ - .*$/, ""), zelf = leesEigen(nu), leeft = (r) => Math.max(ts(r.u), ts(r.s), zelf[r.id] ?? 0);
  const actief = rijen.filter((r) => r.a === "active"), m = js(`${thuis}\\ao\\managers.json`, null);
  const mans = m && nu - Date.parse(m.t) < 90 * 60_000 ? m.managers.slice(0, 2) : [];
  const managers = mans.map((x) => { const r = rijen.find((q) => q.id === x.id), t = r ? leeft(r) : 0; return { naam: naamVan(x.naam), t, bezig: false, deed: r?.a === "active" && nu - t < 300_000 ? "is bezig" : "" }; });
  const team = rijen.filter((r) => nu - leeft(r) < 300_000 && !mans.some((x) => x.id === r.id)).map((r) => ({ naam: naamVan(r.n), t: leeft(r), bezig: false }));
  const tests = (js(`${hier}\\lokaal-goed.json`, [])).filter((x) => x.t > nu - DAG).map((x) => ({ t: x.t, naam: "Lokale AI", zin: `test voor ${x.wat}` }));
  const alles = [...klaar, ...tests].sort((a, b) => b.t - a.t), laatste = Math.max(stap, ...rijen.map((r) => ts(r.t)), lokaalWerkt ? l.laatsteToken ?? 0 : 0, alles[0]?.t ?? 0);
  const bezig = actief.length + (lokaalWerkt ? 1 : 0);
  const uit = { tijd: nu, laatste, bezig, actief: team, managers, accu: -1, pct: lola.pct ?? 0, klaar: lola.klaar ?? 0, totaal: lola.totaal ?? 0, stand: lola.tijd ?? 0, stappen: lola.stappen ?? [], huisAantal: alles.length, ais: rijen.length, rust: rijen.filter((r) => r.a === "exited").length,
    wacht: bezig ? "" : knop.por > 0 && knop.lokaal !== "enkel" ? "de volgende por komt vanzelf" : "Por en Lokaal staan uit",
    huis: alles.slice(0, 6).map((x) => `${uur(x.t)} ${x.naam}: ${x.zin}`) };
  writeFileSync(`${hier}\\status.tmp`, JSON.stringify(uit)); renameSync(`${hier}\\status.tmp`, `${hier}\\status.json`);
}
const veilig = () => { try { ronde(); } catch (e) { writeFileSync(`${hier}\\huis.fout`, `${new Date().toISOString()} ${e.stack}`); } };
leesTakken(); leesLola(); setInterval(leesLola, 300_000); veilig(); setInterval(veilig, 10_000); setInterval(leesTakken, 120_000);
