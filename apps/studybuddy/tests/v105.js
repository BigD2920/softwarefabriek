// v1.0.5-controle: slaaptimer speelt door over hoofdstukken heen (ook met "Automatisch volgende" uit en scherm "verborgen") en stopt pas als de tijd om is.
// Elke aflevering wordt vervangen door 4 s stilte; de klok wordt in de test vooruitgezet.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    window.__h = {}; const ms = navigator.mediaSession; const orig = ms.setActionHandler.bind(ms); ms.setActionHandler = (n, f) => { window.__h[n] = f; try { orig(n, f); } catch (e) {} };
    const rn = Date.now.bind(Date); window.__off = 0; Date.now = () => rn() + window.__off;
    const sr = 8000, n = sr * 6, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf); const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); }, set(x) { d.set.call(this, this.tagName === 'AUDIO' ? url + '#' + x.slice(-12) : x); } });
  });
  await p.goto(process.argv[2]);
  const out = []; const chk = (nm, c, i) => out.push((c ? 'OK   ' : 'FOUT ') + nm + (i ? '  ' + JSON.stringify(i) : ''));
  const st = () => p.evaluate(() => { const a = window.__sbAudio(); return { ep: ((document.querySelector('.pmt') || {}).textContent || '').split(' · ').slice(0, 2).join(' · '), paused: a ? a.paused : null, timer: [...document.querySelectorAll('.podtimer')].map((x) => x.textContent).find(Boolean) || '' }; });
  await p.evaluate(() => { location.hash = 'podcast'; }); await p.waitForTimeout(400);
  const auto = p.locator('label.podauto', { hasText: 'Automatisch volgende' }).locator('input'); if (await auto.isChecked()) await auto.uncheck();
  await p.locator('button', { hasText: '😴 Slapengaan' }).first().click(); await p.waitForTimeout(600);
  let s = await st(); const ep0 = s.ep; chk('slaaptimer gestart, podcast speelt', s.paused === false && /Stopt over/.test(s.timer), s);
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(7000); s = await st(); const ep1 = s.ep;
  chk('na einde hoofdstuk (automatisch volgende UIT, scherm verborgen): volgend hoofdstuk speelt', ep1 !== ep0 && s.paused === false, s);
  await p.waitForTimeout(6500); s = await st(); chk('en nog een hoofdstuk verder', s.ep !== ep1 && s.paused === false, s);
  const pre = await p.evaluate(() => document.querySelectorAll('audio').length);
  chk('volgende hoofdstukken vooraf geladen (meer dan 1 speler)', pre > 1, { spelers: pre });
  await p.evaluate(() => { window.__off += 20 * 60000; }); await p.waitForTimeout(2500); s = await st();
  chk('als de tijd om is: stopt', s.paused === true && !/Stopt over/.test(s.timer), s);
  await p.waitForTimeout(5000); s = await st(); chk('blijft daarna stil', s.paused === true, s);
  // oortjes: 1 tikje = pause, 2 tikjes = 'nexttrack' -> met 🎧 aan (standaard) = terug
  const h = await p.evaluate(() => !!(navigator.mediaSession));
  await p.evaluate(() => { const a = window.__sbAudio(); a.play(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { window.__sbAudio().currentTime = 2.5; }); await p.waitForTimeout(1200);
  s = await st(); const epA = s.ep;
  await p.evaluate(() => window.__h.pause()); await p.waitForTimeout(200); s = await st(); chk('oortje 1 tikje: pauze', s.paused === true, s);
  await p.evaluate(() => window.__h.play()); await p.waitForTimeout(300);
  await p.evaluate(() => window.__h.nexttrack()); await p.waitForTimeout(400); s = await st();
  const t1 = await p.evaluate(() => window.__sbAudio().currentTime);
  chk('oortje 2 tikjes: zelfde hoofdstuk opnieuw', s.ep === epA && t1 < 1.5, { ...s, t1 });
  await p.waitForTimeout(3500); // > 3 s later, binnen 15 s
  await p.evaluate(() => window.__h.nexttrack()); await p.waitForTimeout(600); s = await st();
  chk('oortje nog eens 2 tikjes (binnen 15 s): vorig hoofdstuk', s.ep !== epA, s);
  chk('geen scriptfouten', errs.length === 0, errs);
  console.log(out.join('\n')); await b.close(); process.exit(out.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
