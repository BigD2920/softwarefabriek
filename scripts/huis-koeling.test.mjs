import test from "node:test";
import assert from "node:assert/strict";
import { beslis, isVers, grenzen, noodreden } from "./huis-pc/koeling.mjs";
const g = grenzen(), x = (kaart, heetst = kaart + 5, ventilator = 700) => ({ kaart, heetst, ventilator });

test("de rem stopt op kaart of heetste punt en gaat pas verder na afkoelen", () => {
  assert.equal(beslis(g, x(60, 70), false), false);
  assert.equal(beslis(g, x(66, 70), false), true);
  assert.equal(beslis(g, x(55, 82), false), true);
  assert.equal(beslis(g, x(55, 58), true), true);
  assert.equal(beslis(g, x(50, 60), true), false);
});

test("noodstop bij te heet, te snelle stijging of een stille ventilator", () => {
  assert.equal(noodreden(g, []), "");
  assert.equal(noodreden(g, [x(50), x(55), x(62)]), "");
  assert.match(noodreden(g, [x(72)]), /te heet/);
  assert.match(noodreden(g, [x(60, 90)]), /te heet/);
  assert.match(noodreden(g, [x(45), x(60)]), /te snel/);
  assert.match(noodreden(g, [x(60, 65, 0), x(61, 66, 0), x(61, 66, 0)]), /ventilator/);
  assert.equal(noodreden(g, [x(48, 52, 0), x(48, 52, 0), x(48, 52, 0)]), "");
});

test("een oude of mislukte meting telt niet", () => {
  const m = { ok: true, kaart: 50, heetst: 55, tijd: 1000 };
  assert.equal(isVers(m, 2000), true);
  assert.equal(isVers(m, 40_000), false);
  assert.equal(isVers({ ...m, ok: false }, 2000), false);
  assert.equal(isVers({}, 2000), false);
});
