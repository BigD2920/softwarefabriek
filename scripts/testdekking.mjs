#!/usr/bin/env node
// Controleert of elk testbestand in scripts/, launcher/ en apps/ door een workflow of een package.json-testscript gedraaid wordt.
// Staat er een nieuw testbestand dat nergens genoemd wordt, dan faalt dit script: zet het dan in de node --test-regel
// van een workflow, in het testscript van de app, of voeg het met een reden toe aan NIET_IN_CI.
//   node scripts/testdekking.mjs
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..");
export const TEST_EN = /\.test\.(mjs|js|cjs)$/;
export const TEST_MAPPEN = ["scripts", "launcher", "apps"];
// Bewust nog niet in CI: hier alleen met een reden toevoegen.
export const NIET_IN_CI = [
  "apps/jobhunter/kaarten/tests/browser.test.mjs", // vraagt een echte browser; draait niet in CI
];

export function testBestanden(root = ROOT) {
  const uit = [];
  for (const naam of TEST_MAPPEN) {
    const map = join(root, naam);
    if (!existsSync(map)) continue;
    for (const f of readdirSync(map, { recursive: true })) {
      const pad = `${naam}/` + String(f).replace(/\\/g, "/");
      if (TEST_EN.test(pad) && !pad.includes("node_modules/")) uit.push(pad);
    }
  }
  return uit.sort();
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

// Testpaden uit de `scripts.test` van elke package.json onder apps/ en launcher/, met de map ervoor (bv. apps/x/test/*.test.js).
export function pakketPatronen(root = ROOT) {
  const uit = [];
  for (const naam of ["apps", "launcher"]) {
    const basis = join(root, naam);
    if (!existsSync(basis)) continue;
    for (const f of readdirSync(basis, { recursive: true })) {
      const rel = String(f).replace(/\\/g, "/");
      if (!(rel === "package.json" || rel.endsWith("/package.json")) || rel.includes("node_modules/")) continue;
      try {
        const t = JSON.parse(readFileSync(join(basis, rel), "utf8"))?.scripts?.test;
        if (typeof t !== "string" || !/node\s+--test\b/.test(t)) continue;
        const map = relative(root, join(basis, rel, "..")).replace(/\\/g, "/");
        for (const token of t.trim().split(/\s+/)) {
          const pad = token.replace(/^["']|["']$/g, "").replace(/^\.\//, "");
          if (pad.includes(".test.") && !pad.startsWith("-")) uit.push(`${map}/${pad}`);
        }
      } catch { /* ongeldige package.json overslaan */ }
    }
  }
  return uit;
}

export function ontbrekendeTests(bestanden, bronnen, uitzonderingen = NIET_IN_CI, patronen = []) {
  const genoemd = [...genoemdeTests(bronnen), ...patronen];
  const exact = new Set(genoemd.filter((p) => !p.includes("*")));
  const globs = genoemd.filter((p) => p.includes("*")).map((p) => new RegExp("^" + p.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$"));
  return bestanden.filter((b) => !exact.has(b) && !globs.some((r) => r.test(b)) && !uitzonderingen.includes(b));
}

function main() {
  const bestanden = testBestanden();
  const ontbreekt = ontbrekendeTests(bestanden, workflowBronnen(), NIET_IN_CI, pakketPatronen());
  if (ontbreekt.length) {
    console.error("Deze tests draaien nergens (geen workflow en geen package.json-testscript):");
    for (const t of ontbreekt) console.error("  - " + t);
    console.error("Zet ze in een node --test-regel van een workflow of in het testscript van de app, of voeg ze met een reden toe aan NIET_IN_CI.");
    process.exitCode = 1;
    return;
  }
  console.log(`Testdekking in orde: alle ${bestanden.length} testbestanden in scripts/, launcher/ en apps/ staan in een workflow of package.json-testscript.`);
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) main();
