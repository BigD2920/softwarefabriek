import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APPS_LIJST_VERSIE,
  AppsLijstFout,
  maakAppsLijst,
  appsLijstJson,
} from "./apps-lijst.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./apps-lijst.mjs", import.meta.url));
const APPS = join(ROOT, "apps");

function basisApp(overrides = {}) {
  return {
    id: "demo",
    naam: "Demo",
    pictogram: "pictogram.svg",
    start: "index.html",
    versie: "1.0.0",
    toestellen: ["gsm", "desktop"],
    netwerk: [],
    klaar: false,
    ...overrides,
  };
}

function nieuweMap(t) {
  const dir = mkdtempSync(join(tmpdir(), "apps-lijst-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function maakApp(appsDir, mapNaam, { app = basisApp({ id: mapNaam }), bestanden = ["index.html", "pictogram.svg"], ongeldigeJson = false } = {}) {
  const dir = join(appsDir, mapNaam);
  mkdirSync(dir, { recursive: true });
  for (const b of bestanden) {
    mkdirSync(dirname(join(dir, b)), { recursive: true });
    writeFileSync(join(dir, b), "x");
  }
  if (app !== null) writeFileSync(join(dir, "app.json"), ongeldigeJson ? "{ kapot" : JSON.stringify(app, null, 2));
  return dir;
}

function verwachtFout(appsDir, patroon, opties) {
  assert.throws(
    () => maakAppsLijst(appsDir, opties),
    (e) => {
      assert.ok(e instanceof AppsLijstFout, "verwacht AppsLijstFout");
      assert.match(e.message, patroon);
      return true;
    }
  );
}

test("geldige apps: versie, map, volgorde en vorm van de lijst", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "tweede", { app: basisApp({ id: "tweede", naam: "Tweede" }) });
  maakApp(appsDir, "eerste", { app: basisApp({ id: "eerste", naam: "Eerste", netwerk: ["https://example.com/pad"] }) });
  const lijst = maakAppsLijst(appsDir);
  assert.equal(lijst.versie, APPS_LIJST_VERSIE);
  assert.deepEqual(lijst.apps.map((a) => a.id), ["eerste", "tweede"]);
  assert.deepEqual(lijst.apps[0], {
    id: "eerste",
    naam: "Eerste",
    map: "apps/eerste",
    pictogram: "pictogram.svg",
    start: "index.html",
    versie: "1.0.0",
    toestellen: ["gsm", "desktop"],
    netwerk: ["https://example.com/pad"],
    klaar: false,
  });
  assert.ok(appsLijstJson(lijst).endsWith("\n"));
});

test("weigert dubbele id's en noemt beide mappen", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: basisApp({ id: "dubbel" }) });
  maakApp(appsDir, "b", { app: basisApp({ id: "dubbel" }) });
  verwachtFout(appsDir, /dubbele id "dubbel": in apps\/a en apps\/b/);
});

test("weigert ontbrekend startbestand", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { bestanden: ["pictogram.svg"] });
  verwachtFout(appsDir, /startbestand ontbreekt: apps\/a\/index\.html/);
});

test("weigert ontbrekend pictogram", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { bestanden: ["index.html"] });
  verwachtFout(appsDir, /pictogram ontbreekt: apps\/a\/pictogram\.svg/);
});

test("weigert pictogram met onbekende extensie", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: basisApp({ id: "a", pictogram: "pictogram.gif" }), bestanden: ["index.html", "pictogram.gif"] });
  verwachtFout(appsDir, /"pictogram" moet een van \.svg, \.png/);
});

test("weigert adressen zonder https (en andere onveilige vormen)", async (t) => {
  const gevallen = [
    ["http://example.com", /adres zonder https: http:\/\/example\.com/],
    ["example.com", /geen geldig adres: example\.com/],
    ["wss://example.com/ws", /adres zonder https: wss:\/\/example\.com\/ws/],
    ["ftp://example.com", /adres zonder https: ftp:\/\/example\.com/],
    ["https://", /geen geldig adres/],
    ["https://gebruiker:geheim@example.com", /adres met inloggegevens: https:\/\/gebruiker:geheim@example\.com/],
    [" https://example.com", /spaties/],
    ["", /adres is leeg/],
  ];
  for (const [adres, patroon] of gevallen) {
    await t.test(JSON.stringify(adres), () => {
      const appsDir = nieuweMap(t);
      maakApp(appsDir, "a", { app: basisApp({ id: "a", netwerk: [adres] }) });
      verwachtFout(appsDir, patroon);
    });
  }
});

test("weigert dubbel netwerkadres", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: basisApp({ id: "a", netwerk: ["https://example.com", "https://example.com"] }) });
  verwachtFout(appsDir, /adres "https:\/\/example\.com" staat er dubbel in/);
});

test("weigert appmap zonder app.json", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "leeg", { app: null, bestanden: [] });
  verwachtFout(appsDir, /apps\/leeg: app\.json ontbreekt/);
});

test("map die nog alleen een plan is, telt niet mee tot ze een app.json heeft", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: basisApp({ id: "a" }) });
  maakApp(appsDir, "hey-lola", { app: null, bestanden: [] });
  assert.deepEqual(maakAppsLijst(appsDir).apps.map((x) => x.id), ["a"]);
  maakApp(appsDir, "hey-lola", { app: basisApp({ id: "hey-lola" }), bestanden: [] });
  verwachtFout(appsDir, /startbestand ontbreekt: apps\/hey-lola\/index\.html/);
});

test("weigert ongeldige JSON in app.json", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { ongeldigeJson: true });
  verwachtFout(appsDir, /apps\/a\/app\.json: ongeldige JSON/);
});

test("weigert een lege apps-map", (t) => {
  const appsDir = nieuweMap(t);
  verwachtFout(appsDir, /geen apps gevonden/);
});

test("weigert onbekend veld en ontbrekend verplicht veld", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: { ...basisApp({ id: "a" }), extra: true } });
  verwachtFout(appsDir, /onbekend veld "extra"/);

  const appsDir2 = nieuweMap(t);
  const zonderStart = basisApp({ id: "b" });
  delete zonderStart.start;
  maakApp(appsDir2, "b", { app: zonderStart });
  verwachtFout(appsDir2, /verplicht veld "start" ontbreekt/);
});

test("weigert verkeerde veldtypen en waarden", async (t) => {
  const gevallen = [
    [{ id: "Hoofdletters" }, /"id" moet kleine letters/],
    [{ id: "met spatie" }, /"id" moet kleine letters/],
    [{ naam: "  " }, /"naam" moet een niet-lege tekst zijn/],
    [{ versie: "1.0" }, /"versie" moet het formaat x\.y\.z hebben/],
    [{ klaar: "nee" }, /"klaar" moet true of false zijn/],
    [{ toestellen: [] }, /"toestellen" moet een niet-lege lijst zijn/],
    [{ toestellen: ["tablet"] }, /toestel "tablet" is onbekend/],
    [{ toestellen: ["gsm", "gsm"] }, /toestel "gsm" staat er dubbel in/],
    [{ netwerk: "https://example.com" }, /"netwerk" moet een lijst zijn/],
  ];
  for (const [overrides, patroon] of gevallen) {
    await t.test(JSON.stringify(overrides), () => {
      const appsDir = nieuweMap(t);
      maakApp(appsDir, "a", { app: basisApp({ id: "a", ...overrides }) });
      verwachtFout(appsDir, patroon);
    });
  }
});

test("weigert paden die uit de appmap ontsnappen", async (t) => {
  for (const [overrides, patroon] of [
    [{ start: "../buiten.html" }, /"start" moet een relatief pad binnen de appmap zijn/],
    [{ start: "C:/index.html" }, /"start" moet een relatief pad binnen de appmap zijn/],
    [{ start: "\\index.html" }, /"start" moet een relatief pad binnen de appmap zijn/],
    [{ pictogram: "../pictogram.svg" }, /"pictogram" moet een relatief pad binnen de appmap zijn/],
  ]) {
    await t.test(overrides.start || overrides.pictogram, () => {
      const appsDir = nieuweMap(t);
      maakApp(appsDir, "a", { app: basisApp({ id: "a", ...overrides }) });
      verwachtFout(appsDir, patroon);
    });
  }
});

test("startbestand dat via lokaal bouwscript ontstaat: geweigerd zonder bouw, gemaakt met bouw: true", (t) => {
  const appsDir = nieuweMap(t);
  const dir = maakApp(appsDir, "a", {
    app: basisApp({ id: "a", start: "dist/index.html", bouw: "bouw.mjs" }),
    bestanden: ["pictogram.svg"],
  });
  writeFileSync(
    join(dir, "bouw.mjs"),
    'import { mkdirSync, writeFileSync } from "node:fs";\nmkdirSync("dist", { recursive: true });\nwriteFileSync("dist/index.html", "<!doctype html>");\n'
  );

  verwachtFout(appsDir, /startbestand ontbreekt: apps\/a\/dist\/index\.html/);

  const lijst = maakAppsLijst(appsDir, { bouw: true });
  assert.equal(lijst.apps[0].start, "dist/index.html");
  assert.ok(existsSync(join(dir, "dist/index.html")));
});

test("weigert een bouwscript dat faalt of het startbestand niet maakt", async (t) => {
  await t.test("exitcode 3", () => {
    const appsDir = nieuweMap(t);
    const dir = maakApp(appsDir, "a", {
      app: basisApp({ id: "a", start: "dist/index.html", bouw: "bouw.mjs" }),
      bestanden: ["pictogram.svg"],
    });
    writeFileSync(join(dir, "bouw.mjs"), 'console.error("kapot"); process.exit(3);\n');
    verwachtFout(appsDir, /bouwen van apps\/a mislukt \(exit 3\): kapot/, { bouw: true });
  });

  await t.test("startbestand ontbreekt na bouwen", () => {
    const appsDir = nieuweMap(t);
    const dir = maakApp(appsDir, "a", {
      app: basisApp({ id: "a", start: "dist/index.html", bouw: "bouw.mjs" }),
      bestanden: ["pictogram.svg"],
    });
    writeFileSync(join(dir, "bouw.mjs"), "process.exit(0);\n");
    verwachtFout(appsDir, /startbestand ontbreekt na bouwen: apps\/a\/dist\/index\.html/, { bouw: true });
  });

  await t.test("bouwscript ontbreekt", () => {
    const appsDir = nieuweMap(t);
    maakApp(appsDir, "a", {
      app: basisApp({ id: "a", start: "dist/index.html", bouw: "weg.mjs" }),
      bestanden: ["pictogram.svg"],
    });
    verwachtFout(appsDir, /bouwscript ontbreekt: apps\/a\/weg\.mjs/);
  });
});

test("CLI: --stdout print dezelfde JSON als de bibliotheek", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: basisApp({ id: "a" }) });
  const r = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--stdout", "--geen-bouw"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, appsLijstJson(maakAppsLijst(appsDir)));
});

test("CLI: schrijft standaard <apps>/apps-lijst.json en --controleer bewaakt die", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: basisApp({ id: "a" }) });
  const schrijf = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--geen-bouw"], { encoding: "utf8" });
  assert.equal(schrijf.status, 0, schrijf.stderr);
  assert.match(schrijf.stdout, /1 apps: a/);
  assert.match(schrijf.stdout, /Nog niet klaar/);

  const uit = join(appsDir, "apps-lijst.json");
  assert.ok(existsSync(uit));

  const ok = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--controleer", "--geen-bouw"], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Apps-lijst klopt: 1 apps \(a\)/);

  writeFileSync(uit, "{}\n");
  const verouderd = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--controleer", "--geen-bouw"], { encoding: "utf8" });
  assert.equal(verouderd.status, 1);
  assert.match(verouderd.stderr, /is verouderd/);

  rmSync(uit);
  const ontbreekt = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--controleer", "--geen-bouw"], { encoding: "utf8" });
  assert.equal(ontbreekt.status, 1);
  assert.match(ontbreekt.stderr, /Ontbreekt:/);
});

test("CLI: --uit schrijft naar een eigen pad, ongeldige apps geven exit 1", (t) => {
  const appsDir = nieuweMap(t);
  maakApp(appsDir, "a", { app: basisApp({ id: "a", netwerk: ["http://example.com"] }) });
  const fout = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--stdout", "--geen-bouw"], { encoding: "utf8" });
  assert.equal(fout.status, 1);
  assert.match(fout.stderr, /Apps-lijst ongeldig:/);
  assert.match(fout.stderr, /adres zonder https: http:\/\/example\.com/);

  maakApp(appsDir, "a", { app: basisApp({ id: "a" }) });
  const doel = join(nieuweMap(t), "sub", "lijst.json");
  const r = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--uit", doel, "--geen-bouw"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(readFileSync(doel, "utf8")).apps.map((a) => a.id), ["a"]);

  const zonderWaarde = spawnSync(process.execPath, [SCRIPT, "--apps", appsDir, "--uit"], { encoding: "utf8" });
  assert.equal(zonderWaarde.status, 2);
});

test("script gebruikt geen netwerk-API's (alleen lokale bestanden en een lokaal bouwscript)", () => {
  const bron = readFileSync(SCRIPT, "utf8");
  assert.doesNotMatch(bron, /from\s+["']node:(http|https|net|dns|tls|http2)["']/);
  assert.doesNotMatch(bron, /(^|[^A-Za-z])fetch\s*\(/);
  assert.doesNotMatch(bron, /XMLHttpRequest|WebSocket/);
});

test("echte repo: vijf apps, alle klaar: false, netwerk https en apps-lijst.json in sync", () => {
  const lijst = maakAppsLijst(APPS, { bouw: true });
  assert.deepEqual(
    lijst.apps.map((a) => a.id),
    ["jobhunter", "sneakpeak", "studybuddy", "tradebot", "webshop-projectplanner"]
  );
  for (const app of lijst.apps) {
    assert.equal(app.klaar, false, `${app.id} moet klaar: false hebben zolang hij Claude-functies gebruikt`);
    if (app.id !== "tradebot") {
      assert.ok(app.netwerk.length > 0, `${app.id} hoort zijn https-adressen te noemen`);
      for (const adres of app.netwerk) assert.match(adres, /^https:\/\//, `${app.id}: ${adres}`);
    }
    assert.ok(existsSync(join(ROOT, app.map, app.pictogram)), `${app.id}: pictogram ontbreekt`);
    assert.ok(existsSync(join(ROOT, app.map, app.start)), `${app.id}: startbestand ontbreekt`);
  }
  const bestaand = readFileSync(join(APPS, "apps-lijst.json"), "utf8");
  assert.equal(bestaand, appsLijstJson(lijst), "apps/apps-lijst.json is verouderd; draai node scripts/apps-lijst.mjs");
});
