// Kaartenscherm JobHunter (#550): gsm-first, beste eerst, mail bekijken, 10s ongedaan maken per vacature.
import {
  AFWIJS_REDENEN,
  filterItems,
  formatBrief,
  formatDeadline,
  formatGemeente,
  formatKanaal,
  formatLoon,
  formatReistijd,
  formatScore,
  formatSyncToestand,
  formatTekst,
  maakBeslisWachtrij,
  magAfwijzen,
  magGoedkeuren,
  veiligeLink,
} from './logica.js';

const VACATURES_EL = document.getElementById('k-vacatures');
const MAIN_EL = document.getElementById('k-main');
const TELLER_EL = document.getElementById('k-teller');
const SYNC_EL = document.getElementById('k-sync');
const BANNER_EL = document.getElementById('k-banner');
const DETAIL_EL = document.getElementById('k-detail');
const DETAIL_TITEL_EL = document.getElementById('k-detail-titel');
const DETAIL_SUB_EL = document.getElementById('k-detail-sub');
const DETAIL_AFSTAND_EL = document.getElementById('k-detail-afstand');
const DETAIL_BRIEF_EL = document.getElementById('k-detail-brief');
const DETAIL_LINK_WRAP_EL = document.getElementById('k-detail-link-wrap');
const UNDO_LIJST_EL = document.getElementById('k-undo-lijst');
const ACTIE_INFO_EL = document.getElementById('k-actie-info');
const ACTIE_REDEN_EL = document.getElementById('k-actie-reden');
const BTN_GOED = document.getElementById('k-btn-goed');
const BTN_AF = document.getElementById('k-btn-af');
const BTN_LATER = document.getElementById('k-btn-later');

function kiesBron() {
  if (window.JHKaartenBron) return window.JHKaartenBron;
  if (window.JHNepBron && typeof window.JHNepBron.maakNepBron === 'function') {
    return window.JHNepBron.maakNepBron();
  }
  throw new Error('Geen synchronisatiebron beschikbaar.');
}

const bron = kiesBron();
const wachttijdMs = Number(window.JHKaartenWachttijdMs) > 0 ? Number(window.JHKaartenWachttijdMs) : 10_000;

let alleItems = [];
let geselecteerdId = null;
let detailOpen = false;
let noodstop = false;
let alleenLezen = false;
let syncStand = typeof bron.stand === 'function' ? bron.stand() : { toestand: 'gelijk', aantal: 0 };
let eigenMelding = null;
let ladenBezig = false;
let herlaadNodig = false;
let laatstGelezenOp = typeof syncStand?.gelezen_op === 'string' ? syncStand.gelezen_op : null;
let zagExternBezig = false;
let opVeranderingGeregistreerd = false;

const wachtrij = maakBeslisWachtrij({
  bron,
  wachttijdMs,
  isGeblokkeerd: () => {
    if (noodstop) return { geblokkeerd: true, code: 'NOODSTOP', reden: 'Noodstop staat aan: alleen lezen, niets wordt opgeslagen.' };
    if (alleenLezen) return { geblokkeerd: true, code: 'ALLEEN_LEZEN', reden: 'Alleen-lezen staat aan: niets wordt opgeslagen.' };
    return { geblokkeerd: false, code: null, reden: '' };
  },
  huidigeVersie: (id) => {
    const it = alleItems.find((x) => String(x.id) === String(id));
    return it ? (it.versie ?? null) : null;
  },
  opWijziging: () => {
    tekenAlles();
  },
  opOpgeslagen: async ({ keuze, resultaat }) => {
    if (keuze === 'later') return;
    if (resultaat?.item) {
      vervangOfVoegToe(resultaat.item);
    }
    tekenAlles();
  },
  opFout: ({ code, item, uitleg }) => {
    if (code === 'VERANDERD' && item) {
      vervangOfVoegToe(item);
    }
    if (code === 'NOODSTOP') {
      noodstop = true;
    }
    eigenMelding = { klasse: 'fout', tekst: uitleg };
    tekenAlles();
  },
});

function vervangOfVoegToe(item) {
  if (!item || item.id == null) return;
  const i = alleItems.findIndex((x) => String(x.id) === String(item.id));
  if (i >= 0) alleItems[i] = item;
  else alleItems.push(item);
}

function getFilters() {
  const reistijd = document.getElementById('f-reistijd');
  const loon = document.getElementById('f-loon');
  const kanaal = document.getElementById('f-kanaal');
  return {
    reistijdMax: reistijd.value !== '' ? Number(reistijd.value) : null,
    loonMin: loon.value !== '' ? Number(loon.value) : null,
    kanaal: kanaal.value || null,
    verborgenIds: wachtrij.verborgenIds(),
    laterIds: wachtrij.laterIds(),
  };
}

function zichtbareItems() {
  return filterItems(alleItems, getFilters());
}

function geselecteerdItem(lijst) {
  if (!lijst.length) return null;
  const gevonden = lijst.find((x) => String(x.id) === String(geselecteerdId));
  if (gevonden) return gevonden;
  geselecteerdId = String(lijst[0].id);
  return lijst[0];
}

function tekenSync() {
  const info = formatSyncToestand(syncStand, { noodstop, alleenLezen });
  SYNC_EL.textContent = info.label;
  SYNC_EL.className = `k-sync ${info.klasse}`;

  const bannerTekst = eigenMelding?.tekst || info.uitleg;
  if (bannerTekst && (eigenMelding || info.klasse === 'fout' || info.klasse === 'wachtrij')) {
    BANNER_EL.textContent = bannerTekst;
    BANNER_EL.className = `k-banner${info.klasse === 'wachtrij' && !eigenMelding ? ' wachtrij' : ''}`;
  } else {
    BANNER_EL.textContent = '';
    BANNER_EL.className = 'k-banner hidden';
  }
}

function tekenKaarten(lijst, actief) {
  VACATURES_EL.innerHTML = '';
  TELLER_EL.textContent = `${lijst.length} te bekijken`;

  if (!lijst.length) {
    const leeg = document.createElement('div');
    leeg.className = 'k-empty';
    const tekst = document.createElement('p');
    const laterAantal = wachtrij.laterIds().size;
    tekst.textContent = laterAantal > 0
      ? `Alle open vacatures bekeken. Er staan er nog ${laterAantal} op Later.`
      : 'Geen vacatures te bekijken.';
    leeg.appendChild(tekst);
    if (laterAantal > 0) {
      const knop = document.createElement('button');
      knop.type = 'button';
      knop.className = 'p';
      knop.textContent = `Toon ${laterAantal} op Later`;
      knop.onclick = () => {
        wachtrij.wisLater();
        tekenAlles();
      };
      leeg.appendChild(knop);
    }
    VACATURES_EL.appendChild(leeg);
    return;
  }

  for (const item of lijst) {
    const card = document.createElement('article');
    const isActief = actief && String(actief.id) === String(item.id);
    card.className = `k-card${isActief ? ' on' : ''}`;
    card.dataset.id = String(item.id);

    const kop = document.createElement('div');
    kop.className = 'k-card-kop';

    const titelBlok = document.createElement('div');
    titelBlok.className = 'k-card-titelblok';
    const h2 = document.createElement('h2');
    h2.textContent = formatTekst(item.titel, 'Onbekende functie');
    const bedrijf = document.createElement('div');
    bedrijf.className = 'k-bedrijf';
    bedrijf.textContent = formatTekst(item.bedrijf, 'bedrijf onbekend');
    titelBlok.append(h2, bedrijf);

    const scoreInfo = formatScore(item);
    const scoreEl = document.createElement('div');
    scoreEl.className = `k-score ${scoreInfo.klasse}`;
    scoreEl.textContent = scoreInfo.tekst;
    kop.append(titelBlok, scoreEl);

    const afstand = document.createElement('div');
    afstand.className = 'k-afstand';
    const reistijdEl = document.createElement('span');
    reistijdEl.className = 'k-reistijd';
    reistijdEl.textContent = formatReistijd(item);
    const gemeenteEl = document.createElement('span');
    gemeenteEl.className = 'k-gemeente';
    gemeenteEl.textContent = formatGemeente(item);
    afstand.append(reistijdEl, gemeenteEl);

    const meta = document.createElement('div');
    meta.className = 'k-meta';
    for (const deel of [formatLoon(item), formatKanaal(item), `Deadline: ${formatDeadline(item)}`]) {
      const span = document.createElement('span');
      span.textContent = deel;
      meta.appendChild(span);
    }

    const mailKnop = document.createElement('button');
    mailKnop.type = 'button';
    mailKnop.className = 'k-mail-knop';
    mailKnop.textContent = formatBrief(item).heeftBrief ? 'Mail bekijken' : 'Mail bekijken (nog geen mail)';
    mailKnop.onclick = (e) => {
      e.stopPropagation();
      geselecteerdId = String(item.id);
      detailOpen = true;
      eigenMelding = null;
      tekenAlles();
    };

    card.onclick = () => {
      geselecteerdId = String(item.id);
      detailOpen = true;
      eigenMelding = null;
      tekenAlles();
    };

    card.append(kop, afstand, meta, mailKnop);
    VACATURES_EL.appendChild(card);
  }
}

function tekenDetail(actief) {
  if (!detailOpen || !actief) {
    DETAIL_EL.classList.add('hidden');
    MAIN_EL.classList.remove('hidden');
    return;
  }
  MAIN_EL.classList.add('hidden');
  DETAIL_EL.classList.remove('hidden');

  DETAIL_TITEL_EL.textContent = formatTekst(actief.titel, 'Onbekende functie');
  DETAIL_SUB_EL.textContent = `${formatTekst(actief.bedrijf, 'bedrijf onbekend')} · ${formatKanaal(actief)} · Deadline: ${formatDeadline(actief)}`;
  DETAIL_AFSTAND_EL.textContent = `${formatReistijd(actief)} · ${formatGemeente(actief)}`;

  const brief = formatBrief(actief);
  DETAIL_BRIEF_EL.textContent = brief.tekst;
  DETAIL_BRIEF_EL.className = `k-brief${brief.heeftBrief ? '' : ' leeg'}`;

  DETAIL_LINK_WRAP_EL.innerHTML = '';
  const url = veiligeLink(actief.link);
  if (url) {
    const a = document.createElement('a');
    a.className = 'k-link';
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = `Vacature openen: ${url}`;
    DETAIL_LINK_WRAP_EL.appendChild(a);
  } else {
    const span = document.createElement('span');
    span.className = 'k-geen-link';
    span.textContent = 'Geen vacaturelink beschikbaar';
    DETAIL_LINK_WRAP_EL.appendChild(span);
  }
}

function tekenUndo() {
  const lijst = wachtrij.wachtendeLijst();
  UNDO_LIJST_EL.innerHTML = '';
  if (!lijst.length) {
    UNDO_LIJST_EL.classList.add('hidden');
    return;
  }
  UNDO_LIJST_EL.classList.remove('hidden');
  for (const w of lijst) {
    const rij = document.createElement('div');
    rij.className = 'k-undo-rij';
    rij.dataset.undoItem = w.id;

    const tekst = document.createElement('span');
    tekst.className = 'k-undo-tekst';
    tekst.textContent = `${w.keuzeLabel}: ${w.titel} (opslaan over 10s)`;

    const knop = document.createElement('button');
    knop.type = 'button';
    knop.className = 'k-undo-knop';
    knop.dataset.undoId = w.id;
    knop.textContent = 'Ongedaan maken';
    knop.onclick = () => {
      const hersteld = wachtrij.ongedaanMaken(w.id);
      if (hersteld.ok) {
        geselecteerdId = hersteld.id;
        eigenMelding = null;
        tekenAlles();
      }
    };

    rij.append(tekst, knop);
    if (w.keuze === 'afwijzen') {
      const redenen = document.createElement('div');
      redenen.className = 'k-undo-redenen';
      for (const reden of AFWIJS_REDENEN) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'k-reden-chip';
        chip.dataset.reden = reden;
        chip.textContent = reden;
        chip.onclick = () => wachtrij.bevestigMetReden(w.id, reden);
        redenen.appendChild(chip);
      }
      rij.appendChild(redenen);
    }
    UNDO_LIJST_EL.appendChild(rij);
  }
}

function tekenActieBalk(actief) {
  if (!actief) {
    ACTIE_INFO_EL.textContent = 'Geen open vacature geselecteerd';
    BTN_GOED.disabled = true;
    BTN_AF.disabled = true;
    BTN_LATER.disabled = true;
    ACTIE_REDEN_EL.classList.add('hidden');
    return;
  }

  ACTIE_INFO_EL.textContent = `${formatTekst(actief.titel, 'Onbekende functie')} · ${formatReistijd(actief)}`;
  const goedCheck = magGoedkeuren(actief, { noodstop, alleenLezen });
  const afCheck = magAfwijzen(actief, { noodstop, alleenLezen });

  BTN_GOED.disabled = !goedCheck.mag;
  BTN_AF.disabled = !afCheck.mag;
  BTN_LATER.disabled = false;

  const reden = !goedCheck.mag ? goedCheck.reden : !afCheck.mag ? afCheck.reden : '';
  if (reden) {
    ACTIE_REDEN_EL.textContent = reden;
    ACTIE_REDEN_EL.classList.remove('hidden');
  } else {
    ACTIE_REDEN_EL.textContent = '';
    ACTIE_REDEN_EL.classList.add('hidden');
  }
}

function tekenAlles() {
  const lijst = zichtbareItems();
  const actief = geselecteerdItem(lijst);
  if (!actief) detailOpen = false;
  tekenSync();
  tekenKaarten(lijst, actief);
  tekenDetail(actief);
  tekenUndo();
  tekenActieBalk(actief);
}

function kies(keuze) {
  const lijst = zichtbareItems();
  const actief = geselecteerdItem(lijst);
  if (!actief) return;
  eigenMelding = null;
  const r = wachtrij.plan(actief, keuze);
  if (r.ok) {
    detailOpen = false;
    const nieuw = zichtbareItems();
    geselecteerdId = nieuw.length ? String(nieuw[0].id) : null;
  }
  tekenAlles();
}

function pasLijstToe(r) {
  if (!r || typeof r !== 'object') return;
  if (Array.isArray(r.items)) alleItems = r.items;
  if (typeof r.noodstop === 'boolean') noodstop = r.noodstop;
  if (typeof r.alleen_lezen === 'boolean') alleenLezen = r.alleen_lezen;
  if (typeof r.gelezen_op === 'string' && r.gelezen_op) laatstGelezenOp = r.gelezen_op;
}

async function laad(actie = () => bron.lees()) {
  if (ladenBezig) {
    herlaadNodig = true;
    return;
  }
  ladenBezig = true;
  zagExternBezig = false;
  try {
    const r = await actie();
    pasLijstToe(r);
  } catch (err) {
    eigenMelding = {
      klasse: 'fout',
      tekst: err instanceof Error ? err.message : 'Laden van vacatures mislukte.',
    };
  } finally {
    ladenBezig = false;
    tekenAlles();
  }
  if (herlaadNodig) {
    herlaadNodig = false;
    await laad();
  }
}

// Gebeurtenissen
BTN_GOED.onclick = () => kies('goedkeuren');
BTN_AF.onclick = () => kies('afwijzen');
BTN_LATER.onclick = () => kies('later');
document.getElementById('k-detail-sluit').onclick = () => {
  detailOpen = false;
  tekenAlles();
};
document.getElementById('k-ververs-btn').onclick = () => {
  eigenMelding = null;
  void laad();
};
document.getElementById('k-filter-btn').onclick = () => tekenAlles();
document.getElementById('k-reset-btn').onclick = () => {
  document.getElementById('f-reistijd').value = '';
  document.getElementById('f-loon').value = '';
  document.getElementById('f-kanaal').value = '';
  wachtrij.wisLater();
  tekenAlles();
};

document.addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) return;
  if (e.key === 'Escape' && detailOpen) {
    detailOpen = false;
    tekenAlles();
  }
});

if (typeof bron.opVerandering === 'function') {
  bron.opVerandering((nieuwStand) => {
    syncStand = nieuwStand;
    wachtrij.synchroniseerBronWachtrij(nieuwStand?.aantal);
    const heeftDirecteData =
      Array.isArray(nieuwStand?.items) ||
      typeof nieuwStand?.noodstop === 'boolean' ||
      typeof nieuwStand?.alleen_lezen === 'boolean';
    if (heeftDirecteData) {
      pasLijstToe(nieuwStand);
    }
    if (nieuwStand?.code === 'VERANDERD' && nieuwStand.item) {
      vervangOfVoegToe(nieuwStand.item);
    }
    if (nieuwStand?.code === 'NOODSTOP') {
      noodstop = true;
    }

    // Bij mobiel/sync/bron.js (en nep-bron.js) bevat nieuwStand geen items of leesvlaggen.
    // Na een externe verversing (zoals de 60s-autoverversing) halen we de nieuwste lijst en vlaggen op.
    if (opVeranderingGeregistreerd && !ladenBezig && !heeftDirecteData) {
      if (nieuwStand?.toestand === 'bezig') {
        zagExternBezig = true;
      } else {
        const nieuwTijdstip =
          typeof nieuwStand?.gelezen_op === 'string' &&
          nieuwStand.gelezen_op &&
          nieuwStand.gelezen_op !== laatstGelezenOp;
        const magHerladen =
          (zagExternBezig || nieuwTijdstip) &&
          nieuwStand?.toestand === 'gelijk' &&
          nieuwStand?.offline !== true;
        zagExternBezig = false;
        if (magHerladen && typeof bron.lees === 'function') {
          if (nieuwTijdstip) laatstGelezenOp = nieuwStand.gelezen_op;
          void laad();
        }
      }
    }

    tekenAlles();
  });
  opVeranderingGeregistreerd = true;
}

window.addEventListener('beforeunload', (e) => {
  if (wachtrij.heeftOnopgeslagen()) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('pagehide', (e) => {
  if (!e.persisted && typeof bron.stop === 'function') bron.stop();
});

// Start via bron.start() zodat periodiek verversen werkt zoals in mobiel/sync/bron.js.
if (typeof bron.start === 'function') {
  void laad(() => bron.start());
} else {
  void laad();
}
