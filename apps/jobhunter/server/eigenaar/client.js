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
  function maakBron(rpc, opties = {}) {
    const listeners = new Set();
    const zicht = opties.zichtbaar || (() => typeof document === 'undefined' || !document.hidden);
    const zet = opties.zetInterval || setInterval;
    const wis = opties.wisInterval || clearInterval;
    const zetTimer = opties.zetTimeout || setTimeout;
    const wisTimer = opties.wisTimeout || clearTimeout;
    let klok = null;
    let lopend = null;
    // No browser storage: while unauthenticated or offline, show no stale data.
    let stand = { toestand: 'bezig', aantal: 0, items: [], alleen_lezen: true, noodstop: false };
    const kopie = (x) => JSON.parse(JSON.stringify(x));
    function meld(nieuw) {
      stand = Object.assign({}, stand, nieuw, { alleen_lezen: true, aantal: 0 });
      listeners.forEach(fn => { try { fn(kopie(stand)); } catch (_) {} });
      return kopie(stand);
    }
    function fout(code) {
      const uitleg = code === 'GEEN_TOEGANG' ? 'Open JobHunter met het Google-account van de eigenaar.' :
        code === 'CONFIG' ? 'De trackerconfiguratie is niet compleet.' :
        'De echte tracker kon niet worden geladen. Geen voorbeeldgegevens getoond.';
      return meld({ ok: false, toestand: 'fout', code, uitleg, items: [], noodstop: false, gelezen_op: null });
    }
    function lees() {
      if (lopend) return lopend;
      meld({ toestand: 'bezig', code: null, uitleg: '' });
      lopend = (async () => {
        let timer = null;
        try {
          const r = await Promise.race([
            Promise.resolve().then(rpc),
            new Promise((_, reject) => { timer = zetTimer(() => reject(new Error('timeout')), 15000); }),
          ]);
          if (!r || r.ok !== true || !Array.isArray(r.items)) return fout(r && ['GEEN_TOEGANG', 'CONFIG'].includes(r.code) ? r.code : 'LEZEN');
          return meld({
            ok: true, toestand: 'gelijk', code: null, uitleg: '',
            items: kopie(r.items), noodstop: r.noodstop === true,
            gelezen_op: typeof r.gelezen_op === 'string' ? r.gelezen_op : null,
          });
        } catch (_) {
          return fout('LEZEN');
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
  return { googleRpc, maakBron };
});
