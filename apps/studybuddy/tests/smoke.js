const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:8765/index.html';
(async () => {
  const b = await chromium.launch();
  const routes = ['home','vak-csharp','vak-webtech','quiz','podcast','planning','bronnen','fouten','gsm','arrays','examen','proef','o-csharp-01-01','o-webtech-01-01','bestaatniet'];
  const out = [];
  for (const vp of [{n:'desktop',w:1366,h:900},{n:'tablet',w:820,h:1180},{n:'gsm',w:390,h:844}]) {
    const ctx = await b.newContext({ viewport:{width:vp.w,height:vp.h} });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push('PAGEERROR '+e.message));
    p.on('console', m => { if (m.type()==='error' && !/Failed to load resource/.test(m.text())) errs.push('CONSOLE '+m.text()); });
    await p.goto(base, { waitUntil:'load' });
    for (const r of routes) {
      const before = errs.length;
      const t0 = Date.now();
      await p.evaluate(h => { location.hash = h; }, r);
      await p.waitForTimeout(400);
      const info = await p.evaluate(() => {
        const v = document.getElementById('view');
        const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const noName = [...document.querySelectorAll('button,a[href]')].filter(e => e.offsetParent && !(e.innerText||'').trim() && !e.getAttribute('aria-label') && !e.title).length;
        const imgNoAlt = [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length;
        const h1 = document.querySelectorAll('h1').length;
        return { len: (v.innerText||'').length, overflow, noName, imgNoAlt, h1, title: (v.querySelector('h1,h2')||{}).innerText };
      });
      out.push({ vp: vp.n, r, ms: Date.now()-t0, ...info, errs: errs.slice(before) });
    }
    await ctx.close();
  }
  for (const o of out) console.log(JSON.stringify(o));
  await b.close();
})();
