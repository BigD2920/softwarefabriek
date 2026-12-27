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
