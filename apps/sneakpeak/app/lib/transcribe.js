// Transcriptie-worker: draait lokaal Whisper (via transformers.js), niets gaat naar internet
// behalve de eenmalige download van het model.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const out = o => process.stdout.write(JSON.stringify(o) + '\n');
const VENSTER = 5 * 60; // seconden per blok (beperkt geheugengebruik bij lessen van uren)
const SR = 16000;

function fmt(sec, srt) {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000), r = ms % 1000;
  const b = [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
  return srt ? b + ',' + String(r).padStart(3, '0') : b;
}

function decodeerNaarRaw(ffmpeg, invoer, uitvoer) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpeg, ['-hide_banner', '-y', '-i', invoer, '-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', uitvoer]);
    let tail = '';
    p.stderr.on('data', d => tail = (tail + d).slice(-2000));
    p.on('close', c => c === 0 ? resolve() : reject(new Error('Audio uitlezen mislukt: ' + tail.split('\n').slice(-3).join(' '))));
    p.on('error', reject);
  });
}

(async () => {
  let input = '';
  for await (const c of process.stdin) input += c;
  const cfg = JSON.parse(input);
  out({ bericht: 'Spraakmodel laden (eerste keer: downloaden, kan enkele minuten duren)…', voortgang: 0.01 });
  const { pipeline, env } = await import('@huggingface/transformers');
  env.cacheDir = cfg.cache;
  fs.mkdirSync(cfg.cache, { recursive: true });
  const asr = await pipeline('automatic-speech-recognition', cfg.model, {
    dtype: { encoder_model: 'fp32', decoder_model_merged: 'q8' },
    progress_callback: p => { if (p.status === 'progress' && p.total) out({ bericht: `Model downloaden: ${p.file} ${Math.round(p.progress)}%` }); }
  });

  // 1. alle audio decoderen en totale duur kennen
  const tmpDir = path.join(cfg.map, '.transcriptie-tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  const delen = [];
  for (let i = 0; i < cfg.bestanden.length; i++) {
    out({ bericht: `Audio uitlezen (${i + 1}/${cfg.bestanden.length})…`, voortgang: 0.02 + 0.03 * i / cfg.bestanden.length });
    const raw = path.join(tmpDir, i + '.f32');
    await decodeerNaarRaw(cfg.ffmpeg, path.join(cfg.map, cfg.bestanden[i]), raw);
    delen.push({ bestand: cfg.bestanden[i], raw, duur: fs.statSync(raw).size / 4 / SR });
  }
  const totaal = delen.reduce((a, d) => a + d.duur, 0) || 1;

  // 2. per blok transcriberen
  const segmenten = [];
  let offset = 0, gedaan = 0;
  const t0 = Date.now();
  for (const d of delen) {
    segmenten.push({ start: offset, einde: offset, tekst: '', deel: d.bestand, kop: true });
    const fd = fs.openSync(d.raw, 'r');
    for (let s = 0; s < d.duur; s += VENSTER) {
      const len = Math.min(VENSTER, d.duur - s);
      const n = Math.floor(len * SR);
      const buf = Buffer.alloc(n * 4);
      fs.readSync(fd, buf, 0, n * 4, Math.floor(s * SR) * 4);
      const audio = new Float32Array(buf.buffer, buf.byteOffset, n);
      if (len > 1) {
        const r = await asr(audio, { language: cfg.taal, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
        for (const c of r.chunks || []) {
          const tekst = (c.text || '').trim();
          if (!tekst) continue;
          const [a, b] = c.timestamp || [0, null];
          segmenten.push({ start: offset + s + (a || 0), einde: offset + s + (b != null ? b : (a || 0) + 2), tekst, deel: d.bestand, tijdInDeel: s + (a || 0) });
        }
      }
      gedaan += len;
      const fractie = gedaan / totaal;
      const verstreken = (Date.now() - t0) / 1000;
      const resterend = fractie > 0.02 ? Math.round(verstreken / fractie - verstreken) : null;
      out({ voortgang: 0.05 + 0.93 * fractie, bericht: `Transcriberen ${fmt(gedaan)} / ${fmt(totaal)}` + (resterend != null ? ` — nog ±${Math.ceil(resterend / 60)} min` : '') });
    }
    fs.closeSync(fd);
    offset += d.duur;
  }

  // 3. wegschrijven: txt (met tijdstippen), srt, json
  const txt = [], srt = [];
  let nr = 1, alinea = [], alineaStart = null;
  const flush = () => { if (alinea.length) txt.push(`[${fmt(alineaStart)}] ${alinea.join(' ')}`); alinea = []; alineaStart = null; };
  for (const sg of segmenten) {
    if (sg.kop) { flush(); txt.push(`\n## ${sg.deel}\n`); continue; }
    if (alineaStart == null) alineaStart = sg.start;
    alinea.push(sg.tekst);
    if (sg.start - alineaStart > 45 && /[.?!]$/.test(sg.tekst)) flush();
    srt.push(`${nr++}\n${fmt(sg.start, true)} --> ${fmt(sg.einde, true)}\n${sg.tekst}\n`);
  }
  flush();
  fs.writeFileSync(path.join(cfg.map, 'transcript.txt'), txt.join('\n').trim() + '\n');
  fs.writeFileSync(path.join(cfg.map, 'transcript.srt'), srt.join('\n'));
  fs.writeFileSync(path.join(cfg.map, 'transcript.json'), JSON.stringify(segmenten.filter(s => !s.kop), null, 1));
  fs.rmSync(tmpDir, { recursive: true, force: true });
  out({ voortgang: 1, bericht: 'Klaar' });
})().catch(e => { process.stderr.write(String(e && e.stack || e)); process.exit(1); });
