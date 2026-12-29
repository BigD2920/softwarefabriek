import test from "node:test";
import assert from "node:assert/strict";
import { beslis, isVers, grenzen } from "./huis-pc/koeling.mjs";

test("de rem stopt op kaart of heetste punt en gaat pas verder na afkoelen", () => {
  const g = grenzen();
  assert.equal(beslis(g, { kaart: 60, heetst: 80 }, false), false);
  assert.equal(beslis(g, { kaart: 78, heetst: 80 }, false), true);
  assert.equal(beslis(g, { kaart: 60, heetst: 95 }, false), true);
  assert.equal(beslis(g, { kaart: 65, heetst: 66 }, true), true);
  assert.equal(beslis(g, { kaart: 58, heetst: 68 }, true), false);
});

test("een oude of mislukte meting telt niet", () => {
  const m = { ok: true, kaart: 50, heetst: 55, tijd: 1000 };
  assert.equal(isVers(m, 2000), true);
  assert.equal(isVers(m, 40_000), false);
  assert.equal(isVers({ ...m, ok: false }, 2000), false);
  assert.equal(isVers({}, 2000), false);
});
