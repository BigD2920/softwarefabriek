import test from "node:test";
import assert from "node:assert/strict";
import {
  sneltoegangWidget,
  recenteTakenWidget,
  deadlinesWidget,
  enabledWidgets,
  widgetPreferences,
  renderWidgets,
  activeWidgetIds,
  DEFAULT_WIDGET_PREFERENCES,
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

test("DEFAULT_WIDGET_PREFERENCES heeft de drie standaard widgets", () => {
  assert.deepEqual(DEFAULT_WIDGET_PREFERENCES, ["sneltoegang", "recente", "deadlines"]);
});

test("widgetPreferences retourneert standaard als null/undefined", () => {
  assert.deepEqual(widgetPreferences(null), DEFAULT_WIDGET_PREFERENCES);
  assert.deepEqual(widgetPreferences(undefined), DEFAULT_WIDGET_PREFERENCES);
});

test("widgetPreferences filtert onbekende ids en dubbele waarden", () => {
  assert.deepEqual(widgetPreferences(["sneltoegang", "niet-bestaand", "sneltoegang", "recente"]), ["sneltoegang", "recente"]);
});

test("widgetPreferences behoudt de gegeven volgorde", () => {
  assert.deepEqual(widgetPreferences(["deadlines", "sneltoegang", "recente"]), ["deadlines", "sneltoegang", "recente"]);
});

test("widgetPreferences leke lijst -> standaard", () => {
  assert.deepEqual(widgetPreferences([]), DEFAULT_WIDGET_PREFERENCES);
  assert.deepEqual(widgetPreferences(["niet-bestaand"]), DEFAULT_WIDGET_PREFERENCES);
});

test("renderWidgets rendert alle standaard widgets", () => {
  const html = renderWidgets(["sneltoegang", "recente", "deadlines"], { tasks: [] }, esc);
  assert.ok(html.includes("Sneltoegang"), "toont sneltoegang widget");
  assert.ok(html.includes("Recente taken"), "toont recente taken widget");
  assert.ok(html.includes("Aanstaande deadlines"), "toont deadlines widget");
});

test("renderWidgets rendert alleen de geselecteerde widgets in volgorde", () => {
  const html = renderWidgets(["deadlines", "sneltoegang"], { tasks: [] }, esc);
  const idxDeadlines = html.indexOf("Aanstaande deadlines");
  const idxSneltoegang = html.indexOf("Sneltoegang");
  assert.ok(idxDeadlines < idxSneltoegang, "deadlines voor sneltoegang");
  assert.ok(!html.includes("Recente taken"), "recente taken niet getoond");
});

test("renderWidgets negeert onbekende widget-ids", () => {
  const html = renderWidgets(["sneltoegang", "bestaat-niet"], { tasks: [] }, esc);
  assert.ok(html.includes("Sneltoegang"));
  assert.ok(!html.includes("bestaat-niet"));
});

test("activeWidgetIds retourneert standaard als er geen voorkeuren zijn", () => {
  assert.deepEqual(activeWidgetIds({}), DEFAULT_WIDGET_PREFERENCES);
});

test("activeWidgetIds gebruikt data.preferences.widgetPreferences", () => {
  assert.deepEqual(activeWidgetIds({ preferences: { widgetPreferences: ["deadlines", "recente"] } }), ["deadlines", "recente"]);
});
