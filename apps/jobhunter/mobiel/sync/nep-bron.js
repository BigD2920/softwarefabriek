/*
 * JobHunter J2 — nep-bron met uitsluitend verzonnen gegevens, voor de schermbouwers (J3, J4, J8).
 * Zelfde vorm als bron.js: lees(), beslis(id, keuze), opVerandering(functie), stand(), start(), stop().
 * Extra voor proberen: zetOnline(false/true) om de wachtrij en offline-stand te tonen.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHNepBron = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const KEUZES = ['goedkeuren', 'afwijzen', 'verstuurd', 'antwoord'];

  function kopie(x) {
    return x == null ? x : JSON.parse(JSON.stringify(x));
  }

  function verzonnenItems() {
    return [
      {
        id: 'demo-101', soort: 'Sollicitatie', versie: 'nep-1', titel: 'Magazijnmedewerker',
        bedrijf: 'Voorbeeld BV', gemeente: 'Gent', reistijd_min: 25, loon_van: 2400, loon_tot: 2800,
        kanaal: 'site', score: 7, deadline: '2027-01-15', status: 'concept_wacht',
        brief: 'Verzonnen begeleidende brief.', link: 'https://example.invalid/v/101', notitie: 'Verzonnen notitie.',
        geschiedenis: [],
      },
      {
        id: 'demo-102', soort: 'Sollicitatie', versie: 'nep-2', titel: 'Winkelmedewerker',
        bedrijf: 'Fictie NV', gemeente: 'Brugge', reistijd_min: 40, loon_van: null, loon_tot: null,
        kanaal: 'uithangbord', score: 5, deadline: null, status: 'concept_wacht',
        brief: null, link: 'https://example.invalid/v/102', notitie: null,
        geschiedenis: [],
      },
      {
        id: 'demo-103', soort: 'Stage', versie: 'nep-3', titel: 'Administratief medewerker',
        bedrijf: 'Testwerk VZW', gemeente: 'Leuven', reistijd_min: 15, loon_van: null, loon_tot: null,
        kanaal: 'kennis', score: 8, deadline: '2027-02-01', status: 'concept_wacht',
        brief: 'Nog geen brief.', link: null, notitie: 'Verzonnen stageplek.',
        geschiedenis: [],
      },
    ];
  }

  function maakNepBron(opties) {
    const o = opties || {};
    const nu = typeof o.nu === 'function' ? o.nu : function () { return Date.now(); };
    let items = kopie(Array.isArray(o.items) ? o.items : verzonnenItems());
    let teller = 100;
    let gelezenOp = new Date(nu()).toISOString();
    let offline = o.offline === true;
    let noodstop = o.noodstop === true;
    let wachtrij = [];
    let gestart = false;
    let timer = null;
    const listeners = [];

    let toestand = {
      toestand: offline ? 'fout' : 'gelijk',
      aantal: 0,
      offline: offline,
      code: offline ? 'OFFLINE' : null,
      uitleg: '',
      item: null,
      gelezen_op: gelezenOp,
    };

    function stand() {
      return kopie(Object.assign({}, toestand, { aantal: wachtrij.length, gelezen_op: gelezenOp }));
    }

    function meld(nieuw) {
      toestand = Object.assign({}, toestand, nieuw, { aantal: wachtrij.length });
      const moment = stand();
      for (const fn of listeners.slice()) {
        try { fn(kopie(moment)); } catch (_) { /* niets */ }
      }
    }

    function pasToe(taak) {
      const i = items.findIndex(function (x) { return String(x.id) === String(taak.id); });
      if (i < 0) return { ok: false, code: 'NIET_GEVONDEN', uitleg: 'Verzonnen item bestaat niet.' };
      const it = items[i];
      if (noodstop) return { ok: false, code: 'NOODSTOP', uitleg: 'De verzonnen noodstop staat aan.' };
      if (taak.keuze === 'goedkeuren' && it.status === 'afgewezen') return { ok: false, code: 'VERANDERD', uitleg: 'Al afgewezen.', item: kopie(it) };
      if (taak.keuze === 'afwijzen' && (it.status === 'goedgekeurd' || it.status === 'verstuurd')) return { ok: false, code: 'VERANDERD', uitleg: 'Al goedgekeurd.', item: kopie(it) };
      const nieuw = kopie(it);
      if (taak.keuze === 'goedkeuren') nieuw.status = 'goedgekeurd';
      if (taak.keuze === 'afwijzen') nieuw.status = 'afgewezen';
      if (taak.keuze === 'verstuurd') nieuw.status = 'verstuurd';
      if (taak.keuze === 'antwoord') nieuw.status = 'antwoord_ontvangen';
      nieuw.versie = 'nep-' + (++teller);
      items[i] = nieuw;
      return { ok: true, item: kopie(nieuw) };
    }

    async function lees() {
      gelezenOp = new Date(nu()).toISOString();
      if (offline) {
        if (wachtrij.length) meld({ toestand: 'wachtrij', offline: true, code: null, uitleg: '', item: null });
        else meld({ toestand: 'fout', offline: true, code: 'OFFLINE', uitleg: 'Verzonnen offline-stand.', item: null });
        return { ok: false, code: 'OFFLINE', offline: true, items: kopie(items), gelezen_op: gelezenOp, noodstop: noodstop };
      }
      if (wachtrij.length) await verwerkWachtrij();
      if (wachtrij.length) {
        return { ok: false, code: 'OFFLINE', offline: true, items: kopie(items), gelezen_op: gelezenOp, wachtrij: wachtrij.length };
      }
      meld({ toestand: 'gelijk', offline: false, code: null, uitleg: '', item: null });
      return { ok: true, items: kopie(items), gelezen_op: gelezenOp, noodstop: noodstop, offline: false };
    }

    async function verwerkWachtrij() {
      let laatsteFout = null;
      while (wachtrij.length && !offline) {
        const taak = wachtrij[0];
        meld({ toestand: 'bezig', offline: false, code: null, uitleg: '', item: null });
        const r = pasToe(taak);
        wachtrij.shift();
        if (r.ok) {
          laatsteFout = null;
        } else {
          laatsteFout = r;
        }
      }
      if (wachtrij.length) {
        meld({ toestand: 'wachtrij', offline: true, code: null, uitleg: '', item: null });
      } else if (laatsteFout) {
        meld({ toestand: 'fout', offline: false, code: laatsteFout.code, uitleg: laatsteFout.uitleg || '', item: laatsteFout.item || null });
      } else {
        meld({ toestand: 'gelijk', offline: false, code: null, uitleg: '', item: null });
      }
    }

    async function beslis(id, keuze) {
      const k = String(keuze == null ? '' : keuze);
      if (k === 'later') return { ok: true, later: true, nietsGedaan: true };
      if (KEUZES.indexOf(k) < 0) return { ok: false, code: 'FOUT', uitleg: 'Onbekende keuze.' };
      const it = items.find(function (x) { return String(x.id) === String(id); });
      if (!it) return { ok: false, code: 'FOUT', uitleg: 'Verzonnen item bestaat niet.' };
      const taak = { verzoek_id: 'nep-' + (++teller), id: it.id, keuze: k };
      if (offline) {
        wachtrij.push(taak);
        meld({ toestand: 'wachtrij', offline: true, code: null, uitleg: 'Verzonnen wachtrij: geen verbinding.', item: null });
        return { ok: true, in_wachtrij: true, aantal: wachtrij.length, verzoek_id: taak.verzoek_id };
      }
      const r = pasToe(taak);
      if (r.ok) {
        meld({ toestand: 'gelijk', offline: false, code: null, uitleg: '', item: null });
        return r;
      }
      meld({ toestand: 'fout', offline: false, code: r.code, uitleg: r.uitleg || '', item: r.item || null });
      return r;
    }

    function opVerandering(fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.push(fn);
      try { fn(stand()); } catch (_) { /* niets */ }
      return function () {
        const i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    }

    function zetOnline(waarde) {
      offline = !waarde;
      if (!offline && wachtrij.length) return verwerkWachtrij();
      if (offline) {
        if (wachtrij.length) meld({ toestand: 'wachtrij', offline: true, code: null, uitleg: '', item: null });
        else meld({ toestand: 'fout', offline: true, code: 'OFFLINE', uitleg: 'Verzonnen offline-stand.', item: null });
      } else {
        meld({ toestand: 'gelijk', offline: false, code: null, uitleg: '', item: null });
      }
      return Promise.resolve();
    }

    function zetOffline() {
      offline = true;
      if (wachtrij.length) meld({ toestand: 'wachtrij', offline: true, code: null, uitleg: '', item: null });
      else meld({ toestand: 'fout', offline: true, code: 'OFFLINE', uitleg: 'Verzonnen offline-stand.', item: null });
      return Promise.resolve();
    }

    function start() {
      gestart = true;
      timer = setInterval(function () { if (typeof document !== 'undefined' && document.hidden) return; lees(); }, 60000);
      if (timer && typeof timer.unref === 'function') timer.unref();
      return lees();
    }

    function stop() {
      gestart = false;
      if (timer) { clearInterval(timer); timer = null; }
    }

    return {
      lees: lees,
      ververs: lees,
      beslis: beslis,
      opVerandering: opVerandering,
      stand: stand,
      start: start,
      stop: stop,
      zetOnline: zetOnline,
      zetOffline: zetOffline,
      zetNoodstop: function (aan) { noodstop = !!aan; return stand(); },
    };
  }

  return { KEUZES: KEUZES, verzonnenItems: verzonnenItems, maakNepBron: maakNepBron };
});
