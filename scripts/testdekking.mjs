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

// Alleen de paden in een echte `node --test ...`-regel tellen: een vermelding in een paths-filter, commentaar
// of gegenereerde tekst bewijst niet dat de test draait. Een glob zoals launcher/tests/*.test.mjs telt ook.
export function genoemdeTests(bronnen) {
  const paden = new Set();
  for (const bron of bronnen) {
    for (const regel of String(bron).split(/\r?\n/)) {
      const schoon = regel.trim();
      if (schoon.startsWith("#") || !/node\s+--test\b/.test(schoon)) continue;
      for (const token of regel.trim().split(/\s+/)) {
        if (!token.includes(".test.") || token.startsWith("-")) continue;
        paden.add(token.replace(/^["']|["']$/g, ""));
      }
    }
  }
  return [...paden];
}

export function ontbrekendeTests(bestanden, bronnen, uitzonderingen = NIET_IN_CI) {
  const genoemd = genoemdeTests(bronnen);
  const exact = new Set(genoemd.filter((p) => !p.includes("*")));
  const globs = genoemd.filter((p) => p.includes("*")).map((p) => new RegExp("^" + p.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$"));
  return bestanden.filter((b) => !exact.has(b) && !globs.some((r) => r.test(b)) && !uitzonderingen.includes(b));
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
