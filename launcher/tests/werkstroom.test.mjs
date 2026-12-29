import assert from "node:assert/strict";
import { test } from "node:test";
import { STAPPEN, STATUSEN, leesWerkstroom, zetStatus } from "../werkstroom.mjs";

// Mock localStorage voor Node.js test omgeving.
let store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = v; },
  removeItem: (k) => { delete store[k]; },
  clear: () => { store = {}; }
};

test("werkstroom heeft 6 stappen", () => {
  assert.deepEqual(STAPPEN.map((s) => s.id), ["jij", "lola", "leiding", "bouwers", "controle", "klaar"]);
});

test("statussen zijn klaar, begon, wacht op jou, wachtend", () => {
  assert.deepEqual(STATUSEN, ["klaar", "begon", "wacht op jou", "wachtend"]);
});

test("leesWerkstroom geeft alle stappen met standaard status wachtend", () => {
  store = {};
  const ws = leesWerkstroom();
  assert.equal(Object.keys(ws).length, 6);
  for (const s of STAPPEN) {
    assert.equal(ws[s.id].status, "wachtend");
  }
});

test("zetStatus wijzigt de status en bewaart deze", () => {
  store = {};
  let ws = leesWerkstroom();
  ws = zetStatus(ws, "lola", "begon");
  assert.equal(ws.lola.status, "begon");
  const bewaard = JSON.parse(localStorage.getItem("softwarefabriek-werkstroom-v1"));
  assert.equal(bewaard.lola.status, "begon");
});

test("zetStatus wijst ongeldige status af", () => {
  store = {};
  let ws = leesWerkstroom();
  const result = zetStatus(ws, "lola", "onbekend");
  assert.equal(result.lola.status, "wachtend");
});

test("zetStatus cyclus door alle statussen", () => {
  store = {};
  let ws = leesWerkstroom();
  ws = zetStatus(ws, "jij", "klaar");
  assert.equal(ws.jij.status, "klaar");
  ws = zetStatus(ws, "jij", "wachtend");
  assert.equal(ws.jij.status, "wachtend");
  ws = zetStatus(ws, "jij", "begon");
  assert.equal(ws.jij.status, "begon");
  ws = zetStatus(ws, "jij", "wacht op jou");
  assert.equal(ws.jij.status, "wacht op jou");
});
