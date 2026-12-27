// v1.0.2-controle: code in .scode past op gsm (geen zijwaarts scrollen) + tandwiel-menu met timer en achtergrondgeluid
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:8765/index.html';
(async () => {
  const b = await chromium.launch();
  const res = {};
  for (const vp of [{n:'gsm',w:390,h:844},{n:'tablet',w:820,h:1180},{n:'desktop',w:1366,h:900}]) {
    const p = await (await b.newContext({ viewport:{width:vp.w,height:vp.h} })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base, { waitUntil:'load' });
    // alle slide-decks (webtech + C#) openen en elke slide nameten
    let blocks = 0, wide = 0, slides = 0, examples = [];
    for (const vak of ['vak-webtech', 'vak-csharp']) {
      await p.evaluate(h => { location.hash = h; }, vak); await p.waitForTimeout(300);
      const n = await p.locator('button.deck').count();
      for (let d = 0; d < n; d++) {
        const btn = p.locator('button.deck').nth(d); const txt = await btn.innerText();
        const cnt = Number((txt.match(/(\d+) slides/) || [])[1] || 1);
        await btn.click(); await p.waitForTimeout(150);
        for (let i = 0; i < cnt; i++) {
          const r = await p.evaluate(() => { const vw = document.documentElement.clientWidth; const st = document.querySelector('.sl-stage'); const card = document.querySelector('.sl-card');
            const codes = [...document.querySelectorAll('pre.scode')].filter(e => e.offsetParent).map(e => Math.max(e.scrollWidth - e.clientWidth, Math.round(e.getBoundingClientRect().right - vw)));
            codes.push(st ? st.scrollWidth - st.clientWidth : 0, card ? Math.round(card.getBoundingClientRect().right - vw) : 0); return codes; });
          slides++; blocks += r.length - 2; r.forEach(x => { if (x > 1) { wide++; if (examples.length < 3) examples.push(txt.split('\n')[0] + ' slide ' + (i + 1) + ' +' + x + 'px'); } });
          await p.keyboard.press('ArrowRight'); await p.waitForTimeout(40);
        }
        await p.evaluate(() => { const b = [...document.querySelectorAll('.slides button')].find(x => /Sluiten/.test(x.getAttribute('aria-label') || x.title || x.textContent)); if (b) b.click(); }); await p.waitForTimeout(150);
        if (await p.locator('button.deck').count() === 0) { await p.evaluate(h => { location.hash = h; }, vak); await p.waitForTimeout(300); }
      }
    }
    const ids = { slides };
    const pageOverflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    // tandwiel in luistermodus
    await p.evaluate(() => { location.hash = 'podcast'; }); await p.waitForTimeout(300);
    const lm = p.locator('button', { hasText: 'Luistermodus' }).first();
    let gear = 'geen luistermodus-knop';
    if (await lm.count()) {
      await lm.click(); await p.waitForTimeout(300);
      const g = p.locator('.lmov [aria-label^="Instellingen: timer"]');
      const vis = async (sel) => p.locator(sel).first().isVisible();
      const before = { tools: await vis('.lmov .geartools') };
      await g.click();
      const afterGear = { timer: await vis('.lmov [aria-label="Timer-opties"]'), sound: await vis('.lmov button[aria-label="Achtergrondgeluid"]') };
      await p.locator('.lmov button[aria-label="Achtergrondgeluid"]').click();
      const soundOpen = await vis('.lmov select[aria-label="Achtergrondgeluid"]');
      await p.locator('.lmov select[aria-label="Achtergrondgeluid"]').selectOption('regen'); await p.waitForTimeout(500);
      const saved = await p.evaluate(() => (JSON.parse(localStorage.getItem('sb-podcast') || '{}').beat === 'regen'));
      await p.locator('.lmov [aria-label="Timer-opties"]').click();
      const timerOpen = await vis('.lmov select[aria-label="Minuten"]'); const soundClosed = !(await vis('.lmov select[aria-label="Achtergrondgeluid"]'));
      gear = { before, afterGear, soundOpen, saved, timerOpen, soundClosed };
    }
    res[vp.n] = { slides: ids.slides, codeblokken: blocks, teBreed: wide, examples, pageOverflow, gear, errs: errs.slice(0, 5) };
    await p.context().close();
  }
  console.log(JSON.stringify(res, null, 1));
  await b.close();
})();
