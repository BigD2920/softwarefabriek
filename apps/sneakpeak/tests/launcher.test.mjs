import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const HTML = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const APP_JSON = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));

test("SneakPeak meldt op gsm en pc eerlijk dat de lokale server nodig is en ondersteunt studio.terug (#475)", () => {
  assert.match(HTML, /Op de gsm werkt SneakPeak alleen samen met je laptop/);
  assert.match(HTML, /SneakPeak draait lokaal op je pc \(zonder Claude\)/);
  assert.match(HTML, /window\.studio && typeof window\.studio\.terug === 'function'/);
  assert.equal(HTML.includes("Open dit artifact in de Claude-desktopapp"), false);
});

test("apps/sneakpeak/app.json verwijst naar bestaand startbestand en pictogram", () => {
  assert.equal(APP_JSON.id, "sneakpeak");
  assert.equal(fs.existsSync(path.join(ROOT, APP_JSON.start)), true);
  assert.equal(fs.existsSync(path.join(ROOT, APP_JSON.pictogram)), true);
  assert.deepEqual(APP_JSON.toestellen, ["gsm", "desktop"]);
  assert.equal(APP_JSON.klaar, false);
});
