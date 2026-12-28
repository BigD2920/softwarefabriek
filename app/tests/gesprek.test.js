// Tests voor deel 4-6: wekwoord, VAD, microfoon/transcriptie, Gesprek-lus, view en stemkeuze.
import test from "node:test";
import assert from "node:assert/strict";
import { matchWake, createVad } from "../src/assistent/wekwoord.js";
import { cleanTranscript, transcribe, isHintEcho } from "../src/assistent/microfoon.js";
import {
  createGesprek, maakAsk, gesprekView, startGesprek, stopGesprek,
  luistertBijOpstarten, zetLuistertBijOpstarten,
} from "../src/pages/gesprek.js";
import { pickDutchVoice, speakText, createVoiceRuntime } from "../src/voice.js";

const wacht = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms));

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[ch]);
}

function maakMic() {
  const state = { opts: null, gestopt: false, gepauzeerd: false, hervat: 0 };
  return {
    state,
    start: async opts => {
      state.opts = opts;
      return {
        stop() { state.gestopt = true; },
        pauzeer() { state.gepauzeerd = true; },
        hervat() { state.hervat += 1; state.gepauzeerd = false; },
      };
    },
  };
}

function lokaleDag(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function maakData(over = {}) {
  return {
    assistent: {
      naam: "Nova", maxPerDag: 10, agyToegestaan: false,
      managersGebruik: { dag: lokaleDag(), claude: 2, agy: 0 },
      managerRust: { claude: "", agy: "" }, inzet: {}, duim: {},
      ...over,
    },
    profile: { sharing: "none" },
  };
}

test("matchWake: begroeting plus naam, één letter afwijking en alleen aan het begin", () => {
  assert.deepEqual(matchWake("Hey Nova, wat is het weer?", "Nova"), { wakker: true, rest: "wat is het weer?" });
  assert.deepEqual(matchWake("Hei Nove hoe gaat het?", "Nova"), { wakker: true, rest: "hoe gaat het?" });
  assert.deepEqual(matchWake("Hey Nova", "Nova"), { wakker: true, rest: "" });
  assert.equal(matchWake("Hey Vernova, hallo", "Nova").wakker, false);
  assert.equal(matchWake("Nova, wat is het weer?", "Nova").wakker, false);
  assert.equal(matchWake("Vernova wat is het weer?", "Nova").wakker, false);
  assert.equal(matchWake("Ik zei hey Nova tegen hem", "Nova").wakker, false);
  assert.equal(matchWake("Hey Nova, hallo", "").wakker, false);
  assert.equal(matchWake("", "Nova").wakker, false);
});

test("VAD: voorloop, stilte, minimum- en maximumlengte", () => {
  const vad = createVad({ sampleRate: 1000, stilteMs: 800, minMs: 300, maxMs: 20000 });
  const stil = () => new Float32Array(10);
  const toon = () => new Float32Array(10).fill(0.2);
  const duw = (n, fn) => {
    let laatste = null;
    for (let i = 0; i < n; i++) {
      const uit = vad.push(fn());
      if (uit) laatste = uit;
    }
    return laatste;
  };
  assert.equal(duw(50, stil), null);
  assert.equal(duw(40, toon), null);
  assert.equal(duw(79, stil), null);
  const segment = duw(1, stil);
  assert.ok(segment instanceof Float32Array);
  assert.equal(segment.length, 1500);
  assert.equal(segment[0], 0);
  assert.ok(segment[350] > 0.15);
});

test("VAD: te korte piep wordt geen segment", () => {
  const vad = createVad({ sampleRate: 1000, stilteMs: 800, minMs: 300 });
  const stil = () => new Float32Array(10);
  const toon = () => new Float32Array(10).fill(0.2);
  for (let i = 0; i < 10; i++) assert.equal(vad.push(stil()), null);
  for (let i = 0; i < 10; i++) assert.equal(vad.push(toon()), null);
  for (let i = 0; i < 90; i++) assert.equal(vad.push(stil()), null);
});

test("VAD: lang spreken stopt op maximum en levert voorloop mee", () => {
  const vad = createVad({ sampleRate: 1000, stilteMs: 800, minMs: 100, maxMs: 500 });
  const stil = () => new Float32Array(10);
  const toon = () => new Float32Array(10).fill(0.2);
  for (let i = 0; i < 30; i++) assert.equal(vad.push(stil()), null);
  let segment = null;
  for (let i = 0; i < 70; i++) {
    const uit = vad.push(toon());
    if (uit) { segment = uit; break; }
  }
  assert.ok(segment);
  assert.equal(segment.length, 500);
  assert.equal(segment[0], 0);
  assert.ok(segment[499] > 0.15);
});

test("cleanTranscript en transcribe: hallucinaties eruit en juiste invoke-vorm", async () => {
  assert.equal(cleanTranscript("[Muziek] Hallo wereld (stilte)").trim(), "Hallo wereld");
  assert.equal(cleanTranscript("Ondertiteling\nHallo daar"), "Hallo daar");
  assert.equal(cleanTranscript("Bedankt voor het kijken!"), "");
  assert.equal(cleanTranscript("[BLANK_AUDIO]"), "");

  let aanroep = null;
  const tekst = await transcribe(async (cmd, args) => {
    aanroep = { cmd, args };
    return "[00:00:00.000 --> 00:00:01.000] Hallo wereld [Muziek]\nOndertiteling";
  }, new Float32Array(1600).fill(0.1), 16000, "Nova 123!");
  assert.equal(aanroep.cmd, "stt_transcribe");
  assert.equal(typeof aanroep.args.wavBase64, "string");
  assert.ok(aanroep.args.wavBase64.length > 0);
  assert.equal(aanroep.args.naam, "Nova");
  assert.equal(tekst, "Hallo wereld");
});

test("pickDutchVoice geeft null zonder Nederlandse stem; speakText werkt dan zonder voice", () => {
  assert.equal(pickDutchVoice([{ name: "English", lang: "en-US" }]), null);
  assert.equal(pickDutchVoice([]), null);
  assert.equal(pickDutchVoice([{ name: "Dutch BE", lang: "nl-BE" }]).name, "Dutch BE");

  const origineelSynth = globalThis.speechSynthesis;
  const origineelUtter = globalThis.SpeechSynthesisUtterance;
  try {
    const utters = [];
    globalThis.speechSynthesis = {
      getVoices: () => [{ name: "English", lang: "en-US" }],
      speak: u => { utters.push(u); u.onstart?.(); },
      cancel: () => {},
    };
    globalThis.SpeechSynthesisUtterance = class {
      constructor(text) { this.text = text; }
    };
    const rt = createVoiceRuntime();
    speakText(rt, "Hallo wereld");
    assert.equal(utters.length, 1);
    assert.equal(utters[0].lang, "nl-BE");
    assert.equal(utters[0].voice, undefined);
    assert.equal(rt.speaking, true);
    utters[0].onend?.();
    assert.equal(rt.speaking, false);
  } finally {
    globalThis.speechSynthesis = origineelSynth;
    globalThis.SpeechSynthesisUtterance = origineelUtter;
  }
});

test("startopstart-instelling: aan.luisterenBijOpstarten en oude aliassen", () => {
  const a = { naam: "Nova" };
  assert.equal(luistertBijOpstarten(a), false);
  zetLuistertBijOpstarten(a, true);
  assert.equal(a.aan.luisterenBijOpstarten, true);
  assert.equal(luistertBijOpstarten(a), true);
  zetLuistertBijOpstarten(a, false);
  assert.equal(a.aan.luisterenBijOpstarten, false);

  const b = { aan: { luisterenBijOpstarten: false } };
  zetLuistertBijOpstarten(b, true);
  assert.equal(b.aan.luisterenBijOpstarten, true);

  const c = { autoStart: false };
  zetLuistertBijOpstarten(c, true);
  assert.equal(c.autoStart, true);
  assert.equal("aan" in c, false);
  assert.equal(luistertBijOpstarten(c), true);
});

test("Gesprek-lus: slaapt tot wekwoord, wake+rest antwoordt, follow-up 20 s en stop ruimt op", async () => {
  const rt = createGesprek();
  const mic = maakMic();
  const transcripties = [];
  const vragen = [];
  const gesproken = [];
  const data = maakData();
  rt.deps = {
    startMic: mic.start,
    transcribe: async () => transcripties.shift() ?? "",
    speakText: (spraakRt, tekst, cb) => { gesproken.push(tekst); spraakRt.speaking = false; cb?.(); },
    cancelSpeech: spraakRt => { spraakRt.speaking = false; },
    answerQuestion: async args => {
      vragen.push(args.vraag);
      return {
        tekst: "Antwoord: " + args.vraag, door: "Lokaal", niveau: "snel",
        stappen: [{ wie: "Manager", rol: "kies", status: "klaar", ms: 100 }], invaller: "",
      };
    },
    getData: () => data,
    runtime: {},
    isVisible: () => true,
    rerender: () => {},
    now: () => Date.now(),
  };
  try {
    await startGesprek(rt);
    assert.equal(rt.toestand, "slaapt");
    assert.ok(mic.state.opts);

    transcripties.push("Hallo wereld");
    mic.state.opts.onSegment(new Float32Array(1600), 16000);
    await wacht();
    assert.equal(rt.toestand, "slaapt");
    assert.equal(rt.laatsteVraag, "");
    assert.equal(vragen.length, 0);
    assert.equal(gesproken.length, 0);
    assert.equal(rt.historie.length, 0);

    transcripties.push("Hey Nova, wat is het weer?");
    mic.state.opts.onSegment(new Float32Array(1600), 16000);
    await wacht();
    assert.deepEqual(vragen, ["wat is het weer?"]);
    assert.deepEqual(gesproken, ["Antwoord: wat is het weer?"]);
    assert.equal(rt.toestand, "luistert");
    assert.equal(rt.laatsteVraag, "wat is het weer?");
    assert.equal(rt.laatsteAntwoord, "Antwoord: wat is het weer?");
    assert.equal(rt.laatsteDoor, "Lokaal");
    assert.equal(rt.niveau, "snel");
    assert.equal(rt.stappen.length, 1);
    assert.equal(rt.historie.length, 2);
    assert.ok(mic.state.hervat >= 1);
    assert.ok(rt.vervolgTimer);
    assert.equal(mic.state.gepauzeerd, false);

    transcripties.push("En morgen?");
    mic.state.opts.onSegment(new Float32Array(1600), 16000);
    await wacht();
    assert.deepEqual(vragen, ["wat is het weer?", "En morgen?"]);
    assert.equal(rt.laatsteVraag, "En morgen?");
    assert.equal(rt.historie.length, 4);
  } finally {
    stopGesprek(rt);
  }
  assert.equal(rt.toestand, "uit");
  assert.equal(rt.mic, null);
  assert.equal(rt.vervolgTimer, null);
  assert.equal(mic.state.gestopt, true);
});

test("Gesprek-lus: alleen wekwoord zegt Ja? en luistert daarna naar de vraag", async () => {
  const rt = createGesprek();
  const mic = maakMic();
  const transcripties = [];
  const vragen = [];
  const gesproken = [];
  rt.deps = {
    startMic: mic.start,
    transcribe: async () => transcripties.shift() ?? "",
    speakText: (spraakRt, tekst, cb) => { gesproken.push(tekst); spraakRt.speaking = false; cb?.(); },
    cancelSpeech: spraakRt => { spraakRt.speaking = false; },
    answerQuestion: async args => { vragen.push(args.vraag); return { tekst: "Oké", door: "Lokaal" }; },
    getData: () => maakData(),
    runtime: {},
    isVisible: () => true,
    rerender: () => {},
    now: () => Date.now(),
  };
  try {
    await startGesprek(rt);
    transcripties.push("Hei Nove");
    mic.state.opts.onSegment(new Float32Array(1600), 16000);
    await wacht();
    assert.deepEqual(gesproken, ["Ja?"]);
    assert.equal(vragen.length, 0);
    assert.equal(rt.toestand, "luistert");
    assert.ok(rt.vervolgTimer);

    transcripties.push("Wat is 2 plus 2?");
    mic.state.opts.onSegment(new Float32Array(1600), 16000);
    await wacht();
    assert.deepEqual(vragen, ["Wat is 2 plus 2?"]);
    assert.equal(gesproken[1], "Oké");
    assert.equal(rt.laatsteAntwoord, "Oké");
  } finally {
    stopGesprek(rt);
  }
});

test("stopGesprek maakt een laat antwoord ongeldig", async () => {
  const rt = createGesprek();
  const mic = maakMic();
  const gesproken = [];
  let los = null;
  rt.deps = {
    startMic: mic.start,
    transcribe: async () => "Hey Nova, trage vraag",
    speakText: (spraakRt, tekst) => { gesproken.push(tekst); spraakRt.speaking = false; },
    cancelSpeech: spraakRt => { spraakRt.speaking = false; },
    answerQuestion: () => new Promise(resolve => { los = resolve; }),
    getData: () => maakData(),
    runtime: {},
    isVisible: () => true,
    rerender: () => {},
    now: () => Date.now(),
  };
  await startGesprek(rt);
  mic.state.opts.onSegment(new Float32Array(1600), 16000);
  await wacht();
  assert.equal(rt.toestand, "denkt");
  stopGesprek(rt);
  assert.equal(rt.toestand, "uit");
  los({ tekst: "Te laat" });
  await wacht();
  assert.equal(rt.toestand, "uit");
  assert.equal(rt.laatsteAntwoord, "");
  assert.equal(gesproken.length, 0);
});

test("gesprekView toont alle panelen, escaping en managerstatussen", () => {
  const data = maakData();
  const rt = createGesprek();
  rt.sttStatus = { ready: false };
  const html = gesprekView({
    data, rt, esc: escapeHtml,
    runtime: { cli: [{ tool: "claude", available: true }, { tool: "agy", available: true }] },
  });
  assert.match(html, /id="gesprek-root"/);
  assert.match(html, /data-toestand="uit"/);
  assert.match(html, /Hey Nova/);
  assert.match(html, /id="gesprek-toggle"/);
  assert.match(html, /id="gesprek-onderbreek"/);
  assert.match(html, /id="gesprek-form"/);
  assert.match(html, /id="gesprek-invoer"/);
  assert.match(html, /id="gesprek-naam"/);
  assert.match(html, /id="gesprek-max"/);
  assert.match(html, /id="gesprek-agy"/);
  assert.match(html, /id="gesprek-auto"/);
  assert.match(html, /id="gesprek-agy-usage"/);
  assert.match(html, /Tegoed bekijken/);
  assert.match(html, /id="gesprek-stt-install"/);
  assert.match(html, /±200 MB/);
  assert.match(html, /Claude/);
  assert.match(html, /Antigravity/);
  assert.match(html, /2 van 10 vandaag/);
  assert.match(html, /uitgeschakeld/);
  assert.match(html, /Geen invallers beschikbaar/);

  const escapeData = maakData({ naam: "<b>Nova</b>" });
  const escapeHtmlUit = gesprekView({ data: escapeData, rt: createGesprek(), esc: escapeHtml, runtime: { cli: [] } });
  assert.match(escapeHtmlUit, /&lt;b&gt;Nova&lt;\/b&gt;/);
  assert.equal(escapeHtmlUit.includes("<b><b>Nova</b></b>"), false);
});

test("gesprekView: klaar met STT, top-5 invallers gesorteerd en rust-tijd", () => {
  const data = maakData();
  const rt = createGesprek();
  rt.sttStatus = { ready: true };
  const nu = Date.now();
  rt.deps = {
    candidates: () => [],
    rankStandIns: () => [],
    scoreModel: () => ({ score: 0 }),
  };
  const leden = Array.from({ length: 6 }, (_, i) => ({ id: "m" + i, label: "Model " + i, model: "m" + i, provider: "p" }));
  rt.deps.rankStandIns = () => leden;
  rt.deps.scoreModel = (_data, m) => ({ score: m.id === "m0" ? 90 : 50, onderdelen: { kwaliteit: 4, prijs: 3 } });
  data.assistent.managerRust.claude = new Date(nu + 60 * 60 * 1000).toISOString();
  const html = gesprekView({
    data, rt, esc: escapeHtml,
    runtime: { cli: [{ tool: "claude", available: true }, { tool: "agy", available: true }] },
  });
  assert.equal(html.includes('id="gesprek-stt-install"'), false);
  assert.match(html, /geïnstalleerd/);
  assert.match(html, /geen verbruik tot \d{1,2} \S+.*\d{2}:\d{2}/);
  assert.match(html, /Model 0/);
  assert.match(html, />90\/100</);
  assert.match(html, /kwaliteit 4/);
  assert.match(html, /Model 4/);
  assert.equal(html.includes("Model 5"), false);
  const aantalScores = (html.match(/\/100<\/span>/g) || []).length;
  assert.equal(aantalScores, 5);
});

test("whisper-echo van de hint telt niet als vraag", () => {
  assert.equal(isHintEcho("Hey Nova vraag Claude of de Council", "Nova"), true);
  assert.equal(isHintEcho("Hey Nova, vraag Claude hoe laat het is", "Nova"), false);
});

test("managers lopen via het zuinige commando, gratis modellen via cloud_chat", async () => {
  const gebeld = [];
  const ask = maakAsk(async (cmd, args) => { gebeld.push([cmd, args.tool || args.provider]); return "ok"; });
  await ask({ kind: "cli", tool: "agy" }, [{ role: "user", content: "hoi" }]);
  await ask({ kind: "cloud", provider: "groq", model: "x" }, [{ role: "user", content: "hoi" }]);
  assert.deepEqual(gebeld, [["assistent_cli", "agy"], ["cloud_chat", "groq"]]);
});
