// StudyBuddy 1.0.9: universeel ⚙-menu (instellingen + updateknop) (⚙ in de kop) + samenvoeging met de live versie van 2026-12-08.
// Gebruik: node v109.js file:///.../app/index.html
const { chromium } = require('playwright');
const base = process.argv[2];
// De versie komt uit de pagina zelf, zodat deze test niet bij elke nieuwe versie moet veranderen.
const VERSIE = require('fs').readFileSync(new URL(base), 'utf8').match(/name="app-version" content="([\d.]+)"/)[1];
const VOLGENDE = VERSIE.replace(/\d+$/, (n) => Number(n) + 1);
const TMP = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'studybuddy-'));
const stub = (hoogste) => `(() => { const store = {}; if (${JSON.stringify(hoogste)}) store['studio/versie'] = { hoogste: ${JSON.stringify(hoogste)} };
  window.__writes = []; const doc = (p) => ({ get: async () => ({ exists: !!store[p], data: () => store[p] }), set: async (d) => { window.__writes.push([p, d]); store[p] = d; }, onSnapshot: () => () => {} , collection: () => ({}) });
  window.claude = { use: async (n) => n === 'db' ? { doc, collection: () => ({ doc }) } : null }; })()`;
(async () => {
  const b = await chromium.launch(); const res = []; const errs = [];
  const chk = (n, c, x) => res.push((c ? 'OK   ' : 'FOUT ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : ''));
  const page = async (vp, init) => { const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    if (init) await p.addInitScript(init); await p.goto(base); await p.waitForTimeout(500); return { p, ctx }; };
  for (const vp of [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 1366, height: 900 }]) {
    const { p, ctx } = await page(vp);
    chk(`${vp.width}px: ⚙ in de kop zichtbaar`, await p.locator('#studioGear .sgm-gear').isVisible());
    chk(`${vp.width}px: geen overloop`, (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    await p.click('#studioGear .sgm-gear'); await p.click('#studioGear [aria-label="Versie en updates"]'); await p.waitForTimeout(100);
    chk(`${vp.width}px: paneel StudyBuddy versie ${VERSIE}`, (await p.locator('.sup-paneel').textContent()).includes('StudyBuddy versie ' + VERSIE));
    const box = await p.locator('#studioGear .sgm-panel:not([hidden])').boundingBox();
    chk(`${vp.width}px: paneel volledig op het scherm`, box && box.x >= 0 && box.x + box.width <= vp.width, box);
    chk(`${vp.width}px: geen overloop met paneel open`, (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    if (vp.width === 390) await p.screenshot({ path: TMP + '/sb-390-paneel.png' });
    // instellingen
    const vr = (n) => p.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), n);
    chk(`${vp.width}px: ⚙ toont 🎨 🔠 ♿ 📥 🔄`, (await p.locator('#studioGear .sgm-item').allTextContents()).join('') === '🎨🔠♿📥🔄');
    await p.evaluate(() => document.querySelector('#studioGear [aria-label="Thema en kleuren"]').click());
    await p.evaluate(() => [...document.querySelectorAll('.sas-keuze')].find((b) => b.textContent === 'Donker').click()); await p.waitForTimeout(50);
    chk(`${vp.width}px: Donker`, (await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(15, 17, 23)');
    await p.evaluate(() => document.querySelector('[aria-label="Kleuren: Blauw en turkoois"]').click()); await p.waitForTimeout(50);
    chk(`${vp.width}px: Blauw en turkoois in donker`, (await vr('--cs')) === '#7fb0f0' && (await vr('--web')) === '#5fd3cf');
    const bx2 = await p.locator('#studioGear .sgm-panel:not([hidden])').boundingBox(); chk(`${vp.width}px: instellingenpaneel binnen de breedte`, bx2 && bx2.x >= 0 && bx2.x + bx2.width <= vp.width + 0.5, bx2);
    if (vp.width === 390) await p.screenshot({ path: TMP + '/sb108-390.png' });
    await p.evaluate(() => document.querySelector('#studioGear [aria-label="Tekstgrootte"]').click());
    await p.evaluate(() => [...document.querySelectorAll('.sas-keuze')].find((b) => b.textContent === 'Extra groot').click()); await p.waitForTimeout(100);
    chk(`${vp.width}px: Extra groot (body 18.75px) zonder overloop`, (await p.evaluate(() => getComputedStyle(document.body).fontSize)) === '18.75px' && (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    await p.evaluate(() => document.querySelector('#studioGear [aria-label="Thema en kleuren"]').click()); await p.evaluate(() => document.querySelector('.sas-herstel').click()); await p.waitForTimeout(50);
    chk(`${vp.width}px: standaard hersteld`, (await vr('--cs')) === '#5a3fc0' && (await p.evaluate(() => getComputedStyle(document.body).fontSize)) === '15px');
    await p.click('main#view', { position: { x: 5, y: 5 } }).catch(() => {}); await p.waitForTimeout(100);
    chk(`${vp.width}px: klik ernaast sluit het paneel`, !(await p.locator('.sup-paneel').isVisible()));
    await ctx.close();
  }
  // net bijgewerkt van 1.0.8
  let { p, ctx } = await page({ width: 390, height: 844 }, () => localStorage.setItem('studio-update:studybuddy:laatst', '1.0.8'));
  chk('na update: melding "Bijgewerkt naar ' + VERSIE + '"', (await p.locator('.sup-balk-t').textContent()).includes('Bijgewerkt naar ' + VERSIE));
  await p.screenshot({ path: TMP + '/sb-390-melding.png' });
  await p.click('.sup-balk .sup-knop'); await p.waitForTimeout(150);
  chk('"Wat is nieuw" opent paneel met de lijst', await p.locator('.sup-nieuw[open] li').first().isVisible());
  await ctx.close();
  // ander toestel had al 1.0.9
  ({ p, ctx } = await page({ width: 390, height: 844 }, stub(VOLGENDE)));
  chk('db ' + VOLGENDE + ': melding nieuwe versie', ((await p.locator('.sup-balk-t').textContent().catch(() => '')) || '').includes('Nieuwe versie ' + VOLGENDE));
  await ctx.close();
  ({ p, ctx } = await page({ width: 390, height: 844 }, stub(null)));
  chk('db leeg: ' + VERSIE + ' vastgelegd', await p.evaluate((versie) => (window.__writes || []).some(([a, d]) => a === 'studio/versie' && d.hoogste === versie), VERSIE));
  await ctx.close();
  // functies uit de live versie van vandaag zijn er nog
  ({ p, ctx } = await page({ width: 1366, height: 900 }));
  const html = await p.content();
  chk('tekens uitgelegd (synBox) aanwezig', html.includes('🧒 Tekens uitgelegd') || (await p.evaluate(() => document.documentElement.outerHTML.includes('Tekens uitgelegd'))));
  chk('pauze bij opmerking (blurPause) aanwezig', html.includes('blurPause'));
  chk('Program.cs als tweede bestand aanwezig', html.includes("tabProg") && html.includes('progCustom'));
  chk('studio-fix vergrendelscherm aanwezig', html.includes("set('seekbackward', null)"));
  chk('studio-fix code afbreken aanwezig', html.includes('.scode, .scode.cmcode { white-space: pre-wrap'));
  await ctx.close();
  chk('geen scriptfouten', errs.length === 0, errs.slice(0, 3));
  console.log(res.join('\n')); await b.close(); process.exit(res.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
