import test from "node:test";
import assert from "node:assert/strict";
import {
  sneltoegangWidget,
  recenteTakenWidget,
  deadlinesWidget,
  enabledWidgets,
} from "../src/widgets.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("sneltoegangWidget rendert actie-knoppen met icon en label", () => {
  const html = sneltoegangWidget({
    actions: [
      { id: "chat", label: "Chat", icon: "💬", title: "Open de chat" },
      { id: "raads", label: "Raadsleden", icon: "👥" },
    ],
  }, esc);
  assert.ok(html.includes("💬"), "toont icon");
  assert.ok(html.includes("Chat"), "toont label");
  assert.ok(html.includes("Raadsleden"), "toont tweede label");
  assert.ok(html.includes('title="Open de chat"'), "toont title-attribuut");
  assert.ok(html.includes('data-widget-action="chat"'), "zet actie-id");
});

test("sneltoegangWidget beperkt tot 6 acties", () => {
  const actions = Array.from({ length: 8 }, (_, i) => ({ id: `a${i}`, label: `Actie ${i}` }));
  const html = sneltoegangWidget({ actions }, esc);
  const count = (html.match(/data-widget-action="/g) || []).length;
  assert.equal(count, 6, "maximaal 6 knoppen");
});

test("recenteTakenWidget toont taken met status", () => {
  const html = recenteTakenWidget({
    tasks: [
      { id: "1", text: "Bouw de chat", state: "bezig", at: "14:30" },
      { id: "2", text: "Review PR", state: "klaar", at: "14:15" },
    ],
  }, esc);
  assert.ok(html.includes("Bouw de chat"), "toont taak");
  assert.ok(html.includes("bezig"), "toont status");
  assert.ok(html.includes("klaar"), "toont tweede status");
});

test("recenteTakenWidget toont 'geen taken' bij lege lijst", () => {
  const html = recenteTakenWidget({ tasks: [] }, esc);
  assert.ok(html.includes("Geen recente taken."), "toont lege staat");
});

test("recenteTakenWidget beperkt tot limit", () => {
  const tasks = Array.from({ length: 10 }, (_, i) => ({ id: `t${i}`, text: `Taak ${i}`, state: "nieuw" }));
  const html = recenteTakenWidget({ tasks, limit: 3 }, esc);
  const uniqueLabels = new Set(html.match(/Taak \d/g) || []);
  assert.equal(uniqueLabels.size, 3, "maximaal 3 unieke taken");
});

test("deadlinesWidget toont taken met deadline", () => {
  const html = deadlinesWidget({
    tasks: [
      { id: "1", text: "Indien verslag", deadline: "2026-12-25" },
      { id: "2", text: "Stuur factuur", dueDate: "2026-12-30" },
    ],
  }, esc);
  assert.ok(html.includes("Indien verslag"), "toont taak");
  assert.ok(html.includes("2026-12-25"), "toont deadline");
  assert.ok(html.includes("2026-12-30"), "toont tweede deadline");
});

test("deadlinesWidget toont 'geen deadlines' bij lege lijst", () => {
  const html = deadlinesWidget({ tasks: [] }, esc);
  assert.ok(html.includes("Geen aanstaande deadlines."), "toont lege staat");
});

test("enabledWidgets retourneert standaard alle drie", () => {
  const result = enabledWidgets({});
  assert.deepEqual(result, ["sneltoegang", "recente", "deadlines"]);
});

test("enabledWidgets filtert op ingeschakelde widgets", () => {
  const result = enabledWidgets({ enabledWidgets: ["sneltoegang", "deadlines"] });
  assert.deepEqual(result, ["sneltoegang", "deadlines"]);
});

test("enabledWidgets negeert onbekende widget-ids", () => {
  const result = enabledWidgets({ enabledWidgets: ["sneltoegang", "niet-bestaand"] });
  assert.deepEqual(result, ["sneltoegang"]);
});

test("widgets escapen onveilige teksten", () => {
  const html = sneltoegangWidget({
    actions: [{ id: "x", label: "<script>alert(1)</script>" }],
  }, esc);
  assert.ok(!html.includes("<script>"), "escaped HTML");
  assert.ok(html.includes("&lt;script&gt;"), "geëscapte script-tag");
});
