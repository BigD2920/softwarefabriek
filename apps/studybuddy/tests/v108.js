// StudyBuddy 1.0.8: 📥 lessen en deadlines (studiepakket) + regressie van 1.0.7 (updateknop (⚙ in de kop) + samenvoeging met de live versie van 2026-12-08.
// Gebruik: node v108.js file:///.../app/index.html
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
    await p.click('main#view', { position: { x: 5, y: 5 } }).catch(() => {}); await p.waitForTimeout(100);
    chk(`${vp.width}px: klik ernaast sluit het paneel`, !(await p.locator('.sup-paneel').isVisible()));
    await ctx.close();
  }
  // net bijgewerkt van 1.0.7
  let { p, ctx } = await page({ width: 390, height: 844 }, () => localStorage.setItem('studio-update:studybuddy:laatst', '1.0.7'));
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

  // ---- 📥 lessen en deadlines (studiepakket, D-017) ----
  {
    const SP = require('../../../studio-kit/onderdelen/studiepakket/studiepakket.js');
    const fs = require('fs');
    const lesPakket = SP.naarTekst(SP.maak({ app: 'SneakPeak', versie: '1.5.0' }, [{ soort: 'les', id: '2026-12-08 Webtechnologie - Grid', titel: 'Grid', vak: 'Webtechnologie', datum: '2026-12-08T09:00:00Z', samenvatting: '## Kern\n- **grid** voor 2 richtingen\n<img src=x onerror="window.__xss=1">', markeringen: [{ tijd: 75, tekst: 'deel-01.webm · examen' }] }]));
    const dlPakket = SP.naarTekst(SP.maak({ app: 'Webshop Projectplanner', versie: '1.2.0' }, [{ soort: 'deadline', id: 'webshop-7', titel: 'Webshop 7. Dynamische content', datum: '2099-12-20', label: 'Finale deadline', verplicht: true, link: 'https://webtechnologie.programmeren-ap.be/projectopdracht/x' }]));
    fs.writeFileSync(TMP + '/les.studiepakket.json', lesPakket); fs.writeFileSync(TMP + '/dl.studiepakket.json', dlPakket);
    const dbStub = `(() => { const store = {}; window.__paths = [];
      const doc = (p) => ({ get: async () => ({ exists: !!store[p], data: () => store[p] }), set: async (d) => { window.__paths.push(p); store[p] = JSON.parse(JSON.stringify(d)); }, delete: async () => { delete store[p]; }, onSnapshot: () => () => {} });
      const collection = (c) => ({ doc: (id) => doc(c + '/' + id), get: async () => ({ docs: Object.keys(store).filter((k) => k.startsWith(c + '/') && !k.slice(c.length + 1).includes('/')).map((k) => ({ id: k.slice(c.length + 1), exists: true, data: () => store[k] })) }) });
      window.claude = { use: async (n) => n === 'db' ? { doc, collection } : n === 'user' ? { id: async () => 'u1' } : null }; })()`;
    for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
      const { p, ctx } = await page(vp, dbStub);
      await p.click('#studioGear .sgm-gear'); await p.click('#studioGear [aria-label="Lessen en deadlines uit je andere apps"]'); await p.waitForTimeout(200);
      chk(`${vp.width}px: 📥 paneel open, nog leeg`, /Nog niets geïmporteerd/.test(await p.locator('.spk-import').textContent()));
      await p.setInputFiles('.spk-import .spk-file', TMP + '/les.studiepakket.json'); await p.waitForTimeout(300);
      await p.setInputFiles('.spk-import .spk-file', TMP + '/dl.studiepakket.json'); await p.waitForTimeout(300);
      chk(`${vp.width}px: import planner gemeld`, /Uit Webshop Projectplanner: 1 nieuw/.test(await p.locator('.spk-import .spk-status').textContent()));
      const paden = await p.evaluate(() => window.__paths.filter((x) => x.includes('studiepakket'))); chk(`${vp.width}px: privé db-pad`, paden.length === 2 && paden.every((x) => x.startsWith('data/users/u1/lists/studiepakket/')), paden);
      chk(`${vp.width}px: deadline met dagen`, /nog \d+ dagen/.test(await p.locator('.spk-dl').first().textContent()));
      await p.click('.spk-les summary'); await p.waitForTimeout(100);
      chk(`${vp.width}px: lessamenvatting zichtbaar`, (await p.locator('.spk-md strong').first().textContent()) === 'grid');
      chk(`${vp.width}px: geen HTML-injectie`, await p.evaluate(() => !window.__xss && !document.querySelector('.spk-md img')));
      chk(`${vp.width}px: geen overloop met 📥 open`, (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
      const box = await p.locator('#studioGear .sgm-panel:not([hidden])').boundingBox();
      chk(`${vp.width}px: 📥 paneel op het scherm`, box && box.x >= 0 && box.x + box.width <= vp.width + 1, box);
      if (vp.width === 390) await p.screenshot({ path: TMP + '/sb-390-pakket.png' });
      // herladen: gegevens blijven (zelfde nep-db binnen de pagina niet, dus localStorage-pad apart testen)
      await ctx.close();
    }
    // zonder Claude (bv. los geopend): bewaart op dit toestel
    const { p, ctx } = await page({ width: 390, height: 844 });
    await p.click('#studioGear .sgm-gear'); await p.click('#studioGear [aria-label="Lessen en deadlines uit je andere apps"]'); await p.waitForTimeout(200);
    await p.setInputFiles('.spk-import .spk-file', TMP + '/les.studiepakket.json'); await p.waitForTimeout(300);
    chk('zonder db: bewaard op dit toestel', /Bewaard op dit toestel/.test(await p.locator('.spk-import .spk-status').textContent()));
    await p.reload(); await p.waitForTimeout(400);
    await p.click('#studioGear .sgm-gear'); await p.click('#studioGear [aria-label="Lessen en deadlines uit je andere apps"]'); await p.waitForTimeout(200);
    chk('zonder db: na herladen nog aanwezig', (await p.locator('.spk-les').count()) === 1);
    await ctx.close();
  }
  console.log(res.join('\n')); await b.close(); process.exit(res.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
