import test from "node:test";
import assert from "node:assert/strict";
import { MAX_PROPOSALS_PER_ROUND, capRoundProposals, runImprovementCycle } from "../src/improvement.js";
import { selfImproveView } from "../src/governance-ui.js";

const m = (model, provider = "groq") => ({ kind: "cloud", provider, model });

const baseData = {
  preferences: {
    councilMembers: [{ provider: "groq", model: "llama-3.3-70b-versatile" }],
    bench: [],
    claudeRole: "uit",
    health: {},
  },
  metrics: [],
  seats: [],
  candidates: [],
  proposals: [],
};

const askMock = async () => `Titel: Testvoorstel\nCategorie: UX\nImpact: Een test\nRisico: Laag\nRollback: Terugdraaien`;

test("runImprovementCycle: criticIsIndependent is false wanneer de auteur zelf critiqueert", async () => {
  const result = await runImprovementCycle({
    data: baseData,
    keys: { groq: true },
    claudeAvailable: false,
    ask: askMock,
  });
  assert.equal(result.criticIsIndependent, false);
});

test("runImprovementCycle: criticIsIndependent is true wanneer een onafhankelijke criticus beschikbaar is", async () => {
  const data = {
    preferences: {
      councilMembers: [
        { provider: "groq", model: "qwen/qwen3-32b" },
        { provider: "openrouter", model: "deepseek/deepseek-chat-v3-0324:free" },
        { provider: "mistral", model: "mistral-small-latest" },
        { provider: "cerebras", model: "llama-3.3-70b" },
        { provider: "gemini", model: "gemini-2.5-flash" },
        { provider: "groq", model: "deepseek-r1-distill-llama-70b" },
        { provider: "openrouter", model: "qwen/qwen3-235b-a22b:free" },
      ],
      bench: [],
      claudeRole: "uit",
      health: {},
    },
    metrics: [],
    seats: [],
    candidates: [],
    proposals: [],
  };
  const result = await runImprovementCycle({
    data,
    keys: { groq: true, openrouter: true, mistral: true, cerebras: true, gemini: true },
    claudeAvailable: false,
    ask: askMock,
  });
  assert.equal(result.criticIsIndependent, true);
  assert.equal(result.proposals.length, MAX_PROPOSALS_PER_ROUND);
  assert.equal(result.extraProposals.length, 3);
});

test("capRoundProposals bewaart hoogstens 3 voorstellen en zet de rest in overflow (#484 punt 2)", () => {
  const lijst = [1, 2, 3, 4, 5].map(n => ({ id: `p${n}`, title: `Voorstel ${n}` }));
  const { shown, overflow } = capRoundProposals(lijst);
  assert.equal(shown.length, 3);
  assert.equal(overflow.length, 2);
  assert.deepEqual(shown.map(x => x.id), ["p1", "p2", "p3"]);
  assert.deepEqual(overflow.map(x => x.id), ["p4", "p5"]);

  const klein = capRoundProposals(lijst.slice(0, 2));
  assert.equal(klein.shown.length, 2);
  assert.equal(klein.overflow.length, 0);
});

test("selfImproveView toont extra voorstellen ingeklapt in details (#484 punt 2)", () => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
  const metExtra = selfImproveView(baseData, {
    impOverflow: [{ title: "Extra idee 4", source: "Raad", detail: "Korte uitleg" }],
  }, esc);
  assert.ok(metExtra.includes('id="imp-overflow"'));
  assert.ok(metExtra.includes("Overige voorstellen uit deze ronde (1, ingeklapt bewaard)"));
  assert.ok(metExtra.includes('data-imp-promote="0"'));

  const zonderExtra = selfImproveView(baseData, { impOverflow: [] }, esc);
  assert.equal(zonderExtra.includes('id="imp-overflow"'), false);
});
