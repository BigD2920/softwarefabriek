/* Pure lees- en controlelaag voor de Google Sheet sollicitatietracker (geen DOM, geen netwerk). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHTracker = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CRITERIA = Object.freeze({
    maxReisMin: 60,
    maxLeeftijdDagen: 45,
    opvolgenDagen: 7,
    geenAntwoordDagen: 21,
    maxPerDag: 5,
  });

  const KOPPEN = Object.freeze({
    Goedkeuren: [
      'ok', 'id', 'bedrijf', 'functie', 'vacature', 'waarom', 'loon',
      'tekst', 'verstuurd op', 'soort', 'gmail-thread', 'publicatiedatum',
      'fit-score', 'deadline', 'ai mag versturen',
    ],
    Sollicitaties: [
      'id', 'datum', 'bedrijf', 'via', 'functie', 'vacature-ref',
      'kanaal', 'verstuurd naar', 'status', 'door', 'cv-versie',
      'volgende stap', 'notities',
    ],
    Logboek: [
      'tijdstip', 'wie', 'actie', 'sollicitatie-id', 'details', 'resultaat', 'bewijs',
    ],
  });

  const EINDSTATUSSEN = Object.freeze({
    'afgewezen': 'afgewezen',
    'zelf afgehaakt': 'zelf_afgehaakt',
    'aangenomen': 'aangenomen',
    'aanbod': 'aanbod',
    'geen antwoord': 'geen_antwoord',
    'overgeslagen': 'overgeslagen',
    'mislukt': 'mislukt',
  });

  const GEWONE_STATUSSEN = Object.freeze({
    'concept – wacht op ok': 'concept_wacht',
    'concept - wacht op ok': 'concept_wacht',
    'bezig': 'bezig',
    'verstuurd': 'verstuurd',
    'gesprek gepland': 'gesprek_gepland',
    'gesprek gehad': 'gesprek_gehad',
    'lopend contact': 'lopend_contact',
    'onbekend': 'onbekend',
  });

  // "<naam> vult zelf in": de naam van de gebruiker staat niet in de code.
  const ZELF_IN = /^\S+ vult zelf in\b/i;

  function cel(rij, i) {
    if (!Array.isArray(rij) || i < 0 || i >= rij.length) return '';
    const v = rij[i];
    return v == null ? '' : String(v);
  }

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\b(m\/v\/x|m\/v|v\/m|h\/f|m\/f\/x)\b/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function normBedrijf(s) {
    return norm(s)
      .replace(/\b(nv|bv|bvba|cv|cvba|vzw|sa|srl|sprl|gmbh|inc|ltd|belgium|belgie|group)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function drieletters(s) {
    const t = norm(s).replace(/ /g, '');
    const u = new Set();
    for (let i = 0; i < t.length - 2; i++) u.add(t.slice(i, i + 3));
    return u;
  }

  function titelGelijkenis(a, b) {
    const na = norm(a), nb = norm(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    const x = drieletters(na), y = drieletters(nb);
    if (!x.size || !y.size) return 0;
    let n = 0;
    x.forEach((t) => { if (y.has(t)) n++; });
    return (2 * n) / (x.size + y.size);
  }

  function normUrl(u) {
    const raw = String(u || '').trim();
    if (!/^https?:\/\//i.test(raw)) return '';
    try {
      const p = new URL(raw);
      const host = p.hostname.toLowerCase().replace(/^www\./, '');
      const pad = p.pathname.replace(/\/+$/, '').toLowerCase();
      const jobId = p.searchParams.get('job') || p.searchParams.get('jobId') || '';
      return host + pad + (jobId ? '?job=' + jobId.toLowerCase() : '');
    } catch (_) {
      return raw.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
    }
  }

  function haalVacatureNummer(tekst) {
    const s = String(tekst || '');
    const patronen = [
      /\/vacatures\/(\d{6,10})\b/i,
      /\bvdab\s*#?\s*(\d{6,10})\b/i,
      /\b(job_\d{5,10})\b/i,
      /\bjob(?:id)?[=:]\s*([a-z0-9_-]{3,20})\b/i,
      /\bref\.?\s*[:#]?\s*([a-z0-9][a-z0-9._/-]{3,30})/i,
      /\b(jn\s*-\s*\d{6}-\d{4,10})\b/i,
      /\b([a-z]{3}\d{5})\b/i,
    ];
    for (const re of patronen) {
      const m = s.match(re);
      if (m && m[1]) return m[1].toLowerCase().replace(/\s+/g, '');
    }
    return '';
  }

  function checkCriteria(v, nuDatum) {
    const item = v || {};
    if (item.verborgen) {
      return { verborgen: true, filterReden: String(item.filterReden || 'Uitgesloten door criteria') };
    }
    if (item.offline) {
      return { verborgen: true, filterReden: 'Vacature offline' };
    }
    const reis = item.reis || {};
    const modus = String(reis.modus || item.reisModus || '').toLowerCase();
    const min = reis.minuten != null ? Number(reis.minuten) : (item.reisMinuten != null ? Number(item.reisMinuten) : null);
    if (min != null && isFinite(min) && modus !== 'fiets' && min > CRITERIA.maxReisMin) {
      return { verborgen: true, filterReden: `Reistijd langer dan 1 uur met OV (${min} min)` };
    }
    const pub = item.publicatiedatum || item.pub || '';
    if (pub && /^\d{4}-\d{2}-\d{2}/.test(String(pub))) {
      const nuMs = nuDatum ? new Date(nuDatum).getTime() : Date.now();
      const pubMs = new Date(String(pub).slice(0, 10) + 'T00:00:00Z').getTime();
      if (isFinite(nuMs) && isFinite(pubMs)) {
        const dagenOud = Math.floor((nuMs - pubMs) / 86400000);
        if (dagenOud > CRITERIA.maxLeeftijdDagen) {
          return { verborgen: true, filterReden: `Vacature ouder dan ${CRITERIA.maxLeeftijdDagen} dagen (${dagenOud} d)` };
        }
      }
    }
    return { verborgen: false, filterReden: '' };
  }

  function leesNoodstop(rijen) {
    if (!Array.isArray(rijen) || !Array.isArray(rijen[0]) || rijen[0].length < 2) {
      return { ok: false, magSchrijven: false, waarde: '', fout: 'Noodstop B1 is onleesbaar of leeg.' };
    }
    const waarde = cel(rijen[0], 1);
    if (waarde === 'NEE') {
      return { ok: true, magSchrijven: true, waarde: 'NEE', fout: '' };
    }
    if (waarde === 'JA') {
      return { ok: false, magSchrijven: false, waarde: 'JA', fout: 'Noodstop staat aan (JA).' };
    }
    return { ok: false, magSchrijven: false, waarde, fout: `Onverwachte noodstopwaarde: "${waarde}". Alleen exact "NEE" laat schrijven toe.` };
  }

  function controleerKoppen(tabNaam, rijen) {
    const verwacht = KOPPEN[tabNaam];
    if (!verwacht) return { ok: false, alleenLezen: true, fout: `Onbekend tabblad: ${tabNaam}` };
    if (!Array.isArray(rijen) || !Array.isArray(rijen[0]) || rijen[0].length < verwacht.length) {
      return { ok: false, alleenLezen: true, fout: `Kolomkoppen van ${tabNaam} ontbreken of zijn te kort.` };
    }
    const kopRij = rijen[0];
    for (let i = 0; i < verwacht.length; i++) {
      const actueel = norm(cel(kopRij, i));
      const doel = norm(verwacht[i]);
      const ok = actueel === doel || actueel.startsWith(doel) || (doel === 'sollicitatie id' && actueel === 'id');
      if (!ok) {
        return {
          ok: false,
          alleenLezen: true,
          fout: `Afwijkende kolomkop in ${tabNaam} kolom ${i + 1}: verwacht "${verwacht[i]}", gevonden "${cel(kopRij, i)}".`,
        };
      }
    }
    return { ok: true, alleenLezen: false, fout: '' };
  }

  function parseBool(v) {
    return String(v || '').trim().toUpperCase() === 'TRUE';
  }

  function parseGoedkeuren(rijen) {
    if (!Array.isArray(rijen) || rijen.length < 2) return [];
    const uit = [];
    for (let i = 1; i < rijen.length; i++) {
      const r = rijen[i];
      const id = cel(r, 1).trim();
      const bedrijf = cel(r, 2).trim();
      if (!id && !bedrijf) continue;
      uit.push({
        rijNr: i + 1,
        ok: parseBool(cel(r, 0)),
        id,
        bedrijf,
        functie: cel(r, 3).trim(),
        link: cel(r, 4).trim(),
        waarom: cel(r, 5).trim(),
        loonUrenReis: cel(r, 6).trim(),
        tekst: cel(r, 7),
        verstuurdOp: cel(r, 8).trim(),
        soort: cel(r, 9).trim() || 'Sollicitatie',
        gmailThread: cel(r, 10).trim(),
        publicatiedatum: cel(r, 11).trim(),
        fitScore: cel(r, 12).trim(),
        deadlineFormulier: cel(r, 13).trim(),
        aiMagVersturen: parseBool(cel(r, 14)),
      });
    }
    return uit;
  }

  function parseSollicitaties(rijen) {
    if (!Array.isArray(rijen) || rijen.length < 2) return [];
    const uit = [];
    for (let i = 1; i < rijen.length; i++) {
      const r = rijen[i];
      const id = cel(r, 0).trim();
      const bedrijf = cel(r, 2).trim();
      if (!id && !bedrijf) continue;
      uit.push({
        rijNr: i + 1,
        id,
        datum: cel(r, 1).trim(),
        bedrijf,
        via: cel(r, 3).trim(),
        functie: cel(r, 4).trim(),
        refLink: cel(r, 5).trim(),
        kanaal: cel(r, 6).trim(),
        verstuurdNaar: cel(r, 7).trim(),
        status: cel(r, 8).trim(),
        door: cel(r, 9).trim(),
        cvVersie: cel(r, 10).trim(),
        opvolgenOp: cel(r, 11).trim(),
        notities: cel(r, 12).trim(),
      });
    }
    return uit;
  }

  function parseBezigTijd(tekst) {
    const m = String(tekst || '').match(/^BEZIG\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})(?:\s+(.+))?$/i);
    if (!m) return null;
    const [u, min] = m[2].split(':');
    const iso = `${m[1]}T${u.padStart(2, '0')}:${min}:00`;
    const ms = new Date(iso).getTime();
    return { ms: isFinite(ms) ? ms : NaN, eigenaar: (m[3] || '').trim() };
  }

  function bepaalStatus(sollRij, goedRij, nuMs) {
    const nu = nuMs != null ? nuMs : Date.now();
    const rawStatus = sollRij ? String(sollRij.status || '').trim() : '';
    const lowStatus = rawStatus.toLowerCase();

    // 1. Eindstatus in Sollicitaties wint altijd.
    if (lowStatus && EINDSTATUSSEN[lowStatus]) {
      return { status: EINDSTATUSSEN[lowStatus], bron: 'sollicitaties_eind', groep: 'gesloten', onbekendeTekst: '' };
    }

    // 2. Tekst in kolom I ('Verstuurd op') van Goedkeuren.
    const verstuurdOp = goedRij ? String(goedRij.verstuurdOp || '').trim() : '';
    if (verstuurdOp) {
      if (ZELF_IN.test(verstuurdOp)) {
        return { status: 'zelf_invullen', bron: 'goedkeuren_i', groep: 'zelf_doen', onbekendeTekst: '' };
      }
      if (/^NIET VERSTUURD\b/i.test(verstuurdOp)) {
        return { status: 'niet_verstuurd', bron: 'goedkeuren_i', groep: 'aandacht', onbekendeTekst: '' };
      }
      if (/^(Vervallen|LINK WERKT NIET MEER)\b/i.test(verstuurdOp)) {
        return { status: 'vervallen', bron: 'goedkeuren_i', groep: 'gesloten', onbekendeTekst: '' };
      }
      if (/^CONCEPT KLAAR\b/i.test(verstuurdOp)) {
        return { status: 'concept_klaar', bron: 'goedkeuren_i', groep: 'goedgekeurd', onbekendeTekst: '' };
      }
      if (/^BEZIG\b/i.test(verstuurdOp)) {
        const b = parseBezigTijd(verstuurdOp);
        if (!b || !isFinite(b.ms)) {
          return { status: 'aandacht', bron: 'goedkeuren_i', groep: 'aandacht', onbekendeTekst: verstuurdOp };
        }
        const actief = (nu - b.ms) < 24 * 3600 * 1000;
        return {
          status: actief ? 'bezig' : 'bezig_verlopen',
          bron: 'goedkeuren_i',
          groep: actief ? 'bezig' : 'aandacht',
          actiefBezig: actief,
          eigenaar: b.eigenaar,
          onbekendeTekst: '',
        };
      }
      if (/^\d{4}-\d{2}-\d{2}\b/.test(verstuurdOp)) {
        return { status: 'verstuurd', bron: 'goedkeuren_i', groep: 'verstuurd', onbekendeTekst: '' };
      }
      // Onbekende tekst in kolom I -> nooit gokken, altijd onder Aandacht.
      return { status: 'aandacht', bron: 'goedkeuren_i', groep: 'aandacht', onbekendeTekst: verstuurdOp };
    }

    // 3. Gewone status in Sollicitaties.
    if (lowStatus) {
      const st = ZELF_IN.test(lowStatus) ? 'zelf_invullen' : GEWONE_STATUSSEN[lowStatus];
      if (st) {
        const groep = st === 'zelf_invullen' ? 'zelf_doen'
          : (st === 'verstuurd' || st === 'gesprek_gepland' || st === 'gesprek_gehad' || st === 'lopend_contact') ? 'verstuurd'
          : st === 'bezig' ? 'bezig' : 'open';
        return { status: st, bron: 'sollicitaties', groep, onbekendeTekst: '' };
      }
      // 4. Onbekende tekst in Sollicitaties -> onder Aandacht, nooit gokken.
      return { status: 'aandacht', bron: 'sollicitaties', groep: 'aandacht', onbekendeTekst: rawStatus };
    }

    if (goedRij) {
      return { status: 'concept_wacht', bron: 'goedkeuren', groep: 'open', onbekendeTekst: '' };
    }
    return { status: 'aandacht', bron: 'leeg', groep: 'aandacht', onbekendeTekst: '' };
  }

  function isDubbel(a, b) {
    if (!a || !b) return false;
    const urlA = normUrl(a.url || a.link || a.refLink);
    const urlB = normUrl(b.url || b.link || b.refLink);
    if (urlA && urlB && urlA === urlB) return true;

    const numA = haalVacatureNummer((a.refLink || '') + ' ' + (a.url || a.link || '') + ' ' + (a.deadlineFormulier || ''));
    const numB = haalVacatureNummer((b.refLink || '') + ' ' + (b.url || b.link || '') + ' ' + (b.deadlineFormulier || ''));
    if (numA && numB && numA === numB) return true;

    const bedA = normBedrijf(a.bedrijf);
    const bedB = normBedrijf(b.bedrijf);
    const titelA = a.titel || a.functie || '';
    const titelB = b.titel || b.functie || '';
    if (bedA && bedB && !bedA.startsWith('onbekend') && !bedB.startsWith('onbekend') && bedA === bedB) {
      if (titelGelijkenis(titelA, titelB) >= 0.65) return true;
    }
    return false;
  }

  function vindDubbel(kandidaat, lijst) {
    if (!kandidaat || !Array.isArray(lijst)) return null;
    return lijst.find((x) => isDubbel(kandidaat, x)) || null;
  }

  function veiligeCelWaarde(waarde) {
    if (typeof waarde !== 'string') return waarde;
    if (/^[=+\-@\t\r]/.test(waarde)) return "'" + waarde;
    return waarde;
  }

  function eersteLegeRij(rijen, idKolom, bedrijfKolom) {
    if (!Array.isArray(rijen) || rijen.length === 0) return 2;
    for (let i = 1; i < rijen.length; i++) {
      const r = rijen[i];
      const id = cel(r, idKolom).trim();
      const bed = cel(r, bedrijfKolom).trim();
      if (!id && !bed) return i + 1;
    }
    return rijen.length + 1;
  }

  function nieuwId(sollRijen, goedRijen) {
    let max = 0;
    const scan = (rijen, col) => {
      if (!Array.isArray(rijen)) return;
      for (let i = 1; i < rijen.length; i++) {
        const n = parseInt(cel(rijen[i], col).trim(), 10);
        if (isFinite(n) && n > max) max = n;
      }
    };
    scan(sollRijen, 0);
    scan(goedRijen, 1);
    return max + 1;
  }

  function zoekRij(records, sleutel) {
    if (!Array.isArray(records) || !sleutel || !sleutel.id) {
      return { ok: false, reden: 'ongeldige_sleutel', matches: [] };
    }
    const doelId = String(sleutel.id).trim();
    const doelBedrijf = norm(sleutel.bedrijf);
    const doelSoort = sleutel.soort != null ? norm(sleutel.soort) : '';
    const matches = records.filter((r) => {
      if (String(r.id || '').trim() !== doelId) return false;
      if (doelBedrijf && norm(r.bedrijf) !== doelBedrijf) return false;
      if (doelSoort && norm(r.soort || 'Sollicitatie') !== doelSoort) return false;
      return true;
    });
    if (matches.length === 0) return { ok: false, reden: 'niet_gevonden', matches: [] };
    if (matches.length > 1) return { ok: false, reden: 'meerdere_rijen', aantal: matches.length, matches };
    return { ok: true, reden: '', record: matches[0], matches };
  }

  function rijenGelijk(a, b, velden) {
    if (!a || !b) return false;
    return velden.every((k) => String(a[k] == null ? '' : a[k]) === String(b[k] == null ? '' : b[k]));
  }

  function controleerVoorSchrijven(opts) {
    const {
      noodstopRijen,
      tabNaam,
      tabRijen,
      zoekSleutel,
      verwachtRecord,
      actueelRecord,
      eigenNaam,
      nuMs,
    } = opts || {};

    const kopCheck = controleerKoppen(tabNaam, tabRijen);
    if (!kopCheck.ok) return { ok: false, reden: 'koppen_afwijkend', fout: kopCheck.fout };

    const ns = leesNoodstop(noodstopRijen);
    if (!ns.magSchrijven) return { ok: false, reden: 'noodstop', fout: ns.fout };

    const records = tabNaam === 'Goedkeuren' ? parseGoedkeuren(tabRijen) : parseSollicitaties(tabRijen);
    const gevonden = zoekRij(records, zoekSleutel);
    if (!gevonden.ok) {
      return {
        ok: false,
        reden: gevonden.reden,
        fout: gevonden.reden === 'meerdere_rijen'
          ? `Meerdere rijen (${gevonden.aantal}) gevonden voor ID ${zoekSleutel.id}.`
          : `Rij voor ID ${zoekSleutel && zoekSleutel.id} niet gevonden.`,
      };
    }

    const vers = actueelRecord || gevonden.record;
    const velden = tabNaam === 'Goedkeuren'
      ? ['id', 'bedrijf', 'functie', 'ok', 'verstuurdOp', 'soort', 'aiMagVersturen']
      : ['id', 'bedrijf', 'functie', 'status'];
    if (verwachtRecord && !rijenGelijk(verwachtRecord, vers, velden)) {
      return {
        ok: false,
        reden: 'rij_veranderd',
        fout: `Rij ${vers.rijNr} (ID ${vers.id}) is intussen gewijzigd. Ververs eerst.`,
        actueel: vers,
      };
    }

    if (tabNaam === 'Goedkeuren' && vers.verstuurdOp && /^BEZIG\b/i.test(vers.verstuurdOp)) {
      const b = parseBezigTijd(vers.verstuurdOp);
      const nu = nuMs != null ? nuMs : Date.now();
      const actief = b && isFinite(b.ms) && (nu - b.ms) < 24 * 3600 * 1000;
      const ander = !eigenNaam || norm(b && b.eigenaar) !== norm(eigenNaam);
      if (actief && ander) {
        return {
          ok: false,
          reden: 'bezig_door_ander',
          fout: `Een andere AI is bezig met ID ${vers.id} (${vers.verstuurdOp}).`,
        };
      }
    }

    return { ok: true, reden: '', rijNr: vers.rijNr, record: vers };
  }

  return {
    CRITERIA,
    KOPPEN,
    cel,
    norm,
    normBedrijf,
    titelGelijkenis,
    normUrl,
    haalVacatureNummer,
    checkCriteria,
    leesNoodstop,
    controleerKoppen,
    parseGoedkeuren,
    parseSollicitaties,
    bepaalStatus,
    isDubbel,
    vindDubbel,
    veiligeCelWaarde,
    eersteLegeRij,
    nieuwId,
    zoekRij,
    controleerVoorSchrijven,
  };
});
