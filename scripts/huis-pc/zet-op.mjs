// Zet het schermpje en de lokale AI van de laptop klaar op de huis-pc. Neemt de bestanden uit HeyLola (tak ploeg/samen, .ploeg/baas) en past ze aan.
//   node zet-op.mjs <kloon van HeyLola> <doelmap>
// Klopt een stuk tekst niet meer omdat de laptopversie veranderde, dan stopt dit script zonder iets te schrijven.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const [, , kloon, doel] = process.argv, hier = import.meta.dirname; if (!kloon || !doel) throw new Error("Geef de kloon van HeyLola en de doelmap.");
const haal = (f) => { const r = spawnSync("git", ["-C", kloon, "show", `origin/ploeg/samen:.ploeg/baas/${f}`], { encoding: "utf8", windowsHide: true }); if (r.status) throw new Error(r.stderr); return r.stdout.replace(/\r\n/g, "\n"); };
const pas = (f, ...ruil) => { let t = haal(f); for (const [a, b] of ruil) { if (t.split(a).length !== 2) throw new Error(`${f}: niet precies één keer gevonden: ${a.slice(0, 70)}`); t = t.replace(a, () => b); } return [f, t]; };
const uit = [
  pas("schermpje.ps1",
    ["$d.Kop.Text = \"Hey Lola   $($s.klaar) van $($s.totaal) klaar\"; $d.Pct.Text = \"$($s.pct)%\"", "$d.Kop.Text = \"Huis-pc   $($s.klaar) klaar in 24 uur\"; $d.Pct.Text = ''"],
    ["$d.Kop.Text = 'Hey Lola'; $d.Leven.Text = 'Wacht op de ploeg'", "$d.Kop.Text = 'Huis-pc'; $d.Leven.Text = 'Start op'"],
    ["$b.Text = \"$($s.ais) AI's, $($s.rust) op pauze. Foutenjacht: $($s.fouten)\"", "$b.Text = \"$($s.ais) AI's in Orchestrator, $($s.rust) slapen\""],
    ["@('enkel', 'Enkel lokaal') }", "@('enkel', 'Enkel lokaal'), @('rust', 'Programma''s sluiten...'), @('heropen', 'Weer openen') }"],
    ["  if ($script:kn.lokaal -eq 'enkel') { $z += ", "  $h = $null; try { $h = [IO.File]::ReadAllText(\"$hier\\warmte.json\") | ConvertFrom-Json } catch { }\n  $z += $(if ($h.ok -and $nu - $h.tijd -lt 30000) { \"`nVideokaart $($h.kaart) graden, heetste punt $($h.heetst)\" } else { \"`nVideokaart: temperatuur niet leesbaar\" })\n  if ($script:kn.lokaal -eq 'enkel') { $z += "],
    ["  switch -Regex ($wat) {\n", "  if ($wat -in 'enkel', 'rust', 'heropen') { Start-Process powershell -ArgumentList \"-NoProfile -STA -ExecutionPolicy Bypass -File `\"$hier\\rust.ps1`\" $(if ($wat -eq 'heropen') { '-Heropen' })\" -WindowStyle Hidden }\n  switch -Regex ($wat) {\n"]),
  pas("schermpje.vbs"),
  pas("bewaker.vbs", ["node bewaker.mjs", "node --no-warnings aanzetten.mjs --taak"]),
  pas("por-nu.mjs", ["\"--managers\", ...(process.argv.includes(\"--auto\") ? [\"--zonder-ploeg\"] : [])", "\"--managers\""]),
  pas("lokaal.mjs",
    ["NAAM = \"qwen-lokaal\"", "NAAM = \"qwen-huis\""],
    ["freemem() < 7e8", "krap"], // het model neemt 8 GB van wat Windows kan uitdelen. Bijna op: model loslaten. Pas terug als het weer past.
    // Hitte: AMD noemt 110 graden op het heetste punt het maximum van deze reeks. We blijven daar ruim onder: eerst rustiger, dan pauze, pas verder als ze afgekoeld is.
    // Geen verse meting = niet werken. Andere grenzen (ook om te testen): warmte-grens.json.
    ["  execFile(\"nvidia-smi\", [\"--query-gpu=temperature.gpu\", \"--format=csv,noheader\"], { windowsHide: true, timeout: 8000 }, (e, uit) => { if (!e) temp = Number(uit) || temp; });\n  wacht = temp >= HEET || (wacht && temp > KOEL);",
      "  const m = js(\"warmte.json\", {}), g = { rustig: 70, pauze: 78, verder: 58, heetRustig: 85, heetPauze: 95, heetVerder: 68, ...js(\"warmte-grens.json\", {}) }, vers = m.ok && Date.now() - m.tijd < 30_000;\n  if (vers) { krap = m.vrijMB >= 0 && (m.vrijMB < 700 || (krap && m.vrijMB < 9000)); temp = m.kaart; wacht = m.kaart >= g.pauze || m.heetst >= g.heetPauze || (wacht && (m.kaart > g.verder || m.heetst > g.heetVerder)); rustig = m.kaart >= g.rustig || m.heetst >= g.heetRustig; }"],
    ["!stroom ? \"op batterij\"", "!vers ? \"temperatuur niet leesbaar\" : !stroom ? \"op batterij\""],
    ["STIL_MS = 90_000, TAAK_MS = 15 * 60_000, HEET = 84, KOEL = 70;", "STIL_MS = 90_000, TAAK_MS = 15 * 60_000;"],
    ["async function vraag(berichten, max = 3600) {\n", "async function vraag(berichten, max = 3600) {\n  for (let i = 0; rustig && !pauze && i < 9; i++) await slaap(5000); // warm: tussen twee vragen eerst uitblazen\n  if (pauze) return null;\n"],
    ["bron.sort((a, b) => mis(a) - mis(b));", "bron.reverse().sort((a, b) => mis(a) - mis(b));"], // andere kant dan de laptop, zo doen ze niet hetzelfde
    ["if (reden !== \"te lang\") await startOllama(reden === \"stil\" ? \"geen antwoord meer\" : e.message.slice(0, 120)); return null;", "if (reden !== \"te lang\") { laadfout = !reden; await startOllama(reden === \"stil\" ? \"geen antwoord meer\" : e.message.slice(0, 120)); if (laadfout) { zin = \"kon het model niet laden, probeert zo opnieuw\"; await slaap(120_000); } } return null;"],
    ["const eerder = js(", "let laadfout = false, rustig = false, krap = true;\nconst eerder = js("],
    ["if (u === \"pauze\") continue;", "if (u === \"pauze\" || laadfout) { laadfout = false; continue; }"],
    ["return \"goed\"; }", "const g = js(\"lokaal-goed.json\", []); g.push({ t: Date.now(), wat: f.naam }); writeFileSync(`${hier}\\\\lokaal-goed.json`, JSON.stringify(g.slice(-200))); return \"goed\"; }"],
    ["    lever(); verversWerk();", "    leverHuis(); verversWerk();"],
    ["const ander = js(\"lokaal-pid.json\"", `// Huis-pc: vijf goede tests worden één tak met een PR. Een andere AI kijkt na, dit script voegt nooit samen. Hoogstens één open PR.
function leverHuis() {
  git(repo, "fetch", "-q", "origin", "+ploeg/samen:refs/remotes/origin/ploeg/samen"); git(repo, "update-ref", "refs/heads/ploeg/samen", "refs/remotes/origin/ploeg/samen");
  if (!existsSync(klaarMap)) return; const nieuw = readdirSync(klaarMap); if (nieuw.length < 5) return;
  const gh = (...a) => spawnSync("gh", a, { cwd: repo, encoding: "utf8", windowsHide: true, timeout: 60_000 });
  const open = gh("pr", "list", "--state", "open", "--limit", "50", "--json", "headRefName"); if (open.status || open.stdout.includes(\`ai/\${NAAM}/\`)) return;
  const f = nieuw.slice(0, 5), tak = \`ai/\${NAAM}/x-lokaal-\${++gedaan.nr}\`; verversWerk(); git(werk, "checkout", "-q", "-B", tak); git(werk, "add", ...f.map((x) => \`tests/\${x}\`));
  git(werk, "-c", "user.name=ploeg", "-c", "user.email=ploeg@users.noreply.github.com", "commit", "-q", "-m", \`test: \${f.length} tests van de lokale AI\`);
  if (git(werk, "push", "-q", "origin", tak).status) { gedaan.nr--; log("push mislukt"); return; }
  const p = gh("pr", "create", "--base", "ploeg/samen", "--head", tak, "--title", "test: extra tests van de lokale AI (huis-pc)", "--body", "Geschreven door een lokale AI. Elke test slaagt op de echte code en faalt op een ingebouwde fout. Nog door niemand nagekeken: een andere AI moet dit eerst doen.");
  log(\`\${tak}: \${f.length} tests, \${p.status ? "PR maken mislukte" : p.stdout.trim()}\`); bewaar(); for (const x of f) rmSync(\`\${klaarMap}\\\\\${x}\`, { force: true });
}

const ander = js("lokaal-pid.json"`],
    ["while (!existsSync(`${hier}\\\\baas.stop`))", "while (!existsSync(`${hier}\\\\stop`))"]),
];
mkdirSync(doel, { recursive: true });
for (const [f, t] of uit) writeFileSync(`${doel}\\${f}`, f.endsWith(".ps1") ? `\ufeff${t}` : t);
for (const f of ["aanzetten.mjs", "huis.mjs"]) copyFileSync(`${hier}\\${f}`, `${doel}\\${f}`);
for (const f of ["wakker.ps1", "rust.ps1", "warmte.ps1", "herstart.ps1"]) writeFileSync(`${doel}\\${f}`, `\ufeff${readFileSync(`${hier}\\${f}`, "utf8")}`);
if (!existsSync(`${doel}\\lokaal-model.txt`)) writeFileSync(`${doel}\\lokaal-model.txt`, "qwen3.5:9b\n");
if (!existsSync(`${doel}\\prive-woorden.txt`)) console.log("LET OP: maak zelf prive-woorden.txt in de doelmap: woorden die nooit in een test mogen, gescheiden door |.");
console.log("Klaar gezet.");
