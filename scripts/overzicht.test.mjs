import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("startpagina klopt met apps/overzicht.json en alle links bestaan", () => {
  const res = spawnSync(process.execPath, [fileURLToPath(new URL("./overzicht.mjs", import.meta.url)), "--check"], { encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr);
});
