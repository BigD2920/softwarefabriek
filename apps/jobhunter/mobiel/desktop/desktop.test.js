'use strict';
/* Node-tests voor JobHunter J4 (issue #464). Alleen verzonnen gegevens. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('./desktop.js');
const { verzonnenItems } = require('../sync/nep-bron.js');

function maakItem(extra) {
  return Object.assign({
    id: 'x-1', soort: 'Sollicitatie', versie: 'v-1', titel: 'Verzonnen rol', bedrijf: 'Voorbeeld BV',
    gemeente: 'Gent', reistijd_min: 20, loon_van: 2000, loon_tot: 2500, kanaal: 'site', score: 6,
    deadline: '2027-01-15', status: 'concept_wacht', brief: 'Verzonnen brief.', link: 'https://example.invalid/v/1',
    notitie: 'Verzonnen notitie.', geschiedenis: [],
  }, extra || {});
}

function maakLijst() {
  return [
    maakItem({ id: '1', titel: 'Magazijnmedewerker', bedrijf: 'Voorbeeld BV', gemeente: 'Gent', reistijd_min: 25, loon_van: 2400, loon_tot: 2800, kanaal: 'site', score: 7, deadline: '2027-01-15', status: 'concept_wacht' }),
    maakItem({ id: '2', titel: 'Winkelmedewerker', bedrijf: 'Fictie NV', gemeente: 'Brugge', reistijd_min: 40, loon_van: 2200, loon_tot: null, kanaal: 'uithangbord', score: 9, deadline: '2027-02-01', status: 'concept_wacht' }),
    maakItem({ id: '3', titel: 'Administratief medewerker', bedrijf: 'Testwerk VZW', gemeente: 'Leuven', reistijd_min: 15, loon_van: null, loon_tot: null, kanaal: 'kennis', score: 5, deadline: null, status: 'goedgekeurd' }),
    maakItem({ id: '4', titel: 'Fietskoerier', bedrijf: 'Verzonnen Koeriers', gemeente: 'Antwerpen', reistijd_min: 10, loon_van: 1800, loon_tot: 2100, kanaal: 'site', score: 8, deadline: '2027-01-05', status: 'afgewezen' }),
    maakItem({ id: '5', titel: 'Onthaalmedewerker', bedrijf: 'Fictie NV', gemeente: 'Brugge', reistijd_min: 35, loon_van: 2100, loon_tot: 2300, kanaal: 'Mail', score: 6, deadline: '2027-03-01', status: 'zelf_invullen' }),
    maakItem({ id: '6', titel: 'Rijwielhersteller', bedrijf: 'Voorbeeld BV', gemeente: 'Gent', reistijd_min: 30, loon_van: 2300, loon_tot: 2600, kanaal: 'Formulier', score: 4, deadline: '2027-01-20', status: 'verstuurd' }),
    maakItem({ id: '7', titel: 'Voorraadbeheerder', bedrijf: 'Testwerk VZW', gemeente: 'Leuven', reistijd_min: 15, loon_van: 2600, loon_tot: 3000, kanaal: 'site', score: 9, deadline: '2027-01-10', status: 'concept_klaar' }),
  ];
}

// ---------- tellers ----------

test('tellers: te beslissen, zelf nog te doen en wacht op antwoord', () => {
  const t = D.tellers(maakLijst());
  assert.equal(t.teBeslissen, 2, 'twee concept_wacht');
  assert.equal(t.zelfTeDoen, 2, 'zelf_invullen en concept_klaar');
  assert.equal(t.wachtOpAntwoord, 1, 'verstuurd');
  assert.deepEqual(D.tellers([]), { teBeslissen: 0, zelfTeDoen: 0, wachtOpAntwoord: 0 });
  assert.deepEqual(D.tellers(null), { teBeslissen: 0, zelfTeDoen: 0, wachtOpAntwoord: 0 });
  const extra = D.tellers([
    maakItem({ id: 'a', status: 'niet_verstuurd' }),
    maakItem({ id: 'b', status: 'lopend_contact' }),
    maakItem({ id: 'c', status: 'antwoord_ontvangen' }),
    maakItem({ id: 'd', status: 'aangenomen' }),
  ]);
  assert.equal(extra.zelfTeDoen, 1);
  assert.equal(extra.wachtOpAntwoord, 2);
  assert.equal(extra.teBeslissen, 0);
});

// ---------- filters en zoeken ----------

test('afgewezen vacatures zijn standaard verborgen en verschijnen alleen met toonAfgewezen', () => {
  const lijst = maakLijst();
  const standaard = D.filterEnZoek(lijst, {});
  assert.equal(standaard.length, 6);
  assert.equal(standaard.some((x) => x.status === 'afgewezen'), false);
  const met = D.filterEnZoek(lijst, { toonAfgewezen: true });
  assert.equal(met.length, 7);
  assert.equal(met.some((x) => x.id === '4'), true);
  assert.equal(D.filterEnZoek(lijst, { status: 'afgewezen' }).length, 0, 'statusfilter zonder toonAfgewezen verbergt hem nog steeds');
  assert.equal(D.filterEnZoek(lijst, { status: 'afgewezen', toonAfgewezen: true }).length, 1);
});

test('filter op reistijd, loon, kanaal en status', () => {
  const lijst = maakLijst();
  const kort = D.filterEnZoek(lijst, { reistijdMax: 25 });
  assert.deepEqual(kort.map((x) => x.id).sort(), ['1', '3', '7']);
  const loon = D.filterEnZoek(lijst, { loonMin: 2600 });
  // 1: tot 2800, 7: tot 3000, 6: tot 2600 (grens telt mee); 2 heeft alleen loon_van 2200.
  assert.deepEqual(loon.map((x) => x.id).sort(), ['1', '6', '7']);
  const kanaal = D.filterEnZoek(lijst, { kanaal: 'site' });
  assert.deepEqual(kanaal.map((x) => x.id).sort(), ['1', '7']);
  const mail = D.filterEnZoek(lijst, { kanaal: 'mail' });
  assert.deepEqual(mail.map((x) => x.id), ['5']);
  const status = D.filterEnZoek(lijst, { status: 'verstuurd' });
  assert.deepEqual(status.map((x) => x.id), ['6']);
  const niets = D.filterEnZoek(lijst, { reistijdMax: 5 });
  assert.equal(niets.length, 0);
  // Onbekende reistijd valt buiten een ingestelde maximumgrens.
  const onbekend = D.filterEnZoek([maakItem({ id: 'z', reistijd_min: null })], { reistijdMax: 100 });
  assert.equal(onbekend.length, 0);
  const onbekendLoon = D.filterEnZoek([maakItem({ id: 'z', loon_van: null, loon_tot: null })], { loonMin: 1000 });
  assert.equal(onbekendLoon.length, 0);
});

test('zoeken werkt op tekst, zonder hoofdletters of accenten, door titel, bedrijf, gemeente, brief en notitie', () => {
  const lijst = maakLijst();
  const q1 = D.filterEnZoek(lijst, { zoek: 'magazijn' });
  assert.deepEqual(q1.map((x) => x.id), ['1']);
  const q2 = D.filterEnZoek(lijst, { zoek: 'FICTIE' });
  assert.deepEqual(q2.map((x) => x.id).sort(), ['2', '5']);
  const q3 = D.filterEnZoek(lijst, { zoek: '  Leuven  ' });
  assert.deepEqual(q3.map((x) => x.id).sort(), ['3', '7']);
  const q4 = D.filterEnZoek([maakItem({ id: 'a', titel: 'Café-medewerker', brief: 'Verzonnen tekst' })], { zoek: 'cafe' });
  assert.equal(q4.length, 1);
  const q5 = D.filterEnZoek(lijst, { zoek: 'verzonnen brief' });
  assert.equal(q5.length, 6, 'standaard zonder afgewezen');
  const q6 = D.filterEnZoek(lijst, { zoek: 'bestaat-niet' });
  assert.equal(q6.length, 0);
});

test('filters combineren en laten de oorspronkelijke lijst ongemoeid', () => {
  const lijst = maakLijst();
  const voor = JSON.stringify(lijst);
  const r = D.filterEnZoek(lijst, { reistijdMax: 30, kanaal: 'site', zoek: 'voorbeeld' });
  assert.deepEqual(r.map((x) => x.id), ['1']);
  assert.equal(JSON.stringify(lijst), voor);
});

// ---------- sorteren ----------

test('sorteren op score, reistijd, loon, deadline, kanaal en status; onbekend altijd achteraan', () => {
  const lijst = maakLijst();
  const scoreDesc = D.sorteer(lijst, 'score', 'desc').map((x) => x.id);
  assert.equal(scoreDesc[0], '2');
  assert.equal(scoreDesc[1], '7');
  const scoreAsc = D.sorteer(lijst, 'score', 'asc').map((x) => x.id);
  assert.equal(scoreAsc[0], '6');
  const reis = D.sorteer(lijst, 'reistijd_min', 'asc').map((x) => x.id);
  assert.deepEqual(reis.filter((x) => x !== '3' && x !== '7').slice(0, 2), ['4', '1']);
  const loonDesc = D.sorteer(lijst, 'loon', 'desc').map((x) => x.id);
  assert.deepEqual(loonDesc, ['7', '1', '6', '5', '2', '4', '3'], 'hoogste loon eerst; 3 heeft niets en staat achteraan');
  const deadlineAsc = D.sorteer(lijst, 'deadline', 'asc').map((x) => x.id);
  assert.deepEqual(deadlineAsc.slice(0, 4), ['4', '7', '1', '6']);
  assert.equal(deadlineAsc[deadlineAsc.length - 1], '3', 'zonder deadline staat achteraan');
  const kanaalAsc = D.sorteer(lijst, 'kanaal', 'asc').map((x) => x.kanaal);
  assert.deepEqual(kanaalAsc, ['Formulier', 'kennis', 'Mail', 'site', 'site', 'site', 'uithangbord']);
  const statusAsc = D.sorteer(lijst, 'status', 'asc');
  assert.equal(statusAsc.length, 7);
  // Alles is een kopie; de oorspronkelijke volgorde verandert niet.
  assert.equal(lijst[0].id, '1');
  assert.equal(Array.isArray(D.SORTEER_OPTIES), true);
  for (const v of ['score', 'reistijd_min', 'loon', 'deadline', 'kanaal', 'status']) {
    assert.ok(D.SORTEER_OPTIES.some((o) => o.veld === v), 'sorteeroptie voor ' + v);
  }
});

test('sorteer is stabiel bij gelijke waarde (op id)', () => {
  const a = maakItem({ id: 'b', score: 5 });
  const b = maakItem({ id: 'a', score: 5 });
  const c = maakItem({ id: 'c', score: 5 });
  assert.deepEqual(D.sorteer([a, b, c], 'score', 'desc').map((x) => x.id), ['a', 'b', 'c']);
});

// ---------- weergave en veiligheid ----------

test('onbekende waarden tonen "onbekend", nooit een gok', () => {
  const leeg = maakItem({ id: 'e', gemeente: null, reistijd_min: null, loon_van: null, loon_tot: null, kanaal: '', score: null, deadline: null, brief: null, notitie: null, link: null, titel: '  ' });
  assert.equal(D.formatteerTekst(leeg.gemeente), 'onbekend');
  assert.equal(D.formatteerTekst(leeg.titel), 'onbekend');
  assert.equal(D.formatteerTekst(leeg.kanaal), 'onbekend');
  assert.equal(D.formatteerReistijd(leeg), 'onbekend');
  assert.equal(D.formatteerLoon(leeg), 'onbekend');
  assert.equal(D.formatteerScore(leeg), 'onbekend');
  assert.equal(D.formatteerDeadline(leeg), 'onbekend');
  assert.equal(D.formatteerKanaal(leeg), 'onbekend');
  assert.equal(D.statusLabel('bestaat_niet'), 'bestaat_niet');
  assert.equal(D.statusLabel(null), 'onbekend');
  assert.equal(D.statusLabel('concept_wacht'), 'Concept - wacht op OK');
});

test('getallen en loon formatteren', () => {
  assert.equal(D.formatteerGetal(2400), '2.400');
  assert.equal(D.formatteerGetal(0), '0');
  assert.equal(D.formatteerGetal('2800'), '2.800');
  assert.equal(D.formatteerGetal('x'), '');
  const it = maakItem({ loon_van: 2400, loon_tot: 2800 });
  assert.equal(D.formatteerLoon(it), '\u20ac 2.400 \u2013 \u20ac 2.800');
  assert.equal(D.formatteerLoon(maakItem({ loon_van: 2400, loon_tot: null })), 'vanaf \u20ac 2.400');
  assert.equal(D.formatteerLoon(maakItem({ loon_van: null, loon_tot: 2800 })), 'tot \u20ac 2.800');
  assert.equal(D.formatteerReistijd(maakItem({ reistijd_min: 25 })), '25 min');
  assert.equal(D.formatteerScore(maakItem({ score: 7 })), '7/10');
});

test('alleen http(s)-links zijn klikbaar', () => {
  assert.equal(D.veiligeUrl('https://example.invalid/v/1'), 'https://example.invalid/v/1');
  assert.equal(D.veiligeUrl(' http://example.invalid/x '), 'http://example.invalid/x');
  assert.equal(D.veiligeUrl('javascript:alert(1)'), null);
  assert.equal(D.veiligeUrl('data:text/html,hoi'), null);
  assert.equal(D.veiligeUrl(''), null);
  assert.equal(D.veiligeUrl(null), null);
  assert.equal(D.veiligeUrl('https://example.invalid/met spatie'), null);
});

test('kanBeslissen: afgewezen en andere eindstanden niet meer', () => {
  assert.equal(D.kanBeslissen(maakItem({ status: 'concept_wacht' })), true);
  assert.equal(D.kanBeslissen(maakItem({ status: 'aandacht' })), true);
  assert.equal(D.kanBeslissen(maakItem({ status: 'afgewezen' })), false);
  assert.equal(D.kanBeslissen(maakItem({ status: 'goedgekeurd' })), false);
  assert.equal(D.kanBeslissen(maakItem({ status: 'verstuurd' })), false);
  assert.equal(D.kanBeslissen(null), false);
});

// ---------- weekoverzicht ----------

test('weekoverzicht telt beslissingen, verstuurde en antwoorden van de laatste 7 dagen', () => {
  const nu = Date.parse('2026-12-28T12:00:00Z');
  const items = [
    maakItem({
      id: 'w1',
      geschiedenis: [
        { tijdstip: '2026-12-27T10:00:00Z', wie: 'eigenaar', actie: 'goedkeuren', details: '', resultaat: 'ok' },
        { tijdstip: '2026-12-27T11:00:00Z', wie: 'eigenaar', actie: 'verstuurd', details: '', resultaat: 'ok' },
        { tijdstip: '2026-12-28T09:00:00Z', wie: 'eigenaar', actie: 'antwoord', details: '', resultaat: 'ok' },
        { tijdstip: '2026-12-20T09:00:00Z', wie: 'eigenaar', actie: 'goedkeuren', details: '', resultaat: 'ok' },
        { tijdstip: '2026-12-22T09:00:00Z', wie: 'eigenaar', actie: 'afwijzen', details: '', resultaat: 'geweigerd: noodstop' },
        { tijdstip: '2026-12-29T09:00:00Z', wie: 'eigenaar', actie: 'goedkeuren', details: '', resultaat: 'ok' },
      ],
    }),
    maakItem({
      id: 'w2',
      geschiedenis: [
        { tijdstip: '2026-12-26 08:30:00', wie: 'eigenaar', actie: 'afwijzen', details: '', resultaat: 'ok' },
        { tijdstip: 'geen datum', wie: 'eigenaar', actie: 'goedkeuren', details: '', resultaat: 'ok' },
        { tijdstip: '2026-12-26T09:00:00Z', wie: 'eigenaar', actie: 'iets anders', details: '', resultaat: 'ok' },
      ],
    }),
  ];
  const w = D.weekOverzicht(items, nu);
  assert.equal(w.beslist, 2, 'goedkeuren w1 + afwijzen w2');
  assert.equal(w.verstuurd, 1);
  assert.equal(w.antwoorden, 1);
  assert.deepEqual(D.weekOverzicht([], nu), { beslist: 0, verstuurd: 0, antwoorden: 0 });
  assert.deepEqual(D.weekOverzicht([maakItem({ geschiedenis: null })], nu), { beslist: 0, verstuurd: 0, antwoorden: 0 });
});

test('parseTijd begrijpt ISO, spatie-datum en Date, en geeft anders NaN', () => {
  assert.equal(D.parseTijd('2026-12-27T10:00:00Z'), Date.parse('2026-12-27T10:00:00Z'));
  assert.equal(Number.isFinite(D.parseTijd('2026-12-27 10:00:00')), true);
  assert.equal(D.parseTijd(new Date('2026-12-27T10:00:00Z')), Date.parse('2026-12-27T10:00:00Z'));
  assert.equal(Number.isNaN(D.parseTijd('')), true);
  assert.equal(Number.isNaN(D.parseTijd('ooit')), true);
});

// ---------- ongedaan maken (10 seconden) ----------

function maakFakeTimers() {
  let volgende = 1;
  const timers = new Map();
  return {
    zetTimer(fn, ms) { const id = volgende++; timers.set(id, { fn: fn, ms: ms, weg: false }); return id; },
    wisTimer(id) { const t = timers.get(id); if (t) t.weg = true; },
    vuur(id) { const t = timers.get(id); if (t && !t.weg) t.fn(); },
    vuurAlles() { for (const [id, t] of Array.from(timers.entries())) { if (!t.weg) t.fn(); } },
    open() { return Array.from(timers.values()).filter((t) => !t.weg); },
  };
}

test('beslissing wordt pas na 10 seconden opgeslagen; ongedaan maken annuleert alles', () => {
  const timers = maakFakeTimers();
  const opgeslagen = [];
  const w = D.maakUndoWachtrij({
    nu: () => 1000,
    zetTimer: timers.zetTimer,
    wisTimer: timers.wisTimer,
    bijOpslaan: (r) => opgeslagen.push(r),
  });
  assert.equal(w.wachttijdMs, 10000);
  assert.equal(D.WACHTTIJD_MS, 10000);
  const it = maakItem({ id: '1' });
  const plan = w.plan(it, 'goedkeuren');
  assert.equal(plan.keuze, 'goedkeuren');
  assert.equal(plan.deadline, 11000);
  assert.equal(opgeslagen.length, 0, 'nog niets opgeslagen');
  assert.equal(timers.open().length, 1);
  assert.equal(timers.open()[0].ms, 10000);
  assert.equal(w.openstaand().item.id, '1');
  const ongedaan = w.maakOngedaan();
  assert.equal(ongedaan.item.id, '1');
  assert.equal(w.openstaand(), null);
  assert.equal(timers.open().length, 0);
  timers.vuurAlles();
  assert.equal(opgeslagen.length, 0, 'na ongedaan maken wordt er niets opgeslagen');
});

test('na 10 seconden wordt de beslissing één keer opgeslagen', () => {
  const timers = maakFakeTimers();
  const opgeslagen = [];
  const w = D.maakUndoWachtrij({
    nu: () => 1000,
    zetTimer: timers.zetTimer,
    wisTimer: timers.wisTimer,
    bijOpslaan: (r) => opgeslagen.push(r),
  });
  w.plan(maakItem({ id: '7' }), 'afwijzen');
  assert.equal(opgeslagen.length, 0);
  timers.vuurAlles();
  assert.equal(opgeslagen.length, 1);
  assert.equal(opgeslagen[0].item.id, '7');
  assert.equal(opgeslagen[0].keuze, 'afwijzen');
  assert.equal(w.openstaand(), null);
  timers.vuurAlles();
  assert.equal(opgeslagen.length, 1, 'niet twee keer');
});

test('een nieuwe beslissing slaat de vorige eerst op; ongedaan maken geldt alleen voor de laatste', () => {
  const timers = maakFakeTimers();
  const opgeslagen = [];
  const w = D.maakUndoWachtrij({
    nu: () => 5000,
    zetTimer: timers.zetTimer,
    wisTimer: timers.wisTimer,
    bijOpslaan: (r) => opgeslagen.push(r),
  });
  w.plan(maakItem({ id: '1' }), 'goedkeuren');
  w.plan(maakItem({ id: '2' }), 'afwijzen');
  assert.equal(opgeslagen.length, 1);
  assert.equal(opgeslagen[0].item.id, '1');
  assert.equal(opgeslagen[0].keuze, 'goedkeuren');
  assert.equal(timers.open().length, 1);
  const ongedaan = w.maakOngedaan();
  assert.equal(ongedaan.item.id, '2');
  timers.vuurAlles();
  assert.equal(opgeslagen.length, 1);
});

test('commit slaat een openstaande beslissing meteen op en doet daarna niets meer', () => {
  const timers = maakFakeTimers();
  const opgeslagen = [];
  const w = D.maakUndoWachtrij({
    zetTimer: timers.zetTimer,
    wisTimer: timers.wisTimer,
    bijOpslaan: (r) => opgeslagen.push(r),
  });
  assert.equal(w.commit(), null);
  w.plan(maakItem({ id: '3' }), 'goedkeuren');
  const c = w.commit();
  assert.equal(c.item.id, '3');
  assert.equal(c.keuze, 'goedkeuren');
  assert.equal(opgeslagen.length, 1);
  assert.equal(w.openstaand(), null);
  timers.vuurAlles();
  assert.equal(opgeslagen.length, 1);
  assert.equal(w.commit(), null);
});

test('ongeldige keuze of ontbrekend item geeft een fout en plant niets', () => {
  const w = D.maakUndoWachtrij({ zetTimer: () => 1, wisTimer: () => {} });
  assert.throws(() => w.plan(null, 'goedkeuren'), /Geen vacature/);
  assert.throws(() => w.plan(maakItem({ id: '1' }), 'verwijderen'), /Ongeldige keuze/);
  assert.equal(w.openstaand(), null);
});

// ---------- 200 vacatures en lange teksten ----------

function maakVeelVacatures(aantal) {
  const statussen = ['concept_wacht', 'concept_wacht', 'goedgekeurd', 'afgewezen', 'verstuurd', 'zelf_invullen', 'concept_klaar'];
  const kanalen = ['site', 'Mail', 'Formulier', 'uithangbord', 'kennis'];
  const lijst = [];
  for (let i = 0; i < aantal; i++) {
    lijst.push(maakItem({
      id: 'vac-' + i,
      titel: 'Heel lange verzonnen functietitel nummer ' + i + ' met extra woorden om de lijst breed te maken en te kijken of niets afgeknipt wordt',
      bedrijf: 'Verzonnen Bedrijf ' + (i % 17),
      gemeente: ['Gent', 'Brugge', 'Leuven', 'Antwerpen', 'Hasselt'][i % 5],
      reistijd_min: (i % 60) + 5,
      loon_van: 1800 + (i % 10) * 100,
      loon_tot: i % 13 === 0 ? null : 2200 + (i % 10) * 100,
      kanaal: kanalen[i % kanalen.length],
      score: (i % 10) + 1,
      deadline: i % 11 === 0 ? null : '2027-0' + ((i % 9) + 1) + '-1' + (i % 10),
      status: statussen[i % statussen.length],
      brief: 'Verzonnen brief van ' + 'lange tekst '.repeat(120) + 'einde ' + i,
      notitie: 'Verzonnen notitie ' + i + ' — ' + 'uitleg '.repeat(40),
      link: 'https://example.invalid/v/' + i,
      geschiedenis: i % 4 === 0 ? [{ tijdstip: '2026-12-27T10:00:00Z', wie: 'eigenaar', actie: 'goedkeuren', details: 'verzonnen', resultaat: 'ok' }] : [],
    }));
  }
  return lijst;
}

test('200 vacatures met lange teksten: alles blijft zichtbaar, filteren en sorteren werkt', () => {
  const lijst = maakVeelVacatures(200);
  assert.equal(lijst.length, 200);
  const zichtbaar = D.filterEnZoek(lijst, {});
  const afgewezen = lijst.filter((x) => x.status === 'afgewezen').length;
  assert.equal(zichtbaar.length, 200 - afgewezen);
  assert.ok(afgewezen > 20);
  const alles = D.filterEnZoek(lijst, { toonAfgewezen: true });
  assert.equal(alles.length, 200);
  assert.equal(alles.every((x) => x.brief.length > 1000), true);
  const gesorteerd = D.sorteer(alles, 'score', 'desc');
  assert.equal(gesorteerd.length, 200);
  for (let i = 1; i < gesorteerd.length; i++) {
    assert.ok(gesorteerd[i - 1].score >= gesorteerd[i].score);
  }
  const kort = D.sorteer(D.filterEnZoek(lijst, { reistijdMax: 30, kanaal: 'site' }), 'deadline', 'asc');
  assert.ok(kort.length > 0);
  const t = D.tellers(lijst);
  assert.equal(t.teBeslissen + t.zelfTeDoen + t.wachtOpAntwoord > 0, true);
  const zoek = D.filterEnZoek(lijst, { zoek: 'nummer 197' });
  assert.deepEqual(zoek.map((x) => x.id), ['vac-197'], 'zoeken vindt de lange titel van vacature 197');
  assert.equal(D.kanBeslissen(zoek[0]), true);
});

// ---------- samen met de nep-bron ----------

test('de vorm van nep-bron-items past bij het desktonscherm', async () => {
  const items = verzonnenItems();
  assert.equal(items.length, 3);
  const tellers = D.tellers(items);
  assert.equal(tellers.teBeslissen, 3);
  const zichtbaar = D.filterEnZoek(items, {});
  assert.equal(zichtbaar.length, 3);
  const gesorteerd = D.sorteer(zichtbaar, 'score', 'desc');
  assert.equal(gesorteerd[0].id, 'demo-103');
  const w = D.weekOverzicht(items, Date.parse('2026-12-28T12:00:00Z'));
  assert.deepEqual(w, { beslist: 0, verstuurd: 0, antwoorden: 0 });
  for (const it of items) {
    assert.equal(D.formatteerTekst(it.titel) === 'onbekend', false);
  }
});

test('module exporteert de functies voor de schermlaag', () => {
  for (const naam of ['tellers', 'filterEnZoek', 'sorteer', 'weekOverzicht', 'maakUndoWachtrij', 'formatteerLoon', 'veiligeUrl', 'kanBeslissen']) {
    assert.equal(typeof D[naam], 'function', naam);
  }
});
