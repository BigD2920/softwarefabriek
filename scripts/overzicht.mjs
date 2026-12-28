// Maakt de tabel in README.md uit apps/overzicht.json en kijkt de links na.
// node scripts/overzicht.mjs            bijwerken
// node scripts/overzicht.mjs --check    alleen nakijken (voor CI)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const check = process.argv.includes("--check");
const fouten = [];
const lees = (p) => fs.readFileSync(path.join(root, p), "utf8").replaceAll("\r\n", "\n");
const link = (v, tekst) => (/^https:|\.md$/.test(v) ? `[${tekst}](${v})` : v);

const apps = JSON.parse(lees("apps/overzicht.json"));
for (const app of apps) {
  for (const veld of ["id", "naam", "groep", "wat", "stand", "code", "taken", "open_voor"]) {
    if (typeof app[veld] !== "string" || !app[veld]) fouten.push(`apps/overzicht.json: ${app.id ?? "?"} mist "${veld}"`);
  }
  if (!Number.isInteger(app.voorrang)) fouten.push(`apps/overzicht.json: ${app.id} mist "voorrang"`);
  if (!/^[a-z0-9-]+$/.test(app.id ?? "")) fouten.push(`apps/overzicht.json: ongeldige id "${app.id}"`);
}
if (new Set(apps.map((a) => a.id)).size !== apps.length) fouten.push("apps/overzicht.json: dubbele id");
if (fouten.length) stop();

const tabel = [...new Set(apps.map((a) => a.groep))]
  .map((groep) => {
    const rijen = apps
      .filter((a) => a.groep === groep)
      .sort((a, b) => a.voorrang - b.voorrang)
      .map((a) => `| **${a.naam}** | ${a.wat} | ${a.stand} | ${link(a.code, "code")} | ${link(a.taken, "taken")} | ${a.open_voor} |`);
    return [`### ${groep}`, "", "| App | Wat | Stand | Code | Taken | Open voor |", "| --- | --- | --- | --- | --- | --- |", ...rijen].join("\n");
  })
  .join("\n\n");

const readme = lees("README.md");
const nieuw = readme.replace(/(<!-- apps:begin[^\n]*-->\n)[\s\S]*?(<!-- apps:eind -->)/, (_, a, b) => `${a}\n${tabel}\n\n${b}`);
if (check && nieuw !== readme) fouten.push("README.md is verouderd: draai node scripts/overzicht.mjs");
if (!check) fs.writeFileSync(path.join(root, "README.md"), nieuw);

// Elke app met een eigen map moet in het overzicht staan.
for (const map of fs.readdirSync(path.join(root, "apps"), { withFileTypes: true })) {
  if (map.isDirectory() && !apps.some((a) => a.id === map.name)) fouten.push(`apps/${map.name} staat niet in apps/overzicht.json`);
}

// Links op de startpagina en in de werkwijze moeten bestaan.
const docs = ["README.md", "oud/README.md", "LEES_DIT_EERST.md", "docs/THE_COUNCIL.md", "docs/MANAGEMENT.md", ...fs.readdirSync(path.join(root, "werkwijze")).map((f) => `werkwijze/${f}`)];
for (const doc of docs) {
  for (const [, doel] of lees(doc).matchAll(/\]\((?!https?:|#)([^)#]+)[^)]*\)/g)) {
    if (!fs.existsSync(path.resolve(root, path.dirname(doc), doel))) fouten.push(`${doc}: link naar ${doel} bestaat niet`);
  }
}
if (fouten.length) stop();
console.log(`In orde: ${apps.length} apps.`);

function stop() {
  console.error(fouten.join("\n"));
  process.exit(1);
}
