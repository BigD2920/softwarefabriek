import test from "node:test";
import assert from "node:assert/strict";
import { stepClass, progressPanel } from "../src/ui/progress.js";

test("stepClass vertaalt Nederlandse en Engelse staten", () => {
  assert.equal(stepClass("wacht"), "st-wait");
  assert.equal(stepClass("todo"), "st-wait");
  assert.equal(stepClass("bezig"), "st-busy");
  assert.equal(stepClass("busy"), "st-busy");
  assert.equal(stepClass("kritiek"), "st-critic");
  assert.equal(stepClass("voorzitter"), "st-chair");
  assert.equal(stepClass("klaar"), "st-done");
  assert.equal(stepClass("done"), "st-done");
  assert.equal(stepClass("fout"), "st-error");
  assert.equal(stepClass("onbekend"), "st-wait", "onbekende staat valt terug op wachten");
  assert.equal(stepClass(undefined), "st-wait", "ontbrekende staat valt terug op wachten");
});

test("progressPanel toont stappen, gebruikte items, titels en footer", () => {
  const html = progressPanel({
    title: "Voortgang ronde",
    usedTitle: "Gebruikt",
    steps: [{ label: "Stap 1", state: "bezig" }, { label: "Stap 2", state: "klaar" }],
    used: ["claude", "bestand.txt"],
    footer: "Klaar over 2 min",
  });
  assert.match(html, /<aside class="progress-panel">/);
  assert.match(html, /<h3>Voortgang ronde<\/h3>/);
  assert.match(html, /<li class="st-busy">Stap 1<\/li>/);
  assert.match(html, /<li class="st-done">Stap 2<\/li>/);
  assert.match(html, /<h3>Gebruikt<\/h3>/);
  assert.match(html, /<li>claude<\/li><li>bestand.txt<\/li>/);
  assert.match(html, /<p>Klaar over 2 min<\/p>/);
});

test("progressPanel escapet labels, gebruikte items, titel en footer", () => {
  const html = progressPanel({
    title: "<i>Titel</i>",
    usedTitle: "<u>Gebruikt</u>",
    steps: [{ label: "<img onerror=x>", state: "fout" }],
    used: ["<script>alert(1)</script>"],
    footer: "<b>klaar</b>",
  });
  assert.doesNotMatch(html, /<img|<script|<b>|<i>|<u>/);
  assert.match(html, /<li class="st-error">&lt;img onerror=x&gt;<\/li>/);
  assert.match(html, /<li>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/li>/);
  assert.match(html, /<p>&lt;b&gt;klaar&lt;\/b&gt;<\/p>/);
  assert.match(html, /<h3>&lt;i&gt;Titel&lt;\/i&gt;<\/h3>/);
  assert.match(html, /<h3>&lt;u&gt;Gebruikt&lt;\/u&gt;<\/h3>/);
});

test("progressPanel gebruikt standaardtitels en laat de footer weg als die leeg is", () => {
  const html = progressPanel();
  assert.match(html, /<h3>Voortgang<\/h3>/);
  assert.match(html, /<h3>Gebruikt in deze sessie<\/h3>/);
  assert.match(html, /<ol><\/ol><h3>Gebruikt in deze sessie<\/h3><ul><\/ul>/);
  assert.doesNotMatch(html, /<p>/);
  assert.equal(progressPanel({ footer: "" }), progressPanel({}));
});
