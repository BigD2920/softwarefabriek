import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const HTML = fs.readFileSync(path.join(ROOT, "app", "index.html"), "utf8");
const APP_JSON = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));

test("Webshop Projectplanner behoudt oude opslagsleutels en ondersteunt studio-brug (#475)", () => {
  // Oude sleutels mogen nooit verdwijnen
  assert.match(HTML, /const LS = "webshop-planner-v1"/);
  assert.match(HTML, /db\.doc\("planner\/deelopdracht1"\)/);
  // Nieuwe launcher-brug wordt gelezen, geschreven en meldt de teller
  assert.match(HTML, /window\.studio && window\.studio\.opslag/);
  assert.match(HTML, /brug\.opslag\.lees\(LS\)/);
  assert.match(HTML, /brug\.opslag\.schrijf\(LS, JSON\.stringify\(state\)\)/);
  assert.match(HTML, /brug\.teller\(open\)/);
});

test("app.json klopt en verwijst naar bestaand startbestand en pictogram", () => {
  assert.equal(APP_JSON.id, "webshop-projectplanner");
  assert.equal(fs.existsSync(path.join(ROOT, APP_JSON.start)), true);
  assert.equal(fs.existsSync(path.join(ROOT, APP_JSON.pictogram)), true);
  // klaar blijft false tot de eigenaar op een echt toestel test
  assert.equal(APP_JSON.klaar, false);
});
