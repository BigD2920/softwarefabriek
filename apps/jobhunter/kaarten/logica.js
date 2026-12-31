// Pure scherm- en beslislogica voor het JobHunter gsm-kaartenscherm (#550).
// Geen DOM, werkt direct in de browser (ESM) én in Node-tests.

export const BESLISTE_STATUSSEN = new Set([
  'goedgekeurd',
  'afgewezen',
  'verstuurd',
  'antwoord_ontvangen',
]);

export const KEUZE_LABELS = Object.freeze({
  goedkeuren: 'Goedgekeurd',
  afwijzen: 'Afgekeurd',
  later: 'Later',
});

export function isGeldigeScore(score) {
  return score !== null && score !== undefined && score !== '' && Number.isFinite(Number(score));
}

export function isGeldigeReistijd(min) {
  return min !== null && min !== undefined && min !== '' && Number.isFinite(Number(min)) && Number(min) >= 0;
}

export function deadlineTijd(deadline) {
  if (typeof deadline !== 'string' || !deadline.trim()) return Infinity;
  const t = Date.parse(deadline.trim());
  return Number.isFinite(t) ? t : Infinity;
}

/**
 * Beste eerst:
 * 1. Hoogste score bovenaan; zonder score altijd onderaan.
 * 2. Bij gelijke score: vroegste geldige deadline eerst.
 * 3. Daarna kortste geldige reistijd eerst.
 * 4. Stabiele terugval op id.
 */
export function sorteerBesteEerst(items) {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    const aHeeftScore = isGeldigeScore(a?.score);
    const bHeeftScore = isGeldigeScore(b?.score);
    if (aHeeftScore !== bHeeftScore) return aHeeftScore ? -1 : 1;
    if (aHeeftScore && bHeeftScore) {
      const diffScore = Number(b.score) - Number(a.score);
      if (diffScore !== 0) return diffScore;
    }

    const aDead = deadlineTijd(a?.deadline);
    const bDead = deadlineTijd(b?.deadline);
    if (aDead !== bDead) return aDead - bDead;

    const aReis = isGeldigeReistijd(a?.reistijd_min) ? Number(a.reistijd_min) : Infinity;
    const bReis = isGeldigeReistijd(b?.reistijd_min) ? Number(b.reistijd_min) : Infinity;
    if (aReis !== bReis) return aReis - bReis;

    return String(a?.id ?? '').localeCompare(String(b?.id ?? ''));
  });
}

export function filterItems(items, opties = {}) {
  const {
    reistijdMax = null,
    loonMin = null,
    kanaal = null,
    verborgenIds = null,
    laterIds = null,
    toonLater = false,
  } = opties;

  const kanaalNorm = typeof kanaal === 'string' && kanaal.trim() ? kanaal.trim().toLowerCase() : null;
  const gefilterd = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || item.id == null) return false;
    const idStr = String(item.id);
    if (BESLISTE_STATUSSEN.has(item.status)) return false;
    if (verborgenIds && verborgenIds.has(idStr)) return false;
    if (!toonLater && laterIds && laterIds.has(idStr)) return false;

    if (reistijdMax !== null && reistijdMax !== undefined && reistijdMax !== '') {
      const maxMin = Number(reistijdMax);
      if (Number.isFinite(maxMin)) {
        if (!isGeldigeReistijd(item.reistijd_min) || Number(item.reistijd_min) > maxMin) return false;
      }
    }

    if (loonMin !== null && loonMin !== undefined && loonMin !== '') {
      const minEuro = Number(loonMin);
      if (Number.isFinite(minEuro)) {
        const van = item.loon_van != null && Number.isFinite(Number(item.loon_van)) ? Number(item.loon_van) : null;
        const tot = item.loon_tot != null && Number.isFinite(Number(item.loon_tot)) ? Number(item.loon_tot) : null;
        const vergelijk = van ?? tot;
        if (vergelijk === null || vergelijk < minEuro) return false;
      }
    }

    if (kanaalNorm) {
      const itemKanaal = typeof item.kanaal === 'string' ? item.kanaal.trim().toLowerCase() : '';
      if (itemKanaal !== kanaalNorm) return false;
    }

    return true;
  });

  return sorteerBesteEerst(gefilterd);
}

export function formatScore(item) {
  if (!isGeldigeScore(item?.score)) {
    return { bekend: false, tekst: 'score onbekend', klasse: 'onbekend' };
  }
  const n = Number(item.score);
  const schaal100 = n > 10 ? n : n * 10;
  const klasse = schaal100 >= 75 ? 'ok' : schaal100 >= 60 ? 'm' : 'l';
  return { bekend: true, tekst: String(n), klasse };
}

export function formatReistijd(item) {
  if (!isGeldigeReistijd(item?.reistijd_min)) return 'reistijd onbekend';
  return `${Number(item.reistijd_min)} min`;
}

export function formatGemeente(item) {
  const g = typeof item?.gemeente === 'string' ? item.gemeente.trim() : '';
  return g || 'gemeente onbekend';
}

export function formatLoon(item) {
  const van = item?.loon_van != null && item.loon_van !== '' && Number.isFinite(Number(item.loon_van)) ? Number(item.loon_van) : null;
  const tot = item?.loon_tot != null && item.loon_tot !== '' && Number.isFinite(Number(item.loon_tot)) ? Number(item.loon_tot) : null;
  if (van !== null && tot !== null) return `€${van}–€${tot}`;
  if (van !== null) return `vanaf €${van}`;
  if (tot !== null) return `tot €${tot}`;
  return 'loon onbekend';
}

export function formatDeadline(item) {
  const d = typeof item?.deadline === 'string' ? item.deadline.trim() : '';
  return d || 'geen deadline';
}

export function formatKanaal(item) {
  const k = typeof item?.kanaal === 'string' ? item.kanaal.trim() : '';
  return k || 'kanaal onbekend';
}

export function formatTekst(waarde, terugval) {
  const t = typeof waarde === 'string' ? waarde.trim() : '';
  return t || terugval;
}

export function formatBrief(item) {
  if (typeof item?.brief !== 'string' || item.brief.trim().length === 0) {
    return { heeftBrief: false, tekst: 'nog geen mail' };
  }
  return { heeftBrief: true, tekst: item.brief };
}

export function veiligeLink(link) {
  if (typeof link !== 'string' || !link.trim()) return null;
  try {
    const u = new URL(link.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  } catch {
    return null;
  }
  return null;
}

export function isMailKanaal(item) {
  return typeof item?.kanaal === 'string' && item.kanaal.trim().toLowerCase() === 'mail';
}

export function magGoedkeuren(item, { noodstop = false, alleenLezen = false } = {}) {
  if (noodstop) return { mag: false, reden: 'Noodstop staat aan: alleen lezen, niets wordt opgeslagen.' };
  if (alleenLezen) return { mag: false, reden: 'Alleen-lezen staat aan: niets wordt opgeslagen.' };
  if (!item) return { mag: false, reden: 'Kies eerst een vacature.' };
  if (isMailKanaal(item) && !formatBrief(item).heeftBrief) {
    return { mag: false, reden: 'Nog geen mail: goedkeuren is uitgeschakeld bij kanaal Mail.' };
  }
  return { mag: true, reden: '' };
}

export function magAfwijzen(item, { noodstop = false, alleenLezen = false } = {}) {
  if (noodstop) return { mag: false, reden: 'Noodstop staat aan: alleen lezen, niets wordt opgeslagen.' };
  if (alleenLezen) return { mag: false, reden: 'Alleen-lezen staat aan: niets wordt opgeslagen.' };
  if (!item) return { mag: false, reden: 'Kies eerst een vacature.' };
  return { mag: true, reden: '' };
}

export function formatSyncToestand(syncStand, { noodstop = false, alleenLezen = false } = {}) {
  if (noodstop) {
    return {
      klasse: 'fout',
      label: 'Noodstop',
      uitleg: 'Noodstop staat aan: niets wordt opgeslagen, alleen lezen is mogelijk.',
    };
  }
  const s = syncStand || {};
  const toestand = s.toestand || 'gelijk';
  if (toestand === 'bezig') {
    return { klasse: 'bezig', label: 'Bezig', uitleg: 'Synchroniseren met de lijst...' };
  }
  if (toestand === 'wachtrij') {
    const n = Number(s.aantal) || 0;
    return {
      klasse: 'wachtrij',
      label: n > 0 ? `Wachtrij (${n})` : 'Wachtrij',
      uitleg: s.uitleg || 'Geen verbinding; beslissingen staan veilig in de wachtrij.',
    };
  }
  if (toestand === 'fout') {
    if (s.code === 'VERANDERD') {
      return {
        klasse: 'fout',
        label: 'Fout · Veranderd',
        uitleg: s.uitleg || 'Niet opgeslagen: deze vacature werd intussen ergens anders aangepast. De nieuwste stand staat op het scherm.',
      };
    }
    if (s.code === 'NOODSTOP') {
      return {
        klasse: 'fout',
        label: 'Fout · Noodstop',
        uitleg: s.uitleg || 'Niet opgeslagen: de noodstop staat aan.',
      };
    }
    if (s.code === 'OFFLINE') {
      return {
        klasse: 'fout',
        label: 'Fout · Offline',
        uitleg: s.uitleg || 'Geen verbinding; de laatst gekende lijst wordt getoond.',
      };
    }
    return {
      klasse: 'fout',
      label: 'Fout',
      uitleg: s.uitleg || 'Synchroniseren mislukte. Niets is verloren gegaan.',
    };
  }
  if (alleenLezen) {
    return { klasse: 'gelijk', label: 'Gelijk (alleen lezen)', uitleg: 'Alleen-lezen actief.' };
  }
  return { klasse: 'gelijk', label: 'Gelijk', uitleg: '' };
}

/**
 * Per-vacature besliswachtrij: slaat pas na 10 seconden op bij de bron,
 * zodat meerdere snelle beslissingen na elkaar elk hun eigen Ongedaan maken hebben.
 */
export function maakBeslisWachtrij(opties) {
  const {
    bron,
    wachttijdMs = 10_000,
    zetTimeout = (fn, ms) => setTimeout(fn, ms),
    wisTimeout = (id) => clearTimeout(id),
    isGeblokkeerd = () => ({ geblokkeerd: false, code: null, reden: '' }),
    huidigeVersie = null,
    opWijziging = () => {},
    opOpgeslagen = () => {},
    opFout = () => {},
  } = opties;

  const wachtend = new Map();
  const onderweg = new Set();
  const inBronWachtrij = new Set();
  const laterIds = new Set();

  function plan(item, keuze) {
    if (!item || item.id == null) return { ok: false, reden: 'Geen vacature geselecteerd.' };
    const idStr = String(item.id);
    if (onderweg.has(idStr) || inBronWachtrij.has(idStr)) {
      return { ok: false, geblokkeerd: true, reden: 'Deze beslissing wordt al verwerkt.' };
    }

    if (keuze !== 'later') {
      const blok = isGeblokkeerd();
      if (blok?.geblokkeerd) {
        const reden = blok.reden || 'Opslaan is nu geblokkeerd.';
        opFout({ code: blok.code || 'NOODSTOP', id: idStr, item, uitleg: reden });
        return { ok: false, geblokkeerd: true, reden };
      }
      if (keuze === 'goedkeuren') {
        const check = magGoedkeuren(item);
        if (!check.mag) {
          opFout({ code: 'GEEN_MAIL', id: idStr, item, uitleg: check.reden });
          return { ok: false, geblokkeerd: true, reden: check.reden };
        }
      }
    }

    if (wachtend.has(idStr)) {
      wisTimeout(wachtend.get(idStr).timerId);
      wachtend.delete(idStr);
    }

    if (keuze === 'later') {
      laterIds.add(idStr);
    }

    const entry = {
      id: idStr,
      item,
      versie: item.versie ?? null,
      keuze,
      notitie: '',
      timerId: null,
    };

    async function verstuurEntry() {
      if (wachtend.get(idStr) !== entry) return;
      wachtend.delete(idStr);

      if (keuze === 'later') {
        opWijziging();
        opOpgeslagen({ id: idStr, keuze: 'later', resultaat: { ok: true, later: true, nietsGedaan: true } });
        return;
      }

      const blok = isGeblokkeerd();
      if (blok?.geblokkeerd) {
        opWijziging();
        opFout({
          code: blok.code || 'NOODSTOP',
          id: idStr,
          item,
          uitleg: blok.reden || 'Opslaan is geblokkeerd: beslissing niet opgeslagen.',
        });
        return;
      }

      if (typeof huidigeVersie === 'function' && entry.versie != null) {
        const actueel = huidigeVersie(idStr);
        if (actueel != null && actueel !== entry.versie) {
          opWijziging();
          opFout({
            code: 'VERANDERD',
            id: idStr,
            item: null,
            uitleg: 'Niet opgeslagen: deze vacature werd intussen ergens anders aangepast. Bekijk de nieuwste stand en beslis opnieuw.',
          });
          return;
        }
      }

      onderweg.add(idStr);
      opWijziging();

      try {
        const res = entry.notitie
          ? await bron.beslis(item.id, keuze, { notitie: entry.notitie })
          : await bron.beslis(item.id, keuze);
        onderweg.delete(idStr);
        if (res && res.ok) {
          if (res.in_wachtrij) inBronWachtrij.add(idStr);
          else inBronWachtrij.delete(idStr);
          opWijziging();
          opOpgeslagen({ id: idStr, keuze, resultaat: res });
        } else {
          inBronWachtrij.delete(idStr);
          const code = res?.code || 'FOUT';
          const standaard =
            code === 'VERANDERD'
              ? 'Niet opgeslagen: deze vacature werd intussen ergens anders aangepast. De nieuwste stand staat op het scherm.'
              : code === 'NOODSTOP'
                ? 'Niet opgeslagen: de noodstop staat aan.'
                : 'Beslissing kon niet opgeslagen worden.';
          opWijziging();
          opFout({
            code,
            id: idStr,
            item: code === 'VERANDERD' ? (res?.item || null) : (res?.item || item),
            uitleg: res?.uitleg || standaard,
          });
        }
      } catch (err) {
        onderweg.delete(idStr);
        inBronWachtrij.delete(idStr);
        opWijziging();
        opFout({
          code: 'FOUT',
          id: idStr,
          item,
          uitleg: err instanceof Error ? err.message : 'Beslissing kon niet opgeslagen worden.',
        });
      }
    }

    entry.verstuur = verstuurEntry;
    entry.timerId = zetTimeout(verstuurEntry, wachttijdMs);

    wachtend.set(idStr, entry);
    opWijziging();
    return { ok: true, id: idStr, keuze };
  }

  function bevestigMetReden(id, notitie) {
    const idStr = String(id);
    const entry = wachtend.get(idStr);
    if (!entry || entry.keuze !== 'afwijzen') return { ok: false, id: idStr };
    wisTimeout(entry.timerId);
    entry.notitie = String(notitie ?? '').trim().slice(0, 200);
    entry.verstuur();
    return { ok: true, id: idStr, notitie: entry.notitie };
  }

  function ongedaanMaken(id) {
    const idStr = String(id);
    const entry = wachtend.get(idStr);
    if (!entry) return { ok: false, id: idStr };
    wisTimeout(entry.timerId);
    wachtend.delete(idStr);
    if (entry.keuze === 'later') laterIds.delete(idStr);
    opWijziging();
    return { ok: true, id: idStr, item: entry.item, keuze: entry.keuze };
  }

  function verborgenIds() {
    return new Set([...wachtend.keys(), ...onderweg, ...inBronWachtrij]);
  }

  function synchroniseerBronWachtrij(aantalInWachtrij) {
    if (Number(aantalInWachtrij) === 0 && inBronWachtrij.size > 0) {
      inBronWachtrij.clear();
    }
  }

  function wachtendeLijst() {
    return [...wachtend.values()].map((e) => ({
      id: e.id,
      titel: formatTekst(e.item?.titel, 'Onbekende vacature'),
      bedrijf: formatTekst(e.item?.bedrijf, ''),
      keuze: e.keuze,
      keuzeLabel: KEUZE_LABELS[e.keuze] || e.keuze,
    }));
  }

  function wisLater() {
    laterIds.clear();
    opWijziging();
  }

  function heeftOnopgeslagen() {
    if (onderweg.size > 0) return true;
    for (const entry of wachtend.values()) {
      if (entry.keuze !== 'later') return true;
    }
    return false;
  }

  function stopAlleTimers() {
    for (const entry of wachtend.values()) wisTimeout(entry.timerId);
    wachtend.clear();
  }

  return {
    plan,
    bevestigMetReden,
    ongedaanMaken,
    verborgenIds,
    synchroniseerBronWachtrij,
    laterIds: () => new Set(laterIds),
    wachtendeLijst,
    heeftWachtend: (id) => wachtend.has(String(id)),
    heeftOnopgeslagen,
    wisLater,
    stopAlleTimers,
  };
}

export const AFWIJS_REDENEN = Object.freeze(['Te ver', 'Loon te laag', 'Verkeerde rol', 'Anders']);
