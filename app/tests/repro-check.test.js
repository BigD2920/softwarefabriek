import test from "node:test";
import assert from "node:assert/strict";
import { isBugTask, missingRepro, reproWarning } from "../src/repro-check.js";
import { SELFWORK_TRACKS, SELF_IMPROVEMENT_TASK, createSelfRuntime, planPrompt, runPrompt, selfWorkCard, tasksPanel } from "../src/selfwork-ui.js";

const GOOD = "**Verwacht:** 1 bestelling\n- Gekregen: 2 bestellingen, in `app/src/x.js`\n3. **Falende test**: x.test.js, dubbeltik geeft 1";
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");

test("herkent bugs en laat gewone taken met rust", () => {
  for (const t of ["Fix de dubbele melding", "Chat loopt vast na 3 berichten", "De knop werkt niet meer", "Bug: lege pagina"]) assert.equal(isBugTask(t), true, t);
  for (const t of ["Voeg een zoekbalk toe", "Schrijf regressietests voor sync", "Maak een prefix voor labels", "Breid foutafhandeling uit", ""]) assert.equal(isBugTask(t), false, t);
  // De vaste stappenplannen en de zelfanalyse zijn geen bugs.
  for (const t of [SELF_IMPROVEMENT_TASK, ...SELFWORK_TRACKS.flatMap(x => x.steps)]) assert.equal(isBugTask(t), false, t);
});

test("controleert of het plan het bewijs echt invult", () => {
  assert.deepEqual(missingRepro(GOOD), []);
  assert.deepEqual(missingRepro("Verwacht:\nGekregen: 2"), ["verwacht", "een test die nu faalt"]);
  assert.deepEqual(missingRepro("Ik verwacht geen problemen."), ["verwacht", "gekregen", "een test die nu faalt"]);
  assert.equal(reproWarning("Fix de knop", GOOD), "");
  assert.equal(reproWarning("Voeg een knop toe", "Kort plan"), "");
  assert.equal(reproWarning("Fix de knop", ""), "");
  assert.match(reproWarning("Fix de knop", "Kort plan"), /bootst hem niet na/);
});

test("alleen bugtaken krijgen de extra regels in de opdracht", () => {
  assert.match(planPrompt("Fix de knop"), /Falende test:/);
  assert.match(runPrompt("Fix de knop", GOOD), /eerst de regressietest/);
  assert.doesNotMatch(planPrompt("Voeg een knop toe"), /Falende test:/);
  assert.doesNotMatch(runPrompt("Voeg een knop toe", "plan"), /eerst de regressietest/);
});

test("waarschuwing staat bij de goedkeuring en blokkeert de knop niet", () => {
  const panel = plan => tasksPanel({ selfTasks: [{ id: "t1", text: "Fix de knop", state: "wacht", plan, at: "nu" }] }, {}, esc);
  assert.match(panel("Kort plan"), /bootst hem niet na/);
  assert.match(panel("Kort plan"), /data-task-ok="t1"/);
  assert.doesNotMatch(panel(GOOD), /bootst hem niet na/);
  const card = selfWorkCard({ ...createSelfRuntime(), task: "Fix de knop", plan: "Kort plan" }, esc);
  assert.match(card, /bootst hem niet na/);
});
