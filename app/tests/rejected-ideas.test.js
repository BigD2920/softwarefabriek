import test from "node:test";
import assert from "node:assert/strict";
import { MAX_REJECTED, isSameIdea, rememberRejected, splitRepeats } from "../src/rejected-ideas.js";
import { clearHandledProposals } from "../src/proposal-cleanup.js";
import { runImprovementCycle } from "../src/improvement.js";

const idea = (title, status = "Afgewezen", type = "improvement") => ({ id: title, title, status, type });

test("opschonen wist een afgewezen idee van het bord maar onthoudt de titel", () => {
  const ws = { proposals: [idea("Snellere routing bij limieten"), idea("Open idee", "Nieuw")] };
  clearHandledProposals(ws);
  assert.deepEqual(ws.proposals.map(p => p.title), ["Open idee"]);
  assert.deepEqual(ws.rejectedIdeas.map(r => r.title), ["Snellere routing bij limieten"]);
});

test("alleen afgewezen ideeën uit de verbetercyclus worden onthouden, zonder dubbels", () => {
  const ws = { proposals: [idea("A idee"), idea("  a  IDEE "), idea("Zetelvoorstel: X → Y", "Afgewezen", null), idea("Goed", "Goedgekeurd")] };
  rememberRejected(ws); rememberRejected(ws);
  assert.deepEqual(ws.rejectedIdeas.map(r => r.title), ["A idee"]);
});

test("oude titels vervallen en de lijst blijft begrensd", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  const ws = { proposals: [], rejectedIdeas: [{ title: "Oud", at: "2026-01-01T00:00:00Z" }, { title: "Recent", at: "2026-12-01T00:00:00Z" }] };
  assert.deepEqual(rememberRejected(ws, now).map(r => r.title), ["Recent"]);
  ws.proposals = Array.from({ length: MAX_REJECTED + 20 }, (_, i) => idea("Idee " + i));
  assert.equal(rememberRejected(ws, now).length, MAX_REJECTED);
});

test("herkent bijna dezelfde titel, maar houdt een ander idee niet tegen", () => {
  assert.equal(isSameIdea("Voeg automatische failover toe bij limieten", "Automatische failover toe bij limieten"), true);
  assert.equal(isSameIdea("Betere foutmeldingen in Chat", "Betere snelheid in Chat"), false);
  assert.equal(isSameIdea("", ""), false);
  const r = splitRepeats([{ title: "Nieuw plan" }, { title: "Oud plan" }], [{ title: "oud  plan" }]);
  assert.deepEqual([r.fresh.length, r.repeats.length], [1, 1]);
});

test("verbetercyclus toont afgewezen ideeën aan de raad en houdt herhalingen in code tegen", async () => {
  const data = {
    seats: [], candidates: [], metrics: [], preferences: {},
    proposals: [idea("Snellere routing bij limieten")],
  };
  const prompts = [];
  const run = answer => runImprovementCycle({ data, claudeAvailable: true, ask: async (_m, msgs) => { prompts.push(msgs[1].content); return answer; } });
  const repeat = await run("Titel: Snellere routing bij limieten\nImpact: x");
  assert.match(prompts[0], /wees de eigenaar al af[\s\S]*- Snellere routing bij limieten/);
  assert.deepEqual([repeat.proposals.length, repeat.repeatedCount], [0, 1]);
  const fresh = await run("Titel: Kortere foutmeldingen in de chat\nImpact: x");
  assert.deepEqual([fresh.proposals.length, fresh.repeatedCount], [1, 0]);
});
