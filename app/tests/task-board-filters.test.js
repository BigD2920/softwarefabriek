import test from "node:test";
import assert from "node:assert/strict";
import {
  applyFiltersAndSort,
  filterByOwner,
  filterByState,
  filterByTrack,
  sortTasks,
  totalTasks,
} from "../src/task-board.js";

const taken = [
  { id: "1", text: "Testen", state: "bezig", owner: "Tester", track: "voice", updatedAt: 3 },
  { id: "2", text: "Plan", state: "klaar", owner: "Voorzitter", track: "voice", updatedAt: 1 },
  { id: "3", text: "Bouwen", state: "plannen", owner: "Bouwer", track: "coding", updatedAt: 2 },
  { id: "4", text: "Meldingen", state: "bezig", owner: "Tester", track: "ui", updatedAt: 4 },
];

test("totalTests telt alle taken", () => {
  assert.equal(totalTasks(taken), 4);
  assert.equal(totalTasks([]), 0);
  assert.equal(totalTasks(null), 0);
});

test("filterByState filtert op één of meerdere statussen", () => {
  assert.deepEqual(filterByState(taken, "bezig").map(t => t.id), ["1", "4"]);
  assert.deepEqual(filterByState(taken, ["klaar", "plannen"]).map(t => t.id), ["2", "3"]);
  assert.deepEqual(filterByState(taken, "geen"), []);
});

test("filterByOwner en filterByTrack", () => {
  assert.deepEqual(filterByOwner(taken, "Tester").map(t => t.id), ["1", "4"]);
  assert.deepEqual(filterByOwner(taken, "Niemand"), []);
  assert.deepEqual(filterByOwner(taken, "").map(t => t.id), ["1", "2", "3", "4"]);
  assert.deepEqual(filterByTrack(taken, "voice").map(t => t.id), ["1", "2"]);
  assert.deepEqual(filterByTrack(taken, "ui").map(t => t.id), ["4"]);
});

test("sortTasks sorteert op updatedAt (standaard desc)", () => {
  assert.deepEqual(sortTasks(taken).map(t => t.id), ["4", "1", "3", "2"]);
  assert.deepEqual(sortTasks(taken, "updatedAt", "asc").map(t => t.id), ["2", "3", "1", "4"]);
});

test("sortTasks sorteert op state en tekst", () => {
  assert.deepEqual(sortTasks(taken, "state", "asc").map(t => t.id), ["1", "4", "2", "3"]);
  assert.deepEqual(sortTasks(taken, "tekst", "asc").map(t => t.id), ["3", "4", "2", "1"]);
});

test("sortTasks maakt een nieuwe array en wijzigt de originele niet", () => {
  const orig = [...taken];
  sortTasks(taken);
  assert.deepEqual(taken, orig);
});

test("applyFiltersAndSort past filter en sortering samen", () => {
  const r = applyFiltersAndSort(taken, { owner: "Tester", sortBy: "updatedAt", order: "asc" });
  assert.deepEqual(r.map(t => t.id), ["1", "4"]);
  const r2 = applyFiltersAndSort(taken, { states: ["bezig"], track: "voice" });
  assert.deepEqual(r2.map(t => t.id), ["1"]);
  assert.deepEqual(applyFiltersAndSort(taken, {}).map(t => t.id), ["4", "1", "3", "2"]);
});

test("leeg of null is veilig", () => {
  assert.deepEqual(applyFiltersAndSort(null, { owner: "Bouwer" }), []);
  assert.deepEqual(sortTasks(undefined, "tekst"), []);
  assert.deepEqual(filterByState(undefined, "bezig"), []);
});