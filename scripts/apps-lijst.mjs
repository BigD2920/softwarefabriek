#!/usr/bin/env node
// Launcher L2 (#471): app-beschrijving en apps-lijst.
//
// Leest `apps/<naam>/app.json` voor elke app, controleert elk bestand en maakt er
// één lijst van voor de launcher (`apps/apps-lijst.json`). Puur lokaal: alleen
// node:fs, node:path, node:url en node:child_process (voor een lokaal bouwscript),
// geen netwerk. Weigert dubbele id's, ontbrekende startbestanden of pictogrammen,
// adressen zonder https en onbekende of verkeerd getypeerde velden.
//
// Afspraak uit plan #469:
//   { "id": "jobhunter", "naam": "JobHunter", "pictogram": "app/icon.svg",
//     "start": "app/index.html", "versie": "0.4.0",
//     "toestellen": ["gsm", "desktop"], "netwerk": [], "klaar": false }
// Optioneel veld `bouw`: pad naar een lokaal bouwscript in de appmap dat het
// startbestand maakt als het nog ontbreekt (StudyBuddy: bouw.mjs → dist/index.html,
// want dist/ staat in .gitignore).
//
// Gebruik:
//   node scripts/apps-lijst.mjs                  → schrijft apps/apps-lijst.json
//   node scripts/apps-lijst.mjs --stdout         → print de JSON naar stdout
//   node scripts/apps-lijst.mjs --uit pad.json   → schrijft naar een ander pad
//   node scripts/apps-lijst.mjs --apps map       → gebruikt een andere apps-map
//   node scripts/apps-lijst.mjs --controleer     → faalt als apps/apps-lijst.json niet klopt
//   node scripts/apps-lijst.mjs --geen-bouw      → draait geen enkel lokaal bouwscript

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const APPS_LIJST_VERSIE = 1;
export const APP_BESTAND = "app.json";
export const TOEGESTANE_TOESTELLEN = Object.freeze(["desktop", "gsm"]);
export const PICTOGRAM_EXTENSIES = Object.freeze([".svg", ".png", ".jpg", ".jpeg", ".webp"]);
export const VERPLICHTE_VELDEN = Object.freeze([
  "id",
  "naam",
  "pictogram",
  "start",
  "versie",
  "toestellen",
  "netwerk",
  "klaar",
]);
export const OPTIONELE_VELDEN = Object.freeze(["bouw"]);

/** Fout met alle gevonden problemen tegelijk, zodat één run alles toont. */
export class AppsLijstFout extends Error {
  constructor(fouten) {
    const lijst = Array.isArray(fouten) ? fouten : [String(fouten)];
    super("Apps-lijst ongeldig:\n- " + lijst.join("\n- "));
    this.name = "AppsLijstFout";
    this.fouten = lijst;
  }
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const sorteerOpSleutel = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Relatief pad binnen de appmap: geen backslashes, geen absolute paden, geen `..`. */
function veiligRelatiefPad(waarde) {
  if (typeof waarde !== "string" || !waarde || waarde !== waarde.trim()) return null;
  if (waarde.includes("\\") || waarde.includes("\0")) return null;
  if (waarde.startsWith("/") || /^[A-Za-z]:/.test(waarde)) return null;
  const delen = waarde.split("/");
  if (delen.some((d) => d === "" || d === "." || d === "..")) return null;
  return waarde;
}

function isBestand(pad) {
  try {
    return statSync(pad).isFile();
  } catch {
    return false;
  }
}

/** Leeg = geldig https-adres; anders de reden waarom het geweigerd wordt. */
function httpsAdres(waarde) {
  if (typeof waarde !== "string" || !waarde.trim()) return "adres is leeg";
  if (waarde !== waarde.trim()) return `adres bevat spaties aan het begin of einde: ${JSON.stringify(waarde)}`;
  let url;
  try {
    url = new URL(waarde);
  } catch {
    return `geen geldig adres: ${waarde}`;
  }
  if (url.protocol !== "https:") return `adres zonder https: ${waarde}`;
  if (!url.hostname) return `adres zonder host: ${waarde}`;
  if (url.username || url.password) return `adres met inloggegevens: ${waarde}`;
  return "";
}

function bouwStartbestand(appMap, mapNaam, bouwPad, startPad) {
  const r = spawnSync(process.execPath, [join(appMap, bouwPad)], {
    cwd: appMap,
    encoding: "utf8",
    timeout: 120_000,
  });
  if (r.error) return `bouwen van apps/${mapNaam} mislukt: ${r.error.message}`;
  if (r.status !== 0) {
    const staart = String(r.stderr || r.stdout || "").trim().split("\n").slice(-1)[0] || "geen uitvoer";
    return `bouwen van apps/${mapNaam} mislukt (exit ${r.status}): ${staart}`;
  }
  if (!isBestand(join(appMap, startPad))) {
    return `startbestand ontbreekt na bouwen: apps/${mapNaam}/${startPad}`;
  }
  return "";
}

/**
 * Controleert één appmap. Geeft `{ fouten, app }`; `app` is alleen gevuld als de
 * appmap foutloos is. `bouw: true` draait een gedeclareerd lokaal bouwscript als
 * het startbestand nog niet bestaat.
 */
export function keurApp(appMap, mapNaam, { bouw = false } = {}) {
  const waar = `apps/${mapNaam}/${APP_BESTAND}`;
  const bestand = join(appMap, APP_BESTAND);
  if (!isBestand(bestand)) return { fouten: [`apps/${mapNaam}: ${APP_BESTAND} ontbreekt`], app: null };

  let data;
  try {
    data = JSON.parse(readFileSync(bestand, "utf8"));
  } catch (e) {
    return { fouten: [`${waar}: ongeldige JSON (${e.message})`], app: null };
  }
  if (!isObject(data)) return { fouten: [`${waar}: moet een object zijn`], app: null };

  const fouten = [];
  for (const sleutel of Object.keys(data)) {
    if (!VERPLICHTE_VELDEN.includes(sleutel) && !OPTIONELE_VELDEN.includes(sleutel)) {
      fouten.push(`${waar}: onbekend veld "${sleutel}"`);
    }
  }
  for (const veld of VERPLICHTE_VELDEN) {
    if (!(veld in data)) fouten.push(`${waar}: verplicht veld "${veld}" ontbreekt`);
  }

  if ("id" in data && (typeof data.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(data.id))) {
    fouten.push(`${waar}: "id" moet kleine letters, cijfers en koppeltekens bevatten`);
  }
  if ("naam" in data && (typeof data.naam !== "string" || !data.naam.trim())) {
    fouten.push(`${waar}: "naam" moet een niet-lege tekst zijn`);
  }
  if ("versie" in data && (typeof data.versie !== "string" || !/^\d+\.\d+\.\d+$/.test(data.versie))) {
    fouten.push(`${waar}: "versie" moet het formaat x.y.z hebben (bijv. 1.2.3)`);
  }
  if ("klaar" in data && typeof data.klaar !== "boolean") {
    fouten.push(`${waar}: "klaar" moet true of false zijn`);
  }

  if ("pictogram" in data) {
    const pad = veiligRelatiefPad(data.pictogram);
    if (!pad) {
      fouten.push(`${waar}: "pictogram" moet een relatief pad binnen de appmap zijn`);
    } else if (!PICTOGRAM_EXTENSIES.includes(extname(pad).toLowerCase())) {
      fouten.push(`${waar}: "pictogram" moet een van ${PICTOGRAM_EXTENSIES.join(", ")} zijn`);
    } else if (!isBestand(join(appMap, pad))) {
      fouten.push(`pictogram ontbreekt: apps/${mapNaam}/${pad}`);
    }
  }

  let startPad = null;
  if ("start" in data) {
    startPad = veiligRelatiefPad(data.start);
    if (!startPad) fouten.push(`${waar}: "start" moet een relatief pad binnen de appmap zijn`);
  }

  let bouwPad = null;
  if ("bouw" in data) {
    bouwPad = veiligRelatiefPad(data.bouw);
    if (!bouwPad) {
      fouten.push(`${waar}: "bouw" moet een relatief pad binnen de appmap zijn`);
    } else if (!isBestand(join(appMap, bouwPad))) {
      fouten.push(`bouwscript ontbreekt: apps/${mapNaam}/${bouwPad}`);
      bouwPad = null;
    }
  }

  if ("toestellen" in data) {
    if (!Array.isArray(data.toestellen) || data.toestellen.length === 0) {
      fouten.push(`${waar}: "toestellen" moet een niet-lege lijst zijn`);
    } else {
      const gezien = new Set();
      for (const t of data.toestellen) {
        if (typeof t !== "string" || !TOEGESTANE_TOESTELLEN.includes(t)) {
          fouten.push(`${waar}: toestel "${String(t)}" is onbekend (kies uit ${TOEGESTANE_TOESTELLEN.join(", ")})`);
        } else if (gezien.has(t)) {
          fouten.push(`${waar}: toestel "${t}" staat er dubbel in`);
        } else {
          gezien.add(t);
        }
      }
    }
  }

  if ("netwerk" in data) {
    if (!Array.isArray(data.netwerk)) {
      fouten.push(`${waar}: "netwerk" moet een lijst zijn (leeg mag)`);
    } else {
      const gezien = new Set();
      for (const adres of data.netwerk) {
        const reden = httpsAdres(adres);
        if (reden) fouten.push(`${waar}: ${reden}`);
        else if (gezien.has(adres)) fouten.push(`${waar}: adres "${adres}" staat er dubbel in`);
        else gezien.add(adres);
      }
    }
  }

  if (startPad && !isBestand(join(appMap, startPad))) {
    if (bouwPad && bouw && fouten.length === 0) {
      const bouwFout = bouwStartbestand(appMap, mapNaam, bouwPad, startPad);
      if (bouwFout) fouten.push(bouwFout);
    }
    if (!isBestand(join(appMap, startPad))) {
      const tip = bouwPad && !bouw ? " (draai zonder --geen-bouw om het lokaal te bouwen)" : "";
      if (!fouten.some((f) => f.includes("startbestand ontbreekt"))) {
        fouten.push(`startbestand ontbreekt: apps/${mapNaam}/${startPad}${tip}`);
      }
    }
  }

  if (fouten.length) return { fouten, app: null };
  return {
    fouten,
    app: {
      id: data.id,
      naam: data.naam,
      map: `apps/${mapNaam}`,
      pictogram: data.pictogram,
      start: data.start,
      versie: data.versie,
      toestellen: [...data.toestellen],
      netwerk: [...data.netwerk],
      klaar: data.klaar,
    },
  };
}

/**
 * Mappen in `apps/` die nog alleen een plan zijn. Ze worden overgeslagen zolang ze geen
 * app.json hebben; daarna gelden de gewone controles. Haal een naam weg zodra de app bestaat.
 */
export const ALLEEN_PLAN = ["hey-lola"];

/**
 * Maakt de apps-lijst uit `apps/<naam>/app.json`. Gooit `AppsLijstFout` met alle
 * problemen als één of meer apps ongeldig zijn (of als er dubbele id's zijn).
 */
export function maakAppsLijst(appsDir, { bouw = false } = {}) {
  const wortel = resolve(appsDir);
  if (!existsSync(wortel) || !statSync(wortel).isDirectory()) {
    throw new AppsLijstFout([`apps-map niet gevonden: ${appsDir}`]);
  }
  const mappen = readdirSync(wortel, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules")
    .map((e) => e.name)
    .filter((naam) => !ALLEEN_PLAN.includes(naam) || existsSync(join(wortel, naam, "app.json")))
    .sort(sorteerOpSleutel);
  if (mappen.length === 0) throw new AppsLijstFout([`geen apps gevonden in ${appsDir}`]);

  const fouten = [];
  const apps = [];
  const perId = new Map();
  for (const mapNaam of mappen) {
    const { fouten: appFouten, app } = keurApp(join(wortel, mapNaam), mapNaam, { bouw });
    fouten.push(...appFouten);
    if (!app) continue;
    if (perId.has(app.id)) {
      fouten.push(`dubbele id "${app.id}": in apps/${perId.get(app.id)} en apps/${mapNaam}`);
      continue;
    }
    perId.set(app.id, mapNaam);
    apps.push(app);
  }
  if (fouten.length) throw new AppsLijstFout(fouten);
  apps.sort((a, b) => sorteerOpSleutel(a.id, b.id));
  return { versie: APPS_LIJST_VERSIE, apps };
}

/** Stabiele JSON-tekst (2 spaties inspringing, nieuwe regel op het eind). */
export function appsLijstJson(lijst) {
  return JSON.stringify(lijst, null, 2) + "\n";
}

function schrijfUit(lijst, uitPad) {
  mkdirSync(dirname(uitPad), { recursive: true });
  const json = appsLijstJson(lijst).replace(/\r\n/g, "\n");
  writeFileSync(uitPad, json);
}

function main() {
  const args = process.argv.slice(2);
  const vlag = (naam) => args.includes(naam);
  const waardeNa = (naam) => {
    const i = args.indexOf(naam);
    return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : null;
  };
  const repoApps = fileURLToPath(new URL("../apps", import.meta.url));

  let appsDir = repoApps;
  if (vlag("--apps")) {
    const waarde = waardeNa("--apps");
    if (!waarde) {
      console.error("--apps heeft een map nodig");
      process.exitCode = 2;
      return;
    }
    appsDir = resolve(process.cwd(), waarde);
  }
  if (vlag("--uit") && !waardeNa("--uit")) {
    console.error("--uit heeft een pad nodig");
    process.exitCode = 2;
    return;
  }
  const standaardUit = join(appsDir, "apps-lijst.json");
  const bouw = !vlag("--geen-bouw");

  let lijst;
  try {
    lijst = maakAppsLijst(appsDir, { bouw });
  } catch (e) {
    if (e instanceof AppsLijstFout) {
      console.error(e.message);
      process.exitCode = 1;
      return;
    }
    throw e;
  }
  const json = appsLijstJson(lijst);

  if (vlag("--controleer")) {
    const naam = relative(process.cwd(), standaardUit) || standaardUit;
    if (!existsSync(standaardUit)) {
      console.error(`Ontbreekt: ${naam} — draai node scripts/apps-lijst.mjs`);
      process.exitCode = 1;
      return;
    }
    if (readFileSync(standaardUit, "utf8") !== json) {
      console.error(`${naam} is verouderd — draai node scripts/apps-lijst.mjs`);
      process.exitCode = 1;
      return;
    }
    console.log(`Apps-lijst klopt: ${lijst.apps.length} apps (${lijst.apps.map((a) => a.id).join(", ")}).`);
    return;
  }

  if (vlag("--stdout")) {
    process.stdout.write(json);
    return;
  }

  const uitPad = waardeNa("--uit") ? resolve(process.cwd(), waardeNa("--uit")) : standaardUit;
  schrijfUit(lijst, uitPad);
  console.log(`Apps-lijst geschreven: ${uitPad} (${lijst.apps.length} apps: ${lijst.apps.map((a) => a.id).join(", ")}).`);
  const nietKlaar = lijst.apps.filter((a) => !a.klaar).map((a) => a.id);
  if (nietKlaar.length) console.log(`Nog niet klaar (gebruikt nog functies van Claude): ${nietKlaar.join(", ")}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
