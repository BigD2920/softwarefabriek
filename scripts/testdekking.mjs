#!/usr/bin/env node
// Controleert of elk testbestand in scripts/ door een workflow gedraaid wordt.
// Staat er een nieuw testbestand in scripts/ dat geen enkele workflow noemt, dan faalt dit script:
// zet het dan in de node --test-regel van .github/workflows/scripts-tests.yml.
//   node scripts/testdekking.mjs
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..");
export const TEST_EN = /\.test\.(mjs|js|cjs)$/;
// Bewust nog niet in CI: hier alleen met een reden toevoegen.
export const NIET_IN_CI = [];

export function testBestanden(map = join(ROOT, "scripts")) {
  return readdirSync(map, { recursive: true })
    .map((f) => String(f).replace(/\\/g, "/"))
    .filter((f) => TEST_EN.test(f))
    .map((f) => "scripts/" + f)
    .sort();
}

export function workflowBronnen(map = join(ROOT, ".github", "workflows")) {
  return readdirSync(map)
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => readFileSync(join(map, f), "utf8"));
}

export function ontbrekendeTests(bestanden, bronnen, uitzonderingen = NIET_IN_CI) {
  const tekst = bronnen.join("\n");
  return bestanden.filter((b) => !tekst.includes(b) && !uitzonderingen.includes(b));
}

function main() {
  const bestanden = testBestanden();
  const ontbreekt = ontbrekendeTests(bestanden, workflowBronnen());
  if (ontbreekt.length) {
    console.error("Deze tests draaien in geen enkele workflow:");
    for (const t of ontbreekt) console.error("  - " + t);
    console.error("Zet ze in de node --test-regel van .github/workflows/scripts-tests.yml.");
    process.exitCode = 1;
    return;
  }
  console.log(`Testdekking in orde: alle ${bestanden.length} testbestanden in scripts/ staan in een workflow.`);
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) main();
