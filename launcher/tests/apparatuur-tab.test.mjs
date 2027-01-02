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
  assert.match(shell, /Geen gekoppelde bron; overige status onbekend\. Alleen op verzoek wordt lokaal RAM gemeten\./);
  // Keep the native tab read-only: only this explicit button callback may
  // request the one-shot RAM value; all other device sources stay unknown.
  const start = shell.indexOf('if(id==="apparatuur"){');
  const end = shell.indexOf('if(id==="stijl"){', start);
  assert.ok(start >= 0 && end > start);
  const tab = shell.slice(start, end);
  assert.ok(tab.length > 0);
  assert.match(tab, /const beeld=maakApparatuurBeeld\(null\)/);
  assert.match(tab, /const ramButton=btn\("Meet lokaal RAM eenmalig",async\(\)=>\{[\s\S]*?await bridge\?\.readLocalRamUsage\?\.\(\)[\s\S]*?\}\);/);
  assert.equal((tab.match(/bridge\?\.readLocalRamUsage\?\.\(\)/g) || []).length, 1);
  assert.doesNotMatch(tab, /set(?:Timeout|Interval)\s*\(|get(?:User|Display)Media\s*\(|\b(?:invoke|fetch|open|start)\s*\(/);
  // Actual IPC/DOM behavior (including no automatic read, stale callbacks and
  // absence of native bridge) is covered in launcher/native/tests/native.test.mjs.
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
