const { chromium } = require('playwright');
// Webshop Projectplanner 1.3.0: universeel ⚙-menu (🎨 🔠 ♿) + 📦 + 🔄.
// Gebruik: node v130.js [pad naar de app] [pad naar een oudere versie om mee te vergelijken]
const pad = require('path');
const neu = 'file://' + pad.resolve(process.argv[2] || pad.join(__dirname, '..', 'app', 'index.html'));
const orig = process.argv[3] ? 'file://' + pad.resolve(process.argv[3]) : neu;
const stub = (hoogste) => `(() => { const store = {}; if (${JSON.stringify(hoogste)}) store['studio/versie'] = { hoogste: ${JSON.stringify(hoogste)} };
  window.__writes = [];
  const doc = (p) => ({ get: async () => ({ exists: !!store[p], data: () => store[p] }), set: async (d) => { window.__writes.push([p, d]); store[p] = d; }, onSnapshot: (f) => { setTimeout(() => f({ exists: !!store[p], data: () => store[p], metadata: {} }), 10); return () => {}; } });
  window.claude = { use: async (n) => n === 'db' ? { doc } : null }; })()`;
(async () => {
  const b = await chromium.launch(); const res = []; const chk = (n, c, x) => res.push((c ? 'OK   ' : 'FOUT ') + n + (x !== undefined && !c ? '  ' + JSON.stringify(x) : ''));
  for (const [w, h] of [[390, 844], [820, 1180], [1366, 800]]) {
    const errs = []; const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/fonts\.g/.test(m.location().url)) errs.push(m.text()); });
    await p.goto(orig); await p.waitForTimeout(200);
    const o = await p.evaluate(() => ({ checks: document.querySelectorAll('input[type=checkbox]').length, tl: document.querySelectorAll('#timeline li').length, sw: document.documentElement.scrollWidth }));
    await p.evaluate(() => localStorage.clear());
    await p.goto(neu); await p.waitForTimeout(200);
    const n = await p.evaluate(() => ({ checks: document.querySelectorAll('input[type=checkbox]').length, tl: document.querySelectorAll('#timeline li').length, sw: document.documentElement.scrollWidth }));
    chk(`${w}px: zelfde inhoud als origineel (${n.checks} vinkjes, ${n.tl} haltes)`, o.checks === n.checks && o.tl === n.tl && n.checks > 0);
    chk(`${w}px: geen horizontale overloop (${n.sw})`, n.sw <= w);
    chk(`${w}px: ⚙ zichtbaar`, await p.locator('#studioGear .sgm-gear').isVisible());
    await p.click('#studioGear .sgm-gear');
    chk(`${w}px: ⚙ toont 🎨 🔠 ♿ 📦 🏠 🔄`, (await p.locator('#studioGear .sgm-item').allTextContents()).join('') === '🎨🔠♿📦🏠🔄');
    await p.click('[aria-label="Versie en updates"]');
    chk(`${w}px: paneel toont versie 1.3.0`, (await p.locator('.sup-paneel').textContent()).includes('Webshop Projectplanner versie 1.3.0'));
    chk(`${w}px: overloop na openen paneel`, (await p.evaluate(() => document.documentElement.scrollWidth)) <= w);
    // instellingen: thema, kleur, tekstgrootte
    const vr = (n) => p.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), n);
    await p.click('#studioGear [aria-label="Thema en kleuren"]'); await p.click('.sas-keuze:has-text("Donker")');
    chk(`${w}px: Donker geeft donkere achtergrond`, (await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(18, 21, 28)');
    await p.click('[aria-label="Kleuren: Paars"]'); chk(`${w}px: Paars in donker`, (await vr('--accent')) === '#a993ff');
    await p.click('.sas-keuze:has-text("Licht")'); chk(`${w}px: Licht + Paars`, (await vr('--accent')) === '#6b4eff' && (await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(244, 245, 241)');
    const bx = await p.locator("#studioGear .sgm-panel:not([hidden])").boundingBox(); const sy = await p.evaluate(() => scrollY); chk(`${w}px: paneel volledig binnen de breedte en onder de kop`, bx && bx.x >= 0 && bx.x + bx.width <= w + 0.5 && bx.y + sy >= 0, bx);
    if (w === 390) await p.screenshot({ path: '/tmp/sb/ws120-390.png' });
    await p.click('#studioGear [aria-label="Tekstgrootte"]'); await p.click('.sas-keuze:has-text("Extra groot")');
    chk(`${w}px: Extra groot zonder overloop`, (await p.evaluate(() => getComputedStyle(document.body).fontSize)) === '20px' && (await p.evaluate(() => document.documentElement.scrollWidth)) <= w);
    await p.click('#studioGear [aria-label="Toegankelijkheid"]'); await p.click('.sas-schakel:has-text("Hoog contrast") input');
    chk(`${w}px: Hoog contrast`, (await vr('--muted')) === '#2f3542');
    await p.click('#studioGear [aria-label="Thema en kleuren"]'); await p.click('.sas-herstel');
    chk(`${w}px: standaard hersteld`, (await vr('--accent')) === '#1F5FAE' || (await vr('--accent')) === '#1f5fae');
    await p.mouse.click(3, h - 3); await p.waitForTimeout(50);
    // vinkje werkt nog en wordt bewaard
    await p.locator('.check input[type=checkbox]').first().check(); await p.waitForTimeout(100);
    const ls = await p.evaluate(() => localStorage.getItem('webshop-planner-v1') || ''); chk(`${w}px: vinkje bewaard in localStorage`, ls.includes('true'), ls.slice(0, 80));
    chk(`${w}px: geen fouten`, errs.length === 0); if (errs.length) console.log(errs);
    await ctx.close();
  }
  // met db: ander toestel had 1.4.0
  let ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(stub('1.4.0')); await p.goto(neu); await p.waitForTimeout(300);
  chk('db 1.4.0: melding nieuwe versie', (await p.locator('.sup-balk-t').textContent()).includes('Nieuwe versie 1.4.0'));
  chk('db 1.4.0: app-sync werkt nog', (await p.locator('#sync').textContent()).includes('Gesynchroniseerd'));
  
  await ctx.close();
  ctx = await b.newContext(); p = await ctx.newPage(); await p.addInitScript(stub(null)); await p.goto(neu); await p.waitForTimeout(300);
  chk('db leeg: 1.3.0 vastgelegd in studio/versie', await p.evaluate(() => window.__writes.some(([pa, d]) => pa === 'studio/versie' && d.hoogste === '1.3.0')));
  chk('db leeg: geen melding', !(await p.locator('.sup-balk').isVisible().catch(() => false)));
  chk('geen fouten met db', errs.length === 0);
  await ctx.close();
  console.log(res.join('\n')); await b.close(); process.exit(res.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
