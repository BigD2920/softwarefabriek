// v1.0.3-controle (met oortjes-instelling 🎧 uit, zie v105.js voor aan): bediening op het vergrendelscherm (Media Session) en "vorige" zet eerst het huidige hoofdstuk opnieuw op.
// Podcastaudio staat niet in Git: de test vervangt elke aflevering door 30 s stilte (WAV) in de browser.
const { chromium } = require('playwright');
const base = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('sb-podcast', JSON.stringify({ earBack: false })); } window.__h = {}; const ms = navigator.mediaSession; const orig = ms.setActionHandler.bind(ms); ms.setActionHandler = (n, f) => { window.__h[n] = f; try { orig(n, f); } catch (e) {} };
    const sr = 8000, n = sr * 30, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf); const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); }, set(x) { this.__orig = x; d.set.call(this, this.tagName === 'AUDIO' ? url : x); } });
  });
  await p.goto(base);
  const st = () => p.evaluate(() => { const a = window.__sbAudio(); return { k: (document.querySelector('.pmt') || {}).textContent, t: a ? Math.round(a.currentTime) : null, paused: a ? a.paused : null, h: Object.keys(window.__h).filter((k) => window.__h[k]).sort().join(',') }; });
  const call = (n) => p.evaluate((n) => window.__h[n] && window.__h[n]({ action: n }), n);
  const out = [];
  const chk = (name, c, info) => out.push((c ? 'OK   ' : 'FOUT ') + name + (info ? '  ' + JSON.stringify(info) : ''));
  await p.evaluate(() => { location.hash = 'podcast'; }); await p.waitForTimeout(300);
  await p.locator('button', { hasText: '▶ Afspelen' }).first().click(); await p.waitForTimeout(800);
  let s = await st(); chk('handlers: alleen play, pause, vorige, volgende, seekto', s.h === 'nexttrack,pause,play,previoustrack,seekto', s);
  const first = s.k.split(' · ')[0] + s.k.split(' · ')[1];
  await call('nexttrack'); await p.waitForTimeout(800); s = await st(); const second = s.k.split(' · ')[0] + s.k.split(' · ')[1];
  chk('⏭ gaat naar volgend hoofdstuk', second !== first && !s.paused, s);
  await p.evaluate(() => { window.__sbAudio().currentTime = 10; }); await p.waitForTimeout(300);
  await call('previoustrack'); await p.waitForTimeout(500); s = await st();
  chk('⏮ na 10 s: zelfde hoofdstuk opnieuw vanaf 0', s.k.split(' · ')[0] + s.k.split(' · ')[1] === second && s.t <= 1, s);
  await call('previoustrack'); await p.waitForTimeout(800); s = await st();
  chk('⏮ tweede keer (binnen 3 s): vorig hoofdstuk', s.k.split(' · ')[0] + s.k.split(' · ')[1] === first, s);
  await call('pause'); await p.waitForTimeout(200); s = await st(); chk('⏯ pauze', s.paused === true, s);
  await call('play'); await p.waitForTimeout(400); s = await st(); chk('⏯ verder afspelen', s.paused === false, s);
  await call('play'); await p.waitForTimeout(300); s = await st(); chk('"play" twee keer pauzeert niet per ongeluk', s.paused === false, s);
  // in-app ⏮ (mini-speler) volgt dezelfde regel
  await p.evaluate(() => { window.__sbAudio().currentTime = 12; }); await p.waitForTimeout(200);
  await p.click('#podmini [aria-label="Vorige aflevering"]'); await p.waitForTimeout(400); s = await st();
  chk('mini-speler ⏮ na 12 s: zelfde hoofdstuk vanaf 0', s.k.split(' · ')[0] + s.k.split(' · ')[1] === first && s.t <= 1, s);
  // verbergen (scherm vergrendeld nabootsen): blijft spelen
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(1500); const s2 = await st(); chk('na "scherm uit"-signaal blijft de app spelen', s2.paused === false && s2.t >= s.t, s2);
  chk('geen scriptfouten', errs.length === 0, errs);
  console.log(out.join('\n')); await b.close(); process.exit(out.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
