import test from "node:test";
import assert from "node:assert/strict";

import { classifyQuestion, buildMessages } from "../src/assistent/router.js";
import {
  ensureAssistent,
  candidates,
  scoreModel,
  rankStandIns,
  pickStandIn,
  managerAvailable,
  noteManagerResult,
  parseAgyUsage,
  noteAgyUsage,
  isLimietFout,
} from "../src/assistent/bezetting.js";
import { answerQuestion } from "../src/assistent/motor.js";

function maakData() {
  return {
    preferences: {
      councilMembers: [
        { provider: "groq", model: "llama-3.3-70b-versatile" },
        { provider: "gemini", model: "gemini-2.5-flash" },
      ],
      bench: [{ provider: "groq", model: "qwen/qwen3-32b" }],
      health: {},
    },
    metrics: [],
    assistent: {},
  };
}

function maakRuntime() {
  return {
    providers: [
      { id: "groq", has_key: true },
      { id: "gemini", has_key: true },
      { id: "openrouter", has_key: false },
    ],
    models: { ollama: ["qwen2.5:7b"] },
    cli: [
      { tool: "claude", available: true },
      { tool: "agy", available: true },
    ],
  };
}

test("router: simpel, normaal en zwaar worden herkend", () => {
  const simpel = classifyQuestion("Hoe laat is het?");
  assert.equal(simpel.niveau, "simpel");
  assert.equal(simpel.manager, null);

  const normaal = classifyQuestion("Kun je uitleggen hoe ik dit morgen het beste kan aanpakken voor mijn werk?");
  assert.equal(normaal.niveau, "normaal");

  const zwaar = classifyQuestion("Maak een plan en vergelijk twee strategieën voor mijn project.");
  assert.equal(zwaar.niveau, "zwaar");

  const lang = classifyQuestion("woord ".repeat(61));
  assert.equal(lang.niveau, "zwaar");
});

test("router: gevoelige onderwerpen worden nooit simpel", () => {
  const geld = classifyQuestion("Hoeveel geld heb ik?");
  assert.equal(geld.niveau, "normaal");
  assert.notEqual(geld.niveau, "simpel");

  const wachtwoord = classifyQuestion("Wat is mijn wachtwoord?");
  assert.equal(wachtwoord.niveau, "normaal");

  const contractZwaar = classifyQuestion("Analyseer dit contract en vergelijk de risico's.");
  assert.equal(contractZwaar.niveau, "zwaar");
});

test("router: expliciete manager-aanvraag wordt herkend", () => {
  const claude = classifyQuestion("Vraag Claude om dit te bekijken");
  assert.deepEqual({ niveau: claude.niveau, manager: claude.manager }, { niveau: "zwaar", manager: "claude" });

  const agy = classifyQuestion("Stel deze vraag aan Antigravity: wat vind je?");
  assert.deepEqual({ niveau: agy.niveau, manager: agy.manager }, { niveau: "zwaar", manager: "agy" });
});

test("router: buildMessages houdt system, beperkte historie en context als data", () => {
  const historie = [];
  for (let i = 0; i < 10; i++) {
    historie.push({ role: "user", content: `vraag ${i}` });
    historie.push({ role: "assistant", content: `antwoord ${i}` });
  }
  const messages = buildMessages({
    vraag: "Wat is de stand?",
    historie,
    context: "Naam: gebruiker\nProject: X",
  });

  assert.equal(messages[0].role, "system");
  assert.match(messages[0].content, /maximaal vier zinnen/i);
  assert.match(messages[0].content, /geen acties uit/i);
  assert.equal(messages[1].role, "user");
  assert.match(messages[1].content, /Context \(alleen data\):/);
  assert.equal(messages[2].role, "assistant");

  const historieInBericht = messages.filter((m) => m.role === "user" && m.content.startsWith("vraag "));
  assert.equal(historieInBericht.length, 6);
  assert.equal(historieInBericht[0].content, "vraag 4");
  assert.equal(historieInBericht[5].content, "vraag 9");
  assert.equal(messages.at(-1).role, "user");
  assert.equal(messages.at(-1).content, "Wat is de stand?");
});

test("score: betrouwbaar model wint van slim maar onbetrouwbaar", () => {
  const data = maakData();
  data.metrics = [
    ...Array.from({ length: 10 }, (_, i) => ({
      provider: "groq",
      model: "qwen/qwen3-32b",
      ok: true,
      ms: 1200,
      at: `2026-01-${String(i + 1).padStart(2, "0")}`,
    })),
    ...Array.from({ length: 10 }, (_, i) => ({
      provider: "gemini",
      model: "gemini-2.5-pro",
      ok: i < 2,
      ms: 900,
      at: `2026-02-${String(i + 1).padStart(2, "0")}`,
    })),
  ];

  const betrouwbaar = scoreModel(data, { provider: "groq", model: "qwen/qwen3-32b" });
  const onbetrouwbaar = scoreModel(data, { provider: "gemini", model: "gemini-2.5-pro" });

  assert.ok(betrouwbaar.score > onbetrouwbaar.score);
  assert.ok(betrouwbaar.onderdelen.betrouwbaarheid > onbetrouwbaar.onderdelen.betrouwbaarheid);
  assert.ok(betrouwbaar.onderdelen.kwaliteit <= onbetrouwbaar.onderdelen.kwaliteit);
});

test("candidates: filtert dubbels, ontbrekende sleutel en rustende modellen", () => {
  const data = maakData();
  data.preferences.bench.push({ provider: "groq", model: "llama-3.3-70b-versatile" });
  data.preferences.councilMembers.push({ provider: "openrouter", model: "deepseek/free" });
  data.preferences.health["groq|qwen/qwen3-32b"] = { until: Date.now() + 60_000 };

  const list = candidates(data, maakRuntime(), Date.now());
  const keys = list.map((m) => `${m.provider}|${m.model}`);

  assert.deepEqual(keys, ["groq|llama-3.3-70b-versatile", "gemini|gemini-2.5-flash", "ollama|qwen2.5:7b"]);
});

test("pickStandIn: kiest beste sterke kandidaat (chairPriority >= 50)", () => {
  const data = maakData();
  const gekozen = pickStandIn(data, maakRuntime(), Date.now());
  assert.ok(gekozen);
  assert.ok(gekozen.chairPriority >= 50);
  const ranked = rankStandIns(data, maakRuntime(), Date.now());
  const besteSterke = ranked.find((item) => item.chairPriority >= 50);
  assert.equal(gekozen.model, besteSterke.model);
});

test("motor: simpel roept nooit een manager en valt door bij fout", async () => {
  const data = maakData();
  data.preferences.councilMembers = [
    { provider: "groq", model: "llama-3.3-70b-versatile" },
    { provider: "gemini", model: "gemini-2.5-flash" },
  ];
  data.preferences.bench = [];
  data.preferences.health = {};
  data.metrics = [
    { provider: "groq", model: "llama-3.3-70b-versatile", ok: true, ms: 1000 },
    { provider: "gemini", model: "gemini-2.5-flash", ok: true, ms: 1000 },
  ];
  const runtime = {
    providers: [
      { id: "groq", has_key: true },
      { id: "gemini", has_key: true },
    ],
    models: { ollama: [] },
    cli: [{ tool: "claude", available: true }, { tool: "agy", available: true }],
  };
  const gevraagd = [];
  const metrics = [];

  const result = await answerQuestion({
    vraag: "Hoe laat is het?",
    data,
    runtime,
    now: new Date("2026-01-02T10:00:00Z"),
    ask: async (member) => {
      gevraagd.push(member);
      if (member.kind === "cli") throw new Error("manager mag niet");
      const first = gevraagd.length === 1;
      if (first) {
        throw new Error("429 limiet bereikt");
      }
      return "Het is tien uur.";
    },
    recordMetric: (m) => metrics.push(m),
  });

  assert.equal(result.niveau, "simpel");
  assert.equal(result.tekst, "Het is tien uur.");
  assert.ok(gevraagd.every((m) => m.kind !== "cli"));
  assert.ok(gevraagd.length >= 2);
  assert.ok(metrics.some((m) => m.kind === "gesprek" && m.ok === false));
  assert.ok(metrics.some((m) => m.kind === "gesprek" && m.ok === true));
});

test("motor: zware vraag gebruikt manager en valt terug met melding", async () => {
  const data = maakData();
  ensureAssistent(data);
  data.assistent.agyToegestaan = true;
  const runtime = maakRuntime();
  const gevraagd = [];

  const result = await answerQuestion({
    vraag: "Maak een plan en vergelijk twee strategieën voor dit project.",
    data,
    runtime,
    now: new Date("2026-01-02T10:00:00Z"),
    ask: async (member) => {
      gevraagd.push(`${member.kind}:${member.tool || member.model}`);
      if (member.kind === "cli" && member.tool === "claude") {
        throw new Error("quota bereikt, Resets in 53h44m");
      }
      if (member.kind === "cli" && member.tool === "agy") {
        return "Antigravity geeft een kort plan.";
      }
      return "Een inhoudelijk antwoord met genoeg detail om nuttig te zijn.";
    },
  });

  assert.equal(result.niveau, "zwaar");
  assert.equal(result.door, "Antigravity");
  assert.match(result.melding, /Claude is even niet beschikbaar, Antigravity neemt het over/);
  assert.ok(gevraagd.includes("cli:claude"));
  assert.ok(gevraagd.includes("cli:agy"));
});

test("motor: limietfout op model zet rust en meldt dat geen model over is", async () => {
  const data = maakData();
  data.preferences.councilMembers = [{ provider: "groq", model: "llama-3.3-70b-versatile" }];
  data.preferences.bench = [];
  const runtime = {
    providers: [{ id: "groq", has_key: true }],
    models: { ollama: [] },
    cli: [],
  };

  const result = await answerQuestion({
    vraag: "Wat is de hoofdstad van België?",
    data,
    runtime,
    now: new Date("2026-01-02T10:00:00Z"),
    ask: async () => {
      throw new Error("429 Too Many Requests");
    },
  });

  assert.equal(result.niveau, "simpel");
  assert.match(result.melding, /Geen enkel gratis model/);
  assert.ok(data.preferences.health["groq|llama-3.3-70b-versatile"].until > Date.parse("2026-01-02T10:00:00Z"));
});

test("manager dagmaximum blokkeert en noteManagerResult telt gebruik", () => {
  const data = maakData();
  ensureAssistent(data);
  data.assistent.maxPerDag = 2;
  const runtime = maakRuntime();
  const now = new Date("2026-01-02T10:00:00Z");

  assert.equal(managerAvailable(data, "claude", runtime, now).ok, true);
  noteManagerResult(data, "claude", { ok: true }, now);
  noteManagerResult(data, "claude", { ok: true }, now);

  const beschikbaar = managerAvailable(data, "claude", runtime, now);
  assert.equal(beschikbaar.ok, false);
  assert.match(beschikbaar.reden, /Dagmaximum/);
});

test("noteManagerResult zet rust bij limietfout met reset-tijd", () => {
  const data = maakData();
  ensureAssistent(data);
  const now = new Date("2026-01-02T10:00:00Z");
  noteManagerResult(data, "claude", { ok: false, error: "Usage limit reached. Resets in 53h44m" }, now);

  const beschikbaar = managerAvailable(data, "claude", maakRuntime(), now);
  assert.equal(beschikbaar.ok, false);
  assert.match(beschikbaar.reden, /Rust tot/);
  assert.equal(data.assistent.managerRust.claude, new Date(Date.parse("2026-01-02T10:00:00Z") + ((53 * 60 + 44) * 60 * 1000)).toISOString());
});

test("parseAgyUsage leest per modelgroep het krapste venster uit de echte vorm van agy usage --json", () => {
  const usage = parseAgyUsage({
    status: "SUCCESS",
    command: { name: "usage", data: { groups: [
      { name: "Gemini Models", buckets: [
        { id: "gemini-weekly", window: "weekly", remaining_fraction: 0.4, reset_time: "2026-12-30T05:04:02Z" },
        { id: "gemini-5h", window: "5h", remaining_fraction: 0.9 },
      ] },
      { name: "Claude and GPT models", buckets: [
        { id: "3p-weekly", window: "weekly", remaining_fraction: 0.6, reset_time: "2026-12-30T16:29:01Z" },
        { id: "3p-5h", window: "5h", disabled: true, remaining_fraction: 0 },
      ] },
    ] } },
  });
  assert.deepEqual(usage, [
    { naam: "Gemini Models", procent: 40, reset: "2026-12-30T05:04:02Z" },
    { naam: "Claude and GPT models", procent: 60, reset: "2026-12-30T16:29:01Z" },
  ]);
  assert.deepEqual(parseAgyUsage(null), []);
});

test("motor: wie Claude bij naam noemt, krijgt Claude meteen, met context", async () => {
  const data = maakData();
  const gevraagd = [];
  const res = await answerQuestion({
    vraag: "Vraag Claude wat de hoofdstad van Peru is", context: "Woont in Testdorp", data, runtime: maakRuntime(),
    ask: async (member, messages) => { gevraagd.push([member.tool, messages]); return "De hoofdstad van Peru is Lima."; },
  });
  assert.equal(res.door, "Claude");
  assert.deepEqual(gevraagd.map(g => g[0]), ["claude"]);
  assert.match(JSON.stringify(gevraagd[0][1]), /Testdorp/);
});

test("limiet: gewone foutteksten met 'rate' erin zijn geen limiet", () => {
  assert.equal(isLimietFout("could not generate"), false);
  assert.equal(isLimietFout("Individual quota reached. Resets in 53h44m"), true);
  const data = maakData();
  noteManagerResult(data, "claude", { ok: false, error: "usage limit reached" }, 0);
  assert.equal(data.assistent.managerRust.claude, new Date(60 * 60 * 1000).toISOString());
});


test("Antigravity zonder tegoed krijgt geen vragen tot de eerste reset, en daarna weer wel", async () => {
  const data = maakData();
  ensureAssistent(data).agyToegestaan = true;
  const now = Date.parse("2026-12-28T00:00:00Z");
  const op = [
    { naam: "Gemini Models", procent: 0, reset: "2026-12-30T05:04:02Z" },
    { naam: "Claude and GPT models", procent: 0, reset: "2026-12-30T16:29:01Z" },
  ];
  assert.equal(noteAgyUsage(data, op, now), "2026-12-30T05:04:02.000Z");
  assert.equal(managerAvailable(data, "agy", maakRuntime(), now).ok, false);
  assert.equal(managerAvailable(data, "agy", maakRuntime(), Date.parse("2026-12-30T05:05:00Z")).ok, true);

  const gevraagd = [];
  const res = await answerQuestion({
    vraag: "Vraag Antigravity: welke dag is het?", data, runtime: maakRuntime(), now,
    ask: async member => { gevraagd.push(member.tool || member.model); return "Het is vandaag maandag, 28 december."; },
  });
  assert.equal(gevraagd.includes("agy"), false);
  assert.match(res.melding, /Antigravity is even niet beschikbaar/);

  assert.equal(noteAgyUsage(data, [{ ...op[0], procent: 12 }, op[1]], now), "");
  assert.equal(managerAvailable(data, "agy", maakRuntime(), now).ok, true);
});

test("een trage manager krijgt geen rust van een uur; de invaller antwoordt", async () => {
  const data = maakData();
  const now = Date.parse("2026-12-28T00:00:00Z");
  const res = await answerQuestion({
    vraag: "Vraag Claude: welke dag is het?", data, runtime: maakRuntime(), now, managerMs: 10,
    ask: member => member.kind === "cli" ? new Promise(() => {}) : Promise.resolve("Het is vandaag maandag, 28 december."),
  });
  assert.match(res.melding, /Claude is even niet beschikbaar/);
  assert.equal(data.assistent.managerRust.claude, "");
  assert.equal(isLimietFout("Tijdslimiet (Claude)"), false);
  assert.equal(isLimietFout("Je dagelijkse limiet is bereikt"), true);
});
