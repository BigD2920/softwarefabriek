// Huis-pc: zet aan wat hoort te draaien en niet draait. Heeft geen AI nodig. Windows-taak "Huis bewaker" doet dit elke 5 minuten (met --taak).
//   node aanzetten.mjs           stand, wakker houden, schermpje en lokale AI
//   node aanzetten.mjs --alles   ook het schermpje als iemand het met het kruisje sloot
//   node aanzetten.mjs --taak    ook porren als het tijd is
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
const hier = import.meta.dirname, heeft = (v) => process.argv.includes(v), nu = Date.now();
const js = (f, x) => { try { return JSON.parse(readFileSync(`${hier}\\${f}`, "utf8")); } catch { return x; } };
const log = (s) => appendFileSync(`${hier}\\bewaker.log`, `${new Date().toISOString()} ${s}\n`);
if (existsSync(`${hier}\\stop`)) process.exit(0); // alles stoppen: maak een bestand "stop" in deze map
// Crashslot: viel de pc onverwacht uit (Windows noteert dan gebeurtenis 41), dan gaan Por en Lokaal uit en blijven ze uit tot een mens ze aanzet.
// Dit staat voor alles wat iets start. Kan het logboek niet gelezen worden, dan start er deze ronde ook niets zwaars.
const ev = spawnSync("powershell.exe", ["-NoProfile", "-Command", "$e = Get-WinEvent -FilterHashtable @{LogName='System';ProviderName='Microsoft-Windows-Kernel-Power';Id=41} -MaxEvents 1 -ErrorAction SilentlyContinue; if ($e) { \"$($e.RecordId) $([DateTimeOffset]::new($e.TimeCreated).ToUnixTimeMilliseconds())\" } else { 'geen' }"], { encoding: "utf8", windowsHide: true, timeout: 40_000 });
const [crashNr, crashTijd] = (ev.stdout ?? "").trim().split(" "), logboekOk = ev.status === 0 && Boolean(crashNr);
if (logboekOk && crashNr !== "geen" && String(js("crash.json", {}).nr) !== crashNr) {
  writeFileSync(`${hier}\\lokaal.pauze`, "uit na een crash"); writeFileSync(`${hier}\\knoppen.json`, JSON.stringify({ por: 0, lokaal: "uit" }));
  writeFileSync(`${hier}\\crash.json`, JSON.stringify({ nr: crashNr, t: Number(crashTijd), open: true })); log("pc viel onverwacht uit: Por en Lokaal uitgezet");
}
const lijst = spawnSync("powershell.exe", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"name='node.exe' or name='powershell.exe' or name='ollama.exe'\" | ? {$_.ProcessId -ne $PID} | % {\"$($_.ProcessId) $($_.Name) $($_.CommandLine)\"}"], { encoding: "utf8", windowsHide: true, timeout: 60_000 });
if (lijst.status !== 0 || !lijst.stdout.trim()) { log("processen lezen lukte niet, volgende keer opnieuw"); process.exit(0); } // nooit gokken dat iets niet draait
const vind = (r) => lijst.stdout.split(/\r?\n/).filter((x) => r.test(x)).map((x) => x.split(" ")[0]);
const weg = (p) => spawnSync("taskkill", ["/PID", p, "/T", "/F"], { windowsHide: true });
const los = (exe, ...a) => spawn(exe, a, { cwd: hier, windowsHide: true, detached: true, stdio: "ignore" }).unref();
const ps1 = (f) => spawnSync("powershell.exe", ["-NoProfile", "-Command", `Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File ${hier}\\${f}' -WindowStyle Hidden`], { windowsHide: true, stdio: "ignore", timeout: 30_000 }); // los() werkt niet voor PowerShell: zonder console stopt het meteen

const huis = vind(/node\.exe.*\bhuis\.mjs"?\s*$/), oudeStand = nu - (js("status.json", {}).tijd ?? 0) > 180_000;
if (huis.length !== 1 || oudeStand) { log(`stand herstart: ${huis.length ? "zat vast of draaide dubbel" : "draaide niet"}`); huis.forEach(weg); los(process.execPath, "--no-warnings", "huis.mjs"); }
if (!vind(/powershell\.exe.*-File .*wakker\.ps1"?\s*$/).length) { log("wakker houden gestart"); ps1("wakker.ps1"); }
const warm = vind(/powershell\.exe.*-File .*warmte\.ps1"?\s*$/); if (warm.length !== 1 || nu - (js("warmte.json", {}).tijd ?? 0) > 60_000) { log("warmtemeter gestart"); warm.forEach(weg); ps1("warmte.ps1"); }
if ((heeft("--alles") || !js("schermpje.json", {}).dicht) && !vind(/powershell\.exe.*-File .*schermpje\.ps1"?\s*$/).length) { log("schermpje gestart"); spawnSync("wscript.exe", [`${hier}\\schermpje.vbs`], { windowsHide: true }); }

// Lokale AI: het script herstart Ollama zelf. Hier vangen we op dat het script weg is of vastzit.
const knop = js("knoppen.json", { por: 15, lokaal: "beide" }), l = js("lokaal.json", {}), pids = vind(/node\.exe.*\blokaal\.mjs"?\s*$/);
if (logboekOk && existsSync(`${hier}\\repo\\node_modules`) && (knop.lokaal !== "uit" || pids.length)) {
  const reden = !pids.length ? "draaide niet" : pids.length > 1 ? "draaide dubbel" : nu - (l.tijd ?? 0) > 120_000 ? "script zat vast" : l.vraagLoopt && nu - l.laatsteToken > 420_000 ? "model antwoordde niet" : "";
  if (reden) {
    log(`lokale AI herstart: ${reden}`); pids.forEach(weg);
    const o = String(js("ollama-pid.json", {}).pid ?? ""); if (o && vind(/ollama\.exe/).includes(o)) weg(o); // alleen onze eigen Ollama
    if (reden !== "draaide niet") writeFileSync(`${hier}\\lokaal.json`, JSON.stringify({ ...l, tijd: 0, herstartOp: nu }));
    los(process.execPath, "lokaal.mjs");
  }
}
if (logboekOk && heeft("--taak") && knop.por > 0 && knop.lokaal !== "enkel" && nu - js("por.json", { t: 0 }).t > (knop.por - 1) * 60_000) { log("porstok gestart"); los(process.execPath, "por-nu.mjs"); }
