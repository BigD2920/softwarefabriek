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
