/*
 * Studio-onderdeel: opslag zonder Claude (#474) · v1.0.0
 * Bewaart gegevens per app en per toestel, met dezelfde documentpaden en vormen als nu
 * (bijvoorbeeld `data/users/lokaal/progress` en `studio/instellingen`). Niets hernoemd.
 * Werkt zonder internet en zonder Claude. Uitvoer en invoer gaan via één bestand,
 * met eerst een voorbeeld (aantallen) en nooit stil overschrijven.
 *
 * Gebruik in de browser:
 *   <script src="../studio-kit/onderdelen/opslag/opslag.js"></script>
 *   const op = StudioOpslag.create({ app: 'studybuddy' });
 *   window.studioOpslag = op;            // haakje voor de app: { db, user, downloads }
 *   const db = op.db;                    // db.doc(pad) en db.collection(c).doc(id)
 * In Node (test):
 *   const StudioOpslag = require('./opslag.js');
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StudioOpslag = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSIE = '1.0.0';
  const SOORT = 'softwarefabriek-opslag';
  const PREFIX = 'studio-opslag:';
  const APP_ID = /^[a-z0-9][a-z0-9-]{1,30}$/;
  // Een documentpad: geen lege delen, geen `..`, geen dubbele schuine streep.
  const PAD = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/;
  const MAX_PAD = 200;

  const isPad = (pad) => typeof pad === 'string' && pad.length <= MAX_PAD && PAD.test(pad) && !pad.includes('..');

  function kopie(waarde) {
    return waarde === undefined ? undefined : JSON.parse(JSON.stringify(waarde));
  }

  // Geheugen-opslag als localStorage niet kan (privé-modus, vol, of Node-test).
  function geheugenOpslag() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); },
      key: (i) => [...m.keys()][i] ?? null,
      get length() { return m.size; },
    };
  }

  /**
   * Maakt opslag voor één app. `opslag` is optioneel (standaard: localStorage van dit toestel).
   * Alles van de app staat onder `studio-opslag:<app>:<documentpad>`.
   */
  function maakOpslag(opties) {
    const o = opties || {};
    if (!APP_ID.test(String(o.app || ''))) throw new Error('Geef een geldige app-naam in kleine letters, bijvoorbeeld studybuddy.');
    const app = o.app;
    let opslag = o.opslag || null;
    let onthoudt = true;
    if (!opslag) {
      try {
        opslag = (typeof localStorage !== 'undefined' && localStorage) || null;
        const proef = PREFIX + 'proef';
        opslag.setItem(proef, '1');
        opslag.removeItem(proef);
      } catch (e) {
        opslag = geheugenOpslag();
        onthoudt = false;
      }
    }
    if (!opslag) { opslag = geheugenOpslag(); onthoudt = false; }

    const begin = PREFIX + app + ':';
    const subs = new Map();
    let geheugen = new Map(); // terugval als localStorage.setItem faalt

    function ruwLees(sleutel) {
      try {
        const v = opslag.getItem(sleutel);
        if (v !== null && v !== undefined) return v;
      } catch (e) { /* hieronder verder */ }
      return geheugen.has(sleutel) ? geheugen.get(sleutel) : null;
    }
    function ruwSchrijf(sleutel, tekst) {
      try {
        opslag.setItem(sleutel, tekst);
        geheugen.delete(sleutel);
      } catch (e) {
        geheugen.set(sleutel, tekst);
        const fout = new Error('De opslag op dit toestel is vol of geblokkeerd. De gegevens zijn niet bewaard.');
        fout.code = 'OPSLAG_VOL';
        throw fout;
      }
    }
    function ruwWis(sleutel) {
      geheugen.delete(sleutel);
      try { opslag.removeItem(sleutel); } catch (e) { /* niets */ }
    }
    function sleutels() {
      const uit = new Set();
      try {
        for (let i = 0; i < opslag.length; i++) {
          const k = opslag.key(i);
          if (k && k.startsWith(begin)) uit.add(k.slice(begin.length));
        }
      } catch (e) { /* niets */ }
      for (const k of geheugen.keys()) if (k.startsWith(begin)) uit.add(k.slice(begin.length));
      return [...uit].filter(isPad).sort();
    }
    function leesRuw(pad) {
      if (!isPad(pad)) throw new Error('Ongeldig documentpad: ' + pad);
      const raw = ruwLees(begin + pad);
      if (raw == null) return undefined;
      try { return JSON.parse(raw); } catch (e) { return undefined; }
    }
    function schrijfRuw(pad, waarde) {
      if (!isPad(pad)) throw new Error('Ongeldig documentpad: ' + pad);
      if (waarde === undefined) throw new Error('Niets om te bewaren.');
      const tekst = JSON.stringify(kopie(waarde));
      if (tekst === undefined) throw new Error('Dit gegeven kan niet bewaard worden.');
      ruwSchrijf(begin + pad, tekst);
    }
    function meld(pad) {
      const lijst = subs.get(pad);
      if (!lijst) return;
      const waarde = leesRuw(pad);
      const snap = { id: pad.split('/').pop(), exists: waarde !== undefined, data: () => kopie(waarde) };
      for (const fn of [...lijst]) { try { fn(snap); } catch (e) { /* schermfout mag opslag niet breken */ } }
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', (ev) => {
        if (!ev || !ev.key || !ev.key.startsWith(begin)) return;
        const pad = ev.key.slice(begin.length);
        if (ev.newValue != null) { try { geheugen.delete(ev.key); } catch (e) { /* niets */ } }
        meld(pad);
      });
    }

    function doc(pad) {
      return {
        async get() {
          const waarde = leesRuw(pad);
          return waarde === undefined
            ? { id: pad.split('/').pop(), exists: false, data: () => undefined }
            : { id: pad.split('/').pop(), exists: true, data: () => kopie(waarde) };
        },
        async set(waarde) { schrijfRuw(pad, waarde); meld(pad); },
        async delete() { if (!isPad(pad)) throw new Error('Ongeldig documentpad: ' + pad); ruwWis(begin + pad); meld(pad); },
        onSnapshot(cb) {
          if (typeof cb !== 'function') return () => {};
          if (!subs.has(pad)) subs.set(pad, new Set());
          subs.get(pad).add(cb);
          return () => { const s = subs.get(pad); if (s) s.delete(cb); };
        },
      };
    }
    function collection(c) {
      if (!isPad(c)) throw new Error('Ongeldige verzameling: ' + c);
      return {
        doc: (id) => {
          if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(String(id || ''))) throw new Error('Ongeldige documentnaam: ' + id);
          return doc(c + '/' + id);
        },
        async get() {
          const docs = sleutels().filter((p) => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/'))
            .map((p) => ({ id: p.slice(c.length + 1), exists: true, data: () => kopie(leesRuw(p)) }));
          return { docs };
        },
      };
    }
    const db = { doc, collection };
    const user = { id: async () => 'lokaal', naam: 'Lokaal', lokaal: true };

    /** Alle gegevens van deze app als één object (zelfde paden en vormen als bewaard). */
    function uitvoer() {
      const documenten = {};
      for (const pad of sleutels()) {
        const waarde = leesRuw(pad);
        if (waarde !== undefined) documenten[pad] = waarde;
      }
      return { soort: SOORT, versie: 1, app, gemaakt_op: new Date().toISOString(), documenten };
    }

    return {
      app, versie: VERSIE, onthoudt, db, user,
      uitvoer,
      uitvoerTekst: () => JSON.stringify(uitvoer(), null, 2),
      sleutels,
      lees: (pad) => leesRuw(pad),
      schrijf: (pad, waarde) => schrijfRuw(pad, waarde),
      wis: (pad) => { if (!isPad(pad)) throw new Error('Ongeldig documentpad: ' + pad); ruwWis(begin + pad); meld(pad); },
    };
  }

  /** Keurt een uitvoerbestand. Geeft { ok: true, app, documenten } of { ok: false, fout }. */
  function keurBestand(tekst) {
    const fout = (f) => ({ ok: false, fout: f });
    if (typeof tekst !== 'string' || !tekst.trim()) return fout('Het bestand is leeg.');
    let ruw;
    try { ruw = JSON.parse(tekst); } catch (e) { return fout('Het bestand is geen geldige JSON. Het is kapot of half. Er is niets veranderd.'); }
    if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return fout('Dit is geen uitvoerbestand van De Softwarefabriek. Er is niets veranderd.');
    if (ruw.soort !== SOORT) return fout('Dit is geen uitvoerbestand van De Softwarefabriek. Er is niets veranderd.');
    if (ruw.versie !== 1) return fout('Deze versie van het bestand wordt niet ondersteund. Er is niets veranderd.');
    if (!APP_ID.test(String(ruw.app || ''))) return fout('Het bestand noemt geen geldige app. Er is niets veranderd.');
    if (!ruw.documenten || typeof ruw.documenten !== 'object' || Array.isArray(ruw.documenten)) return fout('Het bestand bevat geen gegevens. Er is niets veranderd.');
    const documenten = {};
    for (const [pad, waarde] of Object.entries(ruw.documenten)) {
      if (!isPad(pad)) return fout('Het bestand bevat een ongeldig gegeven (' + String(pad).slice(0, 40) + '). Er is niets veranderd.');
      if (waarde === undefined || typeof waarde === 'function') return fout('Het bestand bevat een leeg gegeven bij ' + pad + '. Er is niets veranderd.');
      try { JSON.stringify(waarde); } catch (e) { return fout('Het bestand bevat een gegeven dat niet leesbaar is bij ' + pad + '. Er is niets veranderd.'); }
      documenten[pad] = kopie(waarde);
    }
    if (!Object.keys(documenten).length) return fout('Het bestand bevat geen gegevens. Er is niets veranderd.');
    return { ok: true, app: ruw.app, gemaakt_op: typeof ruw.gemaakt_op === 'string' ? ruw.gemaakt_op : null, documenten };
  }

  /** Eerst een voorbeeld: hoeveel gegevens staan erin, hoeveel zijn nieuw en hoeveel overschrijven iets? Wijzigt niets. */
  function voorbeeldImport(opslag, tekst) {
    const keuring = keurBestand(tekst);
    if (!keuring.ok) return { geldig: false, fout: keuring.fout, aantal: 0, nieuw: 0, overschrijft: 0, andereApp: false };
    const paden = Object.keys(keuring.documenten);
    const andereApp = keuring.app !== opslag.app;
    let overschrijft = 0;
    if (!andereApp) for (const pad of paden) if (opslag.sleutels().includes(pad)) overschrijft++;
    return {
      geldig: true, fout: '', app: keuring.app, andereApp, aantal: paden.length,
      nieuw: andereApp ? 0 : paden.length - overschrijft, overschrijft: andereApp ? 0 : overschrijft,
    };
  }

  /**
   * Voert een uitvoerbestand in. Weigert een kapot of half bestand zonder iets te wijzigen.
   * Overschrijft nooit stil: bestaande gegevens worden alleen vervangen als `overschrijven` true is.
   */
  function voerIn(opslag, tekst, opties) {
    const o = opties || {};
    const keuring = keurBestand(tekst);
    if (!keuring.ok) return { ok: false, fout: keuring.fout, geschreven: 0, overschreven: 0 };
    if (keuring.app !== opslag.app) {
      return { ok: false, fout: 'Dit bestand hoort bij een andere app (' + keuring.app + '), niet bij ' + opslag.app + '. Er is niets veranderd.', geschreven: 0, overschreven: 0 };
    }
    const paden = Object.keys(keuring.documenten);
    const bestaand = new Set(opslag.sleutels());
    const botsen = paden.filter((pad) => bestaand.has(pad));
    if (botsen.length && o.overschrijven !== true) {
      return { ok: false, fout: 'Er staan al ' + botsen.length + ' gegeven(s) op dit toestel die ook in het bestand staan. Er is niets veranderd. Vink overschrijven aan om ze te vervangen.', geschreven: 0, overschreven: 0, botsen: botsen.length };
    }
    const oud = {};
    for (const pad of botsen) oud[pad] = opslag.lees(pad);
    let geschreven = 0;
    try {
      for (const pad of paden) { opslag.schrijf(pad, keuring.documenten[pad]); geschreven++; }
    } catch (e) {
      // Terugdraaien wat al geschreven is, zodat een half bestand nooit half in de opslag staat.
      for (const pad of paden.slice(0, geschreven)) {
        try { if (pad in oud) opslag.schrijf(pad, oud[pad]); else opslag.wis(pad); } catch (e2) { /* niets */ }
      }
      return { ok: false, fout: (e && e.message) || 'Invoeren mislukte. Er is niets veranderd.', geschreven: 0, overschreven: 0 };
    }
    return { ok: true, fout: '', geschreven, overschreven: botsen.length };
  }

  /**
   * AI-functies lopen via de verbindingen van The Council. Zonder verbinding krijg je een
   * duidelijke melding en werkt de rest van de app gewoon door.
   */
  function maakAi(opties) {
    let verbinding = (opties && opties.verbinding) || null;
    if (!verbinding && typeof globalThis !== 'undefined' && globalThis.studio && globalThis.studio.ai && typeof globalThis.studio.ai.vraag === 'function') {
      verbinding = (vraag, o) => globalThis.studio.ai.vraag(vraag, o);
    }
    const beschikbaar = typeof verbinding === 'function';
    return {
      beschikbaar,
      melding: beschikbaar ? '' : 'Er is geen AI-verbinding. Koppel er een in The Council. De rest van de app werkt gewoon.',
      async vraag(vraag, o) {
        if (!beschikbaar) return { ok: false, melding: 'Er is geen AI-verbinding. Koppel er een in The Council. De rest van de app werkt gewoon.' };
        if (typeof vraag !== 'string' || !vraag.trim()) return { ok: false, melding: 'Er is niets gevraagd aan de AI.' };
        try {
          const antwoord = await verbinding(vraag, o || {});
          if (antwoord == null) return { ok: false, melding: 'De AI gaf geen antwoord. Probeer het opnieuw of werk zonder AI verder.' };
          return { ok: true, antwoord };
        } catch (e) {
          return { ok: false, melding: 'De AI-verbinding werkt niet. De rest van de app werkt gewoon.' };
        }
      },
    };
  }

  const NAAM_BESTAND = (app) => 'softwarefabriek-' + app + '-gegevens.json';

  /** Klein paneel voor het ⚙-menu: uitvoer als bestand, invoer met voorbeeld en bevestiging. */
  function maakPaneel(opslag) {
    return function bouw(p) {
      const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
      let laatsteTekst = null;
      let laatsteVoorbeeld = null;

      p.append(el('p', 'sop-info', 'Je gegevens staan op dit toestel' + (opslag.onthoudt ? '.' : ' (tijdelijk: dit toestel kan niets onthouden).')));

      const uit = el('button', 'sop-uitvoer', 'Uitvoer als bestand');
      uit.type = 'button';
      const melding = el('p', 'sop-melding');
      melding.setAttribute('role', 'status');

      const voorbeeld = el('p', 'sop-voorbeeld');
      voorbeeld.setAttribute('role', 'status');
      const overschrijfLabel = el('label', 'sop-overschrijf');
      const overschrijf = el('input');
      overschrijf.type = 'checkbox';
      overschrijfLabel.append(overschrijf, el('span', null, 'Bestaande gegevens op dit toestel overschrijven'));
      overschrijfLabel.hidden = true;

      const invoerKnop = el('button', 'sop-invoer', 'Invoeren');
      invoerKnop.type = 'button';
      invoerKnop.disabled = true;
      invoerKnop.hidden = true;

      const kies = el('button', 'sop-kies', 'Kies een bestand');
      kies.type = 'button';
      const bestand = el('input');
      bestand.type = 'file';
      bestand.accept = 'application/json,.json';
      bestand.hidden = true;

      function toonVoorbeeld(voorbeeldObj, tekst) {
        laatsteTekst = tekst;
        laatsteVoorbeeld = voorbeeldObj;
        invoerKnop.disabled = true;
        invoerKnop.hidden = true;
        overschrijf.checked = false;
        overschrijfLabel.hidden = true;
        if (!voorbeeldObj.geldig) {
          voorbeeld.textContent = voorbeeldObj.fout;
          return;
        }
        if (voorbeeldObj.andereApp) {
          voorbeeld.textContent = 'Dit bestand hoort bij een andere app (' + voorbeeldObj.app + '), niet bij ' + opslag.app + '. Er is niets veranderd.';
          return;
        }
        voorbeeld.textContent = 'Het bestand bevat ' + voorbeeldObj.aantal + ' gegeven(s): ' + voorbeeldObj.nieuw + ' nieuw en ' + voorbeeldObj.overschrijft + ' die al op dit toestel staan. Er is nog niets veranderd.';
        invoerKnop.hidden = false;
        overschrijfLabel.hidden = !(voorbeeldObj.overschrijft > 0);
        invoerKnop.disabled = voorbeeldObj.overschrijft > 0;
      }

      uit.onclick = () => {
        const tekst = opslag.uitvoerTekst();
        const a = el('a');
        a.href = URL.createObjectURL(new Blob([tekst], { type: 'application/json' }));
        a.download = NAAM_BESTAND(opslag.app);
        a.click();
        URL.revokeObjectURL(a.href);
        melding.textContent = 'Uitvoer bewaard als bestand. Deel dit bestand met niemand: je gegevens staan erin.';
      };
      kies.onclick = () => bestand.click();
      bestand.onchange = async () => {
        const gekozen = bestand.files && bestand.files[0];
        bestand.value = '';
        if (!gekozen) return;
        melding.textContent = '';
        let tekst = '';
        try { tekst = await gekozen.text(); } catch (e) { tekst = ''; }
        const v = voorbeeldImport(opslag, tekst);
        toonVoorbeeld(v, tekst);
        if (!v.geldig) melding.textContent = 'Er is niets veranderd.';
      };
      overschrijf.onchange = () => {
        if (!laatsteVoorbeeld || !laatsteVoorbeeld.geldig) return;
        invoerKnop.disabled = !(overschrijf.checked || laatsteVoorbeeld.overschrijft === 0);
      };
      invoerKnop.onclick = () => {
        if (!laatsteVoorbeeld || !laatsteVoorbeeld.geldig) return;
        const r = voerIn(opslag, laatsteTekst, { overschrijven: overschrijf.checked === true });
        melding.textContent = r.ok
          ? 'Ingevoerd: ' + r.geschreven + ' gegeven(s) bewaard' + (r.overschreven ? ', waarvan ' + r.overschreven + ' vervangen.' : '.')
          : r.fout;
        if (r.ok) toonVoorbeeld({ geldig: false, fout: 'Klaar. De gegevens staan op dit toestel.' }, null);
      };

      p.append(uit, melding, kies, bestand, voorbeeld, overschrijfLabel, invoerKnop);
      return p;
    };
  }

  /**
   * Maakt opslag, het haakje voor de app ({ db, user, downloads }) en een ⚙-paneel.
   * `items` kan rechtstreeks in het gear-menu.
   */
  function create(opties) {
    const o = opties || {};
    const opslag = maakOpslag({ app: o.app, opslag: o.opslag });
    const ai = maakAi({ verbinding: o.verbinding });
    const paneel = maakPaneel(opslag);
    return {
      versie: VERSIE, app: opslag.app, opslag,
      db: opslag.db,
      user: opslag.user,
      ai,
      items: [{ id: 'opslag', icon: '💾', label: 'Gegevens: uitvoer en invoer', build: paneel }],
      uitvoer: opslag.uitvoer,
      uitvoerTekst: opslag.uitvoerTekst,
      voorbeeldImport: (tekst) => voorbeeldImport(opslag, tekst),
      voerIn: (tekst, opt) => voerIn(opslag, tekst, opt),
      naamBestand: NAAM_BESTAND(opslag.app),
    };
  }

  return {
    VERSIE, SOORT, PREFIX,
    maakOpslag, create, maakAi,
    keurBestand, voorbeeldImport, voerIn, isPad,
  };
});
