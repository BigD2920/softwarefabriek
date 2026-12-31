// Zet het schermpje en de lokale AI van de laptop klaar op de huis-pc. Neemt de bestanden uit HeyLola (tak ploeg/samen, .ploeg/baas) en past ze aan.
//   node zet-op.mjs <kloon van HeyLola> <doelmap>
// Klopt een stuk tekst niet meer omdat de laptopversie veranderde, dan stopt dit script zonder iets te schrijven.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const [, , kloon, doel] = process.argv, hier = import.meta.dirname; if (!kloon || !doel) throw new Error("Geef de kloon van HeyLola en de doelmap.");
const haal = (f) => { const r = spawnSync("git", ["-C", kloon, "show", `origin/ploeg/samen:.ploeg/baas/${f}`], { encoding: "utf8", windowsHide: true }); if (r.status) throw new Error(r.stderr); return r.stdout.replace(/^\ufeff/, "").replace(/\r\n/g, "\n"); };
const pas = (f, ...ruil) => { let t = haal(f); for (const [a, b] of ruil) { if (t.split(a).length !== 2) throw new Error(`${f}: niet precies één keer gevonden: ${a.slice(0, 70)}`); t = t.replace(a, () => b); } return [f, t]; };
const uit = [
  pas("schermpje.ps1",
    // balk en stappen komen van de laptop (tak ploeg/stand), wat deze pc zelf afwerkte staat eronder. "stand" is het moment van de laatste verandering daar, geen teken van leven.
    ["elseif ($s.wacht) { 'Wacht tot er weer een AI vrij is' } elseif ($bezig) {", "elseif (-not $s.totaal) { 'Stand van Hey Lola nog niet opgehaald' } elseif ($bezig) {"],
    ["  $g = if ($lOud -or -not $l.temp) { 0 } else { [int]$l.temp }\n", "  if ($s.stand -and $ms - $s.stand -gt 3600000) { $nu += \" (stand van $([DateTimeOffset]::FromUnixTimeMilliseconds($s.stand).LocalDateTime.ToString('HH:mm')))\" }\n  $h = Lees 'warmte.json'; $g = if ($h.ok -and $ms - $h.tijd -lt 30000) { [int]$h.kaart } else { 0 }\n"],
    ["|$($s.stappen | ConvertTo-Json -Compress)|", "|$($s.stappen | ConvertTo-Json -Compress)|$($s.huis -join ';')|"],
    ["Regel 'Stappen' $grijs $true", "Regel 'Hey Lola, op de laptop' $grijs $true"],
    ["if ($af.Count) { Regel \"Klaar: $($af -join ', ')\" '#4CC38A' }", "if ($af.Count) { Regel \"Klaar: $($af -join ', ')\" '#4CC38A' }\n    Regel \"Deze pc: $($s.huisAantal) klaar in 24 uur\" $grijs $true\n    foreach ($r in $s.huis) { Regel $r $wit }"],
    // noodstop: het pauzebestand wint altijd van de knop, en de reden staat rood in beeld
    ["  KleurKnop 'PorKnop' ($script:kn.por -gt 0);", "  $stopte = ''; try { $stopte = [IO.File]::ReadAllText(\"$hier\\lokaal.pauze\") } catch { }; if ($stopte) { $script:kn.lokaal = 'uit'; $lUit = $true }; $kb = Lees 'knoppen.json'; if ($null -ne $kb.por) { $script:kn.por = [int]$kb.por }\n  KleurKnop 'PorKnop' ($script:kn.por -gt 0);"],
    ["  $alarm = @(); $k = '#4CC38A'\n", "  $alarm = @(); $k = '#4CC38A'; if ($stopte -match '^noodstop: (.*)') { $alarm += \"Lokale AI gestopt: $($Matches[1]). Kijk de ventilatoren na voor je Lokaal weer aanzet.\" }\n  $c = Lees 'crash.json'; if ($c.open) { $alarm += \"De pc viel onverwacht uit (herstart om $([DateTimeOffset]::FromUnixTimeMilliseconds($c.t).LocalDateTime.ToString('d/M HH:mm'))). Por en Lokaal staan uit tot jij ze aanzet.\" }\n"],
    // de knoppen volgen het bestand: zet de bewaker iets uit, dan mag het schermpje dat niet terugzetten. Wie zelf iets aanzet, heeft de crashmelding gezien.
    ["    Regel \"Foutenjacht: $($s.fouten)\" $wit\n", ""],
    ["@('enkel', 'Enkel lokaal') }", "@('enkel', 'Enkel lokaal'), @('rust', 'Programma''s sluiten...'), @('heropen', 'Weer openen') }"],
    ["  switch -Regex ($wat) {\n", "  if ($wat -in 'enkel', 'rust', 'heropen') { Start-Process powershell -ArgumentList \"-NoProfile -STA -ExecutionPolicy Bypass -File `\"$hier\\rust.ps1`\" $(if ($wat -eq 'heropen') { '-Heropen' })\" -WindowStyle Hidden }\n  if ($wat -match '^(nu|por[1-9]\\d*|beide|enkel)$') { $c = Lees 'crash.json'; if ($c.open) { $c.open = $false; [IO.File]::WriteAllText(\"$hier\\crash.json\", ($c | ConvertTo-Json -Compress)) } }\n  switch -Regex ($wat) {\n"]),
  pas("schermpje.vbs"),
  pas("bewaker.vbs", ["node bewaker.mjs", "node --no-warnings aanzetten.mjs --taak"]),
  pas("por-nu.mjs", ["\"--managers\", ...(process.argv.includes(\"--auto\") ? [\"--zonder-ploeg\"] : [])", "\"--managers\""]),
  pas("lokaal.mjs",
    ["NAAM = \"qwen-lokaal\"", "NAAM = \"qwen-huis\""],
    ["freemem() < 7e8", "krap"], // het model neemt 8 GB van wat Windows kan uitdelen. Bijna op: model loslaten. Pas terug als het weer past.
    ["const k = meetKoeling();", "const k = meetKoeling(); if (k.vrijMB >= 0) krap = k.vrijMB < 700 || (krap && k.vrijMB < 9000);"],
    // het model schrijft vaak een verkeerd pad naar het bestand dat het test: dat zetten we zelf goed
    ["const t = stuk(a); let klacht", "const t = stuk(a)?.replace(new RegExp(`from\\\\s+(['\"])(?:\\\\.{1,2}/)*(?:src/|server/)?${f.naam}(?:\\\\.[tj]s)?\\\\1`, \"g\"), `from '../${f.pad}'`); let klacht"],
    ["bron.sort((a, b) => mis(a) - mis(b));", "bron.reverse().sort((a, b) => mis(a) - mis(b));"], // andere kant dan de laptop, zo doen ze niet hetzelfde
    ["if (reden !== \"te lang\") await startOllama(reden === \"stil\" ? \"geen antwoord meer\" : e.message.slice(0, 120)); return null;", "if (reden !== \"te lang\") { laadfout = !reden; await startOllama(reden === \"stil\" ? \"geen antwoord meer\" : e.message.slice(0, 120)); if (laadfout) { zin = \"kon het model niet laden, probeert zo opnieuw\"; await slaap(120_000); } } return null;"],
    ["const eerder = js(", "let laadfout = false, krap = true;\nconst eerder = js("],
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
for (const f of ["aanzetten.mjs", "huis.mjs", "koeling.mjs"]) copyFileSync(`${hier}\\${f}`, `${doel}\\${f}`);
for (const f of ["wakker.ps1", "rust.ps1", "warmte.ps1", "herstart.ps1"]) writeFileSync(`${doel}\\${f}`, `\ufeff${readFileSync(`${hier}\\${f}`, "utf8")}`);
if (!existsSync(`${doel}\\lokaal-model.txt`)) writeFileSync(`${doel}\\lokaal-model.txt`, "qwen3.5:9b\n");
if (!existsSync(`${doel}\\prive-woorden.txt`)) console.log("LET OP: maak zelf prive-woorden.txt in de doelmap: woorden die nooit in een test mogen, gescheiden door |.");
console.log("Klaar gezet.");
