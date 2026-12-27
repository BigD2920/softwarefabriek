// SneakPeak (vroeger LesRecorder) — lokale server voor het opnemen van lessen met laptop + gsm
// Studio:  http://localhost:8080   (laptop, geen certificaatwaarschuwing)
// Gsm:     https://<laptop-ip>:8443/gsm  (HTTPS nodig voor camera op gsm)
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const { spawn, exec } = require('child_process');
const express = require('express');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const ffmpegPath = require('ffmpeg-static');
const beveiliging = require('./lib/beveiliging');
const StudioPakket = require('./lib/studiepakket');

const APP_DIR = __dirname;
const CONFIG_PATH = path.join(APP_DIR, 'config.json');
const DEFAULT_CONFIG = {
  studioPoort: 8080,
  gsmPoort: 8443,
  opslagMap: path.join(os.homedir(), 'Documents', 'Lesopnames'),
  whisperModel: 'onnx-community/whisper-small',
  taal: 'dutch',
  anthropicApiKey: '',
  claudeModel: 'claude-sonnet-5-5',
  browserOpenen: true,
  internetKoppeling: false,
  gsmSleutel: ''
};

function loadConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch { /* eerste keer */ }
  cfg = { ...DEFAULT_CONFIG, ...cfg };
  if (!cfg.gsmSleutel) cfg.gsmSleutel = beveiliging.nieuwGeheim(12);
  bewaarConfig(cfg);
  return cfg;
}
function bewaarConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}
const config = loadConfig();
// Claude API-sleutel: bij voorkeur uit de omgevingsvariabele, anders uit config.json (LR-05)
const apiSleutel = () => process.env.ANTHROPIC_API_KEY || config.anthropicApiKey || '';
// Sessietoken voor de studio (LR-01/LR-02): nieuw bij elke start. Het bedieningspaneel leest het
// uit .studio-token; de studiopagina krijgt het als HttpOnly/SameSite=Strict-cookie.
const STUDIO_TOKEN = beveiliging.nieuwGeheim(32);
const TOKEN_PATH = path.join(APP_DIR, '.studio-token');
try { fs.writeFileSync(TOKEN_PATH, STUDIO_TOKEN, { mode: 0o600 }); } catch (e) { console.warn('Kon .studio-token niet schrijven:', e.message); }
if (process.env.LES_OPSLAG) config.opslagMap = process.env.LES_OPSLAG;
const ROOT = path.resolve(config.opslagMap);
fs.mkdirSync(ROOT, { recursive: true });

// ---------- helpers ----------
const clean = s => String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80);
function lesDir(id) {
  const p = path.resolve(ROOT, String(id));
  if (path.dirname(p) !== ROOT) throw Object.assign(new Error('Ongeldige les'), { status: 400 });
  return p;
}
function fileIn(dir, name) {
  const p = path.resolve(dir, String(name));
  if (!p.startsWith(dir + path.sep)) throw Object.assign(new Error('Ongeldig bestand'), { status: 400 });
  return p;
}
async function readMeta(id) {
  const raw = await fsp.readFile(path.join(lesDir(id), 'meta.json'), 'utf8');
  return JSON.parse(raw);
}
const metaLocks = new Map();
async function writeMeta(id, meta) {
  const dir = lesDir(id);
  const tmp = path.join(dir, 'meta.json.tmp');
  await fsp.writeFile(tmp, JSON.stringify(meta, null, 2));
  try { await fsp.rename(tmp, path.join(dir, 'meta.json')); }
  catch { await fsp.writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2)); await fsp.unlink(tmp).catch(() => {}); }
}
// serialiseer meta-aanpassingen per les
async function updateMeta(id, fn) {
  const prev = metaLocks.get(id) || Promise.resolve();
  const next = prev.then(async () => { const m = await readMeta(id); const r = await fn(m); await writeMeta(id, m); return r; });
  metaLocks.set(id, next.catch(() => {}));
  return next;
}
// Virtuele netwerkkaarten (VPN, Hyper-V/WSL, VirtualBox, ...) zijn onbereikbaar voor de gsm -> achteraan / weg
const VIRTUEEL = /vethernet|virtualbox|vmware|wsl|hyper-v|loopback|tap-|tap\b|openvpn|wireguard|tailscale|zerotier|hamachi|bluetooth|docker|vbox|utun|npcap|nordlynx|proton|fortinet|cisco|anyconnect|pangp|radmin/i;
function lanIPs(ookVirtueel) {
  const out = [];
  for (const [naam, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
      const virtueel = VIRTUEEL.test(naam);
      if (virtueel && !ookVirtueel) continue;
      const hotspot = a.address.startsWith('192.168.137.');
      out.push({ naam: hotspot ? 'Hotspot van deze laptop' : naam, ip: a.address, virtueel });
    }
  }
  const score = i => i.virtueel ? 50 : /wi-?fi|wlan|wireless|draadloos/i.test(i.naam) ? 0 : i.ip.startsWith('192.168.137.') ? 1 : /ethernet/i.test(i.naam) ? 2 : i.ip.startsWith('192.168.') ? 3 : 9;
  return out.sort((a, b) => score(a) - score(b));
}
function fmtTijd(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
}

// ---------- ffmpeg ----------
function probe(file) {
  return new Promise(resolve => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-i', file]);
    let err = '';
    p.stderr.on('data', d => err += d);
    p.on('close', () => {
      const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(err);
      const v = /Stream #.*Video:.*?(\d{2,5})x(\d{2,5})/.exec(err);
      resolve({
        duur: d ? (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]) : null,
        audio: /Stream #.*Audio:/.test(err),
        video: !!v, w: v ? +v[1] : 0, h: v ? +v[2] : 0
      });
    });
    p.on('error', () => resolve({ duur: null, audio: false, video: false }));
  });
}
// exacte duur bepalen door te decoderen (webm van MediaRecorder heeft geen duur in de header)
function exacteDuur(file) {
  return new Promise(resolve => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-i', file, '-map', '0:a:0?', '-map', '0:v:0?', '-c', 'copy', '-f', 'null', '-']);
    let err = '';
    p.stderr.on('data', d => { err += d; if (err.length > 200000) err = err.slice(-20000); });
    p.on('close', () => {
      const all = [...err.matchAll(/time=(\d+):(\d+):([\d.]+)/g)];
      if (!all.length) return resolve(null);
      const t = all[all.length - 1];
      resolve((+t[1]) * 3600 + (+t[2]) * 60 + parseFloat(t[3]));
    });
    p.on('error', () => resolve(null));
  });
}
function runFfmpeg(args, totaal, onProgress) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-y', ...args]);
    let tail = '';
    p.stderr.on('data', d => {
      const s = d.toString();
      tail = (tail + s).slice(-4000);
      const m = /time=(\d+):(\d+):([\d.]+)/.exec(s);
      if (m && totaal) onProgress && onProgress(Math.min(0.99, ((+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3])) / totaal));
    });
    p.on('close', code => code === 0 ? resolve() : reject(new Error('ffmpeg fout:\n' + tail.split('\n').slice(-6).join('\n'))));
    p.on('error', reject);
  });
}

// ---------- jobs ----------
const jobs = new Map();
let jobTeller = 0;
function startJob(les, soort, fn) {
  for (const j of jobs.values()) if (j.les === les && j.soort === soort && j.status === 'bezig') return j;
  const job = { id: String(++jobTeller), les, soort, status: 'bezig', voortgang: 0, bericht: 'Starten…', fout: null, start: Date.now() };
  jobs.set(job.id, job);
  Promise.resolve().then(() => fn(job)).then(() => { job.status = 'klaar'; job.voortgang = 1; broadcastStudio({ type: 'job', job }); })
    .catch(e => { job.status = 'fout'; job.fout = e.message; broadcastStudio({ type: 'job', job }); console.error(e); });
  return job;
}

// ---------- app ----------
const app = express();
const fotoLimiet = beveiliging.maakLimiet(120, 10 * 60 * 1000); // gsm: max 120 uploads per 10 min (LR-06)
app.disable('x-powered-by');
// Studiopoort (alleen 127.0.0.1): Host, Origin, Fetch-metadata en sessietoken controleren.
app.use((req, res, next) => {
  if (req.socket.localPort !== config.studioPoort) return next();
  const r = beveiliging.controleerStudioVerzoek(req, { poort: config.studioPoort, token: STUDIO_TOKEN });
  if (!r.ok) return res.status(r.status).json({ fout: r.fout });
  if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html'))
    res.setHeader('Set-Cookie', `lrs=${STUDIO_TOKEN}; Path=/; HttpOnly; SameSite=Strict`);
  next();
});
// Beveiliging: de gsm-poort is bereikbaar op het netwerk -> enkel met geheime sleutel,
// en enkel wat de gsm nodig heeft (gsm-pagina, foto's uploaden, websocket).
app.use((req, res, next) => {
  if (req.socket.localPort !== config.gsmPoort) return next(); // studio op localhost
  const cookie = /(?:^|;\s*)lr=([a-f0-9]+)/.exec(req.headers.cookie || '');
  const k = req.query.k || (cookie && cookie[1]);
  if (!beveiliging.gelijkGeheim(String(k || ''), config.gsmSleutel)) return res.status(403).send('Geen toegang. Scan de QR-code in de studio opnieuw.');
  if (req.query.k) res.setHeader('Set-Cookie', `lr=${k}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=31536000`);
  const ok = req.path === '/gsm' || req.path === '/gsm/tunnel' || /^\/(gsm\.js|gsm\.css|favicon\.ico)$/.test(req.path) || /^\/api\/lessen\/[^/]+\/foto$/.test(req.path);
  if (!ok) return res.status(403).send('Niet toegestaan vanaf de gsm.');
  if (req.method === 'POST' && !fotoLimiet()) return res.status(429).json({ fout: 'Te veel foto\'s na elkaar. Wacht even.' });
  next();
});
app.use('/api', express.json({ limit: '2mb' }));
app.use(express.static(path.join(APP_DIR, 'public')));
// gsm op het lokale adres? dan doorsturen naar de internetlink (geldig certificaat -> camera mag)
app.get('/gsm/tunnel', (req, res) => res.json({ url: tunnel.url ? `${tunnel.url}/gsm?k=${config.gsmSleutel}` : null }));
app.get('/gsm', (req, res) => res.sendFile(path.join(APP_DIR, 'public', 'gsm.html')));
app.use('/media', express.static(ROOT, { fallthrough: false }));

const wrap = fn => (req, res) => Promise.resolve(fn(req, res)).catch(e => res.status(e.status || 500).json({ fout: e.message }));

app.get('/api/info', wrap(async (req, res) => {
  const lijst = lanIPs().map((i, n) => ({ ...i, aanbevolen: n === 0, url: `https://${i.ip}:${config.gsmPoort}/gsm?k=${config.gsmSleutel}` }));
  if (tunnel.url) lijst.unshift({ naam: 'Via internet (werkt overal, geen waarschuwing)', ip: tunnel.url.replace('https://', ''), tunnel: true, url: `${tunnel.url}/gsm?k=${config.gsmSleutel}` });
  const qrs = await Promise.all(lijst.map(u => QRCode.toString(u.url, { type: 'svg', margin: 1 })));
  res.json({ opslagMap: ROOT, gsm: lijst.map((u, i) => ({ ...u, qr: qrs[i] })), alleNetwerken: lanIPs(true), tunnel: { aan: !!config.internetKoppeling, url: tunnel.url, status: tunnel.status, fout: tunnel.fout }, claude: !!apiSleutel(), whisperModel: config.whisperModel });
}));

// ---- internetkoppeling (Cloudflare quick tunnel) — optioneel, beveiligd met de gsm-sleutel ----
const tunnel = { proc: null, url: null, status: 'uit', fout: null };
async function startTunnel() {
  if (tunnel.proc) return;
  tunnel.status = 'starten'; tunnel.fout = null; tunnel.url = null; tunnel.kandidaat = null; tunnel.geregistreerd = false;
  try {
    const cf = require('cloudflared');
    if (!fs.existsSync(cf.bin)) { tunnel.status = 'downloaden'; await cf.install(cf.bin, {}); }
    const p = spawn(cf.bin, ['tunnel', '--no-autoupdate', '--url', `https://localhost:${config.gsmPoort}`, '--no-tls-verify']);
    tunnel.proc = p;
    const zoek = d => {
      const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(d));
      if (/Registered tunnel connection/i.test(String(d))) tunnel.geregistreerd = true;
      if (m && !tunnel.kandidaat) { tunnel.kandidaat = m[0]; tunnel.status = 'controleren'; wachtOpTunnel(m[0], p); }
    };
    p.stdout.on('data', zoek); p.stderr.on('data', zoek);
    p.on('close', code => { if (tunnel.proc === p) { tunnel.proc = null; tunnel.url = null; tunnel.kandidaat = null; tunnel.status = config.internetKoppeling ? 'gestopt' : 'uit'; if (config.internetKoppeling) setTimeout(startTunnel, 5000); } });
    p.on('error', e => { tunnel.fout = e.message; tunnel.status = 'fout'; });
  } catch (e) { tunnel.status = 'fout'; tunnel.fout = e.message; console.error('Tunnel:', e.message); }
}
// LET OP: niet via de gewone DNS (router) controleren — een te vroege vraag wordt daar
// als "bestaat niet" onthouden, en dan kan ook de gsm het adres niet meer vinden.
// We vragen het daarom rechtstreeks aan Cloudflare (DNS-over-HTTPS).
async function wachtOpTunnel(url, p) {
  const host = url.replace('https://', '');
  const slaap = ms => new Promise(r => setTimeout(r, ms));
  let wachtSinds = null;
  for (let i = 0; i < 60 && tunnel.proc === p; i++) {
    await slaap(3000);
    if (!tunnel.geregistreerd) continue;
    wachtSinds = wachtSinds || Date.now();
    let bestaat = false;
    try {
      const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=A`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(5000) });
      const j = await r.json();
      bestaat = j.Status === 0 && Array.isArray(j.Answer) && j.Answer.length > 0;
    } catch { }
    // DoH geblokkeerd? dan na 45 s na registratie toch vrijgeven
    if (bestaat || Date.now() - wachtSinds > 45000) {
      tunnel.status = 'bijna klaar';
      await slaap(12000); // tijd zodat ook andere DNS-servers het adres kennen
      if (tunnel.proc !== p) return;
      tunnel.url = url; tunnel.status = 'actief';
      console.log('   Internetkoppeling: ' + url);
      broadcastStudio({ type: 'tunnel', url });
      return;
    }
  }
  if (tunnel.proc === p) { tunnel.status = 'fout'; tunnel.fout = 'Tunnel kwam niet online'; }
}
function stopTunnel() { const p = tunnel.proc; tunnel.proc = null; tunnel.url = null; tunnel.kandidaat = null; tunnel.status = 'uit'; if (p) try { p.kill(); } catch { } }
app.post('/api/tunnel', wrap(async (req, res) => {
  config.internetKoppeling = !!req.body.aan;
  bewaarConfig(config);
  if (config.internetKoppeling) startTunnel(); else stopTunnel();
  res.json({ aan: config.internetKoppeling, status: tunnel.status });
}));

// ---- gsm-sleutel vernieuwen (LR-03): oude QR-codes en cookies werken daarna niet meer ----
app.post('/api/gsm/nieuwe-sleutel', wrap(async (req, res) => {
  config.gsmSleutel = beveiliging.nieuwGeheim(12);
  bewaarConfig(config);
  if (gsm) { try { gsm.close(4003, 'sleutel vernieuwd'); } catch { } }
  console.log('   Gsm-sleutel vernieuwd. Scan de nieuwe QR-code in de studio.');
  res.json({ ok: true });
}));

app.get('/api/lessen', wrap(async (req, res) => {
  const dirs = (await fsp.readdir(ROOT, { withFileTypes: true })).filter(d => d.isDirectory() && !d.name.startsWith('_'));
  const out = [];
  for (const d of dirs) {
    try { const m = await readMeta(d.name); out.push({ id: d.name, titel: m.titel, vak: m.vak, aangemaakt: m.aangemaakt, delen: m.delen.length, duur: m.delen.reduce((a, p) => a + (p.duur || 0), 0), aflevering: !!m.aflevering, transcript: !!m.transcript, samenvatting: !!m.samenvatting }); } catch { }
  }
  out.sort((a, b) => (b.aangemaakt || '').localeCompare(a.aangemaakt || ''));
  res.json(out);
}));

app.post('/api/lessen', wrap(async (req, res) => {
  const vak = clean(req.body.vak) || 'Les';
  const titel = clean(req.body.titel);
  const d = new Date();
  const datum = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let base = clean(`${datum} ${vak}${titel ? ' - ' + titel : ''}`), id = base, n = 2;
  while (fs.existsSync(path.join(ROOT, id))) id = `${base} (${n++})`;
  await fsp.mkdir(path.join(ROOT, id, 'fotos'), { recursive: true });
  const meta = { titel: titel || vak, vak, aangemaakt: d.toISOString(), delen: [], markeringen: [], fotos: [], aflevering: null, transcript: null, samenvatting: null, notities: '' };
  await writeMeta(id, meta);
  res.json({ id, ...meta });
}));

// ---- studiepakket: lessen delen met StudyBuddy (D-017) ----
// ?les=<id> = één les (ook zonder samenvatting); zonder = alle lessen mét samenvatting.
async function lesAlsItem(id) {
  lesDir(id);
  const m = await readMeta(id).catch(() => { throw Object.assign(new Error('Les niet gevonden'), { status: 404 }); });
  let samenvatting = '';
  if (m.samenvatting) samenvatting = await fsp.readFile(fileIn(lesDir(id), m.samenvatting), 'utf8').catch(() => '');
  return {
    soort: 'les', id, titel: m.titel || m.vak || id, vak: m.vak || '', datum: m.aangemaakt || undefined,
    samenvatting: samenvatting.slice(0, 60000), notities: m.notities || '',
    markeringen: (m.markeringen || []).map(k => ({ tijd: k.tijd || 0, tekst: [k.deel, k.tekst].filter(Boolean).join(' · ') })),
  };
}
app.get('/api/studiepakket', wrap(async (req, res) => {
  let items = [];
  if (req.query.les) items = [await lesAlsItem(String(req.query.les))];
  else {
    const dirs = (await fsp.readdir(ROOT, { withFileTypes: true })).filter(d => d.isDirectory() && !d.name.startsWith('_'));
    for (const d of dirs) { try { const it = await lesAlsItem(d.name); if (it.samenvatting.trim()) items.push(it); } catch { } }
    items.sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || '')));
  }
  res.json(StudioPakket.maak({ app: 'SneakPeak', versie: require('./package.json').version }, items));
}));

app.get('/api/lessen/:id', wrap(async (req, res) => res.json({ id: req.params.id, ...(await readMeta(req.params.id)), map: lesDir(req.params.id) })));

app.patch('/api/lessen/:id', wrap(async (req, res) => {
  const m = await updateMeta(req.params.id, m => {
    const b = req.body;
    if (typeof b.titel === 'string') m.titel = clean(b.titel) || m.titel;
    if (typeof b.notities === 'string') m.notities = b.notities.slice(0, 20000);
    if (Array.isArray(b.volgorde)) {
      const map = new Map(m.delen.map(p => [p.bestand, p]));
      const nieuw = b.volgorde.map(f => map.get(f)).filter(Boolean);
      if (nieuw.length === m.delen.length) m.delen = nieuw;
    }
    if (b.deel && b.deel.bestand) {
      const p = m.delen.find(x => x.bestand === b.deel.bestand);
      if (p) { if (typeof b.deel.label === 'string') p.label = clean(b.deel.label); if (typeof b.deel.actief === 'boolean') p.actief = b.deel.actief; }
    }
    return m;
  });
  res.json(m);
}));

// verwijderen = verplaatsen naar _prullenbak (niets gaat definitief verloren)
app.delete('/api/lessen/:id/delen/:bestand', wrap(async (req, res) => {
  const dir = lesDir(req.params.id);
  const f = fileIn(dir, req.params.bestand);
  const bin = path.join(ROOT, '_prullenbak', req.params.id);
  await fsp.mkdir(bin, { recursive: true });
  await fsp.rename(f, path.join(bin, req.params.bestand)).catch(() => {});
  await updateMeta(req.params.id, m => { m.delen = m.delen.filter(p => p.bestand !== req.params.bestand); });
  res.json({ ok: true });
}));

// ---- opname in stukjes ----
const open = new Map(); // key les/bestand -> {seq, bytes}
app.post('/api/lessen/:id/delen', wrap(async (req, res) => {
  const id = req.params.id; lesDir(id);
  const ext = req.body.ext === 'mp4' ? 'mp4' : 'webm';
  const bestand = await updateMeta(id, m => {
    let n = m.delen.length + 1, f;
    do { f = `deel-${String(n++).padStart(2, '0')}.${ext}`; } while (m.delen.some(p => p.bestand === f) || fs.existsSync(path.join(lesDir(id), f)));
    m.delen.push({ bestand: f, label: req.body.label || '', bron: 'studio', start: new Date().toISOString(), einde: null, duur: 0, bytes: 0, actief: true, layout: req.body.layout || '' });
    return f;
  });
  await fsp.writeFile(path.join(lesDir(id), bestand), Buffer.alloc(0));
  open.set(id + '/' + bestand, { seq: -1, bytes: 0 });
  res.json({ bestand });
}));

app.post('/api/lessen/:id/delen/:bestand/stuk', express.raw({ type: () => true, limit: '300mb' }), wrap(async (req, res) => {
  const id = req.params.id, dir = lesDir(id), f = fileIn(dir, req.params.bestand);
  const key = id + '/' + req.params.bestand;
  const st = open.get(key) || { seq: -1, bytes: (await fsp.stat(f).catch(() => ({ size: 0 }))).size };
  const seq = Number(req.headers['x-seq']);
  if (Number.isFinite(seq) && seq <= st.seq) return res.json({ ok: true, dubbel: true, bytes: st.bytes });
  await fsp.appendFile(f, req.body);
  st.seq = Number.isFinite(seq) ? seq : st.seq + 1;
  st.bytes += req.body.length;
  open.set(key, st);
  res.json({ ok: true, bytes: st.bytes });
}));

app.post('/api/lessen/:id/delen/:bestand/stop', wrap(async (req, res) => {
  const id = req.params.id, best = req.params.bestand;
  const size = (await fsp.stat(fileIn(lesDir(id), best))).size;
  open.delete(id + '/' + best);
  const m = await updateMeta(id, m => {
    const p = m.delen.find(x => x.bestand === best);
    if (p) { p.einde = new Date().toISOString(); p.duur = Number(req.body.duur) || p.duur; p.bytes = size; }
    return m;
  });
  broadcastStudio({ type: 'lesGewijzigd', id });
  res.json(m);
}));

app.post('/api/lessen/:id/delen/:bestand/tussenstand', wrap(async (req, res) => {
  await updateMeta(req.params.id, m => {
    const p = m.delen.find(x => x.bestand === req.params.bestand);
    if (p) { p.duur = Number(req.body.duur) || p.duur; p.bytes = Number(req.body.bytes) || p.bytes; }
  });
  res.json({ ok: true });
}));

// ---- importeren van losse opnames (bv. video gemaakt met de gsm-camera-app) ----
app.post('/api/lessen/:id/import', wrap(async (req, res) => {
  const id = req.params.id, dir = lesDir(id);
  const orig = clean(decodeURIComponent(req.headers['x-bestandsnaam'] || 'import.mp4'));
  const ext = (path.extname(orig) || '.mp4').toLowerCase().replace(/[^.a-z0-9]/g, '');
  const bestand = await updateMeta(id, m => {
    let n = m.delen.length + 1, f;
    do { f = `deel-${String(n++).padStart(2, '0')}-import${ext}`; } while (m.delen.some(p => p.bestand === f) || fs.existsSync(path.join(dir, f)));
    m.delen.push({ bestand: f, label: orig, bron: 'import', start: new Date().toISOString(), einde: new Date().toISOString(), duur: 0, bytes: 0, actief: true });
    return f;
  });
  const target = path.join(dir, bestand);
  await new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(target);
    req.pipe(ws); ws.on('finish', resolve); ws.on('error', reject); req.on('error', reject);
  });
  const info = await probe(target);
  const size = (await fsp.stat(target)).size;
  await updateMeta(id, m => { const p = m.delen.find(x => x.bestand === bestand); if (p) { p.duur = info.duur || 0; p.bytes = size; } });
  res.json({ bestand, info });
}));

// ---- markeringen ----
app.post('/api/lessen/:id/markering', wrap(async (req, res) => {
  const mk = { tijd: Number(req.body.tijd) || 0, deel: String(req.body.deel || ''), tekst: String(req.body.tekst || '').slice(0, 300), op: new Date().toISOString() };
  await updateMeta(req.params.id, m => { m.markeringen.push(mk); });
  res.json(mk);
}));

// ---- foto's (bord vastleggen) ----
app.post('/api/lessen/:id/foto', express.raw({ type: () => true, limit: '60mb' }), wrap(async (req, res) => {
  const id = req.params.id, dir = path.join(lesDir(id), 'fotos');
  await fsp.mkdir(dir, { recursive: true });
  const soort = /^(origineel|leesbaar)$/.test(req.headers['x-soort']) ? req.headers['x-soort'] : 'origineel';
  const ext = (req.headers['content-type'] || '').includes('jpeg') ? 'jpg' : 'png';
  const basis = clean(req.headers['x-basis'] || '') || `foto-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}-${Math.random().toString(36).slice(2, 5)}`;
  const naam = `${basis}-${soort}.${ext}`;
  await fsp.writeFile(path.join(dir, naam), req.body);
  await updateMeta(id, m => {
    let f = m.fotos.find(x => x.basis === basis);
    if (!f) { f = { basis, tijd: Number(req.headers['x-tijd']) || null, bron: String(req.headers['x-bron'] || ''), op: new Date().toISOString() }; m.fotos.push(f); }
    f[soort] = 'fotos/' + naam;
  });
  broadcastStudio({ type: 'foto', les: id, basis, soort, pad: 'fotos/' + naam });
  res.json({ basis, pad: 'fotos/' + naam });
}));

// ---- samenvoegen tot aflevering ----
app.post('/api/lessen/:id/samenvoegen', wrap(async (req, res) => {
  const id = req.params.id, dir = lesDir(id);
  const formaat = req.body.formaat === 'webm' ? 'webm' : 'mp4';
  const job = startJob(id, 'samenvoegen', async job => {
    const m = await readMeta(id);
    const delen = m.delen.filter(p => p.actief !== false && fs.existsSync(path.join(dir, p.bestand)) && fs.statSync(path.join(dir, p.bestand)).size > 0);
    if (!delen.length) throw new Error('Geen opnames om samen te voegen.');
    job.bericht = 'Opnames analyseren…';
    const infos = [];
    for (const p of delen) {
      const f = path.join(dir, p.bestand);
      const info = await probe(f);
      if (!info.duur) info.duur = await exacteDuur(f) || p.duur || 0;
      infos.push({ ...info, f, p });
    }
    const totaal = infos.reduce((a, i) => a + (i.duur || 0), 0);
    const out = path.join(dir, `Aflevering - ${clean(m.titel)}.${formaat}`);
    const tmpOut = out + '.bezig.' + formaat;
    const alleStudioWebm = infos.every(i => i.p.bron === 'studio' && i.f.endsWith('.webm'));
    let gelukt = false;
    if (formaat === 'webm' && alleStudioWebm) {
      // snel: zonder hercoderen aan elkaar plakken
      job.bericht = 'Samenvoegen (snel, zonder hercoderen)…';
      const list = path.join(dir, 'concat.txt');
      await fsp.writeFile(list, infos.map(i => `file '${i.f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
      try { await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', tmpOut], totaal, v => job.voortgang = v); gelukt = true; }
      catch (e) { console.warn('Snel samenvoegen mislukt, hercoderen…', e.message); }
      await fsp.unlink(list).catch(() => {});
    }
    if (!gelukt) {
      job.bericht = formaat === 'mp4' ? 'Omzetten naar MP4 (dit kan even duren)…' : 'Hercoderen…';
      const W = 1920, H = 1080;
      const args = [], filt = [];
      let idx = 0;
      const vlabels = [];
      for (const i of infos) {
        args.push('-i', i.f);
        const fi = idx++;
        let vi = fi, ai = fi;
        // enkel audio (bv. dictafoon-opname)? zwart beeld toevoegen
        if (!i.video) { args.push('-f', 'lavfi', '-t', String(i.duur || 1), '-i', `color=c=black:s=${W}x${H}:r=30`); vi = idx++; }
        if (!i.audio) { args.push('-f', 'lavfi', '-t', String(i.duur || 1), '-i', 'anullsrc=r=48000:cl=stereo'); ai = idx++; }
        const k = vlabels.length;
        filt.push(`[${vi}:v:0]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${k}]`);
        filt.push(`[${ai}:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a${k}]`);
        vlabels.push(`[v${k}][a${k}]`);
      }
      filt.push(`${vlabels.join('')}concat=n=${vlabels.length}:v=1:a=1[v][a]`);
      args.push('-filter_complex', filt.join(';'), '-map', '[v]', '-map', '[a]');
      if (formaat === 'mp4') args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart');
      else args.push('-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '2500k', '-c:a', 'libopus', '-b:a', '96k');
      args.push(tmpOut);
      await runFfmpeg(args, totaal, v => job.voortgang = v);
    }
    await fsp.rename(tmpOut, out);
    await updateMeta(id, m => { m.aflevering = path.basename(out); m.afleveringDuur = totaal; m.afleveringDelen = infos.map(i => ({ bestand: i.p.bestand, duur: i.duur })); });
    job.bericht = 'Klaar: ' + path.basename(out);
  });
  res.json(job);
}));

// ---- transcriptie (lokaal met Whisper) ----
app.post('/api/lessen/:id/transcriberen', wrap(async (req, res) => {
  const id = req.params.id, dir = lesDir(id);
  const job = startJob(id, 'transcriptie', async job => {
    const m = await readMeta(id);
    const delen = m.delen.filter(p => p.actief !== false && fs.existsSync(path.join(dir, p.bestand)));
    if (!delen.length) throw new Error('Geen opnames gevonden.');
    await new Promise((resolve, reject) => {
      const w = spawn(process.execPath, [path.join(APP_DIR, 'lib', 'transcribe.js')], { stdio: ['pipe', 'pipe', 'pipe'] });
      w.stdin.end(JSON.stringify({ map: dir, bestanden: delen.map(p => p.bestand), model: config.whisperModel, taal: config.taal, ffmpeg: ffmpegPath, cache: path.join(APP_DIR, 'modellen') }));
      let buf = '', errTail = '';
      w.stdout.on('data', d => {
        buf += d; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          try { const msg = JSON.parse(line); if (msg.voortgang != null) job.voortgang = msg.voortgang; if (msg.bericht) job.bericht = msg.bericht; } catch { }
        }
      });
      w.stderr.on('data', d => { errTail = (errTail + d).slice(-3000); });
      w.on('close', code => code === 0 ? resolve() : reject(new Error('Transcriptie mislukt: ' + errTail.split('\n').filter(Boolean).slice(-3).join(' | '))));
      w.on('error', reject);
    });
    await updateMeta(id, m => { m.transcript = 'transcript.txt'; });
    job.bericht = 'Transcriptie klaar';
  });
  res.json(job);
}));

function samenvattingPrompt(m, transcript) {
  const mk = (m.markeringen || []).map(x => `- [${fmtTijd(x.tijd)} in ${x.deel}] ${x.tekst || '(markering)'}`).join('\n');
  return `Je bent een studieassistent. Hieronder staat de transcriptie van een les "${m.titel}" (vak: ${m.vak}). De transcriptie is automatisch gemaakt en kan fouten bevatten; verbeter duidelijke herkenningsfouten stilzwijgend, maar verzin niets dat niet gezegd is.

Maak een studiesamenvatting in het Nederlands, in Markdown, met:
1. **In één alinea** — waar ging de les over.
2. **Kernpunten** — opsomming, met tijdstip [uu:mm:ss] waar het besproken werd.
3. **Begrippen & definities** — tabel: begrip | uitleg.
4. **Uitleg stap voor stap** — van de belangrijkste onderwerpen, zodat ik het kan herhalen.
5. **Voorbeelden / code / formules** die de docent gaf.
6. **Taken, deadlines & examentips** — alles wat de docent zegt over opdrachten, examen of "dit moeten jullie kennen".
7. **Oefenvragen** — 5 vragen met kort antwoord.
8. **Onduidelijk** — stukken die in de transcriptie onverstaanbaar of tegenstrijdig waren.

${mk ? 'Markeringen die ik tijdens de les zette (extra belangrijk):\n' + mk + '\n\n' : ''}${m.notities ? 'Mijn eigen notities:\n' + m.notities + '\n\n' : ''}--- TRANSCRIPTIE ---
${transcript}`;
}

app.get('/api/lessen/:id/samenvatting-prompt', wrap(async (req, res) => {
  const m = await readMeta(req.params.id);
  const t = await fsp.readFile(path.join(lesDir(req.params.id), 'transcript.txt'), 'utf8').catch(() => null);
  if (!t) return res.status(400).json({ fout: 'Maak eerst een transcriptie.' });
  res.json({ prompt: samenvattingPrompt(m, t) });
}));

app.post('/api/lessen/:id/samenvatten', wrap(async (req, res) => {
  const id = req.params.id;
  if (!apiSleutel()) return res.status(400).json({ fout: 'Geen Claude API-sleutel ingesteld in config.json. Gebruik "Prompt kopiëren" en plak die in Claude.' });
  const job = startJob(id, 'samenvatting', async job => {
    const m = await readMeta(id);
    const t = await fsp.readFile(path.join(lesDir(id), 'transcript.txt'), 'utf8').catch(() => null);
    if (!t) throw new Error('Maak eerst een transcriptie.');
    job.bericht = 'Claude vat samen…'; job.voortgang = 0.3;
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiSleutel(), 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: config.claudeModel, max_tokens: 8000, messages: [{ role: 'user', content: samenvattingPrompt(m, t) }] })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Claude API: ' + (data.error && data.error.message || r.status));
    const tekst = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
    await fsp.writeFile(path.join(lesDir(id), 'samenvatting.md'), `# ${m.titel}\n\n${tekst}\n`);
    await updateMeta(id, m => { m.samenvatting = 'samenvatting.md'; });
  });
  res.json(job);
}));

app.post('/api/lessen/:id/samenvatting', wrap(async (req, res) => {
  // handmatig geplakte samenvatting opslaan
  const tekst = String(req.body.tekst || '');
  await fsp.writeFile(path.join(lesDir(req.params.id), 'samenvatting.md'), tekst);
  await updateMeta(req.params.id, m => { m.samenvatting = 'samenvatting.md'; });
  res.json({ ok: true });
}));

app.get('/api/jobs', (req, res) => res.json([...jobs.values()].filter(j => !req.query.les || j.les === req.query.les)));
app.get('/api/jobs/:id', (req, res) => { const j = jobs.get(req.params.id); j ? res.json(j) : res.status(404).json({ fout: 'onbekend' }); });

app.post('/api/lessen/:id/openmap', wrap(async (req, res) => {
  const dir = lesDir(req.params.id);
  if (process.platform === 'win32') spawn('explorer', [dir], { detached: true });
  else if (process.platform === 'darwin') spawn('open', [dir], { detached: true });
  else spawn('xdg-open', [dir], { detached: true }).on('error', () => {});
  res.json({ ok: true });
}));

// ---------- signalisatie (WebSocket) ----------
const studios = new Set();
let gsm = null;
function broadcastStudio(msg) { const s = JSON.stringify(msg); for (const c of studios) if (c.readyState === 1) c.send(s); }
function sendGsm(msg) { if (gsm && gsm.readyState === 1) gsm.send(JSON.stringify(msg)); }

// Handdruk controleren vóór de verbinding bestaat (LR-01):
// - studiopoort: Host/Origin/Fetch-metadata + sessietoken, en alleen rol=studio;
// - gsm-poort: gsm-sleutel, Origin van dezelfde site (of de eigen tunnel), en alleen rol=gsm.
function wsToegestaan(req, soort) {
  const url = new URL(req.url, 'http://x');
  const rol = url.searchParams.get('rol');
  if (soort === 'studio') {
    if (rol !== 'studio') return false;
    return beveiliging.controleerStudioVerzoek({ method: 'GET', path: '/ws', headers: req.headers }, { poort: config.studioPoort, token: STUDIO_TOKEN }).ok;
  }
  const k = url.searchParams.get('k') || beveiliging.leesCookie(req.headers.cookie, 'lr');
  return rol === 'gsm' && beveiliging.gelijkGeheim(String(k || ''), config.gsmSleutel)
    && beveiliging.gsmOriginOk(req.headers.origin, req.headers.host, [tunnel.url, tunnel.kandidaat]);
}
function attachWS(server, soort) {
  const wss = new WebSocketServer({ server, path: '/ws', verifyClient: info => wsToegestaan(info.req, soort) });
  wss.on('connection', (ws, req) => {
    const rol = soort === 'gsm' ? 'gsm' : 'studio';
    ws.isAlive = true; ws.on('pong', () => ws.isAlive = true);
    if (rol === 'gsm') {
      if (gsm && gsm !== ws) { try { gsm.close(4000, 'vervangen'); } catch { } }
      gsm = ws;
      broadcastStudio({ type: 'gsm-status', verbonden: true, info: String(req.headers['user-agent'] || '').slice(0, 200) });
      ws.on('message', (d, binair) => {
        if (binair) { for (const c of studios) if (c.readyState === 1 && c.bufferedAmount < 32e6) c.send(d, { binary: true }); return; }
        let m; try { m = JSON.parse(d); } catch { return; } broadcastStudio({ ...m, van: 'gsm' });
      });
      ws.on('close', () => { if (gsm === ws) { gsm = null; broadcastStudio({ type: 'gsm-status', verbonden: false }); } });
    } else {
      studios.add(ws);
      ws.send(JSON.stringify({ type: 'gsm-status', verbonden: !!gsm }));
      sendGsm({ type: 'hallo', van: 'studio' }); // gsm opnieuw laten verbinden met deze studio
      ws.on('message', d => { let m; try { m = JSON.parse(d); } catch { return; } sendGsm({ ...m, van: 'studio' }); });
      ws.on('close', () => studios.delete(ws));
    }
  });
  setInterval(() => { for (const c of wss.clients) { if (!c.isAlive) { c.terminate(); continue; } c.isAlive = false; try { c.ping(); } catch { } } }, 15000);
}

// ---------- start ----------
async function certificaat() {
  const kp = path.join(APP_DIR, 'cert', 'key.pem'), cp = path.join(APP_DIR, 'cert', 'cert.pem');
  if (fs.existsSync(kp) && fs.existsSync(cp)) return { key: fs.readFileSync(kp), cert: fs.readFileSync(cp) };
  const selfsigned = require('selfsigned');
  const ips = lanIPs().map(i => ({ type: 7, ip: i.ip }));
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'LesRecorder' }], {
    days: 3650, keySize: 2048, algorithm: 'sha256',
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...ips] }]
  });
  fs.mkdirSync(path.dirname(kp), { recursive: true });
  fs.writeFileSync(kp, pems.private); fs.writeFileSync(cp, pems.cert);
  return { key: pems.private, cert: pems.cert };
}

(async () => {
  const cert = await certificaat();
  const studioServer = http.createServer(app);
  const gsmServer = https.createServer(cert, app);
  attachWS(studioServer, 'studio'); attachWS(gsmServer, 'gsm');
  studioServer.listen(config.studioPoort, '127.0.0.1');
  gsmServer.listen(config.gsmPoort, '0.0.0.0');
  const studioUrl = `http://localhost:${config.studioPoort}`;
  console.log('\n  ==============================================');
  console.log('   SneakPeak draait');
  console.log('   Studio (laptop):  ' + studioUrl);
  for (const i of lanIPs().slice(0, 2)) console.log(`   Gsm (${i.naam}):  https://${i.ip}:${config.gsmPoort}/gsm?k=${config.gsmSleutel}`);
  console.log('   Opnames worden bewaard in: ' + ROOT);
  console.log('   Sluit dit venster om te stoppen.');
  console.log('  ==============================================\n');
  if (config.internetKoppeling) startTunnel();
  if (config.browserOpenen && !process.env.GEEN_BROWSER) {
    if (process.platform === 'win32') exec(`start "" "${studioUrl}"`);
    else if (process.platform === 'darwin') exec(`open "${studioUrl}"`);
  }
})();
