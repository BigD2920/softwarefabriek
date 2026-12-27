'use strict';
// Integratietests: start de echte server.js in een tijdelijke kopie (eigen poorten, eigen opslagmap)
// en test toegangscontrole (LR-01..LR-03, LR-06) en de belangrijkste bestaande functies (regressie).
// Vereist: npm install (ffmpeg en het spraakmodel zijn hier niet nodig).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const { spawn } = require('child_process');
const WebSocket = require('ws');

const APP = path.join(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lr-test-'));
const APPKOPIE = path.join(TMP, 'app'), OPSLAG = path.join(TMP, 'opslag');
const SP = 20000 + Math.floor(Math.random() * 20000), GP = SP + 1;
let proc, token, sleutel;

function kopieer(van, naar) {
  fs.mkdirSync(naar, { recursive: true });
  for (const e of fs.readdirSync(van, { withFileTypes: true })) {
    if (['node_modules', 'test', 'config.json', 'cert', '.studio-token', 'modellen'].includes(e.name)) continue;
    const a = path.join(van, e.name), b = path.join(naar, e.name);
    e.isDirectory() ? kopieer(a, b) : fs.copyFileSync(a, b);
  }
}

function verzoek(poort, pad, { method = 'GET', headers = {}, body, tls = false } = {}) {
  return new Promise((resolve, reject) => {
    const mod = tls ? https : http;
    const r = mod.request({ host: '127.0.0.1', port: poort, path: pad, method, rejectUnauthorized: false,
      headers: { host: `localhost:${poort}`, ...headers } }, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => { let json = null; try { json = JSON.parse(d); } catch { } resolve({ status: res.statusCode, headers: res.headers, tekst: d, json }); });
    });
    r.on('error', reject);
    if (body !== undefined) r.write(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
    r.end();
  });
}
const studio = (pad, o = {}) => verzoek(SP, pad, { ...o, headers: { 'x-lr-token': token, ...(o.headers || {}) } });
const studioJson = (pad, body, method = 'POST') => studio(pad, { method, body, headers: { 'content-type': 'application/json' } });

function wsOpen(url, headers) {
  return new Promise(resolve => {
    const ws = new WebSocket(url, { headers, rejectUnauthorized: false });
    const t = setTimeout(() => { ws.terminate(); resolve({ ok: false }); }, 4000);
    ws.on('open', () => { clearTimeout(t); resolve({ ok: true, ws }); });
    ws.on('error', () => { clearTimeout(t); resolve({ ok: false }); });
    ws.on('unexpected-response', () => { clearTimeout(t); resolve({ ok: false }); });
  });
}

test.before(async () => {
  kopieer(APP, APPKOPIE);
  fs.symlinkSync(path.join(APP, 'node_modules'), path.join(APPKOPIE, 'node_modules'), 'junction');
  fs.writeFileSync(path.join(APPKOPIE, 'config.json'), JSON.stringify({ studioPoort: SP, gsmPoort: GP, opslagMap: OPSLAG, browserOpenen: false }));
  proc = spawn(process.execPath, ['server.js'], { cwd: APPKOPIE, env: { ...process.env, GEEN_BROWSER: '1', ANTHROPIC_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; proc.stdout.on('data', d => log += d); proc.stderr.on('data', d => log += d);
  for (let i = 0; i < 100; i++) {
    await new Promise(r => setTimeout(r, 150));
    if (/SneakPeak draait/.test(log)) break;
  }
  assert.match(log, /SneakPeak draait/, 'server start niet:\n' + log);
  token = fs.readFileSync(path.join(APPKOPIE, '.studio-token'), 'utf8').trim();
  sleutel = JSON.parse(fs.readFileSync(path.join(APPKOPIE, 'config.json'), 'utf8')).gsmSleutel;
});
test.after(() => { if (proc) proc.kill(); fs.rmSync(TMP, { recursive: true, force: true }); });

test('sessietoken: 64 hex-tekens, niet in config.json', () => {
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(fs.readFileSync(path.join(APPKOPIE, 'config.json'), 'utf8'), new RegExp(token));
});

test('LR-02: API en opnames zonder token geweigerd (401)', async () => {
  for (const p of ['/api/info', '/api/lessen', '/gsm/tunnel', '/media/x/y.webm', '/api/jobs'])
    assert.equal((await verzoek(SP, p)).status, 401, p);
  assert.equal((await verzoek(SP, '/api/lessen', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' })).status, 401);
});

test('LR-02: DNS-rebinding (vreemde Host) geweigerd, ook met token', async () => {
  assert.equal((await studio('/api/info', { headers: { host: `evil.example:${SP}` } })).status, 403);
});

test('LR-02: cross-site POST geweigerd, ook met geldige cookie', async () => {
  const r = await verzoek(SP, '/api/lessen', { method: 'POST', body: '{}', headers: { 'content-type': 'text/plain', origin: 'https://evil.example', cookie: 'lrs=' + token } });
  assert.equal(r.status, 403);
  const r2 = await verzoek(SP, '/api/lessen/x/openmap', { method: 'POST', headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors', cookie: 'lrs=' + token } });
  assert.equal(r2.status, 403);
});

test('studiopagina zet sessiecookie (HttpOnly, SameSite=Strict) en cookie geeft toegang', async () => {
  const r = await verzoek(SP, '/', { headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' } });
  assert.equal(r.status, 200);
  const c = String(r.headers['set-cookie']);
  assert.match(c, new RegExp(`lrs=${token}`)); assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/);
  const r2 = await verzoek(SP, '/api/lessen', { headers: { cookie: 'lrs=' + token, origin: `http://localhost:${SP}`, 'sec-fetch-site': 'same-origin' } });
  assert.equal(r2.status, 200);
});

test('LR-01: studio-WebSocket vraagt token en juiste Origin', async () => {
  const url = `ws://127.0.0.1:${SP}/ws?rol=studio`;
  const host = `localhost:${SP}`, eigen = `http://localhost:${SP}`;
  assert.equal((await wsOpen(url, { host, origin: eigen })).ok, false, 'zonder cookie');
  assert.equal((await wsOpen(url, { host, origin: 'https://evil.example', cookie: 'lrs=' + token })).ok, false, 'vreemde origin');
  assert.equal((await wsOpen(`ws://127.0.0.1:${SP}/ws?rol=gsm`, { host, origin: eigen, cookie: 'lrs=' + token })).ok, false, 'gsm-rol op studiopoort');
  const goed = await wsOpen(url, { host, origin: eigen, cookie: 'lrs=' + token });
  assert.equal(goed.ok, true, 'geldige studio');
  goed.ws.close();
});

test('gsm-poort: sleutel vereist, alleen gsm-routes', async () => {
  const o = { tls: true };
  assert.equal((await verzoek(GP, '/gsm', o)).status, 403);
  assert.equal((await verzoek(GP, `/gsm?k=${sleutel}`, o)).status, 200);
  assert.equal((await verzoek(GP, `/api/lessen?k=${sleutel}`, o)).status, 403);
  assert.equal((await verzoek(GP, `/media/x?k=${sleutel}`, o)).status, 403);
});

test('LR-01: gsm-WebSocket vraagt sleutel en Origin van dezelfde site; beeld komt bij de studio aan', async () => {
  const host = `127.0.0.1:${GP}`, eigen = `https://127.0.0.1:${GP}`;
  assert.equal((await wsOpen(`wss://127.0.0.1:${GP}/ws?rol=gsm`, { host, origin: eigen })).ok, false, 'zonder sleutel');
  assert.equal((await wsOpen(`wss://127.0.0.1:${GP}/ws?rol=gsm&k=${sleutel}`, { host, origin: 'https://evil.example' })).ok, false, 'vreemde origin');
  assert.equal((await wsOpen(`wss://127.0.0.1:${GP}/ws?rol=studio&k=${sleutel}`, { host, origin: eigen })).ok, false, 'studio-rol op gsm-poort');
  const st = await wsOpen(`ws://127.0.0.1:${SP}/ws?rol=studio`, { host: `localhost:${SP}`, origin: `http://localhost:${SP}`, cookie: 'lrs=' + token });
  const g = await wsOpen(`wss://127.0.0.1:${GP}/ws?rol=gsm&k=${sleutel}`, { host, origin: eigen });
  assert.equal(g.ok, true);
  const ontvangen = new Promise(resolve => st.ws.on('message', (d, bin) => { if (bin) resolve(Buffer.from(d)); }));
  setTimeout(() => g.ws.send(Buffer.from([1, 2, 3]), { binary: true }), 200);
  assert.deepEqual([...await ontvangen], [1, 2, 3]);
  g.ws.close(); st.ws.close();
});

test('regressie: les maken, opnemen in stukjes, stoppen, afspelen, foto via gsm', async () => {
  const les = (await studioJson('/api/lessen', { vak: 'Test', titel: 'Regressie' })).json;
  assert.ok(les.id.includes('Test - Regressie'));
  const id = encodeURIComponent(les.id);
  const { bestand } = (await studioJson(`/api/lessen/${id}/delen`, { ext: 'webm' })).json;
  assert.equal(bestand, 'deel-01.webm');
  for (const [seq, stuk] of [[0, 'abc'], [1, 'def'], [1, 'def']]) {
    const r = await studio(`/api/lessen/${id}/delen/${bestand}/stuk`, { method: 'POST', body: stuk, headers: { 'x-seq': String(seq), 'content-type': 'application/octet-stream' } });
    assert.equal(r.status, 200);
  }
  const m = (await studioJson(`/api/lessen/${id}/delen/${bestand}/stop`, { duur: 3 })).json;
  assert.equal(m.delen[0].bytes, 6, 'dubbel stukje mag niet twee keer geschreven worden');
  assert.equal((await studio(`/media/${id}/${bestand}`)).tekst, 'abcdef');
  assert.equal((await verzoek(SP, `/media/${id}/${bestand}`)).status, 401);
  const lijst = (await studio('/api/lessen')).json;
  assert.equal(lijst.length, 1); assert.equal(lijst[0].delen, 1);
  const f = await verzoek(GP, `/api/lessen/${id}/foto?k=${sleutel}`, { tls: true, method: 'POST', body: Buffer.from('jpg'), headers: { 'content-type': 'image/jpeg', 'x-soort': 'origineel', 'x-basis': 'bord1' } });
  assert.equal(f.status, 200);
  assert.equal(f.json.pad, 'fotos/bord1-origineel.jpg');
});

test('padvalidatie blijft werken', async () => {
  assert.equal((await studio('/api/lessen/..%2F..%2Fetc')).status, 400);
  assert.equal((await studio('/api/lessen/x/delen/..%2F..%2Fconfig.json', { method: 'DELETE' })).status, 400);
});

test('/api/info verraadt geen API-sleutel', async () => {
  const i = (await studio('/api/info')).json;
  assert.equal(i.claude, false);
  assert.ok(Array.isArray(i.gsm));
});

test('LR-03: nieuwe gsm-sleutel maakt de oude ongeldig', async () => {
  const r = await studio('/api/gsm/nieuwe-sleutel', { method: 'POST' });
  assert.equal(r.status, 200);
  const nieuw = JSON.parse(fs.readFileSync(path.join(APPKOPIE, 'config.json'), 'utf8')).gsmSleutel;
  assert.notEqual(nieuw, sleutel);
  assert.equal((await verzoek(GP, `/gsm?k=${sleutel}`, { tls: true })).status, 403);
  assert.equal((await verzoek(GP, `/gsm`, { tls: true, headers: { cookie: 'lr=' + sleutel } })).status, 403, 'oude cookie');
  assert.equal((await verzoek(GP, `/gsm?k=${nieuw}`, { tls: true })).status, 200);
  sleutel = nieuw;
});

test('LR-06: limiet op foto-uploads via de gsm', async () => {
  const les = (await studioJson('/api/lessen', { vak: 'Limiet' })).json;
  let geweigerd = false;
  for (let i = 0; i < 125 && !geweigerd; i++) {
    const r = await verzoek(GP, `/api/lessen/${encodeURIComponent(les.id)}/foto?k=${sleutel}`, { tls: true, method: 'POST', body: 'x', headers: { 'content-type': 'image/jpeg' } });
    if (r.status === 429) geweigerd = true;
  }
  assert.equal(geweigerd, true);
});

test('studiepakket: lessen delen met StudyBuddy (D-017)', async () => {
  const Pakket = require('../lib/studiepakket');
  const les = (await studioJson('/api/lessen', { vak: 'Webtechnologie', titel: 'Flexbox' })).json;
  const zonder = (await studioJson('/api/lessen', { vak: 'C#', titel: 'Zonder samenvatting' })).json;
  assert.equal((await studioJson(`/api/lessen/${encodeURIComponent(les.id)}/samenvatting`, { tekst: '## Kern\n- **flex** <b>x</b>' })).status, 200);
  await studioJson(`/api/lessen/${encodeURIComponent(les.id)}/markering`, { tijd: 75, deel: 'deel-01.webm', tekst: 'examen' });
  // één les
  let r = await studio(`/api/studiepakket?les=${encodeURIComponent(les.id)}`);
  assert.equal(r.status, 200);
  let p = Pakket.lees(r.tekst);
  assert.ok(p.ok, p.fout);
  assert.equal(p.pakket.bron.app, 'SneakPeak');
  assert.equal(p.items.length, 1);
  assert.equal(p.items[0].titel, 'Flexbox');
  assert.equal(p.items[0].vak, 'Webtechnologie');
  assert.match(p.items[0].samenvatting, /\*\*flex\*\*/);
  assert.equal(p.items[0].markeringen[0].tijd, 75);
  assert.match(p.items[0].markeringen[0].tekst, /examen/);
  // één les zonder samenvatting mag ook
  r = await studio(`/api/studiepakket?les=${encodeURIComponent(zonder.id)}`);
  assert.equal(Pakket.lees(r.tekst).items[0].samenvatting, '');
  // alle: alleen lessen met samenvatting
  p = Pakket.lees((await studio('/api/studiepakket')).tekst);
  assert.ok(p.items.some(i => i.id === les.id));
  assert.ok(!p.items.some(i => i.id === zonder.id));
  // fouten en toegang
  assert.equal((await studio('/api/studiepakket?les=bestaat-niet')).status, 404);
  assert.equal((await studio('/api/studiepakket?les=..%2F..%2Fetc')).status, 400);
  assert.notEqual((await verzoek(SP, '/api/studiepakket')).status, 200, 'zonder token geweigerd');
});

test('lib/studiepakket.js is gelijk aan studio-kit/onderdelen (indien aanwezig)', () => {
  const bron = path.join(APP, '..', '..', '..', 'studio-kit', 'onderdelen', 'studiepakket', 'studiepakket.js');
  if (!fs.existsSync(bron)) return;
  assert.equal(fs.readFileSync(path.join(APP, 'lib', 'studiepakket.js'), 'utf8'), fs.readFileSync(bron, 'utf8'));
});
