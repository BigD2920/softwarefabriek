// Microfoon voor de spraakassistent: opnemen in stukjes, VAD en lokale whisper-transcriptie.
// Geen audio wordt bewaard op schijf; alleen Float32-samples worden tijdelijk doorgegeven.

import { createVad } from "./wekwoord.js";
import { prepareAudio, parseWhisperOutput } from "../local-stt.js";

/** Genormaliseerd niveau 0..100 uit Float32-samples (zelfde schaal als voice.js). */
export function levelFromSamples(samples) {
  if (!samples || !samples.length) return 0;
  let som = 0;
  for (let i = 0; i < samples.length; i++) som += samples[i] * samples[i];
  const rms = Math.sqrt(som / samples.length);
  return Math.min(100, Math.max(0, Math.round(rms * 320)));
}

const HALLUCINATIE_FRASE = /\b(?:ondertiteling(?:en)?|subtitles?|subtitled|bedankt voor het kijken|thanks for watching|muziek|stilte|blank_audio)\b/gi;

/** Haalt whisper-hallucinaties zoals "[Muziek]", "(stilte)" en "Ondertiteling" weg. */
export function cleanTranscript(text) {
  const schoon = String(text ?? "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/amara\.org/gi, " ")
    .replace(HALLUCINATIE_FRASE, " ")
    .replace(/[♪♫🎵🎶]/g, " ")
    .split(/\r?\n/)
    .map(regel => regel.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,;:!?\-–—]+|[\s,;:\-–—]+$/g, "")
    .trim();
  if (/^[\s.…,;:!?\-–—]*$/.test(schoon)) return "";
  return schoon;
}

/**
 * Start de microfoon met echo-onderdrukking en ruisonderdrukking.
 * Geeft { stop, pauzeer, hervat }; onSegment ontvangt (Float32Array, sampleRate).
 */
export async function startMic({ deviceId = "", onSegment = () => {}, onLevel = () => {}, stilteMs = 800, minMs = 300, maxMs = 20000 } = {}) {
  const gUM = globalThis.navigator?.mediaDevices?.getUserMedia?.bind(globalThis.navigator.mediaDevices);
  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof gUM !== "function" || typeof AudioCtx !== "function") {
    throw new Error("Microfoon wordt niet ondersteund in deze omgeving.");
  }
  const audio = deviceId
    ? { deviceId: { ideal: deviceId }, echoCancellation: true, noiseSuppression: true }
    : { echoCancellation: true, noiseSuppression: true };
  const stream = await gUM({ audio });
  const ctx = new AudioCtx();
  const bron = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const vad = createVad({ sampleRate: ctx.sampleRate, stilteMs, minMs, maxMs });
  let gepauzeerd = false;
  let gestopt = false;
  try { ctx.resume?.(); } catch { /* sommige browsers starten vanzelf */ }

  node.onaudioprocess = event => {
    if (gepauzeerd || gestopt) return;
    const invoer = event.inputBuffer.getChannelData(0);
    const kopie = new Float32Array(invoer.length);
    kopie.set(invoer);
    try { onLevel(levelFromSamples(kopie)); } catch { /* niveau is optioneel */ }
    const segment = vad.push(kopie);
    if (segment) {
      try { onSegment(segment, ctx.sampleRate); } catch { /* fout in verwerking mag lus niet stoppen */ }
    }
  };
  bron.connect(node);
  node.connect(ctx.destination);

  const stop = () => {
    if (gestopt) return;
    gestopt = true;
    try { node.onaudioprocess = null; } catch { /* noop */ }
    try { bron.disconnect(); } catch { /* noop */ }
    try { node.disconnect(); } catch { /* noop */ }
    try { stream.getTracks?.().forEach(t => t.stop()); } catch { /* noop */ }
    try { ctx.close?.(); } catch { /* noop */ }
  };
  const pauzeer = () => { gepauzeerd = true; };
  const hervat = () => {
    if (gestopt) return;
    gepauzeerd = false;
    try { ctx.resume?.(); } catch { /* noop */ }
  };
  return { stop, pauzeer, hervat };
}

/** Bij ruis herhaalt whisper soms de meegegeven hint (zie stt.rs). Dat is geen echte vraag. */
export function isHintEcho(tekst, naam) {
  const kaal = t => String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return kaal(tekst) === kaal(`Hey ${naam || "Nova"}, vraag Claude of de Council.`);
}

/** Zet samples lokaal om naar tekst via het Rust-commando stt_transcribe. */
export async function transcribe(invoke, samples, rate = 16000, naam = "") {
  if (typeof invoke !== "function") throw new Error("Spraakherkenning is niet beschikbaar.");
  const { wav } = prepareAudio(samples, rate);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < wav.length; i += step) {
    binary += String.fromCharCode(...wav.subarray(i, i + step));
  }
  const schoneNaam = String(naam ?? "").replace(/[^\p{L}]/gu, "").slice(0, 20);
  const raw = await invoke("stt_transcribe", { wavBase64: btoa(binary), naam: schoneNaam });
  const tekst = cleanTranscript(parseWhisperOutput(raw));
  return isHintEcho(tekst, schoneNaam) ? "" : tekst;
}
