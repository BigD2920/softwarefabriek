// v1.0.4-controle: elke slide past op het scherm zonder scrollen (normaal en "naast elkaar"), en niets is te breed.
const { chromium } = require('playwright');
const base = process.argv[2];
(async () => {
  const b = await chromium.launch(); const res = {};
  for (const vp of [{ n: 'gsm', w: 390, h: 844 }, { n: 'gsm-liggend', w: 844, h: 390 }, { n: 'tablet', w: 820, h: 1180 }, { n: 'desktop', w: 1366, h: 900 }].filter((v) => !process.argv[3] || v.n === process.argv[3])) {
    // gebruik: node v104.js <url> [gsm|gsm-liggend|tablet|desktop]
    for (const side of [false, true]) {
      const p = await (await b.newContext({ viewport: { width: vp.w, height: vp.h } })).newPage();
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript((sd) => { try { localStorage.setItem('sb-slside', sd ? '1' : '0'); } catch (e) {} }, side);
      await p.goto(base);
      let slides = 0, scroll = 0, wide = 0, min50 = 0, split = 0, zs = [], ex = [];
      for (const vak of ['vak-webtech', 'vak-csharp']) {
        await p.evaluate((h) => { location.hash = h; }, vak); await p.waitForTimeout(300);
        const n = await p.locator('button.deck').count();
        for (let d = 0; d < n; d++) {
          const btn = p.locator('button.deck').nth(d); const txt = (await btn.innerText()).split('\n')[0]; const cnt = Number(((await btn.innerText()).match(/(\d+) slides/) || [])[1] || 1);
          await btn.click(); await p.waitForTimeout(200);
          for (let i = 0; i < cnt; i++) {
            await p.waitForTimeout(350);
            const r = await p.evaluate(() => { const st = document.querySelector('.sl-stage'), c = document.querySelector('.sl-card'); const vw = document.documentElement.clientWidth;
              return { sc: st.scrollHeight - st.clientHeight, w: Math.max(st.scrollWidth - st.clientWidth, Math.round(c.getBoundingClientRect().right - vw)), z: Number(c.dataset.fit || 100), split: c.classList.contains('split'), img: c.classList.contains('img') }; });
            slides++; zs.push(r.z); if (r.split) split++; if (r.z <= 50) min50++;
            if (r.sc > 2) { scroll++; if (ex.length < 4) ex.push(txt + ' #' + (i + 1) + ' scroll ' + r.sc + 'px zoom ' + r.z + (r.img ? ' (afbeelding)' : '')); }
            if (r.w > 1) { wide++; if (ex.length < 4) ex.push(txt + ' #' + (i + 1) + ' breed +' + r.w); }
            await p.keyboard.press('ArrowRight');
          }
          await p.evaluate(() => { const x = [...document.querySelectorAll('.slides button')].find((x) => /Sluiten/.test(x.getAttribute('aria-label') || '')); if (x) x.click(); }); await p.waitForTimeout(150);
          if (await p.locator('button.deck').count() === 0) { await p.evaluate((h) => { location.hash = h; }, vak); await p.waitForTimeout(300); }
        }
      }
      zs.sort((a, c) => a - c);
      res[vp.n + (side ? ' naast-elkaar' : '')] = { slides, scrollen: scroll, teBreed: wide, opMinimum50: min50, gesplitst: split, zoomMediaan: zs[zs.length >> 1], zoomLaagste: zs[0], voorbeelden: ex, fouten: errs.slice(0, 3) };
      await p.context().close();
    }
  }
  for (const [k, v] of Object.entries(res)) console.log(k.padEnd(26), JSON.stringify(v));
  await b.close();
})();
