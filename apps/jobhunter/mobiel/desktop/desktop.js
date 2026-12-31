/*
 * JobHunter J4 — pure logica voor het desktonscherm (issue #464).
 * Geen DOM, geen netwerk. Verzonnen gegevens komen in de vorm van Item uit #461.
 * De schermlaag (scherm.js) gebruikt alleen deze functies en de nep-bron uit J2.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHDesktopLogica = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WACHTTIJD_MS = 10000;
  const WEEK_MS = 7 * 24 * 3600 * 1000;

  const STATUS_LABELS = Object.freeze({
    concept_wacht: 'Concept - wacht op OK',
    goedgekeurd: 'Goedgekeurd',
    afgewezen: 'Afgewezen',
    concept_klaar: 'Concept klaar',
    verstuurd: 'Verstuurd',
    zelf_invullen: 'Zelf invullen',
    niet_verstuurd: 'Niet verstuurd',
    vervallen: 'Vervallen',
    bezig: 'Bezig',
    bezig_verlopen: 'Bezig (verlopen)',
    gesprek_gepland: 'Gesprek gepland',
    gesprek_gehad: 'Gesprek gehad',
    lopend_contact: 'Lopend contact',
    antwoord_ontvangen: 'Antwoord ontvangen',
    zelf_afgehaakt: 'Zelf afgehaakt',
    aangenomen: 'Aangenomen',
    aanbod: 'Aanbod',
    geen_antwoord: 'Geen antwoord',
    overgeslagen: 'Overgeslagen',
    mislukt: 'Mislukt',
    onbekend: 'Onbekend',
    aandacht: 'Aandacht',
  });

  const TE_BESLISSEN = Object.freeze(['concept_wacht']);
  const ZELF_TE_DOEN = Object.freeze(['zelf_invullen', 'concept_klaar', 'niet_verstuurd']);
  const WACHT_OP_ANTWOORD = Object.freeze(['verstuurd', 'gesprek_gepland', 'gesprek_gehad', 'lopend_contact', 'antwoord_ontvangen']);
  const NIET_BESLISBAAR = Object.freeze([
    'goedgekeurd', 'afgewezen', 'vervallen', 'zelf_afgehaakt', 'aangenomen', 'aanbod', 'geen_antwoord',
    'overgeslagen', 'mislukt', 'verstuurd', 'gesprek_gepland', 'gesprek_gehad', 'lopend_contact', 'antwoord_ontvangen',
  ]);

  const STANDAARD_FILTERS = Object.freeze({
    reistijdMax: null,
    loonMin: null,
    kanaal: 'alle',
    status: 'alle',
    zoek: '',
    toonAfgewezen: false,
  });

  const SORTEER_OPTIES = Object.freeze([
    { veld: 'score', richting: 'desc', label: 'Score: hoog naar laag' },
    { veld: 'score', richting: 'asc', label: 'Score: laag naar hoog' },
    { veld: 'reistijd_min', richting: 'asc', label: 'Reistijd: kort naar lang' },
    { veld: 'reistijd_min', richting: 'desc', label: 'Reistijd: lang naar kort' },
    { veld: 'loon', richting: 'desc', label: 'Loon: hoog naar laag' },
    { veld: 'loon', richting: 'asc', label: 'Loon: laag naar hoog' },
    { veld: 'deadline', richting: 'asc', label: 'Deadline: eerstvolgend' },
    { veld: 'deadline', richting: 'desc', label: 'Deadline: laatst' },
    { veld: 'kanaal', richting: 'asc', label: 'Kanaal: A tot Z' },
    { veld: 'status', richting: 'asc', label: 'Status: A tot Z' },
  ]);

  function kopie(x) {
    return x == null ? x : JSON.parse(JSON.stringify(x));
  }

  function normaliseer(tekst) {
    return String(tekst == null ? '' : tekst)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function statusLabel(status) {
    const s = String(status == null ? '' : status);
    return STATUS_LABELS[s] || (s ? s : 'onbekend');
  }

  function getal(v) {
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function formatteerGetal(n) {
    const x = getal(n);
    if (x == null) return '';
    const delen = String(Math.round(Math.abs(x))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (x < 0 ? '-' : '') + delen;
  }

  function formatteerLoon(item) {
    const van = item ? getal(item.loon_van) : null;
    const tot = item ? getal(item.loon_tot) : null;
    if (van != null && tot != null) return '\u20ac ' + formatteerGetal(van) + ' \u2013 \u20ac ' + formatteerGetal(tot);
    if (van != null) return 'vanaf \u20ac ' + formatteerGetal(van);
    if (tot != null) return 'tot \u20ac ' + formatteerGetal(tot);
    return 'onbekend';
  }

  function formatteerTekst(v) {
    const s = v == null ? '' : String(v).trim();
    return s === '' ? 'onbekend' : s;
  }

  function formatteerReistijd(item) {
    const n = item ? getal(item.reistijd_min) : null;
    return n == null ? 'onbekend' : formatteerGetal(n) + ' min';
  }

  function formatteerScore(item) {
    const n = item ? getal(item.score) : null;
    return n == null ? 'onbekend' : formatteerGetal(n) + '/10';
  }

  function formatteerDeadline(item) {
    return formatteerTekst(item ? item.deadline : null);
  }

  function formatteerKanaal(item) {
    return formatteerTekst(item ? item.kanaal : null);
  }

  // Alleen http(s)-links worden klikbaar; andere waarden zijn tekst.
  function veiligeUrl(link) {
    const s = String(link == null ? '' : link).trim();
    return /^https?:\/\/[^\s]+$/i.test(s) ? s : null;
  }

  function kanBeslissen(item) {
    if (!item) return false;
    return NIET_BESLISBAAR.indexOf(String(item.status || '')) < 0;
  }

  function tellers(items) {
    const uit = { teBeslissen: 0, zelfTeDoen: 0, wachtOpAntwoord: 0 };
    for (const it of Array.isArray(items) ? items : []) {
      const st = String(it && it.status || '');
      if (TE_BESLISSEN.indexOf(st) >= 0) uit.teBeslissen++;
      if (ZELF_TE_DOEN.indexOf(st) >= 0) uit.zelfTeDoen++;
      if (WACHT_OP_ANTWOORD.indexOf(st) >= 0) uit.wachtOpAntwoord++;
    }
    return uit;
  }

  function zoekTekst(item) {
    const delen = [
      item.titel, item.bedrijf, item.gemeente, item.kanaal, item.notitie, item.brief,
      statusLabel(item.status), item.soort,
    ];
    return normaliseer(delen.filter((x) => x != null).join(' '));
  }

  function filterEnZoek(items, filters) {
    const f = Object.assign({}, STANDAARD_FILTERS, filters || {});
    const lijst = Array.isArray(items) ? items : [];
    const maxReis = f.reistijdMax === '' || f.reistijdMax == null ? null : getal(f.reistijdMax);
    const minLoon = f.loonMin === '' || f.loonMin == null ? null : getal(f.loonMin);
    const kanaal = f.kanaal && f.kanaal !== 'alle' ? normaliseer(f.kanaal) : '';
    const status = f.status && f.status !== 'alle' ? String(f.status) : '';
    const zoek = normaliseer(f.zoek);
    return lijst.filter(function (it) {
      if (!it) return false;
      const st = String(it.status || '');
      if (!f.toonAfgewezen && st === 'afgewezen') return false;
      if (maxReis != null) {
        const r = getal(it.reistijd_min);
        if (r == null || r > maxReis) return false;
      }
      if (minLoon != null) {
        const tot = getal(it.loon_tot);
        const van = getal(it.loon_van);
        const hoogste = tot != null ? tot : van;
        if (hoogste == null || hoogste < minLoon) return false;
      }
      if (kanaal && normaliseer(it.kanaal) !== kanaal) return false;
      if (status && st !== status) return false;
      if (zoek && zoekTekst(it).indexOf(zoek) < 0) return false;
      return true;
    });
  }

  function sorteerWaarde(item, veld) {
    if (veld === 'score') return getal(item.score);
    if (veld === 'reistijd_min' || veld === 'reistijd') return getal(item.reistijd_min);
    if (veld === 'loon') {
      const tot = getal(item.loon_tot);
      return tot != null ? tot : getal(item.loon_van);
    }
    if (veld === 'deadline') return item.deadline == null || String(item.deadline).trim() === '' ? null : String(item.deadline).trim();
    if (veld === 'kanaal') return item.kanaal == null || String(item.kanaal).trim() === '' ? null : normaliseer(item.kanaal);
    if (veld === 'status') return item.status == null || String(item.status).trim() === '' ? null : normaliseer(statusLabel(item.status));
    if (veld === 'titel') return item.titel == null || String(item.titel).trim() === '' ? null : normaliseer(item.titel);
    return null;
  }

  function sorteer(items, veld, richting) {
    const lijst = Array.isArray(items) ? items.slice() : [];
    const v = veld || 'score';
    const desc = String(richting || '').toLowerCase() === 'desc';
    const factor = desc ? -1 : 1;
    lijst.sort(function (a, b) {
      const wa = sorteerWaarde(a || {}, v);
      const wb = sorteerWaarde(b || {}, v);
      const aLeeg = wa == null || wa === '';
      const bLeeg = wb == null || wb === '';
      if (aLeeg && bLeeg) return String(a && a.id || '').localeCompare(String(b && b.id || ''));
      if (aLeeg) return 1;
      if (bLeeg) return -1;
      let cmp;
      if (typeof wa === 'number' && typeof wb === 'number') cmp = wa - wb;
      else cmp = String(wa).localeCompare(String(wb), 'nl');
      if (cmp === 0) return String(a && a.id || '').localeCompare(String(b && b.id || ''));
      return cmp * factor;
    });
    return lijst;
  }

  function parseTijd(waarde) {
    if (waarde instanceof Date) return waarde.getTime();
    const s = String(waarde == null ? '' : waarde).trim();
    if (!s) return NaN;
    const t = Date.parse(s.indexOf('T') >= 0 || /Z$/i.test(s) ? s : s.replace(' ', 'T'));
    return Number.isFinite(t) ? t : NaN;
  }

  function weekOverzicht(items, nuMs) {
    const nu = Number.isFinite(Number(nuMs)) ? Number(nuMs) : Date.now();
    const vanaf = nu - WEEK_MS;
    const uit = { beslist: 0, verstuurd: 0, antwoorden: 0 };
    for (const it of Array.isArray(items) ? items : []) {
      const hist = it && Array.isArray(it.geschiedenis) ? it.geschiedenis : [];
      for (const g of hist) {
        if (!g) continue;
        const t = parseTijd(g.tijdstip);
        if (!Number.isFinite(t) || t < vanaf || t > nu) continue;
        const resultaat = normaliseer(g.resultaat);
        if (resultaat.indexOf('geweigerd') === 0) continue;
        const actie = normaliseer(g.actie);
        if (actie === 'goedkeuren' || actie === 'afwijzen') uit.beslist++;
        else if (actie === 'verstuurd') uit.verstuurd++;
        else if (actie === 'antwoord') uit.antwoorden++;
      }
    }
    return uit;
  }

  // Ongedaan maken: een beslissing wordt pas na 10 seconden echt verstuurd.
  function maakUndoWachtrij(opties) {
    const o = opties || {};
    const wachttijdMs = getal(o.wachttijdMs) > 0 ? getal(o.wachttijdMs) : WACHTTIJD_MS;
    const nu = typeof o.nu === 'function' ? o.nu : function () { return Date.now(); };
    const zetTimer = typeof o.zetTimer === 'function' ? o.zetTimer : function (fn, ms) { return setTimeout(fn, ms); };
    const wisTimer = typeof o.wisTimer === 'function' ? o.wisTimer : function (id) { clearTimeout(id); };
    const bijOpslaan = typeof o.bijOpslaan === 'function' ? o.bijOpslaan : function () {};

    let openstaand = null;

    function stopTimer(r) {
      if (r && r.timerId != null) {
        try { wisTimer(r.timerId); } catch (_) { /* niets */ }
        r.timerId = null;
      }
    }

    function commit() {
      if (!openstaand) return null;
      const r = openstaand;
      openstaand = null;
      stopTimer(r);
      const resultaat = { item: r.item, keuze: r.keuze };
      try { bijOpslaan(resultaat); } catch (_) { /* de schermlaag toont een eigen melding */ }
      return resultaat;
    }

    function plan(item, keuze) {
      if (!item) throw new Error('Geen vacature gekozen.');
      if (keuze !== 'goedkeuren' && keuze !== 'afwijzen') throw new Error('Ongeldige keuze.');
      if (openstaand) commit();
      const deadline = nu() + wachttijdMs;
      const record = { item: item, keuze: keuze, deadline: deadline, timerId: null };
      const timerId = zetTimer(function () {
        if (openstaand !== record) return;
        openstaand = null;
        record.timerId = null;
        try { bijOpslaan({ item: record.item, keuze: record.keuze }); } catch (_) { /* niets */ }
      }, wachttijdMs);
      record.timerId = timerId;
      openstaand = record;
      return { item: record.item, keuze: record.keuze, deadline: deadline };
    }

    function maakOngedaan() {
      if (!openstaand) return null;
      const r = openstaand;
      openstaand = null;
      stopTimer(r);
      return { item: r.item, keuze: r.keuze };
    }

    function openstaandRecord() {
      if (!openstaand) return null;
      return { item: openstaand.item, keuze: openstaand.keuze, deadline: openstaand.deadline };
    }

    return {
      wachttijdMs: wachttijdMs,
      plan: plan,
      maakOngedaan: maakOngedaan,
      commit: commit,
      openstaand: openstaandRecord,
    };
  }

  return {
    WACHTTIJD_MS,
    WEEK_MS,
    STATUS_LABELS,
    TE_BESLISSEN,
    ZELF_TE_DOEN,
    WACHT_OP_ANTWOORD,
    NIET_BESLISBAAR,
    STANDAARD_FILTERS,
    SORTEER_OPTIES,
    kopie,
    normaliseer,
    statusLabel,
    formatteerGetal,
    formatteerLoon,
    formatteerTekst,
    formatteerReistijd,
    formatteerScore,
    formatteerDeadline,
    formatteerKanaal,
    veiligeUrl,
    kanBeslissen,
    tellers,
    filterEnZoek,
    sorteer,
    parseTijd,
    weekOverzicht,
    maakUndoWachtrij,
  };
});
