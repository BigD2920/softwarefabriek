import test from "node:test";
import assert from "node:assert/strict";
import {
  EUROPEAN_LOCAL_CATALOG,
  europeanCatalogPanel,
  observatoryView,
  pullButtonLabel,
  pullProgressHtml,
  startObservatoryPull,
} from "../src/observatory.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const leegRuntime = (extra = {}) => ({ providers: [], cli: [], models: {}, results: {}, busy: {}, ...extra });
const basis = { model: "qwen3:8b", completed: 0, total: 0, percent: null, error: "", status: "", canRetry: false };

test("pullButtonLabel en pullProgressHtml: bezig, geannuleerd, mislukt en klaar", () => {
  assert.equal(pullButtonLabel(null, "Download"), "Download");
  assert.match(pullButtonLabel({ ...basis, phase: "downloading", percent: 42 }, "Download"), /Downloaden… 42%/);
  assert.match(pullButtonLabel({ ...basis, phase: "downloading", percent: null }, "Download"), /Downloaden…/);
  assert.match(pullButtonLabel({ ...basis, phase: "verifying" }, "Download"), /Controleren/);
  assert.match(pullButtonLabel({ ...basis, phase: "error" }, "Download"), /Opnieuw proberen/);
  assert.match(pullButtonLabel({ ...basis, phase: "cancelled" }, "Download"), /Opnieuw proberen/);
  assert.equal(pullButtonLabel({ ...basis, phase: "installed" }, "Download"), "Download");

  const bezig = { ...basis, phase: "downloading", percent: 42, completed: 1.2 * 1024 ** 3, total: 2.9 * 1024 ** 3, status: "pulling" };
  const htmlEu = pullProgressHtml(bezig, "eu", "apertus-8b", esc);
  assert.match(htmlEu, /<progress[^>]*value="42"/);
  assert.match(htmlEu, /42%/);
  assert.match(htmlEu, /1,2 GB \/ 2,9 GB/);
  assert.match(htmlEu, /data-eu-cancel="apertus-8b"/);
  assert.match(htmlEu, /Annuleren/);
  assert.doesNotMatch(htmlEu, /Opnieuw proberen/);
  const htmlObs = pullProgressHtml(bezig, "obs", "gemma", esc);
  assert.match(htmlObs, /data-obs-cancel="gemma"/);

  assert.equal(pullProgressHtml(null, "eu", "x", esc), "");
  assert.match(pullProgressHtml({ ...basis, phase: "verifying" }, "eu", "x", esc), /Controleren of het model echt lokaal aanwezig is/);
  assert.match(pullProgressHtml({ ...basis, phase: "cancelled" }, "eu", "x", esc), /Geannuleerd/);
  const fout = pullProgressHtml({ ...basis, phase: "error", error: "verbinding verbroken" }, "eu", "x", esc);
  assert.match(fout, /Mislukt: verbinding verbroken/);
  assert.doesNotMatch(fout, /Annuleren/);
  assert.equal(pullProgressHtml({ ...basis, phase: "installed" }, "eu", "x", esc), "");

  const kwaad = pullProgressHtml({ ...basis, phase: "error", error: "<img src=x onerror=alert(1)>" }, "eu", "x", esc);
  assert.doesNotMatch(kwaad, /<img/);
  assert.match(kwaad, /&lt;img/);
});

test("startObservatoryPull: voortgang tonen tijdens de download en pas klaar na bevestiging in ollama_list_models", async () => {
  const runtime = leegRuntime();
  const events = [];
  let emit = null;
  let unlisten = false;
  let onInstalled = 0;
  let bezetTijdens = false;
  const invoke = async (cmd, args) => {
    if (cmd === "ollama_pull") {
      assert.equal(args.model, "qwen3:8b");
      bezetTijdens = runtime.busy["pull-qwen"] === true;
      emit({ payload: { model: "qwen3:8b", status: "pulling", completed: 1024 ** 3, total: 4 * 1024 ** 3, percent: 25 } });
      return "qwen3:8b";
    }
    if (cmd === "ollama_list_models") return [{ name: "qwen3:8b" }];
    throw new Error("onverwacht: " + cmd);
  };
  const result = await startObservatoryPull({
    key: "pull-qwen",
    model: "qwen3:8b",
    runtime,
    invoke,
    listen: async (naam, handler) => {
      assert.equal(naam, "ollama-pull-progress");
      emit = handler;
      return () => { unlisten = true; };
    },
    onChange: s => { events.push(s); },
    onInstalled: async () => { onInstalled += 1; },
    throttleMs: 0,
  });

  assert.equal(bezetTijdens, true, "tijdens de download is de knop bezet");
  assert.equal(unlisten, true, "de event-listener wordt opgeruimd");
  assert.equal(result.phase, "installed");
  assert.equal(runtime.busy["pull-qwen"], false);
  assert.equal(runtime.pullStates["pull-qwen"].phase, "installed");
  assert.equal(onInstalled, 1);
  assert.ok(events.some(s => s.phase === "downloading" && s.percent === 25 && s.completed === 1024 ** 3 && s.total === 4 * 1024 ** 3), "percentage en groottes komen door");
  assert.equal(events[events.length - 1].phase, "installed");
  // Een tweede klik terwijl dezelfde download loopt, start niets nieuws.
  const bezigRuntime = leegRuntime({
    busy: { "pull-qwen": true },
    pullStates: { "pull-qwen": { ...basis, phase: "downloading" } },
  });
  let opnieuwGestart = false;
  const tweede = await startObservatoryPull({
    key: "pull-qwen",
    model: "qwen3:8b",
    runtime: bezigRuntime,
    invoke: async () => { opnieuwGestart = true; return "qwen3:8b"; },
  });
  assert.equal(opnieuwGestart, false, "een tweede klik tijdens de download start niets nieuws");
  assert.equal(tweede.phase, "downloading");
});

test("startObservatoryPull: mislukt en opnieuw proberen na een fout", async () => {
  const runtime = leegRuntime();
  let poging = 0;
  const invoke = async cmd => {
    if (cmd === "ollama_pull") {
      poging += 1;
      if (poging === 1) throw new Error("verbinding verbroken");
      return "mistral:7b";
    }
    if (cmd === "ollama_list_models") return [{ name: "mistral:7b" }];
    throw new Error("onverwacht: " + cmd);
  };
  const eerste = await startObservatoryPull({ key: "eu-pull-mistral-7b", model: "mistral:7b", runtime, invoke });
  assert.equal(eerste.phase, "error");
  assert.equal(eerste.canRetry, true);
  assert.match(eerste.error, /verbinding verbroken/);
  assert.equal(runtime.busy["eu-pull-mistral-7b"], false);
  assert.match(pullButtonLabel(runtime.pullStates["eu-pull-mistral-7b"], "Download"), /Opnieuw proberen/);

  const tweede = await startObservatoryPull({ key: "eu-pull-mistral-7b", model: "mistral:7b", runtime, invoke });
  assert.equal(tweede.phase, "installed");
  assert.equal(poging, 2);
});

test("startObservatoryPull: geannuleerd is geen fout en laat opnieuw proberen toe", async () => {
  const runtime = leegRuntime();
  const invoke = async cmd => {
    if (cmd === "ollama_pull") throw new Error("Download geannuleerd.");
    throw new Error("onverwacht: " + cmd);
  };
  const result = await startObservatoryPull({ key: "pull-gemma", model: "gemma3:4b", runtime, invoke });
  assert.equal(result.phase, "cancelled");
  assert.equal(result.canRetry, true);
  assert.match(pullButtonLabel(result, "Download"), /Opnieuw proberen/);
  assert.match(pullProgressHtml(result, "obs", "gemma", esc), /Geannuleerd/);
  assert.equal(runtime.busy["pull-gemma"], false);
  assert.equal(runtime.pullStates["pull-gemma"].phase, "cancelled");
});

test("startObservatoryPull: nooit 'geinstalleerd' zonder vermelding in ollama_list_models", async () => {
  const runtime = leegRuntime();
  let installed = 0;
  const result = await startObservatoryPull({
    key: "eu-pull-apertus-8b",
    model: "hf.co/unsloth/Apertus-8B-Instruct-2509-GGUF:UD-Q4_K_XL",
    runtime,
    invoke: async cmd => (cmd === "ollama_pull" ? "ok" : []),
    onInstalled: async () => { installed += 1; },
  });
  assert.equal(result.phase, "error");
  assert.match(result.error, /nog niet in Ollama/);
  assert.equal(installed, 0);
  assert.equal(runtime.busy["eu-pull-apertus-8b"], false);
});

test("europeanCatalogPanel toont percentage, groottes, Annuleren en Opnieuw proberen", () => {
  const apertus = EUROPEAN_LOCAL_CATALOG.find(e => e.id === "apertus-8b");
  const runtime = leegRuntime({
    pullStates: {
      "eu-pull-apertus-8b": { ...basis, model: apertus.pullTag, phase: "downloading", status: "pulling", completed: 1024 ** 3, total: 2 * 1024 ** 3, percent: 50 },
    },
    busy: { "eu-pull-apertus-8b": true },
  });
  const bezigHtml = europeanCatalogPanel({}, runtime, esc);
  assert.match(bezigHtml, /data-eu-pull="apertus-8b" disabled/);
  assert.match(bezigHtml, /data-eu-cancel="apertus-8b"/);
  assert.match(bezigHtml, /50%/);
  assert.match(bezigHtml, /1,0 GB \/ 2,0 GB/);
  assert.match(bezigHtml, /Annuleren/);

  runtime.pullStates["eu-pull-apertus-8b"] = { ...basis, model: apertus.pullTag, phase: "error", error: "verbinding verbroken", canRetry: true };
  runtime.busy["eu-pull-apertus-8b"] = false;
  const foutHtml = europeanCatalogPanel({}, runtime, esc);
  assert.match(foutHtml, /data-eu-pull="apertus-8b"[^>]*>[^<]*Opnieuw proberen/);
  assert.match(foutHtml, /Mislukt: verbinding verbroken/);
  assert.doesNotMatch(foutHtml, /data-eu-cancel="apertus-8b"/);
});

test("observatoryView toont downloadvoortgang, Annuleren en Opnieuw proberen bij een lokale download", () => {
  const runtime = leegRuntime({
    pullStates: {
      "pull-qwen": { ...basis, model: "qwen3:8b", phase: "downloading", status: "pulling", completed: 1024 ** 3, total: 2 * 1024 ** 3, percent: 50 },
    },
    busy: { "pull-qwen": true },
  });
  const bezigHtml = observatoryView({ preferences: { councilMembers: [] } }, runtime, esc);
  assert.match(bezigHtml, /data-obs-pull="qwen" disabled/);
  assert.match(bezigHtml, /data-obs-cancel="qwen"/);
  assert.match(bezigHtml, /1,0 GB \/ 2,0 GB/);

  runtime.pullStates["pull-qwen"] = { ...basis, model: "qwen3:8b", phase: "error", error: "verbinding verbroken", canRetry: true };
  runtime.busy["pull-qwen"] = false;
  const foutHtml = observatoryView({ preferences: { councilMembers: [] } }, runtime, esc);
  assert.match(foutHtml, /data-obs-pull="qwen"[^>]*>[^<]*Opnieuw proberen/);
  assert.match(foutHtml, /Mislukt: verbinding verbroken/);
});
