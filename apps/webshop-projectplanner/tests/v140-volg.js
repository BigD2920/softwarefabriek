const { chromium } = require('playwright');
// Webshop Projectplanner: volg De Softwarefabriek (softwarefabriek-volg 1.0.0, issue #537).
// Gebruik: node v140-volg.js [pad naar de app]
const pad = require('path');
const base = 'file://' + pad.resolve(process.argv[2] || pad.join(__dirname, '..', 'app', 'index.html'));
const HASH = '#sf-versie=1&sf-thema=donker&sf-tekst=112&sf-beweging=1&sf-taal=nl&sf-meldingen=0&sf-stem=0';

(async () => {
  const b = await chromium.launch();
  const res = [];
  const chk = (n, c, x) => res.push((c ? 'OK   ' : 'FOUT ') + n + (x !== undefined && !c ? '  ' + JSON.stringify(x) : ''));
  const errsOf = (p) => {
    const e = [];
    p.on('pageerror', (x) => e.push(x.message));
    p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/fonts\.g/.test(m.location().url)) e.push(m.text()); });
    return e;
  };
  const bg = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const openVolg = async (p) => {
    await p.click('#studioGear .sgm-gear');
    await p.click('#studioGear .sgm-item[aria-label="Volg De Softwarefabriek"]');
  };

  // 1. Via de launcher geopend: de app volgt de algemene instellingen.
  let ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  let p = await ctx.newPage(); let errs = errsOf(p);
  await p.goto(base + HASH); await p.waitForTimeout(250);
  chk('via launcher: donker thema', (await bg(p)) === 'rgb(18, 21, 28)');
  chk('via launcher: tekst 112%', Math.abs(parseFloat(await p.evaluate(() => getComputedStyle(document.body).fontSize)) - 17.92) < 0.05);
  chk('via launcher: minder beweging', await p.evaluate(() => document.documentElement.classList.contains('studio-minder-beweging')));
  chk('via launcher: alleen bekende app-instellingen opgeslagen', await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('studio-inst:webshop-planner') || 'null');
    return !!s && s.thema === 'donker' && s.grootte === 112 && s.beweging === true && !('stem' in s) && !('taal' in s);
  }));
  chk('via launcher: nog geen eigen keuze', await p.evaluate(() => localStorage.getItem('sf-volgt:webshop-planner') === null));
  await openVolg(p);
  chk('menu: knop Volg De Softwarefabriek zichtbaar', await p.locator('#studioGear .sgm-item[aria-label="Volg De Softwarefabriek"]').isVisible().catch(() => false) || await p.locator('.sf-volg-paneel').isVisible());
  chk('paneel: deze app volgt', (await p.locator('.sf-volg-status').textContent()) === 'Deze app volgt De Softwarefabriek.');
  chk('paneel: toont ontvangen waarden', (await p.locator('.sf-volg-paneel').textContent()).includes('Ontvangen: thema donker, tekst 112%, minder beweging aan'));
  chk('paneel past binnen 390px', (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390);

  // Eigen keuze in de app: vanaf nu wint de app.
  await p.click('#studioGear [aria-label="Thema en kleuren"]'); await p.click('.sas-keuze:has-text("Licht")');
  chk('eigen keuze: licht toegepast', (await bg(p)) === 'rgb(244, 245, 241)');
  chk('eigen keuze: onthouden', await p.evaluate(() => localStorage.getItem('sf-volgt:webshop-planner') === 'eigen'));

  // Opnieuw via de launcher: de eigen keuze blijft staan.
  await p.goto(base + HASH); await p.waitForTimeout(250);
  chk('opnieuw via launcher: eigen licht blijft', (await bg(p)) === 'rgb(244, 245, 241)');
  await openVolg(p);
  chk('paneel: gebruikt eigen keuzes', (await p.locator('.sf-volg-status').textContent()) === 'Deze app gebruikt je eigen keuzes.');
  await p.click('.sf-volg-knop');
  chk('knop Volg De Softwarefabriek: donker terug', (await bg(p)) === 'rgb(18, 21, 28)');
  chk('knop: volgt weer', (await p.locator('.sf-volg-status').textContent()) === 'Deze app volgt De Softwarefabriek.');
  chk('knop: eigen keuze gewist', await p.evaluate(() => localStorage.getItem('sf-volgt:webshop-planner') === null));
  chk('geen fouten (via launcher)', errs.length === 0, errs);
  await ctx.close();

  // 2. Zonder launcher: de app werkt gewoon met haar eigen instellingen.
  ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  p = await ctx.newPage(); errs = errsOf(p);
  await p.goto(base); await p.waitForTimeout(250);
  chk('zonder launcher: tekst 16px', (await p.evaluate(() => getComputedStyle(document.body).fontSize)) === '16px');
  chk('zonder launcher: geen thema gezet', (await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) === null);
  await openVolg(p);
  chk('zonder launcher: paneel zegt niets ontvangen', (await p.locator('.sf-volg-paneel').textContent()).includes('Geen algemene instellingen ontvangen'));
  await p.click('.sf-volg-knop');
  await p.click('#studioGear [aria-label="Thema en kleuren"]'); await p.click('.sas-keuze:has-text("Donker")');
  chk('zonder launcher: eigen thema werkt', (await bg(p)) === 'rgb(18, 21, 28)');
  chk('zonder launcher: eigen thema bewaard', await p.evaluate(() => JSON.parse(localStorage.getItem('studio-inst:webshop-planner')).thema === 'donker'));
  chk('geen fouten (zonder launcher)', errs.length === 0, errs);
  await ctx.close();

  // 3. Kapotte of onbekende waarden veranderen niets.
  ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  p = await ctx.newPage(); errs = errsOf(p);
  await p.goto(base + '#sf-versie=1&sf-thema=paars&sf-tekst=999&sf-beweging=ja&sf-sleutel=geheim'); await p.waitForTimeout(250);
  chk('kapotte waarden: tekst blijft 16px', (await p.evaluate(() => getComputedStyle(document.body).fontSize)) === '16px');
  chk('kapotte waarden: geen thema gezet', (await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) === null);
  chk('kapotte waarden: niets opgeslagen', await p.evaluate(() => localStorage.getItem('studio-inst:webshop-planner') === null && localStorage.getItem('sf-volgt:webshop-planner') === null));
  chk('geen fouten (kapotte waarden)', errs.length === 0, errs);
  await ctx.close();

  console.log(res.join('\n')); await b.close(); process.exit(res.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
