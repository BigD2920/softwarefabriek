import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NIET_IN_CI, genoemdeTests, ontbrekendeTests, pakketPatronen, testBestanden, workflowBronnen } from "./testdekking.mjs";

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

test("niet elk testbestand in apps/ en launcher/ hoeft in een workflow: een package.json-testscript telt ook", () => {
  const basis = mkdtempSync(join(tmpdir(), "testdekking-"));
  try {
    mkdirSync(join(basis, "apps", "demo"), { recursive: true });
    writeFileSync(join(basis, "apps", "demo", "package.json"), JSON.stringify({ scripts: { test: "node --test test/*.test.js" } }));
    const patronen = pakketPatronen(basis);
    assert.deepEqual(patronen, ["apps/demo/test/*.test.js"]);
    writeFileSync(join(basis, "apps", "demo", "package.json"), JSON.stringify({ scripts: { test: 'node --test "test/*.test.js"' } }));
    assert.deepEqual(pakketPatronen(basis), ["apps/demo/test/*.test.js"], "aanhalingstekens rond een glob in package.json");
    assert.deepEqual(
      ontbrekendeTests(["apps/demo/test/a.test.js", "apps/ander/test/b.test.js"], [], NIET_IN_CI, patronen),
      ["apps/ander/test/b.test.js"],
    );
  } finally { rmSync(basis, { recursive: true, force: true }); }
});

test("de huidige repo heeft geen ongedekt testbestand in scripts/, launcher/ of apps/", () => {
  assert.deepEqual(ontbrekendeTests(testBestanden(), workflowBronnen(), NIET_IN_CI, pakketPatronen()), []);
});
