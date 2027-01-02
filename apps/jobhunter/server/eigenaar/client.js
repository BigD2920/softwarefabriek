/* Read-only adapter for the existing JobHunter cards (no persistent cache). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHEigenaarBron = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function googleRpc(google) {
    return () => new Promise((resolve, reject) => {
      const rpc = google && google.script && google.script.run;
      if (!rpc) return reject(new Error('Geen verbinding'));
      rpc.withSuccessHandler(resolve).withFailureHandler(reject).jhLijstVoorEigenaar();
    });
  }
  // Owner-only card presentation. Historical and already-decided items remain
  // visible in a separate read-only status list; never alter tracker statuses.
  const HISTORIE = new Set(['vervallen','overgeslagen','afgewezen','zelf_afgehaakt',
    'mislukt','aangenomen','geen_antwoord','concept_klaar','verstuurd','goedgekeurd','antwoord_ontvangen']);
  const STATUS = {
    concept_wacht:'Te beoordelen', zelf_invullen:'Zelf invullen', aandacht:'Aandacht nodig',
    niet_verstuurd:'Niet verstuurd', bezig:'Bezig', bezig_verlopen:'Bezig verlopen',
    aanbod:'Aanbod', gesprek_gepland:'Gesprek gepland', gesprek_gehad:'Gesprek gehad',
    lopend_contact:'Lopend contact', vervallen:'Vervallen / link werkt niet meer',
    overgeslagen:'Overgeslagen', afgewezen:'Afgewezen', zelf_afgehaakt:'Zelf afgehaakt',
    mislukt:'Mislukt', aangenomen:'Aangenomen', geen_antwoord:'Geen antwoord',
    concept_klaar:'Concept klaar', verstuurd:'Verstuurd', goedgekeurd:'Goedgekeurd',
    antwoord_ontvangen:'Antwoord ontvangen',
  };
  function statusTekst(status) {
    return Object.prototype.hasOwnProperty.call(STATUS,status) ? STATUS[status] : 'Status onbekend';
  }
  function actieveItems(items) {
    return (Array.isArray(items) ? items : []).filter(item => item && !HISTORIE.has(item.status));
  }
  function historieItems(items) {
    return (Array.isArray(items) ? items : []).filter(item => item && HISTORIE.has(item.status));
  }
  function toonHistorie(items, document) {
    const details = document.getElementById('k-eigenaar-historie');
    const kop = document.getElementById('k-eigenaar-historie-teller');
    const lijst = document.getElementById('k-eigenaar-historie-lijst');
    const rijen = historieItems(items);
    details.hidden = false;
    kop.textContent = 'Niet te beoordelen · ' + rijen.length;
    lijst.innerHTML = '';
    if (!rijen.length) {
      const leeg = document.createElement('li');
      leeg.textContent = 'Geen historiek beschikbaar.';
      lijst.appendChild(leeg);
    }
    for (const item of rijen) {
      const li = document.createElement('li');
      li.textContent = (item.titel || 'Onbekende functie') + ' · ' + (item.bedrijf || 'bedrijf onbekend') + ' · ' + statusTekst(item.status);
      lijst.appendChild(li);
    }
  }
  function kaartScore(item, max = 5) {
    const s = item && item.score;
    const n = Number(s);
    if (s == null || s === '' || !Number.isFinite(n) || ![5,10,100].includes(max) || n < 0 || n > max) {
      return { bekend:false, tekst:'score onbekend', klasse:'onbekend' };
    }
    const pct = n / max * 100;
    return { bekend:true, tekst:String(n) + '/' + max, klasse:pct >= 75 ? 'ok' : pct >= 60 ? 'm' : 'l' };
  }
  function maakBron(rpc, opties = {}) {
    const listeners = new Set();
    const zicht = opties.zichtbaar || (() => typeof document === 'undefined' || !document.hidden);
    const zet = opties.zetInterval || setInterval;
    const wis = opties.wisInterval || clearInterval;
    const zetTimer = opties.zetTimeout || setTimeout;
    const wisTimer = opties.wisTimeout || clearTimeout;
    // Native refresh may include three sequential bounded requests; web stays 15s.
    const leesTimeoutMs = Number.isInteger(opties.leesTimeoutMs) && opties.leesTimeoutMs >= 15000 && opties.leesTimeoutMs <= 60000 ? opties.leesTimeoutMs : 15000;
    let klok = null;
    let lopend = null;
    // No browser storage: while unauthenticated or offline, show no stale data.
    let stand = { toestand: 'bezig', aantal: 0, items: [], alleen_lezen: true, noodstop: false, score_max: 5 };
    const kopie = (x) => JSON.parse(JSON.stringify(x));
    function meld(nieuw) {
      stand = Object.assign({}, stand, nieuw, { alleen_lezen: true, aantal: 0 });
      listeners.forEach(fn => { try { fn(kopie(stand)); } catch (_) {} });
      return kopie(stand);
    }
    function fout(code) {
      const uitleg = ({
        GEEN_TOEGANG: 'Open JobHunter met het Google-account van de eigenaar.',
        CONFIG: 'De trackerconfiguratie is niet compleet.',
        AUTH_REQUIRED: 'Meld je aan met Google in Instellingen.',
        BUSY: 'De Google-koppeling is nog bezig. Probeer straks opnieuw.',
        LOCAL_CREDENTIAL_ERASE_FAILED: 'Opgeslagen machtiging kon niet veilig worden gewist. Open Instellingen.',
        TIMEOUT: 'De tracker antwoordde niet op tijd. Ververs om opnieuw te proberen.',
        LEZEN: 'De echte tracker kon niet worden geladen. Geen voorbeeldgegevens getoond.',
      })[code] || 'De echte tracker kon niet worden geladen.';
      return meld({ ok: false, toestand: 'fout', code, uitleg, items: [], noodstop: false, gelezen_op: null });
    }
    function lees() {
      if (lopend) return lopend;
      meld({ toestand: 'bezig', code: null, uitleg: '' });
      lopend = (async () => {
        let timer = null;
        const timeout = Symbol('read-timeout');
        try {
          const r = await Promise.race([
            Promise.resolve().then(rpc),
            new Promise((_, reject) => { timer = zetTimer(() => reject(timeout), leesTimeoutMs); }),
          ]);
          if (!r || r.ok !== true || r.alleen_lezen !== true || !Array.isArray(r.items)) return fout(r && ['GEEN_TOEGANG', 'CONFIG', 'AUTH_REQUIRED', 'BUSY', 'TIMEOUT', 'LOCAL_CREDENTIAL_ERASE_FAILED'].includes(r.code) ? r.code : 'LEZEN');
          return meld({
            ok: true, toestand: 'gelijk', code: null, uitleg: '',
            items: kopie(r.items), noodstop: r.noodstop === true,
            score_max: [5,10,100].includes(r.score_max) ? r.score_max : 5,
            gelezen_op: typeof r.gelezen_op === 'string' ? r.gelezen_op : null,
          });
        } catch (err) {
          return fout(err === timeout ? 'TIMEOUT' : 'LEZEN');
        } finally {
          if (timer != null) wisTimer(timer);
          lopend = null;
        }
      })();
      return lopend;
    }
    function start() {
      if (klok == null) klok = zet(() => { if (zicht()) void lees(); }, 60000);
      return lees();
    }
    function stop() { if (klok != null) { wis(klok); klok = null; } }
    function opVerandering(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn); fn(kopie(stand)); return () => listeners.delete(fn);
    }
    // Defence in depth: the UI disables decisions, and this function has no RPC.
    async function beslis() {
      return { ok: false, code: 'ALLEEN_LEZEN', uitleg: 'Dit scherm kan geen beslissingen opslaan.' };
    }
    return { lees, ververs: lees, start, stop, stand: () => kopie(stand), opVerandering, beslis };
  }
  return { googleRpc, maakBron, kaartScore, actieveItems, historieItems, statusTekst, toonHistorie };
});
