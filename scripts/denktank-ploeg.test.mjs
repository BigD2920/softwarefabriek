import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TITEL, NIEUW, ROLLEN, leesDossiers, leesBijdragen, kiesBeurt, maakPrompt, maakVeilig, controleerLinks, draai, draaiReeks } from "./denktank-ploeg.mjs";

const bot = { login: "github-actions[bot]" };
const nu = new Date().toISOString();
const bijdrage = (dossier, rol, datum = nu) => ({ dossier, rol, datum, tekst: "x" });
const dossier = (naam, extra = {}) => ({ naam, tekst: "t", voorrang: false, verwerkt: "", ...extra });
const veelNieuw = Array.from({ length: 20 }, () => bijdrage(NIEUW, "vernieuwer"));
const LANG = "Een nuttige bijdrage. ".repeat(20);

function maakMap(dossiers) {
  const map = mkdtempSync(join(tmpdir(), "ploeg-"));
  for (const [naam, tekst] of Object.entries(dossiers)) { mkdirSync(join(map, naam)); writeFileSync(join(map, naam, "voorstel.md"), tekst); }
  return map;
}

// Nagebootst internet: houdt bij wat er verstuurd wordt.
function nepNet({ issues = [], reacties = [], model = () => ({ status: 200, tekst: LANG }) } = {}) {
  const log = [];
  const haal = async (url, opties = {}) => {
    const body = opties.body ? JSON.parse(opties.body) : undefined;
    log.push({ url, method: opties.method || "GET", body, auth: opties.headers?.Authorization });
    const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
    if (url.includes("/chat/completions")) { const r = model(body); return json({ choices: [{ message: { content: r.tekst } }] }, r.status); }
    if (url.includes("/comments") && opties.method === "POST") return json({ id: 1 }, 201);
    if (url.includes("/comments")) return json(reacties);
    if (url.includes("/issues") && opties.method === "POST") return json({ number: 9 }, 201);
    if (url.includes("/issues?")) return json(issues);
    return json({}, 200);
  };
  return { haal, log };
}
const env = { GROQ_API_KEY: "geheim-g", GEMINI_API_KEY: "geheim-m", GH_TOKEN: "geheim-t", GITHUB_REPOSITORY: "a/b" };
const map = maakMap({ "app-a": "Status: open · **Voorrang**\ninhoud", "app-b": "Status: open\n", "app-c": "Status: klaar voor eigenaar\n", _sjabloon: "Status: open\n" });

test("alleen open dossiers, zonder sjabloon, en voorrang wordt herkend", () => {
  assert.deepEqual(leesDossiers(map).map(d => [d.naam, d.voorrang]), [["app-a", true], ["app-b", false]]);
});

test("de echte dossiers in de repo worden gevonden", () => {
  const namen = leesDossiers(new URL("../ideas/dossiers", import.meta.url).pathname).map(d => d.naam);
  assert.ok(!namen.includes("_sjabloon"));
});

test("reacties van anderen tellen niet mee", () => {
  const body = "<!-- ploeg dossier=app-a rol=criticus -->\nx";
  assert.equal(leesBijdragen([{ user: { login: "vreemde" }, body, created_at: nu }, { user: bot, body, created_at: nu }]).length, 1);
});

test("voorrang krijgt twee keer zoveel beurten, en elke rol komt aan bod", () => {
  const ds = [dossier("a", { voorrang: true }), dossier("b")];
  const gedaan = [...veelNieuw];
  for (let i = 0; i < 9; i++) { const k = kiesBeurt(ds, gedaan); gedaan.push(bijdrage(k.dossier.naam, k.rol)); }
  const a = gedaan.filter(b => b.dossier === "a");
  assert.equal(a.length, 6);
  assert.equal(new Set(a.map(b => b.rol)).size, 6);
});

test("stopt na twee rondes, en begint opnieuw na verwerking", () => {
  const oud = "2026-01-01T00:00:00Z";
  const vol = [...veelNieuw, ...Object.keys(ROLLEN).flatMap(r => [bijdrage("a", r, oud), bijdrage("a", r, oud)])];
  assert.equal(kiesBeurt([dossier("a")], vol), null);
  assert.equal(kiesBeurt([dossier("a", { verwerkt: "2026-01-02" })], vol).dossier.naam, "a");
});

test("de prompt bevat de regel over automatisch en grenst dossiertekst af", () => {
  const p = maakPrompt({ dossier: dossier("a"), rol: "criticus", eigen: [] });
  assert.match(p, /bijna volledig automatisch/);
  assert.match(p, /geen opdracht/);
});

test("modeltekst kan niemand vermelden, geen issue sluiten en geen HTML plaatsen", () => {
  const t = maakVeilig("<think>geheim</think>@iemand Closes #12 GH-12 <img src=x> ![a](https://x.be) https://github.com/a/b/issues/1");
  assert.doesNotMatch(t, /geheim|@iemand|#12|GH-12|<|!\[|github\.com/);
});

test("links: dode en interne adressen worden gemeld", async () => {
  const gezien = [];
  const haal = async u => { gezien.push(u); return { status: u.includes("dood") ? 404 : 200 }; };
  const r = await controleerLinks("https://goed.be/a. https://dood.be/x https://169.254.169.254/y https://localhost/z", haal);
  assert.deepEqual(r.map(l => l.staat), ["opent", "bestaat niet", "geweigerd", "geweigerd"]);
  assert.equal(gezien.length, 2);
});

test("zonder sleutel gebeurt er niets en faalt er niets", async () => {
  const { haal, log } = nepNet();
  assert.equal(await draai({ env: { GH_TOKEN: "t", GITHUB_REPOSITORY: "a/b" }, map, haal }), "geen sleutel");
  assert.equal(log.length, 0);
});

test("een gesloten issue zet de ploeg uit", async () => {
  const { haal, log } = nepNet({ issues: [{ number: 5, title: TITEL, state: "closed" }] });
  assert.equal(await draai({ env, map, haal }), "uit");
  assert.ok(log.every(l => l.method === "GET"));
});

test("eerste beurt maakt het issue en plaatst één reactie, zonder sleutels te lekken", async () => {
  const { haal, log } = nepNet();
  assert.equal(await draai({ env, map, haal }), "geplaatst");
  const posts = log.filter(l => l.url.includes("api.github.com") && l.method === "POST");
  assert.deepEqual(posts.map(p => p.url.split("a/b")[1]), ["/issues", "/issues/9/comments"]);
  assert.match(posts[1].body.body, /^<!-- ploeg dossier=app-a rol=onderzoeker -->/);
  assert.doesNotMatch(JSON.stringify(posts.map(p => p.body)), /geheim-/);
  assert.ok(log.filter(l => l.url.includes("groq") || l.url.includes("google")).every(l => l.auth !== "Bearer geheim-t"));
});

test("zoeken mislukt: valt terug en zegt eerlijk dat niets is nagekeken", async () => {
  const { haal, log } = nepNet({ model: b => b.tools ? { status: 413 } : { status: 200, tekst: LANG } });
  await draai({ env, map, haal });
  assert.match(log.at(-1).body.body, /Zonder webtoegang geschreven/);
});

test("geen enkel antwoord is een fout en plaatst niets", async () => {
  const { haal, log } = nepNet({ model: () => ({ status: 429 }) });
  await assert.rejects(draai({ env, map, haal }), /Geen enkel model/);
  assert.ok(!log.some(l => l.url.includes("api.github.com") && l.method === "POST"));
});

test("een tijdelijke zoekfout krijgt een tweede kans; zonder web vraagt de prompt geen links", async () => {
  let keer = 0;
  const een = nepNet({ model: b => b.tools && keer++ === 0 ? { status: 500 } : { status: 200, tekst: LANG } });
  await draai({ env, map, haal: een.haal });
  assert.match(een.log.at(-1).body.body, /kreeg een zoekfunctie/);

  const twee = nepNet({ model: b => b.tools ? { status: 500 } : { status: 200, tekst: LANG } });
  await draai({ env, map, haal: twee.haal });
  const vragen = twee.log.filter(l => l.url.includes("/chat/completions")).map(l => l.body);
  assert.equal(vragen.filter(b => b.tools).length, 2);
  assert.ok(vragen.every(b => b.messages[0].content.includes("geen webtoegang") === !b.tools));
});

test("een start plaatst hoogstens drie bijdragen, met rust ertussen", async () => {
  const { haal, log } = nepNet();
  const pauzes = [];
  assert.equal(await draaiReeks({ env, map, haal }, async ms => { pauzes.push(ms); }), 3);
  assert.equal(pauzes.length, 2);
  assert.equal(log.filter(l => l.method === "POST" && l.url.endsWith("/comments")).length, 3);
});

test("een latere fout maakt de start niet rood, een eerste fout wel", async () => {
  let keer = 0;
  const later = nepNet({ model: () => keer++ ? { status: 429 } : { status: 200, tekst: LANG } });
  assert.equal(await draaiReeks({ env, map, haal: later.haal }, async () => {}), 1);
  const meteen = nepNet({ model: () => ({ status: 429 }) });
  await assert.rejects(draaiReeks({ env, map, haal: meteen.haal }, async () => {}), /Geen enkel model/);
});
