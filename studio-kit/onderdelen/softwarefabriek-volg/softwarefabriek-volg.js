/*
 * Studio-onderdeel: volg De Softwarefabriek (softwarefabriek-volg) - v1.0.0
 * Laat een app de algemene instellingen van De Softwarefabriek volgen (issue #537).
 *
 * De launcher van De Softwarefabriek geeft alleen onschuldige waarden mee in het hash-fragment
 * als hij een app opent:
 *   #sf-versie=1&sf-thema=donker&sf-taal=nl&sf-tekst=112&sf-beweging=0&sf-meldingen=1&sf-stem=0
 * Sleutels, wachtwoorden en noodstoppen gaan nooit mee: alleen de velden hieronder worden gelezen.
 *
 * Voorrang (voorstel, nog geen besluit van de eigenaar): de app volgt de algemene instelling
 * tot de gebruiker in de app zelf iets aanpast. Dan wint de app. De knop "Volg De Softwarefabriek"
 * zet dat terug.
 *
 * Gebruik in een app die StudioMenu gebruikt:
 *   let volg = null;
 *   const sm = StudioMenu.create({ ..., extra: [
 *     { id: 'softwarefabriek', icon: '...', label: 'Volg De Softwarefabriek', build: () => volg.paneel() },
 *   ] });
 *   volg = StudioVolg.create({
 *     sleutel: 'mijn-app', opslag: window.localStorage, hash: location.hash,
 *     inst: sm.inst, paneel: document.getElementById('studioGear'),
 *   });
 *
 * Zonder de launcher werkt de app gewoon met haar eigen instellingen: leesBrug geeft dan null.
 */
(function (root) {
  'use strict';
  const VERSIE = '1.0.0';
  const THEMAS = ['systeem', 'licht', 'donker'];
  const TALEN = ['nl', 'en'];
  const GROOTTES = [90, 100, 112, 125];
  const AANUIT = { minderBeweging: 'sf-beweging', meldingen: 'sf-meldingen', stem: 'sf-stem' };

  /** Leest de algemene instellingen uit het hash-fragment. Onbekende of kapotte waarden vallen weg. */
  function leesBrug(hash) {
    const h = String(hash == null ? '' : hash).replace(/^#/, '');
    if (!h || h.indexOf('sf-') !== 0) return null;
    let p;
    try { p = new URLSearchParams(h); } catch (e) { return null; }
    if (p.get('sf-versie') !== '1') return null;
    const uit = {};
    const thema = p.get('sf-thema');
    if (THEMAS.indexOf(thema) >= 0) uit.thema = thema;
    const taal = p.get('sf-taal');
    if (TALEN.indexOf(taal) >= 0) uit.taal = taal;
    const tekst = Number(p.get('sf-tekst'));
    if (GROOTTES.indexOf(tekst) >= 0) uit.tekstgrootte = tekst;
    Object.keys(AANUIT).forEach((veld) => {
      const w = p.get(AANUIT[veld]);
      if (w === '1') uit[veld] = true;
      else if (w === '0') uit[veld] = false;
    });
    return Object.keys(uit).length ? uit : null;
  }

  const volgSleutel = (sleutel) => 'sf-volgt:' + sleutel;

  /** Korte tekst van wat de launcher meegaf, voor het paneel. */
  function samenvatting(brug) {
    if (!brug) return '';
    const delen = [];
    if (brug.thema) delen.push('thema ' + brug.thema);
    if (brug.taal) delen.push('taal ' + brug.taal);
    if (brug.tekstgrootte) delen.push('tekst ' + brug.tekstgrootte + '%');
    if (brug.minderBeweging !== undefined) delen.push('minder beweging ' + (brug.minderBeweging ? 'aan' : 'uit'));
    if (brug.meldingen !== undefined) delen.push('meldingen ' + (brug.meldingen ? 'aan' : 'uit'));
    if (brug.stem !== undefined) delen.push('stem ' + (brug.stem ? 'aan' : 'uit'));
    return delen.join(', ');
  }

  // Welke algemene velden kent de app (via StudioSettings) en hoe heten ze daar?
  // Taal, meldingen en stem heeft de planner niet: die worden netjes overgeslagen.
  const NAAR_APP = [['thema', 'thema'], ['tekstgrootte', 'grootte'], ['minderBeweging', 'beweging']];

  function create(opts) {
    const o = opts || {};
    const sleutel = volgSleutel(o.sleutel || 'app');
    const opslag = o.opslag || null;
    const inst = o.inst || null;
    const brug = leesBrug(o.hash);
    const get = (k) => { try { return opslag ? opslag.getItem(k) : null; } catch (e) { return null; } };
    const set = (k, v) => { try { if (opslag) opslag.setItem(k, v); } catch (e) { } };
    const del = (k) => { try { if (opslag) opslag.removeItem(k); } catch (e) { } };

    const volgt = () => get(sleutel) !== 'eigen';

    /** Zet de algemene waarden in de app, alleen zolang de app volgt. */
    function pasToe() {
      if (!brug || !inst || !volgt()) return false;
      let iets = false;
      NAAR_APP.forEach(([van, naar]) => {
        if (brug[van] === undefined) return;
        let nu;
        try { nu = inst.instellingen[naar]; } catch (e) { nu = undefined; }
        if (nu !== brug[van]) { inst.zet(naar, brug[van]); iets = true; }
      });
      return iets;
    }

    /** De gebruiker paste iets in de app zelf aan: vanaf nu wint de app. */
    function markeerEigen() { set(sleutel, 'eigen'); }

    /** Terug naar volgen: de algemene instellingen gelden weer. */
    function volgWeer() { del(sleutel); return pasToe(); }

    function paneel() {
      const doc = typeof document !== 'undefined' ? document : null;
      if (!doc) return null;
      const wrap = doc.createElement('div'); wrap.className = 'sf-volg-paneel sas-paneel';
      const titel = doc.createElement('div'); titel.className = 'sas-label'; titel.textContent = 'Volg De Softwarefabriek';
      const status = doc.createElement('p'); status.className = 'sf-volg-status';
      const uitleg = doc.createElement('p'); uitleg.className = 'sas-info';
      uitleg.textContent = 'De algemene instellingen van De Softwarefabriek gelden hier, tot je ze in deze app zelf aanpast.';
      const bron = doc.createElement('p'); bron.className = 'sas-info';
      const knop = doc.createElement('button'); knop.type = 'button'; knop.className = 'sf-volg-knop';
      knop.textContent = 'Volg De Softwarefabriek';
      function vers() {
        status.textContent = volgt() ? 'Deze app volgt De Softwarefabriek.' : 'Deze app gebruikt je eigen keuzes.';
        bron.textContent = brug ? 'Ontvangen: ' + samenvatting(brug) + '.' : 'Geen algemene instellingen ontvangen. Open deze app via De Softwarefabriek.';
      }
      knop.addEventListener('click', (e) => { if (e && e.stopPropagation) e.stopPropagation(); volgWeer(); vers(); });
      wrap.append(titel, status, uitleg, bron, knop);
      vers();
      return wrap;
    }

    // Aanpassingen in de eigen instellingen van de app (de panelen van StudioSettings) betekenen: eigen keuzes.
    if (o.paneel && typeof o.paneel.addEventListener === 'function') {
      const raak = (e) => {
        const t = e && e.target;
        if (!t || typeof t.closest !== 'function') return;
        if (t.closest('.sf-volg-paneel')) return;
        if (t.closest('.sas-keuze, .sas-staal, .sas-herstel, .sas-schakel')) markeerEigen();
      };
      o.paneel.addEventListener('click', raak);
      o.paneel.addEventListener('change', raak);
    }

    pasToe();
    return { brug: brug, volgt: volgt, markeerEigen: markeerEigen, pasToe: pasToe, volgWeer: volgWeer, paneel: paneel, versie: VERSIE };
  }

  root.StudioVolg = { create: create, leesBrug: leesBrug, samenvatting: samenvatting, version: VERSIE };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioVolg;
})(typeof window !== 'undefined' ? window : globalThis);
