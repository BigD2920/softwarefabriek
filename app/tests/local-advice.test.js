import test from "node:test";
import assert from "node:assert/strict";
import { LOCAL_MODELS, adviseModels, classifyModel, suggestDuo, normaliseerPcGegevens, duoAdvies } from "../src/local-advice.js";

const statussen = (pc) => adviseModels(pc).map((model) => model.status);

test("weinig geheugen: niets past", () => {
  assert.deepEqual(statussen({ ramGB: 8, vramGB: 2, freeDiskGB: 100 }), ["past niet", "past niet", "past niet"]);
});

test("gemiddeld geheugen: per model een andere indeling", () => {
  assert.deepEqual(statussen({ ramGB: 12, vramGB: 6, freeDiskGB: 100 }), ["past goed", "kan traag zijn", "past niet"]);
});

test("veel geheugen: alles past goed", () => {
  assert.deepEqual(statussen({ ramGB: 64, vramGB: 24, freeDiskGB: 500 }), ["past goed", "past goed", "past goed"]);
});

test("onbekend geheugen geeft onbekend, geen gok", () => {
  assert.deepEqual(statussen({}), ["onbekend", "onbekend", "onbekend"]);
  for (const waarde of [null, NaN, -1, "16"]) {
    assert.equal(classifyModel(LOCAL_MODELS[0], { ramGB: waarde, vramGB: waarde }), "onbekend");
  }
});

test("onbekend videogeheugen met genoeg werkgeheugen kan traag zijn", () => {
  assert.equal(classifyModel(LOCAL_MODELS[0], { ramGB: 32 }), "kan traag zijn");
  assert.equal(classifyModel(LOCAL_MODELS[0], { ramGB: 6 }), "onbekend");
});

test("te weinig schijfruimte past niet, ook met veel geheugen", () => {
  assert.deepEqual(statussen({ ramGB: 64, vramGB: 24, freeDiskGB: 3 }), ["past niet", "past niet", "past niet"]);
});

test("elk model heeft een bron en een datum van controle", () => {
  assert.ok(Object.isFrozen(LOCAL_MODELS));
  for (const model of LOCAL_MODELS) {
    assert.match(model.bron, /^https:\/\/ollama\.com\/library\//);
    assert.match(model.gecontroleerd, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("duo komt van verschillende makers, anders null", () => {
  assert.deepEqual(suggestDuo({ ramGB: 32, vramGB: 12, freeDiskGB: 100 }), { werker: "qwen3.5:9b", controleur: "gemma4:12b" });
  assert.equal(suggestDuo({ ramGB: 32, vramGB: 9, freeDiskGB: 100 }), null);
  assert.equal(suggestDuo({}), null);
});

test("hoogstens 8 modellen en elk model heeft een licentie, bron en datum", () => {
  assert.ok(LOCAL_MODELS.length > 0 && LOCAL_MODELS.length <= 8);
  for (const model of LOCAL_MODELS) {
    assert.equal(typeof model.licentie, "string");
    assert.ok(model.licentie.trim().length > 0, `${model.tag} heeft geen licentie`);
    assert.match(model.gecontroleerd, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(model.bron, /^https:\/\/ollama\.com\/library\//);
  }
  assert.equal(LOCAL_MODELS[0].licentie, "Apache-2.0");
});

test("pc-gegevens normaliseren: snake_case en camelCase, ongeldig wordt onbekend", () => {
  assert.deepEqual(normaliseerPcGegevens({ ram_gb: 16, vram_gb: 8, vrije_schijf_gb: 100 }), { ramGB: 16, vramGB: 8, freeDiskGB: 100 });
  assert.deepEqual(normaliseerPcGegevens({ ramGB: 12, vramGB: null, freeDiskGB: 50 }), { ramGB: 12, vramGB: undefined, freeDiskGB: 50 });
  for (const kapot of [null, undefined, "16", 42, [], { ramGB: "16", vramGB: -1, freeDiskGB: NaN }]) {
    assert.deepEqual(normaliseerPcGegevens(kapot), { ramGB: undefined, vramGB: undefined, freeDiskGB: undefined });
  }
});

test("ontbrekende pc-gegevens geven onbekend, nooit een gok", () => {
  assert.deepEqual(statussen(normaliseerPcGegevens({})), ["onbekend", "onbekend", "onbekend"]);
  assert.deepEqual(statussen(normaliseerPcGegevens({ ram_gb: 12, vram_gb: 6, vrije_schijf_gb: 100 })), ["past goed", "kan traag zijn", "past niet"]);
});

test("duo-adviesregel voor het Duo-scherm", () => {
  assert.match(duoAdvies({ ramGB: 32, vramGB: 12, freeDiskGB: 100 }), /Werker qwen3\.5:9b, Controleur gemma4:12b/);
  assert.match(duoAdvies({ ramGB: 8, vramGB: 2, freeDiskGB: 100 }), /Geen duo van twee verschillende makers/);
  assert.match(duoAdvies({}), /Pc-gegevens onbekend/);
  assert.match(duoAdvies(null), /Pc-gegevens onbekend/);
});
