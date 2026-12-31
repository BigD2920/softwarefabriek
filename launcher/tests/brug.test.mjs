import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import {
  BRUG_SOORT,
  MAX_BERICHT_BYTES,
  isGeldigeHerkomst,
  isToegestaneNetUrl,
  koppelBrug,
  maakAfgeschermdKader,
  maakGeheugenOpslag,
  valideerBericht,
} from "../brug.mjs";
import { maakStudioBrug } from "../studio-brug.js";
import { maakNepStudioBrug } from "../studio-brug-nep.js";

/** Klein nep-venster met echte addEventListener/removeEventListener/dispatch voor message-events. */
function maakNepVenster() {
  const luisteraars = new Set();
  const ontvangen = [];
  return {
    addEventListener(soort, fn) {
      if (soort === "message") luisteraars.add(fn);
    },
    removeEventListener(soort, fn) {
      if (soort === "message") luisteraars.delete(fn);
    },
    dispatchMessage(data, source) {
      for (const fn of [...luisteraars]) fn({ data, source });
    },
    postMessage(data) {
      ontvangen.push(data);
    },
    ontvangen,
    aantalLuisteraars: () => luisteraars.size,
  };
}

/** Verbindt een echte studio-brug (app-kant) met koppelBrug (launcher-kant) via echte message-events. */
function maakKanaal() {
  const launcherWin = maakNepVenster();
  const appWin = maakNepVenster();
  const parentObj = {
    postMessage(data) {
      launcherWin.dispatchMessage(data, iframe.contentWindow);
    },
  };
  const iframe = {
    src: "https://app.example/index.html",
    contentWindow: {
      postMessage(data) {
        appWin.dispatchMessage(data, parentObj);
      },
    },
  };
  return { launcherWin, appWin, iframe, parentObj };
}

test("maakAfgeschermdKader zet strikte sandbox zonder allow-same-origin of top-navigation", () => {
  const attrs = new Map();
  const nepDoc = {
    createElement(tag) {
      assert.equal(tag, "iframe");
      return {
        src: "",
        setAttribute(k, v) { attrs.set(k, v); },
        getAttribute(k) { return attrs.get(k); },
      };
    },
  };
  const iframe = maakAfgeschermdKader(nepDoc, "https://app.example/", "JobHunter");
  assert.equal(iframe.getAttribute("sandbox"), "allow-scripts");
  assert.equal(iframe.getAttribute("sandbox").includes("allow-same-origin"), false);
  assert.equal(iframe.getAttribute("sandbox").includes("allow-top-navigation"), false);
  assert.equal(iframe.getAttribute("referrerpolicy"), "no-referrer");
  assert.equal(iframe.src, "https://app.example/");
});

test("echte brug weigert berichten van een andere afzender (event.source !== iframe.contentWindow)", async () => {
  const launcherWin = maakNepVenster();
  const echteBron = { postMessage: () => {} };
  const valseBron = { postMessage: () => { throw new Error("mag nooit antwoorden"); } };
  const iframe = { contentWindow: echteBron };
  let tellerAangeroepen = 0;

  const brug = koppelBrug({
    windowObj: launcherWin,
    iframe,
    app: { id: "kwaad", netwerk: [] },
    opTeller: () => { tellerAangeroepen += 1; },
  });

  assert.equal(isGeldigeHerkomst({ source: valseBron }, iframe), false);
  assert.equal(isGeldigeHerkomst({ source: echteBron }, iframe), true);

  launcherWin.dispatchMessage(
    { soort: BRUG_SOORT, id: "spoof-1", actie: "teller", gegevens: { getal: 99 } },
    valseBron,
  );
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(tellerAangeroepen, 0);
  brug.ontkoppel();
});

test("kwaadaardige app kan geen gegevens van andere app of launcher lezen of overschrijven", async () => {
  const gedeeldeOpslag = maakGeheugenOpslag();
  gedeeldeOpslag.setItem("softwarefabriek-launcher-v1", JSON.stringify({ geheim: "launcher" }));
  gedeeldeOpslag.setItem("sf-app:jobhunter:profiel", "geheim-van-jobhunter");

  const { launcherWin, appWin, iframe, parentObj } = maakKanaal();
  const brug = koppelBrug({
    windowObj: launcherWin,
    iframe,
    app: { id: "kwaad", netwerk: [] },
    opslag: gedeeldeOpslag,
  });
  const studio = maakStudioBrug({ windowObj: appWin, parentObj, timeoutMs: 1000 });

  // Kan sleutel van jobhunter niet lezen onder eigen namespace
  assert.equal(await studio.opslag.lees("profiel"), null);
  // Kan geen pad- of voorvoegsel-injectie doen
  await assert.rejects(() => studio.opslag.lees("sf-app:jobhunter:profiel"), /Ongeldige opslagsleutel/);
  await assert.rejects(() => studio.opslag.lees("../jobhunter"), /Ongeldige opslagsleutel/);
  await assert.rejects(() => studio.opslag.lees("__proto__"), /Ongeldige opslagsleutel/);
  // Kan eigen sleutel wel schrijven zonder de launcher of jobhunter te raken
  assert.equal(await studio.opslag.schrijf("eigen", "ok"), true);
  assert.equal(await studio.opslag.lees("eigen"), "ok");
  assert.equal(gedeeldeOpslag.getItem("sf-app:jobhunter:profiel"), "geheim-van-jobhunter");
  assert.match(gedeeldeOpslag.getItem("softwarefabriek-launcher-v1"), /launcher/);

  studio.ontkoppel();
  brug.ontkoppel();
});

test("kwaadaardige app kan geen Tauri-functie of te groot bericht sturen", async () => {
  const { launcherWin, iframe } = maakKanaal();
  const antwoorden = [];
  iframe.contentWindow = { postMessage: (d) => antwoorden.push(d) };

  const brug = koppelBrug({
    windowObj: launcherWin,
    iframe,
    app: { id: "kwaad", netwerk: [] },
  });

  // Tauri- of onbekende actie wordt geweigerd
  launcherWin.dispatchMessage(
    { soort: BRUG_SOORT, id: "t1", actie: "__TAURI__.invoke", gegevens: { cmd: "run" } },
    iframe.contentWindow,
  );
  // Te groot bericht wordt geweigerd
  const groot = "x".repeat(MAX_BERICHT_BYTES + 100);
  launcherWin.dispatchMessage(
    { soort: BRUG_SOORT, id: "t2", actie: "opslag.schrijf", gegevens: { sleutel: "a", waarde: groot } },
    iframe.contentWindow,
  );

  await new Promise((r) => setTimeout(r, 10));
  assert.equal(antwoorden.length, 2);
  assert.equal(antwoorden[0].ok, false);
  assert.match(antwoorden[0].fout, /Actie niet toegestaan/);
  assert.equal(antwoorden[1].ok, false);
  assert.match(antwoorden[1].fout, /te groot/);
  assert.equal(valideerBericht(null).ok, false);
  assert.equal(valideerBericht({ soort: "anders", id: "1", actie: "thema" }).ok, false);

  brug.ontkoppel();
});

test("net laat alleen https-adressen uit app.netwerk toe en blokkeert vreemde of onveilige URL's", async () => {
  const app = { id: "jobhunter", netwerk: ["https://api.example.com/v1/"] };
  assert.equal(isToegestaneNetUrl("https://api.example.com/v1/jobs", app), true);
  assert.equal(isToegestaneNetUrl("https://api.example.com/v2/jobs", app), false);
  assert.equal(isToegestaneNetUrl("https://evil.example/v1/jobs", app), false);
  assert.equal(isToegestaneNetUrl("http://api.example.com/v1/jobs", app), false);
  assert.equal(isToegestaneNetUrl("http://localhost:3000/api", app), false);
  assert.equal(isToegestaneNetUrl("file:///etc/passwd", app), false);
  assert.equal(isToegestaneNetUrl("https://user:pass@api.example.com/v1/jobs", app), false);

  const { launcherWin, appWin, iframe, parentObj } = maakKanaal();
  let fetchCalls = 0;
  const brug = koppelBrug({
    windowObj: launcherWin,
    iframe,
    app,
    fetchFn: async (url) => {
      fetchCalls += 1;
      return { ok: true, status: 200, text: async () => `ok:${url}` };
    },
  });
  const studio = maakStudioBrug({ windowObj: appWin, parentObj, timeoutMs: 1000 });

  await assert.rejects(() => studio.net("https://evil.example/steal"), /niet toegestaan/);
  await assert.rejects(() => studio.net("http://localhost:4173/"), /niet toegestaan/);
  assert.equal(fetchCalls, 0);

  const res = await studio.net("https://api.example.com/v1/jobs");
  assert.equal(res.ok, true);
  assert.equal(res.status, 200);
  assert.equal(res.tekst, "ok:https://api.example.com/v1/jobs");
  assert.equal(fetchCalls, 1);

  studio.ontkoppel();
  brug.ontkoppel();
});

test("teller, thema en terug werken via de echte brug; sluit werkt altijd ook bij vastgelopen app", async () => {
  const { launcherWin, appWin, iframe, parentObj } = maakKanaal();
  let laatsteTeller = null;
  let terugAantal = 0;

  const brug = koppelBrug({
    windowObj: launcherWin,
    iframe,
    app: { id: "studybuddy", netwerk: [] },
    opTeller: (n) => { laatsteTeller = n; },
    opThema: () => "licht",
    opTerug: () => { terugAantal += 1; },
  });
  const studio = maakStudioBrug({ windowObj: appWin, parentObj, timeoutMs: 1000 });

  assert.equal(await studio.thema(), "licht");
  assert.equal(await studio.teller(4), 4);
  assert.equal(laatsteTeller, 4);
  await assert.rejects(() => studio.teller(-1), /geheel getal/);
  await assert.rejects(() => studio.teller("4"), /geheel getal/);
  assert.equal(await studio.terug(), true);
  assert.equal(terugAantal, 1);

  // Sluit vanaf de launcher werkt altijd, ontkoppelt de luisteraar en leegt het kader
  brug.sluit();
  assert.equal(iframe.src, "about:blank");
  assert.equal(launcherWin.aantalLuisteraars(), 0);
  assert.equal(terugAantal, 2);
  studio.ontkoppel();
});

test("brug werkt in een omgeving zonder Buffer (zoals een browser)", () => {
  const url = new URL("../brug.mjs", import.meta.url).href;
  const script = `
    delete globalThis.Buffer;
    const b = await import(${JSON.stringify(url)});
    const ok = b.valideerBericht({ soort: b.BRUG_SOORT, id: "1", actie: "thema" });
    const teGroot = b.valideerBericht({ soort: b.BRUG_SOORT, id: "2", actie: "opslag.schrijf", gegevens: { sleutel: "a", waarde: "x".repeat(b.MAX_BERICHT_BYTES + 1) } });
    const opslag = b.maakAppOpslag("proef");
    await opslag.schrijf("k", "v");
    const w = await opslag.lees("k");
    let teGrootNet = null;
    try {
      const iframe = { contentWindow: { postMessage: (d) => { antwoorden.push(d); } } };
      const antwoorden = [];
      const luisteraars = [];
      const win = { addEventListener: (t, f) => luisteraars.push(f), removeEventListener: () => {} };
      const brug = b.koppelBrug({ windowObj: win, iframe, app: { id: "proef", netwerk: ["https://api.example.com/"] }, fetchFn: async () => ({ ok: true, status: 200, text: async () => "y".repeat(b.MAX_NET_BYTES + 1) }) });
      luisteraars[0]({ data: { soort: b.BRUG_SOORT, id: "n1", actie: "net", gegevens: { url: "https://api.example.com/x" } }, source: iframe.contentWindow });
      await new Promise((r) => setTimeout(r, 20));
      teGrootNet = antwoorden[0];
      brug.ontkoppel();
    } catch (e) { teGrootNet = { fout: String(e) }; }
    console.log(JSON.stringify({ buffer: typeof Buffer, ok: ok.ok, teGroot: teGroot.ok, w, netOk: teGrootNet && teGrootNet.ok, netFout: teGrootNet && teGrootNet.fout }));
  `;
  const uit = execFileSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8" });
  const r = JSON.parse(uit);
  assert.equal(r.ok, true);
  assert.equal(r.teGroot, false);
  assert.equal(r.w, "v");
  assert.equal(r.netOk, false);
  assert.match(r.netFout, /te groot/);
});

test("nepversie studio-brug-nep werkt los met dezelfde interface en netwerkcontrole", async () => {
  const { studio, stand, zetThema } = maakNepStudioBrug({
    app: { id: "proef", netwerk: ["https://ok.example/"] },
    thema: "donker",
    fetchFn: async () => ({ ok: true, status: 200, text: async () => "hallo" }),
  });

  await studio.opslag.schrijf("k", "v");
  assert.equal(await studio.opslag.lees("k"), "v");
  assert.equal(await studio.teller(3), 3);
  assert.equal(await studio.thema(), "donker");
  zetThema("licht");
  assert.equal(await studio.thema(), "licht");
  await studio.terug();
  assert.equal(stand().terugGeklikt, 1);
  await assert.rejects(() => studio.net("https://fout.example/"), /niet toegestaan/);
  assert.equal((await studio.net("https://ok.example/test")).tekst, "hallo");
});
