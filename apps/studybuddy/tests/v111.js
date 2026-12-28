// v1.0.11-controle: timer + scherm op slot.
// - met timer: 'wegklikken' (blur) pauzeert niet; zonder timer wel, maar gaat het scherm binnen 5 s op slot, dan speelt het verder
// - de timer stopt ook als setInterval op de achtergrond niet loopt (controle via het afspelen zelf)
// - een pauze terwijl het scherm uit is die niet van StudyBuddy komt, wordt gemeld bij terugkomen; een pauze via vergrendelscherm/oortje niet
// - in de Claude-app op Android (WebView, '; wv)') staat bij ⏱ de knop "Open StudyBuddy in Chrome"; in een gewone browser niet
// Elke aflevering = 6 s stilte (zoals v105); de klok wordt in de test vooruitgezet.
const { chromium } = require('playwright');
const UA_WV = 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';
const UA_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
async function page(b, ua, noInterval) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: ua })).newPage();
  p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.addInitScript((noInt) => {
    window.__h = {}; const ms = navigator.mediaSession; const orig = ms.setActionHandler.bind(ms); ms.setActionHandler = (n, f) => { window.__h[n] = f; try { orig(n, f); } catch (e) {} };
    const rn = Date.now.bind(Date); window.__off = 0; Date.now = () => rn() + window.__off;
    if (noInt) { const si = window.setInterval; window.setInterval = (f, ms2, ...r) => (f && f.name === 'timerTick' ? 0 : si(f, ms2, ...r)); }
    const sr = 8000, n = sr * 6, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf); const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); }, set(x) { d.set.call(this, this.tagName === 'AUDIO' ? url + '#' + x.slice(-12) : x); } });
    window.__vis = (v2) => { Object.defineProperty(document, 'visibilityState', { value: v2, configurable: true }); Object.defineProperty(document, 'hidden', { value: v2 === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    window.__blur = () => { document.hasFocus = () => false; window.dispatchEvent(new Event('blur')); };
    window.__toasts = []; document.addEventListener('DOMContentLoaded', () => new MutationObserver((ml) => ml.forEach((m) => m.addedNodes.forEach((x) => { if (x.classList && x.classList.contains('toast')) window.__toasts.push(x.textContent); }))).observe(document.body, { childList: true, subtree: true }));
  }, !!noInterval);
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const out = []; const chk = (nm, c, i) => out.push((c ? 'OK   ' : 'FOUT ') + nm + (i !== undefined ? '  ' + JSON.stringify(i) : ''));
  const url = process.argv[2];
  const paused = (p) => p.evaluate(() => { const a = window.__sbAudio(); return a ? a.paused : null; });
  const pod = async (p) => { await p.goto(url); await p.evaluate(() => { location.hash = 'podcast'; }); await p.waitForTimeout(400); };
  const openTimer = async (p) => { await p.locator('button', { hasText: '😴 Slapengaan' }).first().click(); await p.waitForTimeout(600); await p.locator('.geartg:visible').first().click(); await p.locator('button[aria-label="Timer-opties"]:visible').first().click(); };

  // A. blur met timer: blijft spelen
  let p = await page(b, UA_CHROME); await pod(p);
  await p.locator('button', { hasText: '😴 Slapengaan' }).first().click(); await p.waitForTimeout(600);
  chk('A slaaptimer gestart, speelt', (await paused(p)) === false);
  await p.evaluate(() => window.__blur()); await p.waitForTimeout(600);
  chk('A met timer: wegklikken pauzeert NIET', (await paused(p)) === false);
  // F. onverwachte pauze terwijl scherm uit -> melding bij terugkomen
  await p.evaluate(() => window.__vis('hidden')); await p.waitForTimeout(300);
  await p.evaluate(() => window.__sbAudio().pause()); await p.waitForTimeout(300);
  await p.evaluate(() => window.__vis('visible')); await p.waitForTimeout(300);
  let t = await p.evaluate(() => window.__toasts.slice());
  chk('F onverwachte pauze met scherm uit wordt gemeld', t.some((x) => /Het geluid stopte om/.test(x)), t.slice(-1));
  chk('F in Chrome geen Claude-app-tip in de melding', !t.some((x) => /Claude-app/.test(x)));
  // G. pauze via vergrendelscherm-knop: geen melding
  await p.evaluate(() => window.__sbAudio().play()); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__toasts.length = 0; window.__vis('hidden'); }); await p.waitForTimeout(200);
  await p.evaluate(() => window.__h.pause()); await p.waitForTimeout(300);
  await p.evaluate(() => window.__vis('visible')); await p.waitForTimeout(300);
  t = await p.evaluate(() => window.__toasts.slice());
  chk('G pauze via vergrendelscherm/oortje: geen waarschuwing', !t.some((x) => /Het geluid stopte/.test(x)), t);
  const dg = await p.evaluate(() => window.__sbDiag());
  chk('logboek houdt gebeurtenissen bij', dg.some((x) => /niet door StudyBuddy/.test(x[1])) && dg.some((x) => /knop vergrendelscherm/.test(x[1])), dg.map((x) => x[1]));
  chk('A/F/G geen scriptfouten', p.errs.length === 0, p.errs); await p.context().close();

  // B. zonder timer: wegklikken pauzeert; scherm binnen 5 s op slot -> speelt verder
  p = await page(b, UA_CHROME); await pod(p);
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /▶/.test(x.textContent) && x.offsetParent); b2 && b2.click(); }); await p.waitForTimeout(600);
  if (await paused(p) !== false) { await p.evaluate(() => window.__sbAudio().play()); await p.waitForTimeout(300); }
  chk('B zonder timer speelt', (await paused(p)) === false);
  await p.evaluate(() => window.__blur()); await p.waitForTimeout(600);
  chk('B zonder timer: wegklikken pauzeert (opmerking geven)', (await paused(p)) === true);
  await p.evaluate(() => window.__vis('hidden')); await p.waitForTimeout(500);
  chk('B daarna scherm op slot binnen 5 s: speelt weer', (await paused(p)) === false);
  chk('B geen scriptfouten', p.errs.length === 0, p.errs); await p.context().close();

  // C. timer stopt zonder setInterval (achtergrond), via het afspelen zelf
  p = await page(b, UA_CHROME, true); await pod(p);
  await p.locator('button', { hasText: '😴 Slapengaan' }).first().click(); await p.waitForTimeout(600);
  await p.evaluate(() => window.__vis('hidden'));
  await p.evaluate(() => { window.__off += 21 * 60000; }); await p.waitForTimeout(1500);
  chk('C timer om met scherm uit (zonder setInterval): gestopt', (await paused(p)) === true);
  await p.waitForTimeout(7000);
  chk('C blijft stil (geen volgend hoofdstuk na de tijd)', (await paused(p)) === true);
  chk('C geen scriptfouten', p.errs.length === 0, p.errs); await p.context().close();

  // D/E. tip in timerpaneel: wel in Claude-app (WebView), niet in Chrome
  p = await page(b, UA_WV); await pod(p);
  chk('D Claude-app: tip ook op de podcastpagina onder de timer', await p.locator('.podextra .podtipbox button', { hasText: 'Open StudyBuddy in Chrome' }).first().isVisible().catch(() => false));
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /Slides-modus/.test(x.textContent)); b2.click(); }); await p.waitForTimeout(800);
  await p.locator('.geartg:visible').first().click(); await p.locator('button[aria-label="Timer-opties"]:visible').first().click();
  const tipWv = await p.locator('.podtipbox button', { hasText: 'Open StudyBuddy in Chrome' }).first().isVisible().catch(() => false);
  chk('D Claude-app (WebView): knop ook bij ⚙ → ⏱ in slides-modus', tipWv);
  const w = await p.evaluate(() => { const r = document.querySelector('.podtipbox'); return r ? r.scrollWidth <= r.clientWidth + 1 : null; });
  chk('D tip past op gsm-breedte (geen zijwaarts scrollen)', w === true);
  await p.context().close();
  p = await page(b, UA_CHROME); await pod(p);
  chk('E Chrome: geen tip', (await p.locator('.podtipbox').count()) === 0);
  await p.context().close();

  console.log(out.join('\n')); await b.close(); process.exit(out.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
