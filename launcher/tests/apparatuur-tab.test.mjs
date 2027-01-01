import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { maakApparatuurBeeld } from "../apparatuur/weergave.mjs";

const lees = (pad) => readFile(fileURLToPath(new URL(pad, import.meta.url)), "utf8");

test("Apparatuur-tab: de native schil heeft een eigen tab die alleen leest", async () => {
  const shell = await lees("../native/web/native-shell.mjs");
  assert.match(shell, /\["apparatuur","Apparatuur"/);
  assert.match(shell, /import \{ maakApparatuurBeeld \} from "\.\/apparatuur\/weergave\.mjs"/);
  assert.match(shell, /if\(id==="apparatuur"\)/);
  assert.match(shell, /Geen gekoppelde bron; status onbekend\. Niets wordt gemeten of gestart\./);
  assert.doesNotMatch(shell, /apparatuur[\s\S]{0,200}(open|start|meet)\s*\(/i, "de tab start of opent niets");
});

test("Apparatuur-tab: zonder bron toont de tab zes onbekende rijen en zes meters", async () => {
  const beeld = maakApparatuurBeeld(null);
  assert.equal(beeld.rijen.length, 6);
  assert.equal(beeld.meters.length, 6);
  assert.equal(beeld.bediening, false);
  assert.ok(beeld.rijen.every((r) => r.stand === "onbekend"));
});

test("Apparatuur-tab: de weergavemodule gaat mee in het native pakket", async () => {
  const pack = await lees("../native/scripts/pack.mjs");
  assert.match(pack, /bestanden\.set\("launcher\/apparatuur\/weergave\.mjs", await lees\(root, "launcher\/apparatuur\/weergave\.mjs"\)\)/);
});
