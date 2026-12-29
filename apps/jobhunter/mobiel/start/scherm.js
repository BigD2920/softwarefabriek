/*
 * JobHunter J8 — schermlaag voor eerste start en uitleg (issue #479).
 * Gebruikt alleen de pure logica uit start.js, de bron uit ../sync/bron.js
 * en de verzonnen voorbeeldvacatures uit ../sync/nep-bron.js.
 * De sleutel komt nooit in de opslag, in de instellingen of in een uitslag.
 */
(function () {
  'use strict';

  const S = window.JHStart;
  const Bron = window.JHSyncBron;
  const Nep = window.JHNepBron;

  const $ = function (id) { return document.getElementById(id); };

  // Opslag met terugval op geheugen als localStorage niet mag (bijv. strenge browserstand).
  function maakOpslag() {
    try {
      const ls = window.localStorage;
      const test = '__jh_start_proef__';
      ls.setItem(test, '1');
      ls.removeItem(test);
      return ls;
    } catch (_) {
      const data = {};
      return {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
        setItem: function (k, v) { data[k] = String(v); },
        removeItem: function (k) { delete data[k]; },
      };
    }
  }

  const verbinding = S.maakVerbinding({
    opslag: maakOpslag(),
    maakBron: Bron.maakBron,
    fetchFn: function (adres, opties) { return window.fetch(adres, opties); },
  });

  const STATUS_LABELS = {
    concept_wacht: 'Concept - wacht op OK',
    zelf_invullen: 'Zelf invullen',
    concept_klaar: 'Concept klaar',
    niet_verstuurd: 'Nog niet verstuurd',
    verstuurd: 'Verstuurd',
    gesprek_gepland: 'Gesprek gepland',
    gesprek_gehad: 'Gesprek gehad',
    lopend_contact: 'Lopend contact',
    antwoord_ontvangen: 'Antwoord ontvangen',
    goedgekeurd: 'Goedgekeurd',
    afgewezen: 'Afgewezen',
    vervallen: 'Vervallen',
    zelf_afgehaakt: 'Zelf afgehaakt',
    aangenomen: 'Aangenomen',
    aanbod: 'Aanbod',
    geen_antwoord: 'Geen antwoord',
    overgeslagen: 'Overgeslagen',
    mislukt: 'Mislukt',
  };

  const schermen = ['uitleg', 'verbinden', 'testen', 'instellingen', 'voorbeeld'];
  const stapBij = { uitleg: 1, verbinden: 2, testen: 3 };

  let huidig = 'uitleg';
  let vorig = 'uitleg';
  let laatsteTest = null;
  let testBezig = false;

  function toon(naam) {
    if (schermen.indexOf(naam) < 0) naam = 'uitleg';
    if (naam !== huidig) vorig = huidig;
    huidig = naam;
    for (const s of schermen) {
      $('scherm-' + s).hidden = s !== naam;
    }
    const stap = stapBij[naam] || 0;
    for (let i = 1; i <= 3; i++) {
      $('stap-' + i).setAttribute('data-actief', i === stap ? 'ja' : 'nee');
    }
    const kop = $('scherm-' + naam).querySelector('h2');
    if (kop) kop.focus();

    if (naam === 'instellingen') {
      $('m-instellingen').hidden = true;
      tekenInstellingen();
    }
    if (naam === 'verbinden') {
      const st = verbinding.stand();
      $('in-adres').value = st.adres || '';
      $('in-sleutel').value = '';
      $('m-verbinden').hidden = true;
    }
    if (naam === 'voorbeeld') {
      tekenVoorbeeld();
    }
  }

  function meldVerbinden(tekst) {
    const m = $('m-verbinden');
    m.textContent = tekst;
    m.hidden = false;
  }

  // ---------- Stap 2: verbinden ----------

  $('form-verbinden').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const adres = $('in-adres').value;
    const sleutel = $('in-sleutel').value;
    const r = verbinding.verbind(adres, sleutel);
    if (!r.ok) {
      meldVerbinden(r.tekst);
      if (r.veld === 'sleutel') $('in-sleutel').focus();
      else $('in-adres').focus();
      return;
    }
    // De sleutel is nu in het geheugen van de verbinding; niet meer in het invoerveld.
    $('in-sleutel').value = '';
    $('in-adres').value = r.adres;
    $('m-verbinden').hidden = true;
    toon('testen');
    startTest();
  });

  // ---------- Stap 3: testen ----------

  function tekenPunten(resultaat) {
    const lijst = $('l-test-punten');
    lijst.textContent = '';
    const tekens = { goed: '\u2713', fout: '\u2715', onbekend: '\u2013' };
    for (const p of resultaat.punten) {
      const li = document.createElement('li');
      li.className = 's-punt';
      li.setAttribute('data-stand', p.stand);

      const icoon = document.createElement('span');
      icoon.className = 's-punt-icoon';
      icoon.setAttribute('aria-hidden', 'true');
      icoon.textContent = tekens[p.stand] || '\u2013';

      const tekst = document.createElement('div');
      tekst.className = 's-punt-tekst';
      const naam = document.createElement('span');
      naam.className = 's-punt-naam';
      naam.textContent = p.naam;
      tekst.appendChild(naam);
      tekst.appendChild(document.createTextNode(p.tekst));
      li.appendChild(icoon);
      li.appendChild(tekst);
      lijst.appendChild(li);
    }
  }

  async function startTest() {
    if (testBezig) return;
    testBezig = true;
    laatsteTest = null;
    $('m-test-bezig').hidden = false;
    $('m-test-samenvatting').textContent = '';
    $('l-test-punten').textContent = '';
    $('d-klaar').hidden = true;
    $('btn-klaar').hidden = false;
    $('btn-klaar').disabled = true;
    $('btn-opnieuw-testen').disabled = true;

    let r;
    try {
      r = await verbinding.testVerbinding();
    } catch (_) {
      r = { ok: false, veld: null, tekst: 'De test gaf geen duidelijk antwoord. Probeer het opnieuw.', resultaat: null };
    }

    testBezig = false;
    $('m-test-bezig').hidden = true;
    $('btn-opnieuw-testen').disabled = false;

    if (!r || !r.resultaat) {
      // Geen adres of sleutel (meer) aanwezig: terug naar verbinden met de uitleg.
      toon('verbinden');
      meldVerbinden((r && r.tekst) || 'Vul eerst het adres en de sleutel in.');
      if (r && r.veld === 'sleutel') $('in-sleutel').focus();
      else if (r && r.veld === 'adres') $('in-adres').focus();
      return;
    }

    laatsteTest = r.resultaat;
    $('m-test-samenvatting').textContent = r.resultaat.samenvatting;
    tekenPunten(r.resultaat);
    $('btn-klaar').disabled = false;
    $('btn-klaar').hidden = false;
  }

  $('btn-opnieuw-testen').addEventListener('click', function () {
    startTest();
  });

  $('btn-naar-instellingen').addEventListener('click', function () {
    toon('verbinden');
  });

  $('btn-klaar').addEventListener('click', function () {
    if (!laatsteTest) return;
    const klaar = $('d-klaar');
    if (laatsteTest.gelukt) {
      klaar.textContent = 'Je bent klaar! JobHunter kan verbinden. De volgende keer dat je de app opent, vul je alleen de sleutel opnieuw in; het adres staat al klaar.';
      klaar.hidden = false;
      $('btn-klaar').hidden = true;
    } else if (laatsteTest.ok === true) {
      klaar.textContent = 'De verbinding en de sleutel werken. Alleen de noodstop staat aan: je kunt nu alleen kijken. Vraag de eigenaar om de noodstop uit te zetten als je wilt beslissen.';
      klaar.hidden = false;
      $('btn-klaar').hidden = true;
    } else {
      toon('verbinden');
      meldVerbinden('De test is nog niet gelukt. Controleer het adres en de sleutel en probeer het opnieuw.');
    }
  });

  // ---------- Instellingen ----------

  function tekenInstellingen() {
    const st = verbinding.stand();
    $('i-adres').textContent = st.adres || 'Nog niet ingesteld';
    $('i-sleutel').textContent = st.heeftSleutel ? 'In deze sessie ingesteld (niet zichtbaar)' : 'Niet ingesteld';
    $('btn-wijzig').textContent = st.heeftAdres ? 'Verbinding wijzigen' : 'Verbinding instellen';
    $('btn-wis').hidden = !st.heeftAdres && !st.heeftSleutel;
  }

  $('btn-instellingen').addEventListener('click', function () {
    toon(huidig === 'instellingen' ? vorig : 'instellingen');
  });

  $('btn-terug-van-instellingen').addEventListener('click', function () {
    toon(vorig === 'instellingen' ? 'uitleg' : vorig);
  });

  $('btn-wijzig').addEventListener('click', function () {
    toon('verbinden');
  });

  $('btn-wis').addEventListener('click', function () {
    verbinding.wis();
    laatsteTest = null;
    tekenInstellingen();
    const m = $('m-instellingen');
    m.textContent = 'Verbinding gewist. Het adres en de sleutel zijn weg.';
    m.hidden = false;
  });

  // ---------- Stap 1 en voorbeeldmodus ----------

  $('btn-verder').addEventListener('click', function () {
    toon('verbinden');
  });

  $('btn-voorbeeld').addEventListener('click', function () {
    toon('voorbeeld');
  });

  $('btn-terug-van-verbinden').addEventListener('click', function () {
    toon('uitleg');
  });

  $('btn-voorbeeld-terug').addEventListener('click', function () {
    toon('uitleg');
  });

  $('btn-voorbeeld-verbinden').addEventListener('click', function () {
    toon('verbinden');
  });

  function tekstLoon(van, tot) {
    if (van == null && tot == null) return 'loon onbekend';
    if (van != null && tot != null) return '\u20AC ' + van + ' \u2013 \u20AC ' + tot;
    if (van != null) return 'vanaf \u20AC ' + van;
    return 'tot \u20AC ' + tot;
  }

  function tekenVoorbeeld() {
    const lijst = $('l-voorbeeld');
    if (lijst.childNodes.length > 0) return;
    const items = (Nep.verzonnenItems ? Nep.verzonnenItems() : []) || [];
    for (const item of items) {
      const li = document.createElement('li');
      li.className = 's-vacature';

      const titel = document.createElement('h3');
      titel.className = 's-vacature-titel';
      titel.textContent = item.titel || 'Onbekende functie';
      li.appendChild(titel);

      const meta = document.createElement('p');
      meta.className = 's-vacature-meta';
      const delen = [];
      if (item.bedrijf) delen.push(item.bedrijf);
      if (item.gemeente) delen.push(item.gemeente);
      if (item.reistijd_min != null) delen.push(item.reistijd_min + ' min reistijd');
      delen.push(tekstLoon(item.loon_van, item.loon_tot));
      if (item.score != null) delen.push('score ' + item.score);
      meta.textContent = delen.join(' \u00B7 ');
      li.appendChild(meta);

      const label = document.createElement('span');
      label.className = 's-vacature-label';
      label.textContent = STATUS_LABELS[item.status] || item.status || 'Onbekende status';
      li.appendChild(label);

      if (item.deadline) {
        const dl = document.createElement('span');
        dl.className = 's-zacht';
        dl.textContent = '  \u00B7 deadline ' + item.deadline;
        li.appendChild(dl);
      }

      if (item.brief) {
        const brief = document.createElement('p');
        brief.className = 's-vacature-brief';
        brief.textContent = item.brief;
        li.appendChild(brief);
      }
      if (item.notitie) {
        const notitie = document.createElement('p');
        notitie.className = 's-zacht s-vacature-brief';
        notitie.textContent = 'Notitie: ' + item.notitie;
        li.appendChild(notitie);
      }
      lijst.appendChild(li);
    }
  }

  // Start altijd bij het eerste scherm; adres en sleutel blijven nooit in een veld staan.
  $('in-sleutel').value = '';
  toon('uitleg');
})();
