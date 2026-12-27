/* studio-menu 1.0.0 = gear-menu 1.0.0 + app-settings 1.0.0 + update-check 1.0.0 + lijm. Niet met de hand aanpassen: python3 build.py */
/*
 * Studio-onderdeel: tandwiel-menu (gear menu) · v1.0.0
 * Patroon: één ⚙-knop. Tik erop -> een rij optie-icoontjes. Tik op een icoontje -> de opties van dat icoontje.
 * Er staat altijd hoogstens één optiepaneel open. Geen afhankelijkheden, werkt in elke moderne browser.
 *
 * Gebruik:
 *   const menu = StudioGearMenu.create({
 *     label: 'Instellingen',                       // schermlezertekst van het tandwiel
 *     items: [
 *       { id: 'timer', icon: '⏱', label: 'Timer', build: () => mijnTimerPaneel() },
 *       { id: 'sound', icon: '🎵', label: 'Achtergrondgeluid', build: () => mijnGeluidPaneel() },
 *     ],
 *   });
 *   container.appendChild(menu.el);
 *   // menu.close() sluit alles; menu.open('sound') opent meteen een paneel.
 *
 * build() geeft een DOM-element terug en wordt pas opgeroepen bij de eerste keer openen.
 */
(function (root) {
  'use strict';
  function mkBtn(icon, label, cls) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = icon;
    b.setAttribute('aria-label', label); b.title = label; b.setAttribute('aria-expanded', 'false');
    return b;
  }
  function create(opts) {
    const o = opts || {}; const items = o.items || [];
    const wrap = document.createElement('div'); wrap.className = 'sgm' + (o.className ? ' ' + o.className : '');
    const gear = mkBtn(o.icon || '⚙', o.label || 'Instellingen', 'sgm-btn sgm-gear');
    const bar = document.createElement('div'); bar.className = 'sgm-bar'; bar.hidden = true; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', o.label || 'Instellingen');
    const panels = document.createElement('div'); panels.className = 'sgm-panels';
    const state = items.map((it) => {
      const b = mkBtn(it.icon, it.label, 'sgm-btn sgm-item');
      const p = document.createElement('div'); p.className = 'sgm-panel'; p.hidden = true; p.dataset.id = it.id;
      b.addEventListener('click', (e) => { e.stopPropagation(); open(p.hidden ? it.id : null); });
      bar.appendChild(b); panels.appendChild(p);
      return { it, b, p, built: false };
    });
    function open(id) {
      if (id) { bar.hidden = false; gear.setAttribute('aria-expanded', 'true'); }
      state.forEach((s) => {
        const on = s.it.id === id;
        if (on && !s.built) { s.p.appendChild(s.it.build()); s.built = true; }
        s.p.hidden = !on; s.b.setAttribute('aria-expanded', String(on)); s.b.classList.toggle('on', on);
      });
    }
    function close() { bar.hidden = true; gear.setAttribute('aria-expanded', 'false'); open(null); }
    gear.addEventListener('click', (e) => { e.stopPropagation(); if (bar.hidden) { bar.hidden = false; gear.setAttribute('aria-expanded', 'true'); } else close(); });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !bar.hidden) { e.stopPropagation(); close(); gear.focus(); } });
    wrap.append(gear, bar, panels);
    return { el: wrap, open, close };
  }
  root.StudioGearMenu = { create, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * Studio-onderdeel: app-instellingen (app-settings) · v1.0.0
 * Drie icoontjes voor het ⚙-menu (gear-menu):
 *   🎨 Weergave: thema (systeem / licht / donker) en kleuren (palet), knop "standaard herstellen"
 *   🔠 Tekst: tekstgrootte (klein, normaal, groot, extra groot) en ruimere regels
 *   ♿ Toegankelijk: hoog contrast en minder beweging
 * Alles werkt meteen (geen opslaan-knop) en wordt onthouden.
 *   - Thema, kleuren, contrast en beweging: op dit toestel (localStorage) én, met de artifact-db,
 *     op al je toestellen (document `studio/instellingen`).
 *   - Tekstgrootte en regelafstand: alleen op dit toestel (een gsm wil vaak iets anders dan een pc).
 *
 * Gebruik:
 *   const inst = StudioSettings.create({
 *     sleutel: 'mijn-app', basisTekst: '16px',            // font-size van body in de app
 *     paletten: [ { id: 'standaard', naam: 'Standaard', staal: '#1f5fae' },
 *                 { id: 'paars', naam: 'Paars', staal: '#6b4eff',
 *                   licht: { '--accent': '#6b4eff' }, donker: { '--accent': '#a993ff' } } ],
 *     contrast: { licht: { '--muted': '#333' }, donker: { '--muted': '#ddd' } },
 *     db: window.claude && window.claude.use ? window.claude.use('db') : null,
 *   });
 *   menu-items: ...inst.items   (drie items voor StudioGearMenu.create)
 * Het thema gebruikt `data-theme` op <html>, zoals de Claude-viewer en de apps zelf.
 */
(function (root) {
  'use strict';
  const VERSIE = '1.0.0';
  const STANDAARD = { thema: 'systeem', palet: 'standaard', contrast: false, beweging: false, grootte: 100, ruim: false };
  const GEDEELD = ['thema', 'palet', 'contrast', 'beweging'];
  const GROOTTES = [[90, 'Klein'], [100, 'Normaal'], [112, 'Groot'], [125, 'Extra groot']];
  const THEMAS = [['systeem', 'Systeem'], ['licht', 'Licht'], ['donker', 'Donker']];

  function el(tag, cls, txt) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  // alleen veilige CSS-namen en -waarden (waarden komen uit de app zelf, maar toch)
  function cssVars(o) {
    return Object.entries(o || {}).filter(([k, v]) => /^--[\w-]+$/.test(k) && /^[^;{}<>]*$/.test(String(v))).map(([k, v]) => k + ':' + v).join(';');
  }
  // ongeldige velden vallen terug op `basis` (standaard: de standaardinstellingen)
  function schoon(s, paletIds, basis) {
    const o = Object.assign({}, basis || STANDAARD);
    if (!s || typeof s !== 'object') return o;
    if (THEMAS.some(([v]) => v === s.thema)) o.thema = s.thema;
    if (paletIds.includes(s.palet)) o.palet = s.palet;
    if (typeof s.contrast === 'boolean') o.contrast = s.contrast;
    if (typeof s.beweging === 'boolean') o.beweging = s.beweging;
    if (GROOTTES.some(([v]) => v === s.grootte)) o.grootte = s.grootte;
    if (typeof s.ruim === 'boolean') o.ruim = s.ruim;
    return o;
  }

  function create(opts) {
    const o = opts || {};
    const paletten = (o.paletten && o.paletten.length ? o.paletten : [{ id: 'standaard', naam: 'Standaard', staal: '#888' }]);
    const ids = paletten.map((p) => p.id);
    const sleutel = 'studio-inst:' + (o.sleutel || 'app');
    const html = document.documentElement;
    const viewerThema = html.getAttribute('data-theme'); // wat de Claude-viewer zette (of null)
    let st = schoon(lsGet(sleutel), ids);
    let doc = null, laatstGeschreven = '';
    const stijl = el('style'); stijl.id = 'studio-inst-stijl';
    const panelen = new Set();

    function css() {
      const p = paletten.find((x) => x.id === st.palet) || paletten[0];
      const L = cssVars(Object.assign({}, p.licht, st.contrast && o.contrast ? o.contrast.licht : null));
      const D = cssVars(Object.assign({}, p.donker || p.licht, st.contrast && o.contrast ? o.contrast.donker : null));
      let s = '';
      if (L) s += '@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){' + L + '}}:root[data-theme="light"]{' + L + '}';
      if (D) s += '@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){' + D + '}}:root[data-theme="dark"]{' + D + '}';
      const k = st.grootte / 100;
      if (k !== 1) s += 'html{font-size:' + (100 * k) + '%}body{font-size:calc(' + (o.basisTekst || '16px') + ' * ' + k + ')}';
      if (st.ruim) s += 'body,body p,body li,body dd{line-height:1.8}';
      if (st.beweging) s += '*,*::before,*::after{animation-duration:0s!important;animation-iteration-count:1!important;transition:none!important;scroll-behavior:auto!important}';
      if (st.contrast) s += 'a{text-decoration-thickness:2px}:focus-visible{outline-width:3px!important}';
      return s;
    }
    let bezigThema = false;
    function zetThema() {
      bezigThema = true;
      if (st.thema === 'licht') html.setAttribute('data-theme', 'light');
      else if (st.thema === 'donker') html.setAttribute('data-theme', 'dark');
      else if (viewerThema) html.setAttribute('data-theme', viewerThema); else html.removeAttribute('data-theme');
      bezigThema = false;
    }
    function pasToe() {
      stijl.textContent = css(); if (!stijl.isConnected) (document.body || html).appendChild(stijl);
      zetThema();
      html.classList.toggle('studio-minder-beweging', st.beweging);
      html.classList.toggle('studio-hoog-contrast', st.contrast);
      GROOTTES.forEach(([g]) => html.classList.toggle('studio-tekst-' + g, st.grootte === g && g !== 100));
      panelen.forEach((f) => f());
      if (typeof o.opWijziging === 'function') { try { o.opWijziging(Object.assign({}, st)); } catch (e) { } }
    }
    // De viewer kan data-theme later nog zetten: een eigen keuze (licht/donker) blijft dan staan.
    let herstel = 0;
    new MutationObserver(() => {
      if (bezigThema || st.thema === 'systeem' || herstel > 20) return;
      const wil = st.thema === 'licht' ? 'light' : 'dark';
      if (html.getAttribute('data-theme') !== wil) { herstel++; zetThema(); }
    }).observe(html, { attributes: true, attributeFilter: ['data-theme'] });

    function zet(veld, waarde) {
      st[veld] = waarde; lsSet(sleutel, st); pasToe();
      if (doc && GEDEELD.includes(veld)) {
        const d = {}; GEDEELD.forEach((k) => { d[k] = st[k]; }); d.gezien = Date.now();
        laatstGeschreven = JSON.stringify(GEDEELD.map((k) => d[k]));
        doc.set(d).catch(() => { });
      }
    }
    function herstelStandaard() {
      st = Object.assign({}, STANDAARD); lsSet(sleutel, st); pasToe();
      if (doc) { const d = {}; GEDEELD.forEach((k) => { d[k] = st[k]; }); d.gezien = Date.now(); laatstGeschreven = JSON.stringify(GEDEELD.map((k) => d[k])); doc.set(d).catch(() => { }); }
    }

    async function koppelDb(p) {
      let db = null; try { db = await p; } catch (e) { db = null; }
      if (!db || typeof db.doc !== 'function') return;
      try {
        doc = db.doc(o.dbPad || 'studio/instellingen');
        const neem = (d) => {
          if (!d) return;
          const sleutelD = JSON.stringify(GEDEELD.map((k) => d[k]));
          if (sleutelD === laatstGeschreven) return;
          const n = schoon(d, ids, st); let anders = false;
          GEDEELD.forEach((k) => { if (n[k] !== st[k]) { st[k] = n[k]; anders = true; } });
          if (anders) { lsSet(sleutel, st); pasToe(); }
        };
        const s = await doc.get();
        if (s && s.exists) neem(s.data());
        if (typeof doc.onSnapshot === 'function') doc.onSnapshot((x) => { if (x && x.exists) neem(x.data()); }, () => { });
      } catch (e) { doc = null; }
    }

    // ---- panelen ----
    function keuzeRij(label, opties, huidig, kies) {
      const rij = el('div', 'sas-rij'); const l = el('span', 'sas-label', label); const g = el('div', 'sas-keuzes');
      g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
      opties.forEach(([v, t]) => {
        const b = el('button', 'sas-keuze', t); b.type = 'button';
        b.setAttribute('aria-pressed', String(v === huidig())); b.addEventListener('click', () => kies(v)); g.append(b);
      });
      rij.append(l, g);
      return { rij, ververs: () => g.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(opties[i][0] === huidig()))) };
    }
    function schakelaar(label, uitleg, veld) {
      const lab = el('label', 'sas-schakel'); const i = el('input'); i.type = 'checkbox'; i.checked = st[veld];
      i.addEventListener('change', () => zet(veld, i.checked));
      const t = el('span'); t.append(el('b', null, label), el('small', null, uitleg)); lab.append(i, t);
      return { rij: lab, ververs: () => { i.checked = st[veld]; } };
    }
    function paneel(bouw) {
      return () => { const p = el('div', 'sas-paneel'); const delen = bouw(p); panelen.add(() => delen.forEach((d) => d.ververs())); return p; };
    }
    const weergave = paneel((p) => {
      const t = keuzeRij('Thema', THEMAS, () => st.thema, (v) => zet('thema', v));
      const kl = el('div', 'sas-rij'); kl.append(el('span', 'sas-label', 'Kleuren'));
      const g = el('div', 'sas-stalen'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Kleuren');
      paletten.forEach((pl) => {
        const b = el('button', 'sas-staal'); b.type = 'button'; b.title = pl.naam; b.setAttribute('aria-label', 'Kleuren: ' + pl.naam);
        if (/^#[0-9a-fA-F]{3,8}$/.test(pl.staal || '')) b.style.setProperty('--sas-staal', pl.staal);
        b.append(el('span', 'sas-bol'), el('span', 'sas-naam', pl.naam));
        b.addEventListener('click', () => zet('palet', pl.id)); g.append(b);
      });
      kl.append(g);
      const vk = { ververs: () => g.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(paletten[i].id === st.palet))) };
      const r = el('button', 'sas-herstel', '↺ Standaardinstellingen'); r.type = 'button'; r.addEventListener('click', herstelStandaard);
      const info = el('p', 'sas-info', o.db ? 'Thema en kleuren gelden op al je toestellen.' : 'Bewaard op dit toestel.');
      p.append(t.rij, kl, r, info); vk.ververs();
      return [t, vk];
    });
    const tekst = paneel((p) => {
      const g = keuzeRij('Tekstgrootte', GROOTTES, () => st.grootte, (v) => zet('grootte', v));
      const r = schakelaar('Ruimere regels', 'Meer ruimte tussen de regels, rustiger lezen.', 'ruim');
      p.append(g.rij, r.rij, el('p', 'sas-info', 'Tekstgrootte en regels gelden alleen op dit toestel.'));
      return [g, r];
    });
    const toegankelijk = paneel((p) => {
      const c = schakelaar('Hoog contrast', 'Donkerdere tekst en lijnen, duidelijkere focusrand.', 'contrast');
      const b = schakelaar('Minder beweging', 'Geen animaties of overgangen.', 'beweging');
      p.append(c.rij, b.rij);
      return [c, b];
    });

    pasToe();
    if (o.db) koppelDb(o.db);
    return {
      items: [
        { id: 'weergave', icon: '🎨', label: 'Thema en kleuren', build: weergave },
        { id: 'tekst', icon: '🔠', label: 'Tekstgrootte', build: tekst },
        { id: 'toegankelijk', icon: '♿', label: 'Toegankelijkheid', build: toegankelijk },
      ],
      get instellingen() { return Object.assign({}, st); },
      zet, herstelStandaard, versie: VERSIE,
    };
  }
  root.StudioSettings = { create, version: VERSIE, STANDAARD };
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * Studio-onderdeel: versie en updates (update-check) · v1.0.0
 * Voor apps die als Claude-artifact draaien. Hoort in het ⚙-menu (gear-menu) als icoontje 🔄.
 *
 * Wat het doet:
 *  1. Toont de versie die nu draait, de datum en "wat is nieuw".
 *  2. Knop "Bijwerken": laadt de app opnieuw, zodat dit toestel de nieuwste gepubliceerde versie krijgt.
 *  3. Na een update: korte melding "Bijgewerkt naar x.y.z" (onthouden per toestel in localStorage).
 *  4. Met de artifact-db (optioneel): onthoudt de hoogste versie die op een van je toestellen draaide
 *     (document `studio/versie`). Draait dit toestel een oudere versie, dan verschijnt bovenaan
 *     "Nieuwe versie beschikbaar · Bijwerken". Blijft dat zo na bijwerken, dan staat er online een
 *     oudere versie dan eerder (bv. overschreven vanuit een ander project) en zegt de melding dat.
 *
 * Gebruik:
 *   const upd = StudioUpdate.create({
 *     app: 'Webshop Projectplanner', versie: '1.1.0', datum: '2026-12-08',
 *     nieuw: ['Versie en updates in het tandwiel.'],
 *     db: claude.use('db'),            // optioneel: Promise of db-object; null = alleen dit toestel
 *     sleutel: 'webshop-planner',      // prefix voor localStorage
 *   });
 *   // in het tandwiel: { id: 'update', icon: '🔄', label: 'Versie en updates', build: upd.paneel }
 *   // optioneel: upd.opMelding = () => menu.open('update');  (klik op "wat is nieuw" in de melding)
 *
 * Geen afhankelijkheden. Alle tekst via textContent.
 */
(function (root) {
  'use strict';
  const VERSIE = '1.0.0';

  // "1.10.0" > "1.9.3"; niet-numerieke delen tellen als 0
  function vergelijk(a, b) {
    const pa = String(a || '0').split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b || '0').split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }
  function geldig(v) { return typeof v === 'string' && /^\d+(\.\d+){0,3}$/.test(v); }
  function el(tag, cls, txt) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { } }
  function datumNL(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return iso || '';
    const maanden = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    return (+m[3]) + ' ' + maanden[+m[2] - 1] + ' ' + m[1];
  }

  function create(opts) {
    const o = opts || {};
    const versie = o.versie;
    if (!geldig(versie)) throw new Error('StudioUpdate: ongeldige versie ' + versie);
    const pre = 'studio-update:' + (o.sleutel || o.app || 'app') + ':';
    const herlaad = o.herlaad || function () { location.reload(); };
    const pad = o.dbPad || 'studio/versie';
    const st = { hoogste: null, bron: 'toestel', status: 'ok', vorige: null, doc: null };
    const luisteraars = [];
    let paneelEl = null, balk = null;

    // ---- 1. per toestel: vorige versie onthouden ----
    const vorige = lsGet(pre + 'laatst');
    if (geldig(vorige)) {
      const c = vergelijk(versie, vorige);
      if (c > 0) st.vorige = vorige;           // net bijgewerkt
      if (c < 0) { st.hoogste = vorige; }      // dit toestel had al een nieuwere versie
    }
    const hoogsteLokaal = lsGet(pre + 'hoogste');
    if (geldig(hoogsteLokaal) && vergelijk(hoogsteLokaal, st.hoogste || versie) > 0) st.hoogste = hoogsteLokaal;
    if (vergelijk(versie, hoogsteLokaal || '0') > 0) lsSet(pre + 'hoogste', versie);
    lsSet(pre + 'laatst', versie);

    function bepaalStatus() {
      if (!st.hoogste || vergelijk(st.hoogste, versie) <= 0) {
        st.status = 'ok';
        const pg = ssGet(pre + 'poging');
        if (pg && vergelijk(versie, pg) >= 0) ssSet(pre + 'poging', null); // de gevraagde versie draait nu
      } else {
        // er draaide al een nieuwere versie. Al eens herladen voor precies die versie? Dan staat online iets ouders.
        st.status = ssGet(pre + 'poging') === st.hoogste ? 'ouder-online' : 'nieuw';
      }
      render();
      luisteraars.forEach((f) => { try { f(st.status, st.hoogste); } catch (e) { } });
    }

    function bijwerken() {
      if (st.status === 'nieuw' && st.hoogste) ssSet(pre + 'poging', st.hoogste);
      herlaad();
    }

    // ---- 2. db: hoogste versie over al je toestellen ----
    async function koppelDb(dbOfPromise) {
      let db = null;
      try { db = await dbOfPromise; } catch (e) { db = null; }
      if (!db || typeof db.doc !== 'function') return;
      try {
        st.doc = db.doc(pad);
        const verwerk = (d) => {
          const h = d && geldig(d.hoogste) ? d.hoogste : null;
          st.bron = 'toestellen';
          if (h && vergelijk(h, st.hoogste || versie) > 0) st.hoogste = h;
          if (!h || vergelijk(versie, h) > 0) {
            // deze versie is de nieuwste die we kennen: vastleggen (één schrijfactie, alleen bij verschil)
            st.doc.set({ hoogste: versie, app: o.app || '', datum: o.datum || '', gezien: Date.now() }).catch(() => { });
          }
          bepaalStatus();
        };
        const snap = await st.doc.get();
        verwerk(snap && snap.exists ? snap.data() : null);
        if (typeof st.doc.onSnapshot === 'function') {
          st.doc.onSnapshot((s) => { if (s && s.exists) verwerk(s.data()); }, () => { });
        }
      } catch (e) { /* geen db-toegang: werkt verder per toestel */ }
    }

    // ---- 3. weergave ----
    function maakBalk() {
      balk = el('div', 'sup-balk'); balk.setAttribute('role', 'status'); balk.hidden = true;
      const t = el('span', 'sup-balk-t'); const k = el('button', 'sup-knop sup-knop-hoofd', 'Bijwerken');
      k.type = 'button';
      const x = el('button', 'sup-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Melding sluiten');
      x.addEventListener('click', () => { balk.hidden = true; balk.dataset.dicht = st.status + st.hoogste; });
      balk.append(t, k, x);
      (o.balkIn || document.body).prepend(balk);
    }
    function toonBalk(tekst, knop) {
      if (!balk) maakBalk();
      if (balk.dataset.dicht === st.status + st.hoogste) return;
      balk.querySelector('.sup-balk-t').textContent = tekst;
      const k = balk.querySelector('.sup-knop-hoofd');
      k.hidden = !knop; k.textContent = knop || '';
      k.onclick = knop === 'Wat is nieuw' ? () => { balk.hidden = true; if (o.opMelding) o.opMelding(); } : bijwerken;
      balk.classList.toggle('sup-let-op', st.status === 'ouder-online');
      balk.hidden = false;
    }
    function render() {
      if (st.status === 'nieuw') toonBalk('Nieuwe versie ' + st.hoogste + ' beschikbaar (je hebt ' + versie + ').', 'Bijwerken');
      else if (st.status === 'ouder-online') toonBalk('Let op: online staat ' + versie + ', ouder dan ' + st.hoogste + ' die eerder al draaide. Meld dit aan Claude.', null);
      else if (st.vorige) toonBalk('Bijgewerkt naar ' + versie + '.', o.nieuw && o.nieuw.length ? 'Wat is nieuw' : null);
      else if (balk) balk.hidden = true;
      if (paneelEl) vulPaneel();
    }
    // Optioneel (o.installeer): knop "Download als app" via de desktop-capability van Claude.
    async function installRij(p) {
      const rij = el('div', 'sup-install'); p.append(rij);
      let d = null, st0 = 'unavailable';
      try { d = root.claude && root.claude.use ? await root.claude.use('desktop') : null; st0 = d && d.install ? await d.install.state() : 'unavailable'; } catch (e) { st0 = 'unavailable'; }
      if (d && d.fs) return; // draait al als app met volledige toegang
      const toon = (s) => {
        rij.textContent = '';
        if (s === 'installed' && d.install.open) {
          const k = el('button', 'sup-knop', '💻 Open de app'); k.type = 'button';
          k.addEventListener('click', () => d.install.open().then((r) => { if (r !== 'opened' && r !== 'cancelled') toon(r); }, () => { }));
          rij.append(k);
        } else if (s === 'installed') {
          rij.append(el('p', 'sup-dim sup-klein', '💻 Geïnstalleerd als app op deze computer.'));
        } else if (s === 'available') {
          const k = el('button', 'sup-knop', '💻 Download als app'); k.type = 'button';
          k.addEventListener('click', () => d.install.request().then(toon, () => toon('failed')));
          rij.append(k, el('p', 'sup-dim sup-klein', 'Installeert ' + (o.app || 'deze app') + ' als app op je computer, met een eigen venster en icoon.'));
        } else if (s === 'cancelled') { toon('available'); }
        else {
          rij.append(el('p', 'sup-dim sup-klein', '💻 Als app installeren kan vanuit de Claude-desktopapp (Windows of Mac): open ' + (o.app || 'de app') + ' daar en kies hier "Download als app".' + (s === 'failed' ? ' Installeren mislukte, probeer opnieuw.' : '')));
        }
      };
      toon(st0);
    }
    function vulPaneel() {
      const p = paneelEl; p.textContent = '';
      const kop = el('div', 'sup-kop');
      kop.append(el('b', null, (o.app ? o.app + ' ' : '') + 'versie ' + versie), el('span', 'sup-dim', o.datum ? ' · ' + datumNL(o.datum) : ''));
      const stat = el('p', 'sup-status');
      if (st.status === 'nieuw') stat.textContent = 'Er is een nieuwere versie: ' + st.hoogste + '.';
      else if (st.status === 'ouder-online') stat.textContent = 'Online staat een oudere versie dan ' + st.hoogste + '. Bijwerken helpt niet; meld het aan Claude.';
      else stat.textContent = st.bron === 'toestellen' ? 'Dit is de nieuwste versie die op je toestellen draaide.' : 'Nieuwste versie die dit toestel kent.';
      stat.classList.toggle('sup-let-op', st.status !== 'ok');
      const knop = el('button', 'sup-knop', st.status === 'nieuw' ? 'Bijwerken naar ' + st.hoogste : 'Bijwerken');
      knop.type = 'button'; knop.addEventListener('click', bijwerken);
      const uitleg = el('p', 'sup-dim sup-klein', 'Bijwerken laadt de app opnieuw met de nieuwste gepubliceerde versie. Je gegevens blijven bewaard.');
      p.append(kop, stat, knop, uitleg);
      if (o.installeer) installRij(p);
      if (o.nieuw && o.nieuw.length) {
        const d = el('details', 'sup-nieuw'); if (st.vorige) d.open = true;
        d.append(el('summary', null, 'Wat is nieuw in ' + versie));
        const ul = el('ul'); o.nieuw.forEach((r) => ul.append(el('li', null, r))); d.append(ul); p.append(d);
      }
    }
    function paneel() { paneelEl = el('div', 'sup-paneel'); vulPaneel(); return paneelEl; }

    const api = {
      paneel, bijwerken,
      get status() { return st.status; },
      get hoogste() { return st.hoogste || versie; },
      versie,
      opStatus(f) { luisteraars.push(f); },
    };
    Object.defineProperty(api, 'opMelding', { set(f) { o.opMelding = f; }, get() { return o.opMelding; } });
    if (typeof document !== 'undefined') {
      const start = () => { bepaalStatus(); if (o.db) koppelDb(o.db); };
      if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    }
    return api;
  }
  root.StudioUpdate = { create, vergelijk, version: VERSIE };
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * Studio-onderdeel: universeel ⚙-menu (studio-menu) · v1.0.0
 * Eén aanroep per app: tandwiel met 🎨 thema en kleuren, 🔠 tekst, ♿ toegankelijk, eigen app-opties en 🔄 versie en updates.
 * Bundel = gear-menu + app-settings + update-check + deze lijm (zie build.py). Standaard voor alle studio-apps (D-016).
 *
 *   const sm = StudioMenu.create({
 *     plek: document.getElementById('studioGear'),
 *     app: 'Mijn app', versie: '1.2.0', datum: '2026-12-08', sleutel: 'mijn-app', basisTekst: '16px',
 *     nieuw: ['...'], paletten: [...], contrast: {...},
 *     extra: [ { id: 'timer', icon: '⏱', label: 'Timer', build: () => ... } ],   // optioneel, komen vóór 🔄
 *     db: window.claude && window.claude.use ? window.claude.use('db') : null,
 *   });
 */
(function (root) {
  'use strict';
  function create(o) {
    const opt = o || {};
    const inst = root.StudioSettings.create({ sleutel: opt.sleutel || opt.app, basisTekst: opt.basisTekst, paletten: opt.paletten, contrast: opt.contrast, db: opt.db, opWijziging: opt.opWijziging });
    const upd = root.StudioUpdate.create({ app: opt.app, versie: opt.versie, datum: opt.datum, nieuw: opt.nieuw, sleutel: opt.sleutel || opt.app, db: opt.db, installeer: !!opt.installeer });
    const menu = root.StudioGearMenu.create({ label: opt.label || 'Instellingen', items: [].concat(inst.items, opt.extra || [], [{ id: 'update', icon: '🔄', label: 'Versie en updates', build: upd.paneel }]) });
    upd.opMelding = () => menu.open('update');
    if (opt.plek) opt.plek.appendChild(menu.el);
    // klik buiten het menu sluit het (niet bij een klik in de updatemelding)
    document.addEventListener('click', (e) => { if (e.target && e.target.closest && !e.target.closest('.sgm, .sup-balk')) menu.close(); });
    return { menu, inst, upd, el: menu.el };
  }
  root.StudioMenu = { create, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);
