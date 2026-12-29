/*
 * JobHunter J8 — eerste start en uitleg (issue #479), pure logica zonder DOM.
 * - Alleen het web-app-adres wordt bewaard (in de opslag van het toestel).
 * - De sleutel blijft na het plakken alleen in het geheugen van deze sessie en wordt
 *   nooit teruggegeven, getoond, gelogd of bewaard.
 * - De test vertaalt het antwoord van de bron naar gewone taal: verbinding, sleutel,
 *   noodstop en aantal vacatures.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHStart = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const OPSLAG_SLEUTEL = 'jh-verbinding-v1';

  function kopie(x) {
    return x == null ? x : JSON.parse(JSON.stringify(x));
  }

  // Alleen een https-adres is goed. Zonder schema wordt https ervoor gezet als het op een domein lijkt.
  function normaliseerAdres(ruw) {
    const s = String(ruw == null ? '' : ruw).trim();
    if (!s || /\s/.test(s)) return null;
    let metSchema = s;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) {
      if (s.indexOf('.') < 0) return null;
      metSchema = 'https://' + s;
    }
    let u;
    try { u = new URL(metSchema); } catch (_) { return null; }
    if (u.protocol !== 'https:') return null;
    if (!u.hostname || u.username || u.password) return null;
    return u.href;
  }

  // Controleert de invoer en geeft de sleutel nooit terug; alleen het schone adres en een lengte.
  function controleerInvoer(adresRuw, sleutelRuw) {
    const adres = normaliseerAdres(adresRuw);
    if (!adres) {
      return { ok: false, veld: 'adres', tekst: 'Vul een https-adres in. Dat staat in de uitnodiging van de eigenaar, bijvoorbeeld https://script.google.com/macros/s/.../exec.' };
    }
    const sleutel = String(sleutelRuw == null ? '' : sleutelRuw).trim();
    if (!sleutel) return { ok: false, veld: 'sleutel', tekst: 'Plak de sleutel die je van de eigenaar kreeg.' };
    if (sleutel.length > 500) return { ok: false, veld: 'sleutel', tekst: 'De sleutel lijkt te lang. Plak alleen de sleutel zelf, zonder extra tekst.' };
    return { ok: true, adres: adres };
  }

  function punt(naam, ok, tekst) {
    return { naam: naam, ok: ok, stand: ok === true ? 'goed' : ok === false ? 'fout' : 'onbekend', tekst: tekst };
  }

  function onbekendPunt(naam, waarom) {
    return punt(naam, null, 'Nog niet gecontroleerd, want ' + waarom + '.');
  }

  // Vertaalt het antwoord van bron.lees() naar vier punten in gewone taal.
  function vatTestSamen(antwoord) {
    const a = antwoord && typeof antwoord === 'object' ? antwoord : null;

    if (a && a.ok === true) {
      const aantal = Array.isArray(a.items) ? a.items.length : 0;
      const nood = a.noodstop === true;
      return {
        ok: true,
        gelukt: !nood,
        punten: [
          punt('Verbinding', true, 'Gelukt: de app bereikt de koppeling bij de spreadsheet.'),
          punt('Sleutel', true, 'Goed: de sleutel wordt aanvaard.'),
          punt('Noodstop', !nood, nood ? 'Let op: de noodstop staat aan. De app kan alleen lezen tot de eigenaar hem uitzet.' : 'Uit: beslissingen mogen door.'),
          punt('Vacatures', true, aantal === 1 ? '1 vacature gevonden.' : aantal + ' vacatures gevonden.'),
        ],
        samenvatting: nood
          ? 'De verbinding en de sleutel werken, maar de noodstop staat aan: je kunt nu alleen kijken.'
          : 'Alles werkt: je kunt de vacatures bekijken en beslissen.',
      };
    }

    const code = a && typeof a.code === 'string' ? a.code : '';

    if (code === 'SLEUTEL') {
      return {
        ok: false,
        gelukt: false,
        punten: [
          punt('Verbinding', true, 'Gelukt: de app bereikt de koppeling bij de spreadsheet.'),
          punt('Sleutel', false, 'De sleutel klopt niet. Vraag de eigenaar om de juiste sleutel en plak hem opnieuw.'),
          onbekendPunt('Noodstop', 'de sleutel niet klopte'),
          onbekendPunt('Vacatures', 'de sleutel niet klopte'),
        ],
        samenvatting: 'De verbinding werkt, maar de sleutel klopt niet.',
      };
    }

    if (code === 'OFFLINE') {
      return {
        ok: false,
        gelukt: false,
        punten: [
          punt('Verbinding', false, 'Geen verbinding. Controleer je internet en of het adres juist is.'),
          onbekendPunt('Sleutel', 'er geen verbinding was'),
          onbekendPunt('Noodstop', 'er geen verbinding was'),
          onbekendPunt('Vacatures', 'er geen verbinding was'),
        ],
        samenvatting: 'Het lukt niet om de koppeling te bereiken. Probeer het opnieuw als je internet hebt.',
      };
    }

    if (code === 'FOUT') {
      return {
        ok: false,
        gelukt: false,
        punten: [
          punt('Verbinding', true, 'De koppeling antwoordde.'),
          onbekendPunt('Sleutel', 'de koppeling een fout gaf'),
          onbekendPunt('Noodstop', 'de koppeling een fout gaf'),
          onbekendPunt('Vacatures', 'de koppeling een fout gaf'),
        ],
        samenvatting: 'De koppeling antwoordde, maar er ging iets mis. Probeer het later opnieuw of vraag hulp aan de eigenaar.',
      };
    }

    return {
      ok: false,
      gelukt: false,
      punten: [
        onbekendPunt('Verbinding', 'de test geen duidelijk antwoord gaf'),
        onbekendPunt('Sleutel', 'de test geen duidelijk antwoord gaf'),
        onbekendPunt('Noodstop', 'de test geen duidelijk antwoord gaf'),
        onbekendPunt('Vacatures', 'de test geen duidelijk antwoord gaf'),
      ],
      samenvatting: 'De test gaf geen duidelijk antwoord. Probeer het opnieuw.',
    };
  }

  function maakVerbinding(opties) {
    const o = opties || {};
    const opslag = o.opslag;
    if (!opslag || typeof opslag.getItem !== 'function' || typeof opslag.setItem !== 'function') {
      throw new Error('Er is geen opslag ingesteld.');
    }
    if (typeof o.maakBron !== 'function') throw new Error('Er is geen bron ingesteld.');
    const opslagSleutel = o.opslagSleutel || OPSLAG_SLEUTEL;

    let adres = '';
    try {
      const ruw = opslag.getItem(opslagSleutel);
      if (ruw) {
        const bewaard = JSON.parse(ruw);
        const schoon = normaliseerAdres(bewaard && bewaard.adres);
        if (schoon) adres = schoon;
      }
    } catch (_) { adres = ''; }

    // De sleutel staat alleen hier in het geheugen; nooit in de opslag en nooit in stand().
    let sleutel = null;
    let laatsteTest = null;
    let teller = 0;

    function stand() {
      const heeftSleutel = typeof sleutel === 'string' && sleutel.length > 0;
      return {
        adres: adres,
        heeftAdres: !!adres,
        heeftSleutel: heeftSleutel,
        verbonden: !!adres && heeftSleutel,
        laatsteTest: laatsteTest ? kopie(laatsteTest) : null,
      };
    }

    function verbind(adresRuw, sleutelRuw) {
      const c = controleerInvoer(adresRuw, sleutelRuw);
      if (!c.ok) return c;
      teller++;
      adres = c.adres;
      sleutel = String(sleutelRuw == null ? '' : sleutelRuw).trim();
      laatsteTest = null;
      try {
        opslag.setItem(opslagSleutel, JSON.stringify({ adres: adres }));
      } catch (_) { /* de verbinding werkt deze sessie verder in het geheugen */ }
      return { ok: true, adres: adres };
    }

    function wis() {
      teller++;
      adres = '';
      sleutel = null;
      laatsteTest = null;
      try {
        if (typeof opslag.removeItem === 'function') opslag.removeItem(opslagSleutel);
        else opslag.setItem(opslagSleutel, JSON.stringify({}));
      } catch (_) { /* niets */ }
      return { ok: true };
    }

    async function testVerbinding() {
      if (!adres) return { ok: false, veld: 'adres', tekst: 'Vul eerst het adres in.', resultaat: null };
      if (typeof sleutel !== 'string' || !sleutel) {
        return { ok: false, veld: 'sleutel', tekst: 'Plak eerst de sleutel.', resultaat: null };
      }
      const mijnTeller = ++teller;
      let antwoord;
      try {
        const bron = o.maakBron({
          adres: adres,
          opslag: opslag,
          krijgSleutel: function () { return sleutel; },
          fetchFn: o.fetchFn,
        });
        antwoord = await bron.lees();
      } catch (_) {
        antwoord = { ok: false, code: 'OFFLINE', offline: true };
      }
      const resultaat = vatTestSamen(antwoord);
      if (mijnTeller === teller) laatsteTest = resultaat;
      return { ok: resultaat.gelukt, resultaat: kopie(resultaat) };
    }

    return {
      stand: stand,
      verbind: verbind,
      wis: wis,
      testVerbinding: testVerbinding,
    };
  }

  return {
    OPSLAG_SLEUTEL: OPSLAG_SLEUTEL,
    normaliseerAdres: normaliseerAdres,
    controleerInvoer: controleerInvoer,
    vatTestSamen: vatTestSamen,
    maakVerbinding: maakVerbinding,
  };
});
