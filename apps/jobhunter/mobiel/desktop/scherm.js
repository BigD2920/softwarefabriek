/*
 * JobHunter J4 — schermlaag van het desktonscherm (issue #464).
 * Praat alleen met de bron (nu de nep-bron; later dezelfde methoden van sync/bron.js)
 * en met de pure logica uit desktop.js. Verzonnen gegevens, geen sleutel of adres in de repo.
 */
(function () {
  'use strict';

  const D = globalThis.JHDesktopLogica;
  const NB = globalThis.JHNepBron;
  const $ = function (id) { return document.getElementById(id); };
  if (!D || !NB || !$) {
    if (document.body) document.body.textContent = 'De schermcode kon niet geladen worden.';
    return;
  }

  // ---------- nep-bron, eventueel met ?aantal=200 voor een grote proef ----------

  function leesAantal() {
    try {
      const ruw = new URLSearchParams(window.location.search).get('aantal');
      if (!ruw) return 0;
      const n = Math.floor(Number(ruw));
      return Number.isFinite(n) && n > 0 ? Math.min(n, 200) : 0;
    } catch (_) { return 0; }
  }

  function maakDemoItems(aantal) {
    const basis = NB.verzonnenItems();
    const statussen = ['concept_wacht', 'concept_wacht', 'concept_wacht', 'goedgekeurd', 'verstuurd', 'zelf_invullen', 'concept_klaar', 'afgewezen'];
    const kanalen = ['site', 'Mail', 'Formulier', 'uithangbord', 'kennis'];
    const uit = [];
    for (let i = 0; i < aantal; i++) {
      const it = D.kopie(basis[i % basis.length]);
      it.id = 'demo-' + (101 + i);
      it.versie = 'nep-' + (i + 1);
      it.titel = it.titel + ' - verzonnen functie ' + (i + 1) + ' met een lange omschrijving voor de proef';
      it.bedrijf = (i % 3 === 0 ? it.bedrijf : ['Fictie NV', 'Testwerk VZW'][i % 2]) + ' ' + (i % 9 + 1);
      it.gemeente = ['Gent', 'Brugge', 'Leuven', 'Antwerpen', 'Hasselt'][i % 5];
      it.reistijd_min = 10 + (i * 7) % 55;
      it.loon_van = 1800 + (i % 10) * 100;
      it.loon_tot = i % 13 === 0 ? null : 2200 + (i % 10) * 100;
      it.kanaal = kanalen[i % kanalen.length];
      it.score = (i * 3) % 10 + 1;
      it.deadline = i % 11 === 0 ? null : '2027-' + String((i % 9) + 1).padStart(2, '0') + '-' + String((i % 25) + 1).padStart(2, '0');
      it.status = statussen[i % statussen.length];
      it.brief = 'Verzonnen begeleidende brief voor vacature ' + (101 + i) + '. ' + 'Deze tekst is expres lang om te zien of het detailpaneel netjes meeschuift. '.repeat(8) + 'Einde van de verzonnen brief.';
      it.notitie = 'Verzonnen notitie ' + (101 + i) + ': waarom deze score past. ' + 'Uitleg zonder echte gegevens. '.repeat(3);
      it.link = 'https://example.invalid/v/' + (101 + i);
      it.geschiedenis = i % 3 === 0 ? [
        { tijdstip: '2026-12-27T10:00:00Z', wie: 'eigenaar', actie: 'goedkeuren', details: 'Verzonnen geschiedenisregel', resultaat: 'ok' },
        { tijdstip: '2026-12-27T10:01:00Z', wie: 'JobHunter', actie: 'verstuurd', details: 'Verzonnen', resultaat: 'ok' },
      ] : [];
      uit.push(it);
    }
    return uit;
  }

  const aantalDemo = leesAantal();
  const bron = aantalDemo > 0 ? NB.maakNepBron({ items: maakDemoItems(aantalDemo) }) : NB.maakNepBron();

  // ---------- toestand van het scherm ----------

  let items = [];
  let stand = bron.stand();
  let geselecteerdId = null;
  let melding = '';
  let noodstop = false;
  let alleenLezen = false;
  let bronMelding = '';

  function keuzeLabel(keuze) {
    return keuze === 'goedkeuren' ? 'Goedkeuren' : keuze === 'afwijzen' ? 'Nee' : String(keuze || '');
  }

  function formatteerTijd(iso) {
    if (!iso) return '';
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    try {
      return new Date(t).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return new Date(t).toTimeString().slice(0, 5);
    }
  }

  function el(tag, klasse, tekst) {
    const n = document.createElement(tag);
    if (klasse) n.className = klasse;
    if (tekst != null) n.textContent = tekst;
    return n;
  }

  // ---------- ongedaan maken: pas na 10 seconden echt opslaan ----------

  const undo = D.maakUndoWachtrij({
    bijOpslaan: function (r) {
      teken();
      voerBeslissingUit(r);
    },
  });

  function openstaandId() {
    const o = undo.openstaand();
    return o ? String(o.item.id) : null;
  }

  function doeOngedaan() {
    const terug = undo.maakOngedaan();
    if (!terug) return;
    melding = 'Ongedaan gemaakt: ' + D.formatteerTekst(terug.item.titel) + ' is niet opgeslagen.';
    teken();
  }

  async function voerBeslissingUit(r) {
    let antwoord;
    try {
      antwoord = await bron.beslis(r.item.id, r.keuze);
    } catch (_) {
      antwoord = { ok: false, code: 'FOUT', uitleg: '' };
    }
    const naam = keuzeLabel(r.keuze).toLowerCase();
    const titel = D.formatteerTekst(r.item.titel);
    if (antwoord && antwoord.ok && antwoord.in_wachtrij) {
      melding = 'Geen verbinding: ' + naam + ' voor "' + titel + '" staat in de wachtrij (' + antwoord.aantal + ').';
    } else if (antwoord && antwoord.ok) {
      melding = keuzeLabel(r.keuze) + ' opgeslagen: ' + titel + '.';
    } else if (antwoord && antwoord.code === 'VERANDERD') {
      melding = 'De vacature is intussen gewijzigd. De nieuwe stand staat er; kies opnieuw.';
    } else if (antwoord && antwoord.code === 'NOODSTOP') {
      melding = 'De noodstop staat aan: er is niets gewijzigd.';
    } else if (antwoord && antwoord.code === 'SLEUTEL') {
      melding = 'De sleutel is niet ingesteld: er is niets verstuurd.';
    } else {
      melding = 'Er ging iets mis' + (antwoord && antwoord.code ? ' (' + antwoord.code + ')' : '') + ': er is niets opgeslagen.';
    }
    await haalLijstOpnieuw();
    teken();
  }

  async function haalLijstOpnieuw() {
    try {
      const lijst = await bron.lees();
      verwerkLijst(lijst, true);
    } catch (_) { /* de oude lijst blijft staan */ }
  }

  function verwerkLijst(r, behoudMelding) {
    if (!r || typeof r !== 'object') return;
    if (Array.isArray(r.items)) items = r.items;
    if (typeof r.noodstop === 'boolean') noodstop = r.noodstop;
    if (typeof r.alleen_lezen === 'boolean') alleenLezen = r.alleen_lezen;
    bronMelding = typeof r.melding === 'string' ? r.melding : '';
    if (r.ok === false && r.code === 'OFFLINE') {
      const tijd = formatteerTijd(r.gelezen_op);
      melding = 'Geen verbinding: je ziet de laatst gekende lijst' + (tijd ? ' van ' + tijd : '') + '.';
    } else if (!behoudMelding && r.code !== 'OFFLINE' && melding.indexOf('Geen verbinding: je ziet') === 0) {
      melding = '';
    }
    if (geselecteerdId != null && !items.some(function (x) { return String(x.id) === String(geselecteerdId); })) {
      geselecteerdId = null;
    }
  }

  // ---------- filters en sorteren ----------

  function vulSorteerOpties() {
    const sel = $('f-sorteer');
    if (sel.options.length) return;
    D.SORTEER_OPTIES.forEach(function (o) {
      const opt = document.createElement('option');
      opt.value = o.veld + ':' + o.richting;
      opt.textContent = o.label;
      sel.appendChild(opt);
    });
    sel.value = 'score:desc';
  }

  function leesFilters() {
    return {
      reistijdMax: $('f-reistijd').value,
      loonMin: $('f-loon').value,
      kanaal: $('f-kanaal').value || 'alle',
      status: $('f-status').value || 'alle',
      zoek: $('f-zoek').value,
      toonAfgewezen: $('f-afgewezen').checked,
    };
  }

  function leesSortering() {
    const delen = String($('f-sorteer').value || 'score:desc').split(':');
    return { veld: delen[0] || 'score', richting: delen[1] || 'desc' };
  }

  function zichtbareLijst() {
    const s = leesSortering();
    return D.sorteer(D.filterEnZoek(items, leesFilters()), s.veld, s.richting);
  }

  let keuzeSignatuur = '';
  function vulKeuzeLijsten() {
    const kanalen = [];
    const statussen = [];
    for (const it of items) {
      const k = it && it.kanaal != null ? String(it.kanaal).trim() : '';
      if (k && kanalen.indexOf(k) < 0) kanalen.push(k);
      const s = it && it.status != null ? String(it.status).trim() : '';
      if (s && statussen.indexOf(s) < 0) statussen.push(s);
    }
    kanalen.sort(function (a, b) { return a.localeCompare(b, 'nl'); });
    statussen.sort(function (a, b) { return D.statusLabel(a).localeCompare(D.statusLabel(b), 'nl'); });
    const sig = kanalen.join('|') + '#' + statussen.join('|');
    if (sig === keuzeSignatuur) return;
    keuzeSignatuur = sig;

    const kSel = $('f-kanaal');
    const kOud = kSel.value || 'alle';
    kSel.replaceChildren(el('option', null, 'Alle'));
    kSel.firstChild.value = 'alle';
    kanalen.forEach(function (k) {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = k;
      kSel.appendChild(o);
    });
    kSel.value = kanalen.indexOf(kOud) >= 0 ? kOud : 'alle';

    const sSel = $('f-status');
    const sOud = sSel.value || 'alle';
    sSel.replaceChildren(el('option', null, 'Alle'));
    sSel.firstChild.value = 'alle';
    statussen.forEach(function (s) {
      const o = document.createElement('option');
      o.value = s;
      o.textContent = D.statusLabel(s);
      sSel.appendChild(o);
    });
    sSel.value = statussen.indexOf(sOud) >= 0 ? sOud : 'alle';
  }

  // ---------- tekenen: status, tellers, lijst, detail, undo ----------

  function tekenStatus() {
    const n = $('d-status');
    let tekst = 'Gelijk';
    let titel = '';
    if (stand.toestand === 'bezig') {
      tekst = 'Bezig...';
    } else if (stand.toestand === 'wachtrij') {
      tekst = 'Wachtrij (' + (stand.aantal || 0) + ')';
      titel = stand.uitleg || 'Beslissingen wachten op verbinding.';
    } else if (stand.toestand === 'fout') {
      const tijd = formatteerTijd(stand.gelezen_op);
      tekst = stand.offline ? 'Fout - offline' + (tijd ? ' - laatst gekend ' + tijd : '') : 'Fout' + (stand.code ? ' - ' + stand.code : '');
      titel = stand.uitleg || '';
    } else {
      const tijd = formatteerTijd(stand.gelezen_op);
      tekst = 'Gelijk' + (tijd ? ' - bijgewerkt ' + tijd : '');
    }
    n.textContent = tekst;
    n.title = titel;
    n.setAttribute('data-toestand', stand.toestand || 'bezig');
  }

  function tekenTellers() {
    const t = D.tellers(items);
    $('t-tebeslissen').textContent = String(t.teBeslissen);
    $('t-zelf').textContent = String(t.zelfTeDoen);
    $('t-wacht').textContent = String(t.wachtOpAntwoord);
    const w = D.weekOverzicht(items, Date.now());
    $('d-week').textContent = 'Deze week: ' + w.beslist + ' beslist, ' + w.verstuurd + ' verstuurd, ' + w.antwoorden + ' antwoorden';
  }

  function tekenBanners() {
    $('d-noodstop').classList.toggle('hidden', !noodstop);

    const stukken = [];
    if (melding) stukken.push(melding);
    $('d-melding').textContent = stukken.join(' ');
    $('d-melding').classList.toggle('hidden', stukken.length === 0);

    const zacht = [];
    if (alleenLezen) zacht.push('Alleen lezen: de koppen van de spreadsheet wijken af of er is niets ingevuld.');
    if (bronMelding) zacht.push(bronMelding);
    $('d-leesmelding').textContent = zacht.join(' ');
    $('d-leesmelding').classList.toggle('hidden', zacht.length === 0);
  }

  function scoreKlasse(score) {
    const n = score == null || score === '' ? null : Number(score);
    if (n == null || !Number.isFinite(n)) return 'l';
    if (n >= 7) return 'ok';
    if (n >= 5) return 'm';
    return 'l';
  }

  function tekenLijst(zicht) {
    const lijstEl = $('d-lijst');
    const zichtbaar = zicht || zichtbareLijst();
    $('d-telling').textContent = zichtbaar.length + ' van ' + items.length + ' vacatures';
    lijstEl.replaceChildren();
    if (!zichtbaar.length) {
      lijstEl.appendChild(el('div', 'd-leeg', items.length ? 'Geen vacatures die bij de filters passen.' : 'Nog geen vacatures geladen.'));
      return;
    }
    const bezigId = openstaandId();
    zichtbaar.forEach(function (it) {
      const isGekozen = String(it.id) === String(geselecteerdId);
      const knop = el('button', 'd-rij' + (isGekozen ? ' on' : '') + (String(it.id) === bezigId ? ' wacht' : ''));
      knop.type = 'button';
      knop.setAttribute('data-id', String(it.id));
      knop.setAttribute('aria-pressed', isGekozen ? 'true' : 'false');
      const score = el('span', 'd-score ' + scoreKlasse(it.score), it.score == null || it.score === '' ? '?' : D.formatteerGetal(it.score));
      const body = el('span', 'd-rij-body');
      body.appendChild(el('span', 'd-rij-titel', D.formatteerTekst(it.titel)));
      body.appendChild(el('span', 'd-rij-sub', D.formatteerTekst(it.bedrijf) + ' \u00b7 ' + D.formatteerTekst(it.gemeente)));
      const meta = el('span', 'd-rij-meta');
      meta.appendChild(el('span', null, D.formatteerReistijd(it) + ' reistijd'));
      meta.appendChild(el('span', null, D.formatteerLoon(it)));
      meta.appendChild(el('span', null, D.formatteerKanaal(it)));
      meta.appendChild(el('span', null, 'deadline ' + D.formatteerDeadline(it)));
      body.appendChild(meta);
      body.appendChild(el('span', 'd-rij-status', D.statusLabel(it.status)));
      if (String(it.id) === bezigId) {
        const o = undo.openstaand();
        body.appendChild(el('span', 'd-rij-wacht', keuzeLabel(o ? o.keuze : '') + ' wordt opgeslagen...'));
      }
      knop.appendChild(score);
      knop.appendChild(body);
      lijstEl.appendChild(knop);
    });
  }

  function voegSectieToe(root, titel, inhoudNode) {
    const sectie = el('section', 'd-sectie');
    sectie.appendChild(el('h3', null, titel));
    if (typeof inhoudNode === 'string') sectie.appendChild(el('div', 'd-tekst', inhoudNode));
    else sectie.appendChild(inhoudNode);
    root.appendChild(sectie);
  }

  function waaromTekst(it) {
    if (it && typeof it.waarom === 'string' && it.waarom.trim()) return it.waarom.trim();
    if (it && typeof it.notitie === 'string' && it.notitie.trim()) return it.notitie.trim();
    return 'onbekend';
  }

  function notitiesTekst(it) {
    if (it && typeof it.notities === 'string' && it.notities.trim()) return it.notities.trim();
    return 'Geen aparte notities.';
  }

  function tekenDetail() {
    const root = $('d-detail');
    root.replaceChildren();
    const it = geselecteerdId == null ? null : items.find(function (x) { return String(x.id) === String(geselecteerdId); });
    if (!it) {
      root.appendChild(el('div', 'd-placeholder', 'Kies links een vacature om de volledige brief, notities, geschiedenis en het waarom van de score te zien.'));
      return;
    }

    const kop = el('div', 'd-detail-kop');
    const links = el('div');
    links.style.flex = '1 1 280px';
    links.appendChild(el('h2', null, D.formatteerTekst(it.titel)));
    links.appendChild(el('div', 'd-detail-sub', D.formatteerTekst(it.bedrijf) + ' \u00b7 ' + D.formatteerTekst(it.gemeente)));
    const tags = el('div', 'd-detail-tags');
    tags.appendChild(el('span', 'd-tag', D.statusLabel(it.status)));
    tags.appendChild(el('span', 'd-tag', 'Score ' + D.formatteerScore(it)));
    tags.appendChild(el('span', 'd-tag', D.formatteerTekst(it.soort)));
    links.appendChild(tags);
    kop.appendChild(links);
    root.appendChild(kop);

    const bezigId = openstaandId();
    const o = undo.openstaand();
    const mag = D.kanBeslissen(it) && !noodstop;
    const acties = el('div', 'd-detail-acties');

    const btnGoed = el('button', 'd-btn d-btn-goed', 'Goedkeuren (G)');
    btnGoed.type = 'button';
    btnGoed.id = 'd-goedkeuren';
    btnGoed.disabled = !mag;
    btnGoed.addEventListener('click', function () { kiesBeslissing(it.id, 'goedkeuren'); });
    acties.appendChild(btnGoed);

    const btnNee = el('button', 'd-btn d-btn-nee', 'Nee (N)');
    btnNee.type = 'button';
    btnNee.id = 'd-afwijzen';
    btnNee.disabled = !mag;
    btnNee.addEventListener('click', function () { kiesBeslissing(it.id, 'afwijzen'); });
    acties.appendChild(btnNee);

    const btnLater = el('button', 'd-btn d-btn-later', 'Later (L)');
    btnLater.type = 'button';
    btnLater.id = 'd-later';
    btnLater.disabled = noodstop;
    btnLater.addEventListener('click', function () { later(it.id); });
    acties.appendChild(btnLater);

    root.appendChild(acties);
    if (String(it.id) === bezigId && o) {
      root.appendChild(el('div', 'd-rij-wacht', keuzeLabel(o.keuze) + ' wordt over enkele seconden opgeslagen. Gebruik Ongedaan maken om te annuleren.'));
    }
    if (!D.kanBeslissen(it)) {
      root.appendChild(el('div', 'd-hint', 'Deze vacature heeft al een eindstand en kan niet meer beslist worden.'));
    }
    root.appendChild(el('div', 'd-hint', 'Sneltoetsen: pijltjes omlaag/omhoog kiezen, G goedkeuren, N nee, L later, U ongedaan maken, R verversen, / zoeken.'));

    const meta = el('dl', 'd-meta');
    const paren = [
      ['Reistijd', D.formatteerReistijd(it)],
      ['Loon', D.formatteerLoon(it)],
      ['Kanaal', D.formatteerKanaal(it)],
      ['Deadline', D.formatteerDeadline(it)],
      ['Score', D.formatteerScore(it)],
      ['Status', D.statusLabel(it.status)],
    ];
    paren.forEach(function (p) {
      const div = el('div');
      div.appendChild(el('dt', null, p[0]));
      div.appendChild(el('dd', null, p[1]));
      meta.appendChild(div);
    });
    root.appendChild(meta);

    voegSectieToe(root, 'Waarom deze score', waaromTekst(it));
    voegSectieToe(root, 'Notities', notitiesTekst(it));

    voegSectieToe(root, 'Brief', D.formatteerTekst(it.brief));

    const link = D.veiligeUrl(it.link);
    if (link) {
      const a = el('a', 'd-link', 'Vacature openen');
      a.href = link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      voegSectieToe(root, 'Link', a);
    } else {
      voegSectieToe(root, 'Link', 'Geen link.');
    }

    const hist = Array.isArray(it.geschiedenis) ? it.geschiedenis : [];
    if (!hist.length) {
      voegSectieToe(root, 'Geschiedenis', 'Nog geen geschiedenis.');
    } else {
      const ul = el('ul', 'd-geschiedenis');
      hist.forEach(function (g) {
        const regel = [
          D.formatteerTekst(g && g.tijdstip),
          D.formatteerTekst(g && g.wie),
          D.formatteerTekst(g && g.actie),
          D.formatteerTekst(g && g.resultaat),
        ].join(' \u00b7 ');
        const detail = g && g.details ? ' - ' + g.details : '';
        ul.appendChild(el('li', null, regel + detail));
      });
      voegSectieToe(root, 'Geschiedenis', ul);
    }
  }

  function tekenUndo() {
    const bar = $('d-undo');
    const o = undo.openstaand();
    if (!o) {
      bar.classList.add('hidden');
      return;
    }
    const over = Math.max(0, Math.ceil((o.deadline - Date.now()) / 1000));
    $('d-undo-tekst').textContent = keuzeLabel(o.keuze) + ': ' + D.formatteerTekst(o.item.titel) + ' - opslaan over ' + over + ' s';
    bar.classList.remove('hidden');
  }

  function teken() {
    vulSorteerOpties();
    vulKeuzeLijsten();
    tekenStatus();
    tekenTellers();
    tekenBanners();
    const zicht = zichtbareLijst();
    tekenLijst(zicht);
    tekenDetail();
    tekenUndo();
  }

  // ---------- acties ----------

  function kies(id) {
    geselecteerdId = id;
    teken();
    const rijen = $('d-lijst').children;
    for (let i = 0; i < rijen.length; i++) {
      if (rijen[i].getAttribute && rijen[i].getAttribute('data-id') === String(id)) {
        if (typeof rijen[i].scrollIntoView === 'function') rijen[i].scrollIntoView({ block: 'nearest' });
        break;
      }
    }
  }

  function kiesBeslissing(id, keuze) {
    if (noodstop) {
      melding = 'De noodstop staat aan: alleen lezen.';
      teken();
      return;
    }
    const it = items.find(function (x) { return String(x.id) === String(id); });
    if (!it) return;
    if (!D.kanBeslissen(it)) {
      melding = 'Deze vacature heeft al een eindstand en kan niet meer beslist worden.';
      teken();
      return;
    }
    melding = '';
    undo.plan(it, keuze);
    teken();
  }

  async function later(id) {
    if (noodstop) {
      melding = 'De noodstop staat aan: alleen lezen.';
      teken();
      return;
    }
    const zicht = zichtbareLijst();
    const idx = zicht.findIndex(function (x) { return String(x.id) === String(id); });
    try { await bron.beslis(id, 'later'); } catch (_) { /* niets bewaard */ }
    melding = 'Overgeslagen voor nu: er is niets bewaard of verstuurd.';
    if (idx >= 0) {
      const volgende = zicht[idx + 1] || zicht[idx - 1];
      geselecteerdId = volgende ? volgende.id : null;
    }
    teken();
  }

  async function handmatigVerversen() {
    melding = '';
    let r;
    try { r = await bron.ververs(); } catch (_) { r = null; }
    verwerkLijst(r, false);
    teken();
  }

  // ---------- opstarten en gebeurtenissen ----------

  bron.opVerandering(function (s) {
    stand = s;
    tekenStatus();
  });

  $('btn-ververs').addEventListener('click', handmatigVerversen);
  $('d-undo-btn').addEventListener('click', doeOngedaan);
  $('btn-reset').addEventListener('click', function () {
    $('f-zoek').value = '';
    $('f-reistijd').value = '';
    $('f-loon').value = '';
    $('f-kanaal').value = 'alle';
    $('f-status').value = 'alle';
    $('f-afgewezen').checked = false;
    $('f-sorteer').value = 'score:desc';
    teken();
  });

  ['f-reistijd', 'f-loon'].forEach(function (id) {
    $(id).addEventListener('input', function () { teken(); });
  });
  ['f-kanaal', 'f-status', 'f-sorteer'].forEach(function (id) {
    $(id).addEventListener('change', function () { teken(); });
  });
  $('f-zoek').addEventListener('input', function () { teken(); });
  $('f-afgewezen').addEventListener('change', function () { teken(); });

  $('d-lijst').addEventListener('click', function (e) {
    const knop = e.target && e.target.closest ? e.target.closest('[data-id]') : null;
    if (knop) kies(knop.getAttribute('data-id'));
  });

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const inVeld = !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
    if (e.key === '/' && !inVeld) {
      e.preventDefault();
      $('f-zoek').focus();
      return;
    }
    if (e.key === 'Escape') {
      if (inVeld) { if (typeof t.blur === 'function') t.blur(); return; }
      if (undo.openstaand()) { e.preventDefault(); doeOngedaan(); }
      return;
    }
    if (inVeld) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'r') { e.preventDefault(); handmatigVerversen(); return; }
    if (k === 'u') { if (undo.openstaand()) { e.preventDefault(); doeOngedaan(); } return; }
    const zicht = zichtbareLijst();
    if (!zicht.length) return;
    const idx = zicht.findIndex(function (x) { return String(x.id) === String(geselecteerdId); });
    if (k === 'ArrowDown') {
      e.preventDefault();
      kies(zicht[Math.min(zicht.length - 1, idx < 0 ? 0 : idx + 1)].id);
      return;
    }
    if (k === 'ArrowUp') {
      e.preventDefault();
      kies(zicht[Math.max(0, idx < 0 ? 0 : idx - 1)].id);
      return;
    }
    if (idx < 0) return;
    const it = zicht[idx];
    if (k === 'g') { e.preventDefault(); kiesBeslissing(it.id, 'goedkeuren'); }
    else if (k === 'n') { e.preventDefault(); kiesBeslissing(it.id, 'afwijzen'); }
    else if (k === 'l') { e.preventDefault(); later(it.id); }
  });

  const klok = setInterval(function () {
    if (undo.openstaand()) tekenUndo();
  }, 250);

  window.addEventListener('pagehide', function () {
    clearInterval(klok);
    undo.commit();
    bron.stop();
  });

  // Start: bij openen verversen (de bron start ook de 60 s-timer) en tekenen.
  teken();
  (async function () {
    let r = null;
    try { r = await bron.start(); } catch (_) { r = null; }
    verwerkLijst(r, false);
    if (!geselecteerdId) {
      const zicht = zichtbareLijst();
      if (zicht.length) geselecteerdId = zicht[0].id;
    }
    teken();
  })();
})();
