import test from "node:test";
import assert from "node:assert/strict";
import { runImprovementCycle } from "../src/improvement.js";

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
});
