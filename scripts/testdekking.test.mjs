import test from "node:test";
import assert from "node:assert/strict";
import { genoemdeTests, ontbrekendeTests, testBestanden, workflowBronnen } from "./testdekking.mjs";

test("alleen een echte node --test-regel telt, niet een losse vermelding", () => {
  const bron = [
    "      - 'scripts/commentaar.test.mjs'",
    "      - \"scripts/filter.test.mjs\"",
    "        # node --test scripts/commentaar.test.mjs",
    "        run: node --test scripts/echt.test.mjs scripts/weg.test.mjs",
  ];
  assert.deepEqual(genoemdeTests(bron).sort(), ["scripts/echt.test.mjs", "scripts/weg.test.mjs"]);
  assert.deepEqual(
    ontbrekendeTests(["scripts/echt.test.mjs", "scripts/commentaar.test.mjs", "scripts/filter.test.mjs"], bron),
    ["scripts/commentaar.test.mjs", "scripts/filter.test.mjs"],
    "vermeldingen buiten een testregel tellen niet",
  );
});

test("een pad van een andere map dekt een scripttest niet", () => {
  assert.deepEqual(
    ontbrekendeTests(["scripts/check.test.mjs"], ["        run: node --test apps/demo/scripts/check.test.mjs"]),
    ["scripts/check.test.mjs"],
    "substring in een langer pad telt niet",
  );
});

test("een glob in de testregel dekt de bestanden die eronder vallen", () => {
  assert.deepEqual(
    ontbrekendeTests(["launcher/tests/a.test.mjs"], ["        run: node --test launcher/tests/*.test.mjs"]),
    [],
  );
  assert.deepEqual(
    ontbrekendeTests(["scripts/b.test.mjs"], ["        run: node --test launcher/tests/*.test.mjs"]),
    ["scripts/b.test.mjs"],
  );
});

test("een expliciete uitzondering telt", () => {
  assert.deepEqual(ontbrekendeTests(["scripts/b.test.mjs"], ["node --test scripts/a.test.mjs"], ["scripts/b.test.mjs"]), []);
});

test("de huidige repo heeft geen testbestand in scripts/ zonder workflow", () => {
  assert.deepEqual(ontbrekendeTests(testBestanden(), workflowBronnen()), []);
});
