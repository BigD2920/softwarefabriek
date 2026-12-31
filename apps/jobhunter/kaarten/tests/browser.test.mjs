// Echte Chromium-browsertest voor apps/jobhunter/kaarten/kaarten.html (#550).
// Zonder externe npm-pakketten: gebruikt Node 22 HTTP + WebSocket over Chrome DevTools Protocol (CDP).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const JOBHUNTER_ROOT = path.resolve(import.meta.dirname, '..', '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function vindBrowser() {
  const kandidaten = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  return kandidaten.find((p) => fs.existsSync(p)) || null;
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const rel = path.normalize(reqPath).replace(/^([/\\])+/, '');
      const full = path.resolve(JOBHUNTER_ROOT, rel);
      if (!full.startsWith(JOBHUNTER_ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Niet gevonden');
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function startBrowser(exe) {
  const profiel = fs.mkdtempSync(path.join(os.tmpdir(), 'jh-kaarten-cdp-'));
  const proc = spawn(
    exe,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--remote-debugging-port=0',
      `--user-data-dir=${profiel}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let tekst = '';
    const timer = setTimeout(() => reject(new Error('Browser gaf geen DevTools-adres binnen 15s')), 15_000);
    const kijk = (chunk) => {
      tekst += chunk.toString('utf8');
      const m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(tekst);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    proc.stderr.on('data', kijk);
    proc.stdout.on('data', kijk);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Browser stopte onverwacht met code ${code}: ${tekst.slice(-400)}`));
    });
  });

  const port = new URL(wsUrl).port;
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((ok, err) => {
    ws.addEventListener('open', ok, { once: true });
    ws.addEventListener('error', err, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  const events = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) {
      events.push(msg);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'JS-fout');
    }
    return r.result?.value;
  };

  const sluit = async () => {
    try { ws.close(); } catch {}
    try { proc.kill('SIGKILL'); } catch {}
    await new Promise((r) => setTimeout(r, 200));
    try { fs.rmSync(profiel, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch {}
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  return { send, evalJs, events, sluit };
}

async function wachtOp(fn, maxMs = 5000) {
  const eind = Date.now() + maxMs;
  while (Date.now() < eind) {
    const v = await fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('Wachten op voorwaarde in browser verliep');
}

const browserPad = vindBrowser();

test('browsertest op 360px en 390px: kaarten laden, beste eerst, mail leesbaar, knoppen onder in beeld, 0 consolefouten', { skip: !browserPad }, async () => {
  const { server, baseUrl } = await startStaticServer();
  let browser = null;
  const shotDir = process.env.SCREENSHOT_DIR || null;
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

  try {
    browser = await startBrowser(browserPad);
    for (const [naam, width, height] of [
      ['360px', 360, 800],
      ['390px', 390, 844],
    ]) {
      browser.events.length = 0;
      await browser.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: true,
      });

      await browser.send('Page.navigate', { url: `${baseUrl}/kaarten/kaarten.html` });
      await wachtOp(() => browser.evalJs(`document.querySelectorAll('.k-card').length >= 3`));

      // Controleer 0 console-/paginafouten
      const foutEvents = browser.events.filter(
        (e) =>
          e.method === 'Runtime.exceptionThrown' ||
          (e.method === 'Runtime.consoleAPICalled' && e.params?.type === 'error') ||
          (e.method === 'Log.entryAdded' && e.params?.entry?.level === 'error'),
      );
      assert.equal(foutEvents.length, 0, `${naam}: onverwachte consolefouten: ${JSON.stringify(foutEvents)}`);

      // Controleer volgorde (beste eerst: demo-103 score 8 -> demo-101 score 7 -> demo-102 score 5), geen overflow, geen null/undefined
      const overzicht = await browser.evalJs(`(() => {
        const cards = [...document.querySelectorAll('.k-card')].map((c) => ({
          id: c.dataset.id,
          titel: c.querySelector('h2')?.textContent,
          score: c.querySelector('.k-score')?.textContent,
          reistijd: c.querySelector('.k-reistijd')?.textContent,
          gemeente: c.querySelector('.k-gemeente')?.textContent,
        }));
        const balk = document.getElementById('k-actiebalk').getBoundingClientRect();
        return {
          cards,
          tekst: document.body.innerText,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          balkZichtbaar: balk.bottom <= window.innerHeight + 1 && balk.height >= 48,
          sync: document.getElementById('k-sync')?.textContent,
        };
      })()`);

      assert.equal(overzicht.overflow, false, `${naam}: geen horizontaal scrollen`);
      assert.equal(overzicht.balkZichtbaar, true, `${naam}: knoppenbalk zichtbaar onder in beeld`);
      assert.equal(overzicht.sync, 'Gelijk');
      assert.deepEqual(overzicht.cards.map((c) => c.id), ['demo-103', 'demo-101', 'demo-102']);
      assert.equal(overzicht.cards[0].reistijd, '15 min');
      assert.equal(overzicht.cards[0].gemeente, 'Leuven');
      assert.doesNotMatch(overzicht.tekst, /\b(null|undefined)\b/i, `${naam}: geen null/undefined zichtbaar`);

      if (shotDir && naam === '360px') {
        const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(shotDir, 'kaarten-360-overzicht.png'), Buffer.from(data, 'base64'));
      }

      // Open de mail van demo-101 en controleer dat de brief leesbaar is én de knoppen onder in beeld blijven
      await browser.evalJs(`document.querySelector('.k-card[data-id="demo-101"]').click()`);
      const detail = await browser.evalJs(`(() => {
        const d = document.getElementById('k-detail');
        const balk = document.getElementById('k-actiebalk').getBoundingClientRect();
        return {
          open: !d.classList.contains('hidden'),
          brief: document.getElementById('k-detail-brief')?.textContent,
          link: document.querySelector('#k-detail-link-wrap a')?.href || null,
          balkZichtbaar: balk.bottom <= window.innerHeight + 1,
          knoppen: ['k-btn-goed', 'k-btn-af', 'k-btn-later'].map((id) => {
            const r = document.getElementById(id).getBoundingClientRect();
            return r.width > 0 && r.height >= 48 && r.bottom <= window.innerHeight + 1;
          }),
        };
      })()`);

      assert.equal(detail.open, true, `${naam}: mailpaneel is open`);
      assert.equal(detail.brief, 'Verzonnen begeleidende brief.');
      assert.equal(detail.link, 'https://example.invalid/v/101');
      assert.equal(detail.balkZichtbaar, true, `${naam}: knoppenbalk zichtbaar bij open mail`);
      assert.deepEqual(detail.knoppen, [true, true, true]);

      if (shotDir && naam === '390px') {
        const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(shotDir, 'kaarten-390-mail.png'), Buffer.from(data, 'base64'));
      }

      // Sluit detail, open demo-102 (brief is null -> "nog geen mail")
      await browser.evalJs(`document.getElementById('k-detail-sluit').click(); document.querySelector('.k-card[data-id="demo-102"]').click();`);
      const leegBrief = await browser.evalJs(`document.getElementById('k-detail-brief')?.textContent`);
      assert.equal(leegBrief, 'nog geen mail');

      // Sluit detail en test twee snelle beslissingen + ongedaan maken van precies de eerste (demo-103)
      await browser.evalJs(`document.getElementById('k-detail-sluit').click();`);
      await browser.evalJs(`document.querySelector('.k-card[data-id="demo-103"]').click(); document.getElementById('k-btn-goed').click();`);
      await browser.evalJs(`document.getElementById('k-btn-af').click();`);
      const naTwee = await browser.evalJs(`({
        undoIds: [...document.querySelectorAll('.k-undo-knop')].map((b) => b.dataset.undoId),
        openIds: [...document.querySelectorAll('.k-card')].map((c) => c.dataset.id),
      })`);
      assert.deepEqual(naTwee.undoIds, ['demo-103', 'demo-101']);
      assert.deepEqual(naTwee.openIds, ['demo-102']);

      // Maak alleen demo-103 ongedaan -> demo-103 komt bovenaan terug, demo-101 blijft in de wachtrij
      await browser.evalJs(`document.querySelector('.k-undo-knop[data-undo-id="demo-103"]').click();`);
      const naUndo = await browser.evalJs(`({
        undoIds: [...document.querySelectorAll('.k-undo-knop')].map((b) => b.dataset.undoId),
        openIds: [...document.querySelectorAll('.k-card')].map((c) => c.dataset.id),
      })`);
      assert.deepEqual(naUndo.undoIds, ['demo-101']);
      assert.deepEqual(naUndo.openIds, ['demo-103', 'demo-102']);

      // beforeunload waarschuwt zolang demo-101 nog wacht en wist de timer niet stilzwijgend
      const voorSluiten = await browser.evalJs(`(() => {
        const ev = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(ev);
        return {
          gewaarschuwd: ev.defaultPrevented,
          undoNogAanwezig: !!document.querySelector('.k-undo-knop[data-undo-id="demo-101"]'),
        };
      })()`);
      assert.equal(voorSluiten.gewaarschuwd, true, `${naam}: beforeunload moet waarschuwen bij openstaande beslissing`);
      assert.equal(voorSluiten.undoNogAanwezig, true, `${naam}: beforeunload mag wachtende beslissing niet stilzwijgend weggooien`);

      // Maak ook demo-101 ongedaan -> daarna geen waarschuwing meer bij beforeunload
      await browser.evalJs(`document.querySelector('.k-undo-knop[data-undo-id="demo-101"]').click();`);
      const leegSluiten = await browser.evalJs(`(() => {
        const ev = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(ev);
        return ev.defaultPrevented;
      })()`);
      assert.equal(leegSluiten, false, `${naam}: zonder wachtende beslissing geen beforeunload-waarschuwing`);
    }

    // Extra browsercheck: Mail zonder brief schakelt Goedkeuren uit, en ontbrekende score/reistijd tonen nette teksten
    await browser.send('Page.navigate', { url: 'about:blank' });
    const scriptId1 = (
      await browser.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
          Object.defineProperty(window, 'JHKaartenBron', {
            configurable: true,
            get() {
              if (!window.__customBron && window.JHNepBron) {
                window.__customBron = window.JHNepBron.maakNepBron({
                  items: [
                    { id: 'm-leeg', soort: 'Sollicitatie', versie: 'v1', titel: 'Bediende Mail', bedrijf: 'Test NV', gemeente: 'Antwerpen', reistijd_min: null, loon_van: null, loon_tot: null, kanaal: 'Mail', score: null, deadline: null, status: 'concept_wacht', brief: null, link: null, notitie: null, geschiedenis: [] }
                  ]
                });
              }
              return window.__customBron;
            }
          });
        `,
      })
    ).identifier;
    await browser.send('Page.navigate', { url: `${baseUrl}/kaarten/kaarten.html` });
    await wachtOp(() => browser.evalJs(`document.querySelectorAll('.k-card').length === 1`));
    const mailLeeg = await browser.evalJs(`({
      score: document.querySelector('.k-score')?.textContent,
      reistijd: document.querySelector('.k-reistijd')?.textContent,
      goedDisabled: document.getElementById('k-btn-goed').disabled,
      reden: document.getElementById('k-actie-reden')?.textContent,
      tekst: document.body.innerText,
    })`);
    assert.equal(mailLeeg.score, 'score onbekend');
    assert.equal(mailLeeg.reistijd, 'reistijd onbekend');
    assert.equal(mailLeeg.goedDisabled, true, 'Goedkeuren moet uitgeschakeld zijn bij kanaal Mail zonder brief');
    assert.match(mailLeeg.reden, /Nog geen mail/i);
    assert.doesNotMatch(mailLeeg.tekst, /\b(null|undefined)\b/i);
    await browser.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId1 });

    // Extra browsercheck 2: echte mobiel/sync/bron.js autoverversing vernieuwt kaarten + noodstop/alleen_lezen,
    // en lokale VERANDERD tijdens de 10s-timer behoudt de nieuwe versie op het scherm.
    await browser.send('Page.navigate', { url: 'about:blank' });
    const scriptId2 = (
      await browser.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
          window.JHKaartenWachttijdMs = 220;
          window.__serverStand = {
            noodstop: false,
            alleen_lezen: false,
            items: [
              { id: 's-1', soort: 'Sollicitatie', versie: 'v1', titel: 'Oude stand', bedrijf: 'Sync NV', gemeente: 'Gent', reistijd_min: 20, loon_van: 2500, loon_tot: 2800, kanaal: 'site', score: 8, deadline: '2027-02-01', status: 'concept_wacht', brief: 'Brief tekst', link: 'https://example.invalid/s1', notitie: null, geschiedenis: [] }
            ],
          };
          Object.defineProperty(window, 'JHKaartenBron', {
            configurable: true,
            get() {
              if (!window.__syncBron && window.JHSyncBron) {
                const opslagData = {};
                const opslag = {
                  getItem: (k) => (k in opslagData ? opslagData[k] : null),
                  setItem: (k, v) => { opslagData[k] = String(v); },
                };
                window.__syncBron = window.JHSyncBron.maakBron({
                  adres: 'https://sync.example.invalid/exec',
                  opslag,
                  krijgSleutel: () => 'test-sleutel',
                  verversMs: 80,
                  fetchFn: async (_adres, init) => {
                    const body = JSON.parse(init.body);
                    if (body.actie === 'lijst') {
                      return {
                        ok: true,
                        json: async () => ({
                          ok: true,
                          noodstop: window.__serverStand.noodstop,
                          alleen_lezen: window.__serverStand.alleen_lezen,
                          gelezen_op: '2026-12-31T02:00:00.000Z',
                          items: JSON.parse(JSON.stringify(window.__serverStand.items)),
                        }),
                      };
                    }
                    return { ok: true, json: async () => ({ ok: true }) };
                  },
                });
              }
              return window.__syncBron;
            }
          });
        `,
      })
    ).identifier;
    await browser.send('Page.navigate', { url: `${baseUrl}/kaarten/kaarten.html` });
    await wachtOp(() => browser.evalJs(`document.querySelector('.k-card h2')?.textContent === 'Oude stand'`));

    // Plan goedkeuren (220ms) en laat server intussen v2 + nieuwe titel leveren via de autoverversing (80ms)
    await browser.evalJs(`
      document.getElementById('k-btn-goed').click();
      window.__serverStand.items[0].versie = 'v2';
      window.__serverStand.items[0].titel = 'Nieuwe stand van server';
    `);
    await wachtOp(() => browser.evalJs(`document.querySelector('.k-card h2')?.textContent === 'Nieuwe stand van server'`), 4000);
    const naAutoVervers = await browser.evalJs(`({
      titel: document.querySelector('.k-card h2')?.textContent,
      banner: document.getElementById('k-banner')?.textContent,
    })`);
    assert.equal(naAutoVervers.titel, 'Nieuwe stand van server', 'autoverversing + lokale VERANDERD behoudt de nieuwe titel');
    assert.match(naAutoVervers.banner, /aangepast/i);

    // Zet noodstop aan op de server -> autoverversing schakelt knoppen uit zonder handmatig verversen
    await browser.evalJs(`window.__serverStand.noodstop = true;`);
    await wachtOp(() => browser.evalJs(`document.getElementById('k-sync')?.textContent === 'Noodstop'`), 4000);
    const bijNoodstop = await browser.evalJs(`({
      goedDisabled: document.getElementById('k-btn-goed').disabled,
      afDisabled: document.getElementById('k-btn-af').disabled,
    })`);
    assert.deepEqual(bijNoodstop, { goedDisabled: true, afDisabled: true });

    // Zet noodstop uit en alleen_lezen aan -> autoverversing werkt beide vlaggen bij
    await browser.evalJs(`window.__serverStand.noodstop = false; window.__serverStand.alleen_lezen = true;`);
    await wachtOp(() => browser.evalJs(`document.getElementById('k-sync')?.textContent === 'Gelijk (alleen lezen)'`), 4000);
    const bijAlleenLezen = await browser.evalJs(`({
      goedDisabled: document.getElementById('k-btn-goed').disabled,
      afDisabled: document.getElementById('k-btn-af').disabled,
    })`);
    assert.deepEqual(bijAlleenLezen, { goedDisabled: true, afDisabled: true });
    await browser.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId2 });
  } finally {
    if (browser) await browser.sluit();
    server.close();
  }
});
