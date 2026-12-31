/*
 * Zuivere logica voor het JobHunter-spreadsheetscript (J1, issue #462).
 * Geen DOM, geen Apps Script-diensten: alles wat leest of schrijft gaat via
 * een kleine `omgeving`-adapter, zodat Code.gs dun blijft en Node alles kan testen.
 *
 * PUBLIC REPO: hier staan alleen verzonnen voorbeelden. Kolomkoppen, bladnamen,
 * de sleutel en de noodstopcel komen uit scripteigenschappen, nooit uit code.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JHServerLogica = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const KEUZES = Object.freeze(['goedkeuren', 'afwijzen', 'verstuurd', 'antwoord']);
  const MAX_FOUTE_POGINGEN = 10;
  const BLOK_MS = 10 * 60 * 1000;
  const MAX_VERZOEKEN = 100;
  const MAX_DETAILS = 500;
  const BEZIG_GELDIG_MS = 24 * 3600 * 1000;

  // Logische kolomnamen -> welke daarvan verplicht zijn in de koprij.
  const KOLOMMEN_EISEN = Object.freeze({
    goedkeuren: {
      verplicht: ['goedkeuring', 'afwijzing', 'id', 'bedrijf', 'soort', 'verstuurd_op'],
      optioneel: ['functie', 'brief', 'link', 'gemeente', 'reistijd_min', 'loon_van', 'loon_tot', 'voorwaarden_tekst', 'kanaal', 'score', 'deadline', 'waarom'],
    },
    sollicitaties: {
      verplicht: ['id', 'bedrijf', 'status'],
      optioneel: ['functie', 'notities'],
    },
    logboek: {
      verplicht: ['tijdstip', 'wie', 'actie', 'details', 'resultaat'],
      optioneel: ['sollicitatie_id', 'bewijs'],
    },
  });

  const VERPLICHTE_EIGENSCHAPPEN = [
    'SLEUTEL', 'SPREADSHEET_ID', 'NOODSTOP_CEL',
    'BLAD_GOEDKEUREN', 'BLAD_SOLLICITATIES', 'BLAD_LOGBOEK', 'KOLOMMEN',
  ];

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

  // ---------- kleine helpers ----------

  function tekst(v) {
    if (v == null) return '';
    if (v instanceof Date) {
      const iso = v.toISOString();
      return iso.slice(0, 10) + ' ' + iso.slice(11, 19);
    }
    let s = String(v);
    if (/^\d{4}-\d{2}-\d{2} 00:00:00$/.test(s)) s = s.slice(0, 10);
    return s;
  }

  function cel(rij, idx) {
    if (!Array.isArray(rij) || idx == null || idx < 0 || idx >= rij.length) return '';
    return rij[idx] == null ? '' : rij[idx];
  }

  function celTekst(rij, idx) {
    return tekst(cel(rij, idx)).trim();
  }

  function schoon(v) {
    const s = tekst(v).trim();
    return s === '' ? null : s;
  }

  function normKop(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normTekst(s) {
    return String(s == null ? '' : s)
      .replace(/\u2013/g, '-')
      .replace(/\u2014/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function normBedrijf(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function parseBool(v) {
    if (v === true) return true;
    if (v === false || v == null) return false;
    const s = String(v).trim().toUpperCase();
    return s === 'TRUE' || s === 'WAAR' || s === 'JA' || s === '\u2713' || s === '\u2714' || s === '\u2611';
  }

  function parseGetal(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (v == null) return null;
    let s = String(v).trim().replace(/[\s\u00a0\u20ac]/g, '');
    if (!s) return null;
    if (s.includes(',') && s.includes('.')) {
      s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (s.includes(',')) {
      s = s.replace(',', '.');
    }
    if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  // ---------- reistijd en loon uit één tekstkolom (J14, #551) ----------

  function parseReistijdUitTekst(invoer) {
    if (invoer == null) return null;
    let s = String(invoer)
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return null;

    // Verwijder niet-reistijd uitdrukkingen zodat ze nooit als reistijd tellen.
    s = s
      // Uurloon (bv. "€16/uur", "16 euro per uur", "16 €/u")
      .replace(/(?:€|eur(?:o)?)\s*\d+(?:[.,]\d+)?\s*(?:\/\s*|per\s+|p\/?\s*)(?:u|uur|uren)\b/gi, ' ')
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:€|eur(?:o)?)\s*(?:\/\s*|per\s+|p\/?\s*)(?:u|uur|uren)\b/gi, ' ')
      // Kloktijden en werkroosters (bv. "8u30 - 17u00", "08:30-17:00", "9 tot 17 uur")
      .replace(/\b\d{1,2}\s*(?:[:u]\s*\d{2}|u|uur)\s*(?:-|tot|t\/m)\s*\d{1,2}\s*(?:[:u]\s*\d{2}|u|uur)\b/gi, ' ')
      .replace(/\b(?:om|van|tot|start)\s+\d{1,2}\s*u\s*\d{2}\b/gi, ' ')
      // Werkuren per week/dag/maand (bv. "38 u/week", "38 uur per week", "8 uur/dag")
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:u|uur|uren)\s*(?:\/\s*|\s+per\s+|\s+p\/?\s*|\s+)(?:w|wk|week|dag|d|mnd|maand)\b/gi, ' ')
      // Contracturen (bv. "voltijds 38u", "deeltijds 24 uur")
      .replace(/\b(?:voltijds|deeltijds|fulltime|parttime|contract|werktijd|uurrooster)\s*(?::|-)?\s*\d+(?:[.,]\d+)?\s*(?:u|uur|uren)\b/gi, ' ');

    // Bereik of keuze in tijd (bv. "30-45 min", "30 tot 45 min", "1 tot 2 uur"): twijfel -> null.
    if (/\b\d+(?:[.,]\d+)?\s*(?:-|tot|à|of|\/)\s*\d+(?:[.,]\d+)?\s*(?:min(?:uten|uut|\.)?|uur|u\b)/i.test(s)) {
      return null;
    }

    const gevonden = [];

    // 1. Uren + minuten (bv. "1 u 10", "1u15", "1 uur en 20 min")
    s = s.replace(
      /\b(\d{1,2})\s*(?:uur|u)\s*(?:en\s+)?(\d{1,2})\s*(?:minuten|minuut|min\.?|m)?(?![a-z0-9])/gi,
      (match, uStr, mStr) => {
        const u = Number(uStr);
        const m = Number(mStr);
        if (u >= 0 && u <= 4 && m >= 0 && m <= 59) {
          gevonden.push(u * 60 + m);
        }
        return ' ';
      }
    );

    // 2. Minuten (bv. "45 min", "45 minuten", "0 min")
    s = s.replace(
      /\b(\d{1,3})\s*(?:minuten|minuut|min\.?)(?![a-z])/gi,
      (match, mStr) => {
        const m = Number(mStr);
        if (m >= 0 && m <= 240) {
          gevonden.push(m);
        }
        return ' ';
      }
    );

    // 3. Losse uren (bv. "1 uur", "1,5 u"); alleen realistische enkele reistijd (<= 4 uur), nooit bv. "38 uur".
    s.replace(
      /\b(\d+(?:[.,]\d+)?)\s*(?:uur|u)(?![a-z0-9/])/gi,
      (match, uStr) => {
        const u = Number(uStr.replace(',', '.'));
        if (Number.isFinite(u) && u > 0 && u <= 4) {
          gevonden.push(Math.round(u * 60));
        }
        return ' ';
      }
    );

    return gevonden.length === 1 ? gevonden[0] : null;
  }

  function parseLoonUitTekst(invoer) {
    const leeg = { loon_van: null, loon_tot: null };
    if (invoer == null) return leeg;
    let s = String(invoer)
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return leeg;

    // Verwijder uurloon, dag-/week-/jaarloon en cheques/bonussen: nooit omrekenen naar maandloon.
    s = s
      .replace(/\b(?:uurloon\s*:?\s*)?(?:€\s*)?\d+(?:[.,]\d+)?(?:\s*(?:-|tot|à)\s*(?:€\s*)?\d+(?:[.,]\d+)?)?\s*(?:€|eur(?:o)?)?\s*(?:\/\s*|per\s+|p\/?\s*)(?:u|uur|uren)\b/gi, ' ; ')
      .replace(/\buurloon\b[^,;\n|)]*?(?:€\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:€|eur(?:o)?))(?:\s*(?:-|tot|à)\s*(?:€\s*)?\d+(?:[.,]\d+)?\s*(?:€|eur(?:o)?)?)?/gi, ' ; ')
      .replace(/(?:€\s*)?\d+(?:[.,]\d+)*(?:\s*(?:-|tot|à)\s*(?:€\s*)?\d+(?:[.,]\d+)*)?\s*(?:€|eur(?:o)?)?\s*(?:\/\s*|per\s+|p\/?\s*)(?:dag|d|week|wk|w|jaar|jr)\b/gi, ' ; ')
      .replace(/\b(?:jaarloon|dagloon|weekloon)\b[^,;\n|)]*?\d+(?:[.,]\d+)*/gi, ' ; ')
      .replace(/(?:€\s*)?\d+(?:[.,]\d+)*\s*(?:€|eur(?:o)?)?\s*(?:aan\s+)?(?:maaltijdcheques?|ecocheques?|cheques?|bonus|premie|vergoeding|km-?vergoeding)\b/gi, ' ; ')
      .replace(/\b(?:maaltijdcheques?|ecocheques?|cheques?|bonus|premie|vergoeding)\b\s*(?:van\s+|:?\s*)?(?:€\s*)?\d+(?:[.,]\d+)*\s*(?:€|eur(?:o)?)?/gi, ' ; ');

    const MIN_MAAND = 500;
    const MAX_MAAND = 15000;
    const geldigMaand = (v) => v != null && v >= MIN_MAAND && v <= MAX_MAAND;
    const parseBedrag = (raw) => {
      const schoonStr = String(raw ?? '').trim();
      if (/^\d{1,2}\.\d{3}$/.test(schoonStr)) return Number(schoonStr.replace('.', ''));
      return parseGetal(schoonStr);
    };
    const NUM = '(?:\\d{1,2}\\.\\d{3}(?:,\\d{1,2})?|\\d{3,5}(?:[.,]\\d{1,2})?)';
    const CUR = '(?:€|eur(?:o)?)';
    const MND = '(?:\\s*(?:bruto|netto))?\\s*(?:\\/\\s*mnd|\\/\\s*maand|per\\s+maand|p\\/m|pm)?';

    const kandidaten = [];
    let ongeldigBereik = false;

    // 1. Bereiken met muntteken of maandloon-context (bv. "€2400 - €2800", "2400 tot 2800 euro/mnd", "maandloon 2400 - 2800")
    const bereikRe = new RegExp(
      `(?:(tussen|maandloon|loon|bruto)\\s*:?\\s*)?(?:(${CUR})\\s*)?(${NUM})(?:\\s*(${CUR}))?\\s*(?:-|tot|à|en)\\s*(?:(${CUR})\\s*)?(${NUM})(?:\\s*(${CUR}))?${MND}`,
      'gi'
    );
    s = s.replace(bereikRe, (match, ctx, c1, n1, c2, c3, n2, c4) => {
      const heeftMunt = Boolean(c1 || c2 || c3 || c4);
      const heeftMaandCtx = Boolean(ctx && /^(?:maandloon|loon|bruto)$/i.test(ctx)) || /(?:bruto|netto|\/\s*mnd|\/\s*maand|per\s+maand|p\/m|pm)\b/i.test(match);
      if (!heeftMunt && !heeftMaandCtx) return match;
      const van = parseBedrag(n1);
      const tot = parseBedrag(n2);
      if (!geldigMaand(van) || !geldigMaand(tot)) return ' ; ';
      if (van > tot) {
        ongeldigBereik = true;
        return ' ; ';
      }
      kandidaten.push({ loon_van: van, loon_tot: tot });
      return ' ; ';
    });

    if (ongeldigBereik) return leeg;

    // 2. Enkelvoudige maandbedragen (bv. "€2400/maand", "vanaf €2300", "tot €2900", "maandloon 2500")
    const enkelRe = new RegExp(
      `(?:\\b(vanaf|min\\.?|minimaal|tot|max\\.?|maximaal)\\s+)?(?:\\b(maandloon|loon)\\s*:?\\s*)?(?:(${CUR})\\s*)?(${NUM})(?:\\s*(${CUR}))?(${MND})`,
      'gi'
    );
    s.replace(enkelRe, (match, richting, ctx, c1, n1, c2, staart) => {
      const heeftMunt = Boolean(c1 || c2);
      const heeftMaandCtx = Boolean(ctx) || /(?:bruto|netto|\/\s*mnd|\/\s*maand|per\s+maand|p\/m|pm)\b/i.test(staart || '');
      if (!heeftMunt && !heeftMaandCtx) return match;
      const val = parseBedrag(n1);
      if (!geldigMaand(val)) return match;
      const r = (richting || '').toLowerCase();
      if (r === 'vanaf' || r.startsWith('min')) {
        kandidaten.push({ loon_van: val, loon_tot: null });
      } else if (r === 'tot' || r.startsWith('max')) {
        kandidaten.push({ loon_van: null, loon_tot: val });
      } else {
        kandidaten.push({ loon_van: val, loon_tot: val });
      }
      return ' ; ';
    });

    return kandidaten.length === 1 ? kandidaten[0] : leeg;
  }

  function veiligeCelWaarde(waarde) {
    if (typeof waarde !== 'string') return waarde;
    if (/^[=+\-@\t\r]/.test(waarde)) return "'" + waarde;
    return waarde;
  }

  // deterministische hash (cyrb53-stijl), puur JS en gelijk in Node en Apps Script
  function hashTekst(s, zaad) {
    const str = String(s == null ? '' : s);
    let h1 = 0xdeadbeef ^ (zaad || 0);
    let h2 = 0x41c6ce57 ^ (zaad || 0);
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
  }

  function sleutelGelijk(gegeven, verwacht) {
    if (typeof gegeven !== 'string' || typeof verwacht !== 'string') return false;
    if (!verwacht || gegeven.length !== verwacht.length) return false;
    let verschil = 0;
    for (let i = 0; i < gegeven.length; i++) verschil |= gegeven.charCodeAt(i) ^ verwacht.charCodeAt(i);
    return verschil === 0;
  }

  function kolomLetter(kolomNr) {
    let n = Number(kolomNr);
    let s = '';
    while (n > 0) {
      const r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  // ---------- configuratie uit scripteigenschappen ----------

  function leesKoppen(jsonTekst) {
    let data;
    try { data = JSON.parse(String(jsonTekst == null ? '' : jsonTekst)); }
    catch (_) { return { ok: false, fout: 'KOLOMMEN is geen geldige JSON.' }; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, fout: 'KOLOMMEN moet een object zijn.' };
    const uit = {};
    for (const blad of Object.keys(KOLOMMEN_EISEN)) {
      const eisen = KOLOMMEN_EISEN[blad];
      const bron = data[blad];
      if (!bron || typeof bron !== 'object' || Array.isArray(bron)) return { ok: false, fout: `KOLOMMEN.${blad} ontbreekt.` };
      const toegestaan = new Set([].concat(eisen.verplicht, eisen.optioneel));
      const schoonMap = {};
      for (const veld of Object.keys(bron)) {
        if (!toegestaan.has(veld)) return { ok: false, fout: `KOLOMMEN.${blad}.${veld} is geen bekende kolom.` };
        if (typeof bron[veld] !== 'string' || !bron[veld].trim()) return { ok: false, fout: `KOLOMMEN.${blad}.${veld} moet een niet-lege tekst zijn.` };
        schoonMap[veld] = bron[veld].trim();
      }
      for (const veld of eisen.verplicht) {
        if (!schoonMap[veld]) return { ok: false, fout: `KOLOMMEN.${blad}.${veld} is verplicht.` };
      }
      uit[blad] = schoonMap;
    }
    return { ok: true, koppen: uit };
  }

  function leesConfig(eig) {
    const e = eig && typeof eig === 'object' ? eig : {};
    for (const naam of VERPLICHTE_EIGENSCHAPPEN) {
      if (typeof e[naam] !== 'string' || !e[naam].trim()) {
        return { ok: false, fout: `Scripteigenschap ${naam} ontbreekt.` };
      }
    }
    const koppen = leesKoppen(e.KOLOMMEN);
    if (!koppen.ok) return { ok: false, fout: koppen.fout };
    return {
      ok: true,
      config: {
        sleutel: e.SLEUTEL,
        spreadsheetId: e.SPREADSHEET_ID.trim(),
        noodstopCel: e.NOODSTOP_CEL.trim(),
        bladen: {
          goedkeuren: e.BLAD_GOEDKEUREN.trim(),
          sollicitaties: e.BLAD_SOLLICITATIES.trim(),
          logboek: e.BLAD_LOGBOEK.trim(),
        },
        koppen: koppen.koppen,
        tijdzone: (e.TIJDZONE || 'Europe/Brussels').trim() || 'Europe/Brussels',
        aiNaam: (e.AI_NAAM || 'JobHunter').trim() || 'JobHunter',
        statusAntwoord: typeof e.STATUS_ANTWOORD === 'string' ? e.STATUS_ANTWOORD.trim() : '',
      },
    };
  }

  // ---------- koppen en noodstop ----------

  function controleerKoppen(rijen, koppen) {
    if (!Array.isArray(rijen) || rijen.length === 0) {
      return { ok: false, index: {}, afwijkingen: ['Het blad is leeg.'] };
    }
    const kopRij = Array.isArray(rijen[0]) ? rijen[0] : [];
    const index = {};
    const afwijkingen = [];
    for (const veld of Object.keys(koppen || {})) {
      const kop = koppen[veld];
      const doel = normKop(kop);
      const treffers = [];
      for (let i = 0; i < kopRij.length; i++) if (normKop(kopRij[i]) === doel) treffers.push(i);
      if (treffers.length === 1) index[veld] = treffers[0];
      else if (treffers.length === 0) afwijkingen.push(`Kolomkop "${kop}" ontbreekt.`);
      else afwijkingen.push(`Kolomkop "${kop}" staat ${treffers.length} keer in de koprij.`);
    }
    return { ok: afwijkingen.length === 0, index, afwijkingen };
  }

  function noodstopIsUit(waarde) {
    const s = waarde == null ? '' : String(waarde);
    return s.trim() === 'uit';
  }

  function leesNoodstop(omgeving, config) {
    try {
      const waarde = omgeving.leesCel(config.noodstopCel);
      if (noodstopIsUit(waarde)) return { uit: true, melding: '' };
      return {
        uit: false,
        melding: 'De noodstop staat niet op "uit"; wijzigingen zijn geblokkeerd (alleen lezen).',
      };
    } catch (_) {
      return {
        uit: false,
        melding: 'De noodstopcel kon niet gelezen worden; wijzigingen zijn geblokkeerd (alleen lezen).',
      };
    }
  }

  // ---------- status en versie ----------

  function parseBezigTijd(waarde) {
    const m = String(waarde || '').trim().match(/^BEZIG\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})(?:\s+(.+))?$/i);
    if (!m) return null;
    const delen = m[2].split(':');
    const iso = `${m[1]}T${delen[0].padStart(2, '0')}:${delen[1]}:00`;
    const ms = new Date(iso).getTime();
    return { ms: Number.isFinite(ms) ? ms : NaN, eigenaar: (m[3] || '').trim() };
  }

  function bepaalStatus(invoer) {
    const v = invoer || {};
    const nu = v.nuMs != null ? v.nuMs : Date.now();
    const rawStatus = String(v.solStatusTekst || '').trim();
    const lowStatus = normTekst(rawStatus);
    const verstuurdOp = String(v.verstuurdOp || '').trim();

    // 1. Eindstatus in Sollicitaties wint altijd.
    if (lowStatus && EINDSTATUSSEN[lowStatus]) {
      return { status: EINDSTATUSSEN[lowStatus], groep: 'gesloten', onbekendeTekst: '' };
    }
    // 2. Tekst in de kolom verstuurd_op van Goedkeuren.
    if (verstuurdOp) {
      if (ZELF_IN.test(verstuurdOp)) return { status: 'zelf_invullen', groep: 'zelf_doen', onbekendeTekst: '' };
      if (/^NIET VERSTUURD\b/i.test(verstuurdOp)) return { status: 'niet_verstuurd', groep: 'aandacht', onbekendeTekst: '' };
      if (/^(Vervallen|LINK WERKT NIET MEER)\b/i.test(verstuurdOp)) return { status: 'vervallen', groep: 'gesloten', onbekendeTekst: '' };
      if (/^CONCEPT KLAAR\b/i.test(verstuurdOp)) return { status: 'concept_klaar', groep: 'goedgekeurd', onbekendeTekst: '' };
      if (/^BEZIG\b/i.test(verstuurdOp)) {
        const b = parseBezigTijd(verstuurdOp);
        if (!b || !Number.isFinite(b.ms)) return { status: 'aandacht', groep: 'aandacht', onbekendeTekst: verstuurdOp };
        const actief = (nu - b.ms) < BEZIG_GELDIG_MS;
        return {
          status: actief ? 'bezig' : 'bezig_verlopen',
          groep: actief ? 'bezig' : 'aandacht',
          actiefBezig: actief,
          eigenaar: b.eigenaar,
          onbekendeTekst: '',
        };
      }
      if (/^\d{4}-\d{2}-\d{2}\b/.test(verstuurdOp)) return { status: 'verstuurd', groep: 'verstuurd', onbekendeTekst: '' };
      return { status: 'aandacht', groep: 'aandacht', onbekendeTekst: verstuurdOp };
    }
    // 3. Eigen vinkjes (goedkeuring / afwijzing) uit Goedkeuren.
    const ok = v.goedkeuring === true;
    const nee = v.afwijzing === true;
    if (ok && nee) return { status: 'aandacht', groep: 'aandacht', onbekendeTekst: 'goedkeuring en afwijzing staan beide aan' };
    if (nee) return { status: 'afgewezen', groep: 'gesloten', onbekendeTekst: '' };
    if (ok) return { status: 'goedgekeurd', groep: 'goedgekeurd', onbekendeTekst: '' };
    // 4. Gewone status in Sollicitaties.
    if (lowStatus) {
      if (ZELF_IN.test(rawStatus)) return { status: 'zelf_invullen', groep: 'zelf_doen', onbekendeTekst: '' };
      if (v.statusAntwoord && lowStatus === normTekst(v.statusAntwoord)) {
        return { status: 'antwoord_ontvangen', groep: 'verstuurd', onbekendeTekst: '' };
      }
      if (GEWONE_STATUSSEN[lowStatus]) {
        const st = GEWONE_STATUSSEN[lowStatus];
        const groep = (st === 'verstuurd' || st === 'gesprek_gepland' || st === 'gesprek_gehad' || st === 'lopend_contact')
          ? 'verstuurd' : st === 'bezig' ? 'bezig' : 'open';
        return { status: st, groep, onbekendeTekst: '' };
      }
      // Onbekende tekst: nooit gokken.
      return { status: 'aandacht', groep: 'aandacht', onbekendeTekst: rawStatus };
    }
    // 5. Nog niets bekend: wacht op beoordeling.
    return { status: 'concept_wacht', groep: 'open', onbekendeTekst: '' };
  }

  function fingerprint(goedRij, solRijen) {
    const basis = { g: Array.isArray(goedRij) ? goedRij.map((x) => (x instanceof Date ? tekst(x) : x)) : [], s: [] };
    if (Array.isArray(solRijen)) {
      for (const r of solRijen) basis.s.push(Array.isArray(r) ? r.map((x) => (x instanceof Date ? tekst(x) : x)) : []);
    }
    return 'v1-' + hashTekst(JSON.stringify(basis));
  }

  // ---------- rijen zoeken en items bouwen ----------

  function zoekGoedkeurenRijen(rijen, index, zoek) {
    const uit = [];
    if (!Array.isArray(rijen) || rijensLeeg(index)) return uit;
    const doelId = String(zoek.id == null ? '' : zoek.id).trim();
    const doelBedrijf = normBedrijf(zoek.bedrijf);
    const doelSoort = normTekst(zoek.soort || 'Sollicitatie');
    if (!doelId) return uit;
    for (let i = 1; i < rijen.length; i++) {
      const r = rijen[i];
      if (!Array.isArray(r)) continue;
      if (celTekst(r, index.id) !== doelId) continue;
      if (doelBedrijf && normBedrijf(celTekst(r, index.bedrijf)) !== doelBedrijf) continue;
      if (normTekst(celTekst(r, index.soort) || 'Sollicitatie') !== doelSoort) continue;
      uit.push({ rijNr: i + 1, rij: r });
    }
    return uit;
  }

  function rijensLeeg(index) { return !index || index.id == null; }

  function zoekSollicitatieRijen(rijen, index, zoek) {
    const uit = [];
    if (!Array.isArray(rijen) || !index || index.id == null || index.bedrijf == null) return uit;
    const doelId = String(zoek.id == null ? '' : zoek.id).trim();
    const doelBedrijf = normBedrijf(zoek.bedrijf);
    if (!doelId) return uit;
    for (let i = 1; i < rijen.length; i++) {
      const r = rijen[i];
      if (!Array.isArray(r)) continue;
      if (celTekst(r, index.id) !== doelId) continue;
      if (doelBedrijf && normBedrijf(celTekst(r, index.bedrijf)) !== doelBedrijf) continue;
      uit.push({ rijNr: i + 1, rij: r });
    }
    return uit;
  }

  function maakGeschiedenis(logRijen, logIndex, id) {
    if (!id || !Array.isArray(logRijen) || !logIndex || logIndex.sollicitatie_id == null) return [];
    const uit = [];
    for (let i = 1; i < logRijen.length; i++) {
      const r = logRijen[i];
      if (!Array.isArray(r)) continue;
      if (celTekst(r, logIndex.sollicitatie_id) !== id) continue;
      uit.push({
        tijdstip: schoon(cel(r, logIndex.tijdstip)),
        wie: schoon(cel(r, logIndex.wie)),
        actie: schoon(cel(r, logIndex.actie)),
        details: schoon(cel(r, logIndex.details)),
        resultaat: schoon(cel(r, logIndex.resultaat)),
      });
    }
    return uit;
  }

  function maakItem(context) {
    const { goedRij, goedIndex, solMatches, solIndex, logRijen, logIndex, config, nuMs } = context;
    const g = (veld) => (goedIndex[veld] != null ? cel(goedRij, goedIndex[veld]) : '');
    const id = schoon(g('id'));
    const bedrijf = schoon(g('bedrijf'));
    const sol = solMatches && solMatches.length === 1 ? solMatches[0].rij : null;
    const s = (veld) => (sol && solIndex[veld] != null ? cel(sol, solIndex[veld]) : '');
    const soort = schoon(g('soort')) || 'Sollicitatie';
    const goedkeuring = parseBool(g('goedkeuring'));
    const afwijzing = parseBool(g('afwijzing'));
    const verstuurdOp = tekst(g('verstuurd_op')).trim();
    const solStatusTekst = sol ? tekst(s('status')).trim() : '';
    const status = bepaalStatus({
      solStatusTekst,
      verstuurdOp,
      goedkeuring,
      afwijzing,
      statusAntwoord: config.statusAntwoord,
      nuMs,
    }).status;
    const notitieGoed = schoon(g('waarom'));
    const notitieSol = sol ? schoon(s('notities')) : null;
    const apartReistijd = parseGetal(g('reistijd_min'));
    const apartLoonVan = parseGetal(g('loon_van'));
    const apartLoonTot = parseGetal(g('loon_tot'));
    const voorwaardenTekst = goedIndex.voorwaarden_tekst != null ? tekst(g('voorwaarden_tekst')) : '';
    const tekstReistijd = apartReistijd == null && voorwaardenTekst ? parseReistijdUitTekst(voorwaardenTekst) : null;
    const tekstLoon = apartLoonVan == null && apartLoonTot == null && voorwaardenTekst
      ? parseLoonUitTekst(voorwaardenTekst)
      : { loon_van: null, loon_tot: null };
    return {
      id,
      soort,
      versie: fingerprint(goedRij, solMatches ? solMatches.map((m) => m.rij) : []),
      titel: schoon(g('functie')),
      bedrijf,
      gemeente: schoon(g('gemeente')),
      reistijd_min: apartReistijd != null ? apartReistijd : tekstReistijd,
      loon_van: apartLoonVan != null ? apartLoonVan : tekstLoon.loon_van,
      loon_tot: apartLoonTot != null ? apartLoonTot : tekstLoon.loon_tot,
      kanaal: schoon(g('kanaal')),
      score: parseGetal(g('score')),
      deadline: schoon(g('deadline')),
      status,
      brief: schoon(g('brief')),
      link: schoon(g('link')),
      notitie: notitieGoed != null ? notitieGoed : notitieSol,
      geschiedenis: maakGeschiedenis(logRijen, logIndex, id),
    };
  }

  function bouwItems(goedRijen, goedIndex, solRijen, solIndex, logRijen, logIndex, config, nuMs) {
    const uit = [];
    if (!Array.isArray(goedRijen) || !goedIndex || goedIndex.id == null) return uit;
    for (let i = 1; i < goedRijen.length; i++) {
      const rij = goedRijen[i];
      if (!Array.isArray(rij)) continue;
      const id = celTekst(rij, goedIndex.id);
      const bedrijf = goedIndex.bedrijf != null ? celTekst(rij, goedIndex.bedrijf) : '';
      if (!id && !bedrijf) continue;
      const solMatches = zoekSollicitatieRijen(solRijen, solIndex, { id, bedrijf });
      uit.push(maakItem({ goedRij: rij, goedIndex, solMatches, solIndex: solIndex || {}, logRijen, logIndex: logIndex || {}, config, nuMs }));
    }
    return uit;
  }

  // ---------- sleutel, snelheidslimiet en idempotentie ----------

  function controleerSleutel(gegeven, config, omgeving, nuMs) {
    const blok = Number(omgeving.cacheGet('jh_blok') || 0);
    if (blok && nuMs < blok) return false;
    if (blok && nuMs >= blok) omgeving.cacheVerwijder('jh_blok');
    if (sleutelGelijk(gegeven, config.sleutel)) {
      if (Number(omgeving.cacheGet('jh_fout') || 0) !== 0) omgeving.cacheVerwijder('jh_fout');
      return true;
    }
    const pogingen = Number(omgeving.cacheGet('jh_fout') || 0) + 1;
    if (pogingen >= MAX_FOUTE_POGINGEN) {
      omgeving.cacheSet('jh_blok', String(nuMs + BLOK_MS), Math.ceil(BLOK_MS / 1000));
      omgeving.cacheVerwijder('jh_fout');
    } else {
      omgeving.cacheSet('jh_fout', String(pogingen), Math.ceil(BLOK_MS / 1000));
    }
    return false;
  }

  function idempotentieSleutel(verzoekId) {
    return 'vz_' + hashTekst('vz:' + String(verzoekId));
  }

  function payloadHash(body) {
    return hashTekst(JSON.stringify({
      actie: 'beslis',
      id: String(body.id == null ? '' : body.id).trim(),
      soort: String(body.soort == null ? '' : body.soort).trim(),
      bedrijf: String(body.bedrijf == null ? '' : body.bedrijf).trim(),
      versie: String(body.versie == null ? '' : body.versie).trim(),
      keuze: String(body.keuze == null ? '' : body.keuze).trim(),
    }));
  }

  function bewaarVerzoek(omgeving, verzoekId, hash, nuMs) {
    omgeving.setEigenschap(idempotentieSleutel(verzoekId), JSON.stringify({ p: hash, t: nuMs }));
    let alle;
    try { alle = omgeving.lijstEigenschappen('vz_') || {}; } catch (_) { return; }
    const sleutels = Object.keys(alle);
    if (sleutels.length <= MAX_VERZOEKEN) return;
    const metTijd = sleutels.map((k) => {
      let t = 0;
      try { t = Number(JSON.parse(alle[k]).t) || 0; } catch (_) { t = 0; }
      return { k, t };
    }).sort((a, b) => a.t - b.t);
    metTijd.slice(0, sleutels.length - MAX_VERZOEKEN).forEach((x) => {
      try { omgeving.verwijderEigenschap(x.k); } catch (_) { /* opruimen is best effort */ }
    });
  }

  // ---------- logboek ----------

  function logRijWaarden(logIndex, velden) {
    let max = -1;
    for (const k of Object.keys(logIndex)) if (logIndex[k] > max) max = logIndex[k];
    const waarden = new Array(max + 1).fill('');
    const zet = (naam, waarde) => {
      if (logIndex[naam] == null) return;
      let v = waarde == null ? '' : waarde;
      if (typeof v === 'string') {
        v = veiligeCelWaarde(v);
        if (v.length > MAX_DETAILS) v = v.slice(0, MAX_DETAILS);
      }
      waarden[logIndex[naam]] = v;
    };
    zet('tijdstip', velden.tijdstip);
    zet('wie', velden.wie);
    zet('actie', velden.actie);
    zet('sollicitatie_id', velden.id);
    zet('details', velden.details);
    zet('resultaat', velden.resultaat);
    zet('bewijs', velden.bewijs);
    return waarden;
  }

  function schrijfLog(omgeving, config, logIndex, velden) {
    if (!logIndex || logIndex.tijdstip == null) return;
    try {
      omgeving.voegRijToe(config.bladen.logboek, logRijWaarden(logIndex, velden));
    } catch (_) { /* logboekfout mag het antwoord niet overschrijven */ }
  }

  function logFout(omgeving, config, logIndex, nuMs, actie, id, code, uitleg, bewijs) {
    schrijfLog(omgeving, config, logIndex, {
      tijdstip: omgeving.formatteerTijd(nuMs, 'yyyy-MM-dd HH:mm:ss'),
      wie: config.aiNaam,
      actie: `${actie} (geweigerd)`,
      id: id || '',
      details: `${code}: ${uitleg || ''}`,
      resultaat: `geweigerd: ${code}`,
      bewijs: bewijs || '',
    });
  }

  function logOk(omgeving, config, logIndex, nuMs, actie, id, details, bewijs) {
    schrijfLog(omgeving, config, logIndex, {
      tijdstip: omgeving.formatteerTijd(nuMs, 'yyyy-MM-dd HH:mm:ss'),
      wie: config.aiNaam,
      actie,
      id: id || '',
      details,
      resultaat: 'ok',
      bewijs: bewijs || '',
    });
  }

  // ---------- lezen ----------

  function leesBladen(omgeving, config) {
    try {
      return {
        ok: true,
        goedkeuren: omgeving.leesBlad(config.bladen.goedkeuren),
        sollicitaties: omgeving.leesBlad(config.bladen.sollicitaties),
        logboek: omgeving.leesBlad(config.bladen.logboek),
      };
    } catch (_) {
      return { ok: false };
    }
  }

  function fout(uitleg) {
    return { ok: false, code: 'FOUT', uitleg: uitleg || 'De aanvraag kon niet verwerkt worden.' };
  }

  function verwerkLijst(omgeving, config, nuMs) {
    const bladen = leesBladen(omgeving, config);
    if (!bladen.ok) return fout('De bladen konden niet gelezen worden.');
    const noodstop = leesNoodstop(omgeving, config);
    const kg = controleerKoppen(bladen.goedkeuren, config.koppen.goedkeuren);
    const ks = controleerKoppen(bladen.sollicitaties, config.koppen.sollicitaties);
    const kl = controleerKoppen(bladen.logboek, config.koppen.logboek);
    const meldingen = [];
    if (!kg.ok) meldingen.push(`Blad ${config.bladen.goedkeuren}: ${kg.afwijkingen.join(' ')}`);
    if (!ks.ok) meldingen.push(`Blad ${config.bladen.sollicitaties}: ${ks.afwijkingen.join(' ')}`);
    if (!kl.ok) meldingen.push(`Blad ${config.bladen.logboek}: ${kl.afwijkingen.join(' ')}`);
    if (noodstop.melding) meldingen.push(noodstop.melding);
    const alleenLezen = !kg.ok || !ks.ok || !kl.ok || !noodstop.uit;
    const items = kg.index && kg.index.id != null
      ? bouwItems(bladen.goedkeuren, kg.index, bladen.sollicitaties, ks.index, bladen.logboek, kl.index, config, nuMs)
      : [];
    const antwoord = {
      ok: true,
      noodstop: !noodstop.uit,
      gelezen_op: new Date(nuMs).toISOString(),
      items,
    };
    if (alleenLezen) {
      antwoord.alleen_lezen = true;
      antwoord.melding = meldingen.join(' ') || 'Alleen lezen.';
    } else if (meldingen.length) {
      antwoord.melding = meldingen.join(' ');
    }
    return antwoord;
  }

  // ---------- schrijven ----------

  function planActie(args) {
    const { keuze, goedRij, goedIndex, solMatches, solIndex, config, nuMs, omgeving } = args;
    const g = (veld) => (goedIndex[veld] != null ? cel(goedRij, goedIndex[veld]) : '');
    const acties = [];
    const verstuurdOp = tekst(g('verstuurd_op')).trim();

    if (keuze === 'goedkeuren' || keuze === 'afwijzen') {
      const ok = parseBool(g('goedkeuring'));
      const nee = parseBool(g('afwijzing'));
      if (keuze === 'goedkeuren') {
        if (nee) return { fout: 'VERANDERD', uitleg: 'Deze rij is al afgewezen; goedkeuren kan niet.' };
        if (ok) return { acties, noop: true };
        acties.push({ blad: 'goedkeuren', rijNr: args.goedRijNr, kolomNr: goedIndex.goedkeuring + 1, waarde: true, omschrijving: 'goedkeuring aangevinkt' });
      } else {
        if (ok) return { fout: 'VERANDERD', uitleg: 'Deze rij is al goedgekeurd; afwijzen kan niet.' };
        if (nee) return { acties, noop: true };
        acties.push({ blad: 'goedkeuren', rijNr: args.goedRijNr, kolomNr: goedIndex.afwijzing + 1, waarde: true, omschrijving: 'afwijzing aangevinkt' });
      }
      return { acties, noop: false };
    }

    if (keuze === 'verstuurd') {
      const solStatus = solMatches && solMatches.length === 1 ? normTekst(celTekst(solMatches[0].rij, solIndex.status)) : '';
      if (solStatus && EINDSTATUSSEN[solStatus]) {
        return { fout: 'VERANDERD', uitleg: 'De aanvraag heeft in Sollicitaties al een eindstatus.' };
      }
      if (/^\d{4}-\d{2}-\d{2}\b/.test(verstuurdOp)) return { acties, noop: true };
      if (verstuurdOp) {
        if (ZELF_IN.test(verstuurdOp) || /^NIET VERSTUURD\b/i.test(verstuurdOp)
          || /^(Vervallen|LINK WERKT NIET MEER)\b/i.test(verstuurdOp)) {
          return { fout: 'VERANDERD', uitleg: 'De kolom verstuurd_op bevat al een andere status; laat de eigenaar eerst kijken.' };
        }
        if (!/^CONCEPT KLAAR\b/i.test(verstuurdOp) && !/^BEZIG\b/i.test(verstuurdOp)) {
          return { fout: 'VERANDERD', uitleg: 'De kolom verstuurd_op bevat onbekende tekst; laat de eigenaar eerst kijken.' };
        }
      }
      const waarde = omgeving.formatteerTijd(nuMs, 'yyyy-MM-dd HH:mm');
      acties.push({ blad: 'goedkeuren', rijNr: args.goedRijNr, kolomNr: goedIndex.verstuurd_op + 1, waarde, omschrijving: 'verstuurd_op gevuld' });
      return { acties, noop: false };
    }

    if (keuze === 'antwoord') {
      if (!config.statusAntwoord) return { fout: 'FOUT', uitleg: 'Scripteigenschap STATUS_ANTWOORD is niet ingesteld.' };
      const aantal = solMatches ? solMatches.length : 0;
      if (aantal === 0) return { fout: 'NIET_GEVONDEN', uitleg: 'Geen rij in Sollicitaties gevonden voor dit ID en bedrijf.' };
      if (aantal > 1) return { fout: 'DUBBEL', uitleg: `Meerdere rijen (${aantal}) in Sollicitaties gevonden voor dit ID en bedrijf.` };
      const sol = solMatches[0];
      const huidig = celTekst(sol.rij, solIndex.status);
      if (normTekst(huidig) === normTekst(config.statusAntwoord)) return { acties, noop: true };
      if (huidig && EINDSTATUSSEN[normTekst(huidig)]) {
        return { fout: 'VERANDERD', uitleg: 'De aanvraag heeft in Sollicitaties al een eindstatus.' };
      }
      acties.push({
        blad: 'sollicitaties',
        rijNr: sol.rijNr,
        kolomNr: solIndex.status + 1,
        waarde: veiligeCelWaarde(config.statusAntwoord),
        omschrijving: 'status in Sollicitaties bijgewerkt',
      });
      return { acties, noop: false };
    }

    return { fout: 'FOUT', uitleg: 'Onbekende keuze.' };
  }

  function voerActiesUit(omgeving, config, acties) {
    for (const actie of acties) {
      const bladNaam = config.bladen[actie.blad];
      const waarde = typeof actie.waarde === 'string' ? veiligeCelWaarde(actie.waarde) : actie.waarde;
      omgeving.schrijfCel(bladNaam, actie.rijNr, actie.kolomNr, waarde);
      const terug = omgeving.leesCelTerug(bladNaam, actie.rijNr, actie.kolomNr);
      const gelijk = typeof waarde === 'boolean' ? parseBool(terug) === waarde : tekst(terug) === String(waarde);
      if (!gelijk) {
        return { ok: false, actie, terug };
      }
    }
    return { ok: true };
  }

  function verwerkBeslis(body, omgeving, config, nuMs) {
    const id = body.id == null ? '' : String(body.id).trim();
    const soort = body.soort == null ? '' : String(body.soort).trim();
    const bedrijf = body.bedrijf == null ? '' : String(body.bedrijf).trim();
    const versie = body.versie == null ? '' : String(body.versie).trim();
    const keuze = body.keuze == null ? '' : String(body.keuze).trim();
    const verzoekId = body.verzoek_id == null ? '' : String(body.verzoek_id).trim();
    if (!verzoekId || verzoekId.length > 200) return fout('verzoek_id ontbreekt of is te lang.');
    if (!id) return fout('id ontbreekt.');
    if (!bedrijf) return fout('bedrijf ontbreekt.');
    if (!soort) return fout('soort ontbreekt.');
    if (!versie) return fout('versie ontbreekt.');
    if (KEUZES.indexOf(keuze) < 0) return fout('keuze is ongeldig.');

    const hash = payloadHash(body);
    const vzSleutel = idempotentieSleutel(verzoekId);
    let eerder = omgeving.getEigenschap(vzSleutel);
    if (eerder) {
      let record = null;
      try { record = JSON.parse(eerder); } catch (_) { record = null; }
      if (!record || record.p !== hash) return fout('Dit verzoek_id is al gebruikt voor een andere aanvraag.');
      // Al verwerkt: niets schrijven, alleen de actuele stand teruggeven.
      const bladen = leesBladen(omgeving, config);
      if (!bladen.ok) return fout('De bladen konden niet gelezen worden.');
      const kg = controleerKoppen(bladen.goedkeuren, config.koppen.goedkeuren);
      const ks = controleerKoppen(bladen.sollicitaties, config.koppen.sollicitaties);
      if (!kg.ok || !ks.ok) return fout('De kolomkoppen wijken af; alleen lezen is toegestaan.');
      const matches = zoekGoedkeurenRijen(bladen.goedkeuren, kg.index, { id, bedrijf, soort });
      if (matches.length !== 1) return fout('De eerder verwerkte rij kon niet eenduidig teruggevonden worden.');
      const solMatches = zoekSollicitatieRijen(bladen.sollicitaties, ks.index, { id, bedrijf });
      const item = maakItem({ goedRij: matches[0].rij, goedIndex: kg.index, solMatches, solIndex: ks.index, logRijen: [], logIndex: {}, config, nuMs });
      return { ok: true, item };
    }

    const bladen = leesBladen(omgeving, config);
    if (!bladen.ok) return fout('De bladen konden niet gelezen worden.');
    const kg = controleerKoppen(bladen.goedkeuren, config.koppen.goedkeuren);
    const ks = controleerKoppen(bladen.sollicitaties, config.koppen.sollicitaties);
    const kl = controleerKoppen(bladen.logboek, config.koppen.logboek);
    const logIndex = kl.ok ? kl.index : {};

    if (!kg.ok || !ks.ok || !kl.ok) {
      const delen = [];
      if (!kg.ok) delen.push(`${config.bladen.goedkeuren}: ${kg.afwijkingen.join(' ')}`);
      if (!ks.ok) delen.push(`${config.bladen.sollicitaties}: ${ks.afwijkingen.join(' ')}`);
      if (!kl.ok) delen.push(`${config.bladen.logboek}: ${kl.afwijkingen.join(' ')}`);
      logFout(omgeving, config, logIndex, nuMs, keuze, id, 'FOUT', 'Kolomkoppen wijken af; alleen lezen.', versie);
      return fout('De kolomkoppen wijken af; wijzigen is geblokkeerd (alleen lezen).');
    }

    // Noodstop altijd opnieuw en als eerste na de koppen lezen.
    const noodstop = leesNoodstop(omgeving, config);
    if (!noodstop.uit) {
      logFout(omgeving, config, logIndex, nuMs, keuze, id, 'NOODSTOP', noodstop.melding, versie);
      return { ok: false, code: 'NOODSTOP', uitleg: noodstop.melding };
    }

    const matches = zoekGoedkeurenRijen(bladen.goedkeuren, kg.index, { id, bedrijf, soort });
    if (matches.length === 0) {
      const uitleg = 'Geen rij gevonden met dit ID, bedrijf en soort.';
      logFout(omgeving, config, logIndex, nuMs, keuze, id, 'NIET_GEVONDEN', uitleg, versie);
      return { ok: false, code: 'NIET_GEVONDEN', uitleg };
    }
    if (matches.length > 1) {
      const uitleg = `Meerdere rijen (${matches.length}) gevonden met dit ID, bedrijf en soort; niets gewijzigd.`;
      logFout(omgeving, config, logIndex, nuMs, keuze, id, 'DUBBEL', uitleg, versie);
      return { ok: false, code: 'DUBBEL', uitleg };
    }

    const match = matches[0];
    const solMatches = zoekSollicitatieRijen(bladen.sollicitaties, ks.index, { id, bedrijf });
    const huidigItem = maakItem({ goedRij: match.rij, goedIndex: kg.index, solMatches, solIndex: ks.index, logRijen: bladen.logboek, logIndex, config, nuMs });

    if (huidigItem.versie !== versie) {
      const uitleg = 'De rij is intussen gewijzigd. Ververs de lijst en probeer opnieuw.';
      logFout(omgeving, config, logIndex, nuMs, keuze, id, 'VERANDERD', uitleg, versie);
      return { ok: false, code: 'VERANDERD', uitleg, item: huidigItem };
    }

    // Respecteer een actieve BEZIG-melding van een andere AI.
    const bezig = parseBezigTijd(celTekst(match.rij, kg.index.verstuurd_op));
    if (bezig && Number.isFinite(bezig.ms) && (nuMs - bezig.ms) < BEZIG_GELDIG_MS
      && normTekst(bezig.eigenaar) !== normTekst(config.aiNaam)) {
      const uitleg = 'Een andere AI is bezig met deze rij; niets gewijzigd.';
      logFout(omgeving, config, logIndex, nuMs, keuze, id, 'VERANDERD', uitleg, versie);
      return { ok: false, code: 'VERANDERD', uitleg, item: huidigItem };
    }

    const plan = planActie({
      keuze,
      goedRij: match.rij,
      goedIndex: kg.index,
      goedRijNr: match.rijNr,
      solMatches,
      solIndex: ks.index,
      config,
      nuMs,
      omgeving,
    });
    if (plan.fout) {
      logFout(omgeving, config, logIndex, nuMs, keuze, id, plan.fout, plan.uitleg, versie);
      const antwoord = { ok: false, code: plan.fout, uitleg: plan.uitleg };
      if (plan.fout === 'VERANDERD') antwoord.item = huidigItem;
      return antwoord;
    }

    if (!plan.noop && plan.acties.length) {
      let resultaat;
      try { resultaat = voerActiesUit(omgeving, config, plan.acties); }
      catch (_) { resultaat = { ok: false, fout: 'onbekende fout bij schrijven' }; }
      if (!resultaat.ok) {
        const uitleg = 'Controle na het schrijven mislukt; de rij is niet betrouwbaar bijgewerkt.';
        logFout(omgeving, config, logIndex, nuMs, keuze, id, 'FOUT', uitleg, versie);
        return { ok: false, code: 'FOUT', uitleg };
      }
    }

    const omschrijving = plan.noop ? 'was al zo; niets gewijzigd' : plan.acties.map((a) => a.omschrijving).join('; ');
    logOk(omgeving, config, logIndex, nuMs, keuze, id, `${omschrijving} (rij ${match.rijNr})`, versie);

    // Opnieuw lezen voor het antwoord.
    const na = leesBladen(omgeving, config);
    if (!na.ok) return fout('De bladen konden na het schrijven niet opnieuw gelezen worden.');
    const ng = controleerKoppen(na.goedkeuren, config.koppen.goedkeuren);
    const ns = controleerKoppen(na.sollicitaties, config.koppen.sollicitaties);
    if (!ng.ok || !ns.ok) return fout('De kolomkoppen zijn na het schrijven niet meer geldig.');
    const naMatches = zoekGoedkeurenRijen(na.goedkeuren, ng.index, { id, bedrijf, soort });
    if (naMatches.length !== 1) return fout('De bijgewerkte rij kon niet eenduidig teruggevonden worden.');
    const naSol = zoekSollicitatieRijen(na.sollicitaties, ns.index, { id, bedrijf });
    const naLog = controleerKoppen(na.logboek, config.koppen.logboek);
    const item = maakItem({
      goedRij: naMatches[0].rij,
      goedIndex: ng.index,
      solMatches: naSol,
      solIndex: ns.index,
      logRijen: na.logboek,
      logIndex: naLog.ok ? naLog.index : {},
      config,
      nuMs,
    });

    bewaarVerzoek(omgeving, verzoekId, hash, nuMs);
    return { ok: true, item };
  }

  // ---------- hoofdingang ----------

  function verwerkVerzoek(inhoud, omgeving) {
    let body = inhoud;
    if (typeof inhoud === 'string') {
      try { body = JSON.parse(inhoud); } catch (_) { return fout('Ongeldige aanvraag.'); }
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fout('Ongeldige aanvraag.');
    const nuMs = omgeving.nuMs ? omgeving.nuMs() : Date.now();

    // Configuratie uit scripteigenschappen; zonder geldige sleutel altijd SLEUTEL.
    let eig;
    try { eig = omgeving.eigenschappen() || {}; } catch (_) { return { ok: false, code: 'SLEUTEL' }; }
    const cfgResultaat = leesConfig(eig);
    const sleutelWaarde = typeof eig.SLEUTEL === 'string' ? eig.SLEUTEL : '';
    if (!sleutelWaarde || !controleerSleutel(body.sleutel, { sleutel: sleutelWaarde }, omgeving, nuMs)) {
      // Verkeerde sleutel: alleen SLEUTEL, nooit details of gegevens.
      return { ok: false, code: 'SLEUTEL' };
    }
    if (!cfgResultaat.ok) return fout(`Configuratie onvolledig: ${cfgResultaat.fout}`);
    const config = cfgResultaat.config;

    if (body.actie === 'lijst') return verwerkLijst(omgeving, config, nuMs);
    if (body.actie === 'beslis') return verwerkBeslis(body, omgeving, config, nuMs);
    return fout('Onbekende actie.');
  }

  return {
    KEUZES,
    KOLOMMEN_EISEN,
    VERPLICHTE_EIGENSCHAPPEN,
    MAX_FOUTE_POGINGEN,
    BLOK_MS,
    MAX_VERZOEKEN,
    EINDSTATUSSEN,
    GEWONE_STATUSSEN,
    tekst,
    schoon,
    normKop,
    normTekst,
    normBedrijf,
    parseBool,
    parseGetal,
    parseReistijdUitTekst,
    parseLoonUitTekst,
    veiligeCelWaarde,
    hashTekst,
    sleutelGelijk,
    kolomLetter,
    leesKoppen,
    leesConfig,
    controleerKoppen,
    noodstopIsUit,
    leesNoodstop,
    parseBezigTijd,
    bepaalStatus,
    fingerprint,
    zoekGoedkeurenRijen,
    zoekSollicitatieRijen,
    maakItem,
    bouwItems,
    controleerSleutel,
    idempotentieSleutel,
    payloadHash,
    planActie,
    voerActiesUit,
    verwerkBeslis,
    verwerkLijst,
    verwerkVerzoek,
  };
});
