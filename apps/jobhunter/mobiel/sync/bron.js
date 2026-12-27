/*
 * JobHunter J2 — verbinding en synchronisatie (issue #463).
 * Enige laag die de schermen kennen: lees(), beslis(id, keuze), opVerandering(functie).
 *
 * - Alle aanvragen gaan als POST-JSON naar het web-app-adres (uit de app-configuratie).
 * - De sleutel komt uit krijgSleutel() en wordt nooit bewaard, gelogd of in een fout gezet.
 * - Beslissingen gaan eerst in een bewaarde wachtrij en worden in volgorde verstuurd,
 *   steeds met hetzelfde verzoek_id, zodat opnieuw proberen geen dubbele werking heeft.
 * - VERANDERD: de beslissing wordt niet doorgeduwd; de nieuwe stand wordt getoond.
 * - Verversen: bij openen (start), bij een tik (ververs), na elke beslissing en elke
 *   60 seconden zolang de app zichtbaar is. Nooit op de achtergrond.
 * - Zonder internet: laatst gekende lijst met tijd + wachtrij met aantal.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHSyncBron = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const KEUZES = ['goedkeuren', 'afwijzen', 'verstuurd', 'antwoord'];
  const STANDAARD_OPSLAG_SLEUTEL = 'jh-sync-v1';
  const VERVERS_MS = 60000;
  const TIMEOUT_MS = 15000;
  const MAX_RESULTATEN = 100;

  function kopie(x) {
    return x == null ? x : JSON.parse(JSON.stringify(x));
  }

  function nieuwVerzoekId() {
    try {
      if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
        return 'jh-' + globalThis.crypto.randomUUID();
      }
    } catch (_) { /* hieronder verder */ }
    return 'jh-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }

  function maakBron(opties) {
    const o = opties || {};
    if (typeof o.adres !== 'string' || !o.adres) throw new Error('Er is geen adres ingesteld.');
    if (!o.opslag || typeof o.opslag.getItem !== 'function' || typeof o.opslag.setItem !== 'function') {
      throw new Error('Er is geen opslag ingesteld.');
    }
    const adres = o.adres;
    const opslag = o.opslag;
    const opslagSleutel = o.opslagSleutel || STANDAARD_OPSLAG_SLEUTEL;
    const krijgSleutel = typeof o.krijgSleutel === 'function' ? o.krijgSleutel : function () { return null; };
    const fetchFn = o.fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    if (typeof fetchFn !== 'function') throw new Error('Er is geen verbinding ingesteld.');
    const nu = typeof o.nu === 'function' ? o.nu : function () { return Date.now(); };
    const zichtbaar = typeof o.zichtbaar === 'function' ? o.zichtbaar : function () { return true; };
    const zetInterval = typeof o.zetInterval === 'function' ? o.zetInterval : function (fn, ms) { return setInterval(fn, ms); };
    const wisInterval = typeof o.wisInterval === 'function' ? o.wisInterval : function (id) { clearInterval(id); };
    const zetTimeout = typeof o.zetTimeout === 'function' ? o.zetTimeout : function (fn, ms) { return setTimeout(fn, ms); };
    const wisTimeout = typeof o.wisTimeout === 'function' ? o.wisTimeout : function (id) { clearTimeout(id); };
    const verversMs = Number(o.verversMs) > 0 ? Number(o.verversMs) : VERVERS_MS;
    const timeoutMs = o.timeoutMs === false ? 0 : (Number(o.timeoutMs) > 0 ? Number(o.timeoutMs) : TIMEOUT_MS);

    const listeners = [];
    const resultaten = new Map();

    // Alleen onschuldige gegevens in de opslag; de sleutel staat er nooit in.
    function laad() {
      let data = null;
      try {
        const ruw = opslag.getItem(opslagSleutel);
        if (ruw) data = JSON.parse(ruw);
      } catch (_) { data = null; }
      const d = data && typeof data === 'object' ? data : {};
      return {
        items: Array.isArray(d.items) ? d.items : [],
        gelezen_op: typeof d.gelezen_op === 'string' ? d.gelezen_op : null,
        noodstop: d.noodstop === true,
        alleen_lezen: d.alleen_lezen === true,
        melding: typeof d.melding === 'string' ? d.melding : '',
        wachtrij: Array.isArray(d.wachtrij) ? d.wachtrij.filter((t) => t && t.verzoek_id && t.id != null) : [],
      };
    }

    let cache = laad();
    let toestand = {
      toestand: cache.wachtrij.length ? 'wachtrij' : 'gelijk',
      aantal: cache.wachtrij.length,
      offline: false,
      code: null,
      uitleg: '',
      item: null,
      gelezen_op: cache.gelezen_op,
    };
    let timer = null;
    let gestart = false;
    let loopBezig = null;

    function bewaar() {
      try {
        opslag.setItem(opslagSleutel, JSON.stringify({
          items: cache.items,
          gelezen_op: cache.gelezen_op,
          noodstop: cache.noodstop,
          alleen_lezen: cache.alleen_lezen,
          melding: cache.melding,
          wachtrij: cache.wachtrij,
        }));
      } catch (_) { /* opslag vol of geblokkeerd: de wachtrij in het geheugen blijft werken */ }
    }

    function stand() {
      return kopie(Object.assign({}, toestand, { aantal: cache.wachtrij.length, gelezen_op: cache.gelezen_op }));
    }

    function meld(nieuw) {
      toestand = Object.assign({}, toestand, nieuw, { aantal: cache.wachtrij.length });
      const momentopname = stand();
      for (const fn of listeners.slice()) {
        try { fn(kopie(momentopname)); } catch (_) { /* een schermfout mag de bron niet breken */ }
      }
    }

    function vervangItem(item) {
      if (!item || item.id == null) return;
      const i = cache.items.findIndex((x) => String(x.id) === String(item.id) && x.soort === item.soort && x.bedrijf === item.bedrijf);
      if (i >= 0) {
        cache.items[i] = kopie(item);
      } else {
        cache.items.push(kopie(item));
      }
      bewaar();
    }

    // Eén POST-JSON. Gooit nooit de sleutel of ruwe fouttekst naar buiten.
    async function post(body) {
      const sleutel = krijgSleutel();
      if (typeof sleutel !== 'string' || !sleutel) {
        return { netwerk: false, antwoord: { ok: false, code: 'SLEUTEL', uitleg: '' } };
      }
      const ruw = JSON.stringify(Object.assign({ sleutel: sleutel }, body));
      const init = {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: ruw,
      };
      let controller = null;
      let timerId = null;
      if (timeoutMs > 0 && typeof AbortController === 'function') {
        controller = new AbortController();
        init.signal = controller.signal;
        timerId = zetTimeout(function () { try { controller.abort(); } catch (_) { /* niets */ } }, timeoutMs);
      }
      try {
        const antwoord = await fetchFn(adres, init);
        if (!antwoord || antwoord.ok === false) return { netwerk: true };
        let data;
        try { data = await antwoord.json(); } catch (_) { return { netwerk: true }; }
        if (!data || typeof data !== 'object') return { netwerk: true };
        return { netwerk: false, antwoord: data };
      } catch (_) {
        return { netwerk: true };
      } finally {
        if (timerId != null) { try { wisTimeout(timerId); } catch (_) { /* niets */ } }
      }
    }

    function onthoudResultaat(verzoekId, resultaat) {
      resultaten.set(verzoekId, resultaat);
      while (resultaten.size > MAX_RESULTATEN) {
        const oudste = resultaten.keys().next().value;
        resultaten.delete(oudste);
      }
    }

    // Verstuurt de wachtrij van oud naar nieuw, steeds met hetzelfde verzoek_id.
    function verwerkWachtrij() {
      if (loopBezig) return loopBezig;
      loopBezig = (async function () {
        let laatsteFout = null;
        while (cache.wachtrij.length) {
          const taak = cache.wachtrij[0];
          meld({ toestand: 'bezig', offline: false, code: null, uitleg: '', item: null });
          const r = await post({
            actie: 'beslis',
            verzoek_id: taak.verzoek_id,
            id: taak.id,
            soort: taak.soort,
            bedrijf: taak.bedrijf,
            versie: taak.versie,
            keuze: taak.keuze,
          });
          if (r.netwerk) {
            // Niet verstuurd (of antwoord kwijt): blijft vooraan in de wachtrij staan.
            meld({
              toestand: 'wachtrij',
              offline: true,
              code: null,
              uitleg: 'Geen verbinding; de beslissing staat in de wachtrij.',
              item: null,
            });
            break;
          }
          const a = r.antwoord;
          cache.wachtrij.shift();
          if (a.ok === true) {
            if (a.item) vervangItem(a.item);
            bewaar();
            onthoudResultaat(taak.verzoek_id, { ok: true, item: a.item ? kopie(a.item) : null });
          } else {
            const code = typeof a.code === 'string' ? a.code : 'FOUT';
            const uitleg = typeof a.uitleg === 'string' ? a.uitleg : '';
            const item = a.item && typeof a.item === 'object' ? kopie(a.item) : null;
            if (code === 'VERANDERD' && item) vervangItem(item);
            bewaar();
            const resultaat = { ok: false, code: code, uitleg: uitleg };
            if (item) resultaat.item = item;
            onthoudResultaat(taak.verzoek_id, resultaat);
            laatsteFout = resultaat;
            if (code === 'SLEUTEL') laatsteFout.uitleg = uitleg;
          }
        }
        if (!cache.wachtrij.length) {
          if (laatsteFout) {
            meld({ toestand: 'fout', offline: false, code: laatsteFout.code, uitleg: laatsteFout.uitleg, item: laatsteFout.item || null });
          } else {
            meld({ toestand: 'gelijk', offline: false, code: null, uitleg: '', item: null });
          }
        }
        return true;
      })();
      const huidig = loopBezig;
      huidig.then(function () { if (loopBezig === huidig) loopBezig = null; }, function () { if (loopBezig === huidig) loopBezig = null; });
      return huidig;
    }

    async function haalLijstOp(instellingen) {
      const behoudFout = !!(instellingen && instellingen.behoudFout);
      if (!behoudFout) meld({ toestand: 'bezig', offline: false, code: null, uitleg: '', item: null });
      const r = await post({ actie: 'lijst' });
      if (r.netwerk) {
        if (cache.wachtrij.length) {
          meld({ toestand: 'wachtrij', offline: true, code: null, uitleg: 'Geen verbinding; de beslissingen staan in de wachtrij.', item: null });
        } else {
          meld({ toestand: 'fout', offline: true, code: 'OFFLINE', uitleg: 'Geen verbinding; de laatst gekende lijst wordt getoond.', item: null });
        }
        return {
          ok: false,
          code: 'OFFLINE',
          offline: true,
          items: kopie(cache.items),
          gelezen_op: cache.gelezen_op,
          noodstop: cache.noodstop,
          alleen_lezen: cache.alleen_lezen,
          melding: cache.melding,
        };
      }
      const a = r.antwoord;
      if (a && a.ok === true && Array.isArray(a.items)) {
        cache.items = kopie(a.items);
        cache.gelezen_op = typeof a.gelezen_op === 'string' && a.gelezen_op ? a.gelezen_op : new Date(nu()).toISOString();
        cache.noodstop = a.noodstop === true;
        cache.alleen_lezen = a.alleen_lezen === true;
        cache.melding = typeof a.melding === 'string' ? a.melding : '';
        bewaar();
        if (behoudFout && toestand.code) {
          meld({ toestand: 'fout', offline: false, code: toestand.code, uitleg: toestand.uitleg, item: toestand.item || null });
        } else if (cache.wachtrij.length) {
          meld({ toestand: 'wachtrij', offline: false, code: null, uitleg: '', item: null });
        } else {
          meld({ toestand: 'gelijk', offline: false, code: null, uitleg: '', item: null });
        }
        return {
          ok: true,
          items: kopie(cache.items),
          gelezen_op: cache.gelezen_op,
          noodstop: cache.noodstop,
          alleen_lezen: cache.alleen_lezen,
          melding: cache.melding,
          offline: false,
          toestand: stand(),
        };
      }
      const code = a && typeof a.code === 'string' ? a.code : 'FOUT';
      const uitleg = a && typeof a.uitleg === 'string' ? a.uitleg : '';
      meld({ toestand: 'fout', offline: false, code: code, uitleg: uitleg, item: null });
      return {
        ok: false,
        code: code,
        uitleg: uitleg,
        items: kopie(cache.items),
        gelezen_op: cache.gelezen_op,
        noodstop: cache.noodstop,
        alleen_lezen: cache.alleen_lezen,
        melding: cache.melding,
        offline: false,
        toestand: stand(),
      };
    }

    // Verversen: eerst de wachtrij in volgorde, dan de lijst. Veilig om vaak aan te roepen.
    async function ververs() {
      if (cache.wachtrij.length) {
        await verwerkWachtrij();
        if (cache.wachtrij.length) {
          return {
            ok: false,
            code: 'OFFLINE',
            offline: true,
            items: kopie(cache.items),
            gelezen_op: cache.gelezen_op,
            noodstop: cache.noodstop,
            alleen_lezen: cache.alleen_lezen,
            melding: cache.melding,
            wachtrij: cache.wachtrij.length,
            toestand: stand(),
          };
        }
      }
      return haalLijstOp();
    }

    async function beslis(id, keuze) {
      const k = String(keuze == null ? '' : keuze);
      // "Later" is alleen een schermkeuze: er wordt niets bewaard of verstuurd.
      if (k === 'later') return { ok: true, later: true, nietsGedaan: true };
      if (KEUZES.indexOf(k) < 0) return { ok: false, code: 'FOUT', uitleg: 'Onbekende keuze.' };
      const item = cache.items.find(function (x) { return String(x.id) === String(id); });
      if (!item) return { ok: false, code: 'FOUT', uitleg: 'Dit item staat niet in de laatst gekende lijst.' };
      const taak = {
        verzoek_id: nieuwVerzoekId(),
        id: item.id,
        soort: item.soort,
        bedrijf: item.bedrijf,
        versie: item.versie,
        keuze: k,
        gemaakt_op: new Date(nu()).toISOString(),
      };
      cache.wachtrij.push(taak);
      bewaar();
      meld({ toestand: 'bezig', offline: false, code: null, uitleg: '', item: null });
      await verwerkWachtrij();

      let antwoord;
      const nogInWachtrij = cache.wachtrij.some(function (t) { return t.verzoek_id === taak.verzoek_id; });
      if (nogInWachtrij) {
        antwoord = { ok: true, in_wachtrij: true, aantal: cache.wachtrij.length, verzoek_id: taak.verzoek_id };
      } else if (resultaten.has(taak.verzoek_id)) {
        antwoord = kopie(resultaten.get(taak.verzoek_id));
      } else {
        antwoord = { ok: false, code: 'FOUT', uitleg: 'De beslissing kon niet verzonden worden.' };
      }

      // Na elke beslissing verversen; bij een fout blijft de fout zichtbaar naast de nieuwe stand.
      if (!(antwoord && antwoord.ok && antwoord.in_wachtrij)) {
        await haalLijstOp({ behoudFout: antwoord.ok !== true });
      }
      return antwoord;
    }

    function opVerandering(functie) {
      if (typeof functie !== 'function') return function () {};
      listeners.push(functie);
      try { functie(stand()); } catch (_) { /* niets */ }
      return function () {
        const i = listeners.indexOf(functie);
        if (i >= 0) listeners.splice(i, 1);
      };
    }

    // Bij openen: direct verversen en daarna elke 60 seconden zolang de app zichtbaar is.
    function start() {
      if (!gestart) {
        gestart = true;
        timer = zetInterval(function () {
          if (!zichtbaar()) return;
          ververs();
        }, verversMs);
      }
      return ververs();
    }

    function stop() {
      gestart = false;
      if (timer != null) {
        try { wisInterval(timer); } catch (_) { /* niets */ }
        timer = null;
      }
    }

    return {
      adres: adres,
      lees: ververs,
      ververs: ververs,
      beslis: beslis,
      opVerandering: opVerandering,
      stand: stand,
      start: start,
      stop: stop,
      zichtbaarheid: zichtbaar,
    };
  }

  return {
    KEUZES: KEUZES,
    STANDAARD_OPSLAG_SLEUTEL: STANDAARD_OPSLAG_SLEUTEL,
    VERVERS_MS: VERVERS_MS,
    maakBron: maakBron,
  };
});
