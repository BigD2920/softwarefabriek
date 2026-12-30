// StudyBuddy los van Claude (#544 deel A):
// 1. Zonder window.claude op http://localhost: lokale opslag over herladen, zelf nakijken met modeloplossing, offline quiz & gsm-modus, app-adres instelling, browserdownload, en uitvoer + invoer round-trip (incl. weigeren van kapotte bestanden).
// 2. Met nagemaakte window.claude: db op data/users/<id>, sample (AI) en downloads blijven ongewijzigd werken.
// 3. Met vervangbare AI-functie (StudyBuddyHost.zetAI) zonder window.claude.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-544-'));
  let srv = null;
  let base = process.argv[2];
  if (!base) {
    const startMod = await import(pathToFileURL(path.join(__dirname, '..', 'start.mjs')).href);
    srv = await startMod.startServer({ poort: 0 });
    base = srv.url;
  }

  const b = await chromium.launch();
  const res = [];
  const chk = (naam, cond, extra) => res.push((cond ? 'OK   ' : 'FOUT ') + naam + (extra !== undefined ? '  ' + JSON.stringify(extra) : ''));

  const openCtx = async (initScript) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text());
    });
    if (initScript) await p.addInitScript(initScript);
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForTimeout(250);
    return { ctx, p, errs };
  };

  try {
    // ===== DEEL 1: Zonder window.claude =====
    {
      const { ctx, p, errs } = await openCtx();
      const st = await p.evaluate(() => window.StudyBuddyHost && window.StudyBuddyHost.status());
      chk('zonder Claude: StudyBuddyHost actief op toestel-opslag', st && st.inClaude === false && st.opslag === 'toestel' && st.uid === 'lokaal' && st.ai === false, st);
      chk('zonder Claude: standaard app-adres is eigen adres (geen claude.ai)', st && !/claude\.ai/.test(st.appUrl) && st.appUrl === base.split('#')[0], st && st.appUrl);

      // Oefening openen, code typen en zonder AI zelf nakijken met modeloplossing
      await p.evaluate(() => { location.hash = 'o-csharp-01-01'; });
      await p.waitForTimeout(250);
      const codeTa = p.locator('textarea.code').first();
      const mijnCode = 'public static void Greeting()\n{\n    Console.WriteLine("Dag Sam!");\n}';
      await codeTa.fill(mijnCode);
      await codeTa.dispatchEvent('blur');
      await p.locator('button', { hasText: '✅ Nakijken' }).click();
      await p.waitForTimeout(200);
      const fbTekst = await p.locator('section.fb').textContent();
      chk('zonder AI: Nakijken toont modeloplossing en zelf-nakijkknop', /Zelf nakijken/.test(fbTekst) && /Officiële modeloplossing/.test(fbTekst));
      await p.locator('button', { hasText: '✅ Mijn code klopt (afvinken)' }).click();
      await p.waitForTimeout(200);
      chk('zonder AI: zelf nakijken vinkt oefening af', /Afgevinkt/.test(await p.locator('.donebar').textContent()));

      // Probleem melden zonder Claude
      await p.click('#fbbtn');
      await p.locator('.fbbox textarea').fill('Testmelding zonder Claude');
      await p.locator('.fbbox button', { hasText: 'Bewaren' }).click();
      await p.waitForTimeout(200);

      // Offline quiz (meerkeuze zonder AI) + gsm-modus zonder blokkade
      await p.evaluate(() => { location.hash = 'quiz'; });
      await p.waitForTimeout(200);
      await p.locator('button', { hasText: '🎯 Start de quiz' }).click();
      await p.waitForTimeout(200);
      chk('zonder AI: quiz toont offline meerkeuzeopties', (await p.locator('.mcopt').count()) >= 2);
      await p.locator('.mcopt').first().click();
      await p.waitForTimeout(150);
      chk('zonder AI: quiz kijkt meerkeuze lokaal na', await p.locator('.qcard .verdict').first().isVisible());

      await p.evaluate(() => { location.hash = 'gsm'; });
      await p.waitForTimeout(200);
      const gsmTekst = await p.locator('.gcard').textContent();
      chk('zonder AI: gsm-modus werkt zonder Claude-blokkade', !/alleen als je StudyBuddy in Claude opent/.test(gsmTekst) && gsmTekst.trim().length > 10);

      // Instellingen: app-adres wijzigen en controleren op #podcast
      await p.evaluate(() => { location.hash = 'home'; });
      await p.waitForTimeout(150);
      await p.click('#studioGear .sgm-gear');
      await p.click('#studioGear [aria-label="Lessen en deadlines uit je andere apps"]');
      await p.waitForTimeout(150);
      await p.locator('#studioGear .sb-url-input').fill('javascript:alert(1)');
      await p.locator('#studioGear .sb-url-save').click();
      chk('app-adres: weigert onveilig javascript:-adres', /geldig http/.test(await p.locator('#studioGear .sb-url-status').textContent()));

      await p.locator('#studioGear .sb-url-input').fill('https://voorbeeld.invalid/studybuddy');
      await p.locator('#studioGear .sb-url-save').click();
      chk('app-adres: bewaart geldig https-adres', /Ingesteld op https:\/\/voorbeeld\.invalid\/studybuddy/.test(await p.locator('#studioGear .sb-url-status').textContent()));

      await p.evaluate(() => { location.hash = 'podcast'; });
      await p.waitForTimeout(200);
      const podHref = await p.locator('a', { hasText: 'Open StudyBuddy in je browser' }).getAttribute('href');
      chk('podcast gebruikt ingesteld app-adres i.p.v. claude.ai', podHref === 'https://voorbeeld.invalid/studybuddy', podHref);

      // Herladen: alle gegevens nog aanwezig
      await p.reload({ waitUntil: 'load' });
      await p.waitForTimeout(300);
      const naReload = await p.evaluate(async () => {
        const u = await window.StudyBuddyHost.maakUitvoer();
        return {
          done: !!(u.progress.done && u.progress.done['cs:H1-Greeting'] && u.progress.done['cs:H1-Greeting'].v),
          quizCount: Object.keys(u.progress.res || {}).length,
          code: u.saved['lab-H1-Greeting'] && u.saved['lab-H1-Greeting'].code,
          meldingen: ((u.saved.feedback || {}).items || []).length,
          url: window.StudyBuddyHost.appUrl(),
        };
      });
      chk('na herladen: afgevinkte oefening bewaard', naReload.done === true);
      chk('na herladen: ingetypte oefencode bewaard', naReload.code === mijnCode);
      chk('na herladen: quizvoortgang bewaard', naReload.quizCount >= 1);
      chk('na herladen: melding bewaard zonder Claude', naReload.meldingen === 1);
      chk('na herladen: ingesteld app-adres bewaard', naReload.url === 'https://voorbeeld.invalid/studybuddy');

      // Kapot bestand weigeren zonder iets te overschrijven
      const kapotPad = path.join(TMP, 'kapot.json');
      const vreemdPad = path.join(TMP, 'vreemd.json');
      fs.writeFileSync(kapotPad, '{ dit is geen json');
      fs.writeFileSync(vreemdPad, JSON.stringify({ app: 'AndereApp', progress: {} }));
      await p.click('#studioGear .sgm-gear');
      await p.click('#studioGear [aria-label="Lessen en deadlines uit je andere apps"]');
      await p.waitForTimeout(150);
      await p.setInputFiles('#studioGear .sb-imp-file', kapotPad);
      await p.waitForTimeout(150);
      chk('invoer: kapot JSON-bestand geweigerd', /geen geldige JSON/.test(await p.locator('#studioGear .sb-imp-status').textContent()));
      await p.setInputFiles('#studioGear .sb-imp-file', vreemdPad);
      await p.waitForTimeout(150);
      chk('invoer: bestand van andere app geweigerd', /niet bij StudyBuddy/.test(await p.locator('#studioGear .sb-imp-status').textContent()));

      // Gewone browserdownload bij Uitvoeren
      let exportPad = path.join(TMP, 'export.json');
      if (base.startsWith('http')) {
        const [dl] = await Promise.all([
          p.waitForEvent('download'),
          p.locator('#studioGear .sb-exp-btn').click(),
        ]);
        chk('downloads zonder Claude: gewone browserdownload werkt', /^studybuddy-gegevens-.*\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
        await dl.saveAs(exportPad);
      } else {
        await p.locator('#studioGear .sb-exp-btn').click();
        const b1 = await p.evaluate(() => window.StudyBuddyHost.maakUitvoer());
        fs.writeFileSync(exportPad, JSON.stringify(b1, null, 2));
      }
      const geexporteerd = JSON.parse(fs.readFileSync(exportPad, 'utf8'));
      chk('zonder Claude: 0 console- of paginafouten', errs.length === 0, errs);
      await ctx.close();

      // Uitvoer + invoer op een volledig schoon profiel geeft exact hetzelfde terug
      const schoon = await openCtx();
      await schoon.p.click('#studioGear .sgm-gear');
      await schoon.p.click('#studioGear [aria-label="Lessen en deadlines uit je andere apps"]');
      await schoon.p.waitForTimeout(150);
      await schoon.p.setInputFiles('#studioGear .sb-imp-file', exportPad);
      await schoon.p.waitForTimeout(200);
      const previewTekst = await schoon.p.locator('#studioGear .sb-imp-preview').textContent();
      chk('invoer: toont eerst voorbeeld met aantallen', /1 oefening afgevinkt/.test(previewTekst) && /1 uitwerking/.test(previewTekst), previewTekst);
      await schoon.p.locator('#studioGear .sb-imp-replace').click();
      await schoon.p.waitForTimeout(250);
      await schoon.p.reload({ waitUntil: 'load' });
      await schoon.p.waitForTimeout(300);
      const hersteld = await schoon.p.evaluate(() => window.StudyBuddyHost.maakUitvoer());
      chk('uitvoer + invoer: progress identiek na herladen', JSON.stringify(hersteld.progress) === JSON.stringify(geexporteerd.progress));
      chk('uitvoer + invoer: saved code & meldingen identiek na herladen', JSON.stringify(hersteld.saved) === JSON.stringify(geexporteerd.saved));
      chk('uitvoer + invoer: voorkeuren identiek na herladen', JSON.stringify(hersteld.voorkeuren) === JSON.stringify(geexporteerd.voorkeuren));
      chk('schoon profiel: 0 console- of paginafouten', schoon.errs.length === 0, schoon.errs);
      await schoon.ctx.close();
    }

    // ===== DEEL 2: Met een nagemaakte window.claude =====
    {
      const claudeStub = () => {
        const store = {
          'data/users/claude-u42/progress': { res: { 'csharp-01-01': '111' }, zwak: {}, done: {}, days: {}, typed: {}, slides: {} },
        };
        window.__claudeWrites = [];
        window.__claudeDownloads = [];
        window.__claudePrompts = [];
        const doc = (pad) => ({
          get: async () => ({ id: pad.split('/').pop(), exists: !!store[pad], data: () => store[pad] && JSON.parse(JSON.stringify(store[pad])) }),
          set: async (d) => { window.__claudeWrites.push(pad); store[pad] = JSON.parse(JSON.stringify(d)); },
          delete: async () => { delete store[pad]; },
          onSnapshot: () => () => {},
        });
        const collection = (c) => ({
          doc: (id) => doc(c + '/' + id),
          get: async () => ({
            docs: Object.keys(store)
              .filter((k) => k.startsWith(c + '/') && !k.slice(c.length + 1).includes('/'))
              .map((k) => ({ id: k.slice(c.length + 1), exists: true, data: () => JSON.parse(JSON.stringify(store[k])) })),
          }),
        });
        const sample = async (prompt, opts) => {
          window.__claudePrompts.push(['tekst', prompt.slice(0, 60)]);
          const text = 'Uitleg vanuit nagemaakte Claude.';
          if (opts && opts.onText) opts.onText({ text });
          return { text };
        };
        sample.json = async (prompt) => {
          window.__claudePrompts.push(['json', prompt.slice(0, 60)]);
          if (/compileert/.test(prompt)) {
            return { compileert: true, score: 9, samenvatting: 'Netjes opgelost in mock-Claude.', output: 'Dag Sam!', fouten: [], minpunten: [], goed: ['Duidelijke code'] };
          }
          return {
            vraag: 'Wat doet Console.WriteLine?',
            code: 'Console.WriteLine("Hoi");',
            opties: ['Toont een regel tekst', 'Sluit het programma', 'Wist de schijf', 'Maakt een map'],
            juist: 0,
            uitleg: 'WriteLine schrijft tekst gevolgd door een nieuwe regel.',
            waarom_fout: ['', 'Dat doet Environment.Exit', 'Niet waar', 'Dat doet Directory.CreateDirectory'],
            fout_kort: 'basisuitvoer',
          };
        };
        sample.limits = async () => ({ images: false });
        const downloads = {
          save: async ({ filename, data }) => {
            const size = data && typeof data.size === 'number' ? data.size : String(data || '').length;
            window.__claudeDownloads.push({ filename, size });
          },
        };
        window.claude = {
          use: async (naam) => {
            if (naam === 'db') return { doc, collection };
            if (naam === 'user') return { id: async () => 'claude-u42' };
            if (naam === 'sample') return sample;
            if (naam === 'downloads') return downloads;
            return null;
          },
        };
      };

      const { ctx, p, errs } = await openCtx(claudeStub);
      const st = await p.evaluate(() => window.StudyBuddyHost.status());
      chk('met window.claude: gebruikt externe Claude-koppeling en uid', st.inClaude === true && st.opslag === 'extern' && st.uid === 'claude-u42' && st.ai === true, st);

      // Oefening nakijken via window.claude sample.json + opslag op data/users/claude-u42
      await p.evaluate(() => { location.hash = 'o-csharp-01-01'; });
      await p.waitForTimeout(250);
      await p.locator('textarea.code').first().fill('public static void Greeting()\n{\n    Console.WriteLine("Dag Sam!");\n}');
      await p.locator('button', { hasText: '✅ Nakijken' }).click();
      await p.waitForTimeout(250);
      chk('met window.claude: AI-feedback uit sample.json getoond', /Netjes opgelost in mock-Claude/.test(await p.locator('section.fb').textContent()));

      // Uitvoeren gebruikt claude.downloads.save
      await p.evaluate(() => window.StudyBuddyHost.uitvoeren());
      await p.waitForTimeout(150);
      const claudeSporen = await p.evaluate(() => ({
        writes: window.__claudeWrites,
        downloads: window.__claudeDownloads,
        prompts: window.__claudePrompts.length,
      }));
      chk('met window.claude: schrijft naar data/users/claude-u42/...', claudeSporen.writes.includes('data/users/claude-u42/progress') && claudeSporen.writes.includes('data/users/claude-u42/lab-H1-Greeting'), claudeSporen.writes);
      chk('met window.claude: gebruikt claude downloads-capability', claudeSporen.downloads.length === 1 && /^studybuddy-gegevens-/.test(claudeSporen.downloads[0].filename), claudeSporen.downloads);
      chk('met window.claude: 0 console- of paginafouten', errs.length === 0, errs);
      await ctx.close();
    }

    // ===== DEEL 3: Vervangbare AI-laag zonder window.claude =====
    {
      const { ctx, p, errs } = await openCtx();
      await p.evaluate(() => {
        window.StudyBuddyHost.zetAI(async (prompt) => {
          if (/Antwoord met enkel JSON/.test(prompt)) {
            return '```json\n{"compileert":true,"score":8,"samenvatting":"Nagekeken door vervangbare gratis AI.","output":"Ok","fouten":[],"minpunten":[],"goed":["Goed bezig"]}\n```';
          }
          return 'Simpele uitleg door vervangbare gratis AI.';
        });
      });
      await p.evaluate(() => { location.hash = 'o-csharp-01-01'; });
      await p.waitForTimeout(200);
      await p.locator('button', { hasText: '📑 Theorie' }).click();
      await p.waitForTimeout(100);
      await p.locator('button', { hasText: '🧠 Leg het me uit' }).click();
      await p.waitForTimeout(150);
      chk('vervangbare AI: tekst-uitleg werkt zonder window.claude', /vervangbare gratis AI/.test(await p.locator('.explain').textContent()));
      chk('vervangbare AI: 0 console- of paginafouten', errs.length === 0, errs);
      await ctx.close();
    }
  } finally {
    await b.close();
    if (srv) await srv.sluit();
    fs.rmSync(TMP, { recursive: true, force: true });
  }

  console.log(res.join('\n'));
  process.exit(res.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
