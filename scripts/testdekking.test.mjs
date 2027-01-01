import test from "node:test";
import assert from "node:assert/strict";
import { ontbrekendeTests, testBestanden, workflowBronnen } from "./testdekking.mjs";

test("een testbestand dat geen enkele workflow noemt, is een gat", () => {
  assert.deepEqual(
    ontbrekendeTests(["scripts/a.test.mjs", "scripts/b.test.mjs"], ["node --test scripts/a.test.mjs"]),
    ["scripts/b.test.mjs"],
  );
  assert.deepEqual(
    ontbrekendeTests(["scripts/b.test.mjs"], ["node --test scripts/a.test.mjs"], ["scripts/b.test.mjs"]),
    [],
    "een expliciete uitzondering telt",
  );
});

test("de huidige repo heeft geen testbestand in scripts/ zonder workflow", () => {
  assert.deepEqual(ontbrekendeTests(testBestanden(), workflowBronnen()), []);
});
