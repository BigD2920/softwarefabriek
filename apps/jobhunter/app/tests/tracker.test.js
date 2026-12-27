'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../tracker.js');

const KOP_GOED = [
  'OK', 'ID', 'Bedrijf', 'Functie', 'Vacature (link)', 'Waarom deze?',
  'Loon · uren · reistijd', 'Tekst die verstuurd wordt', 'Verstuurd op (AI vult in)',
  'Soort (Sollicitatie / Opvolgmail / Antwoord)', 'Gmail-thread (bij opvolg/antwoord)',
  'Publicatiedatum vacature (AI vult in, jjjj-mm-dd)', 'Fit-score 1-5 (AI vult in, reden in F)',
  'Deadline / formulier (kopieer-blok staat in H)', 'AI mag versturen (alleen Robin vinkt aan)',
];

const KOP_SOLL = [
  'ID', 'Datum', 'Bedrijf (eindwerkgever)', 'Via (uitzendkantoor)', 'Functie',
  'Vacature-ref / link', 'Kanaal', 'Verstuurd naar', 'Status', 'Door (AI of Robin)',
  'Cv-versie', 'Volgende stap / opvolgen op', 'Notities',
];

const KOP_LOG = ['Tijdstip', 'Wie', 'Actie', 'Sollicitatie-ID', 'Details', 'Resultaat', 'Bewijs'];

// --- Stap 1: Criteria & grensgevallen ---
test('Stap 1 grensgeval: 55 minuten met ploegen blijft zichtbaar', () => {
  const res = T.checkCriteria({
    reis: { modus: 'trein', minuten: 55 },
    uren: '2 ploegen (vroege/late)',
    verborgen: false,
    publicatiedatum: '2026-12-20',
  }, '2026-12-26T12:00:00Z');
  assert.equal(res.verborgen, false);
  assert.equal(res.filterReden, '');
});

test('Stap 1 grensgeval: 65 minuten met OV wordt verborgen', () => {
  const res = T.checkCriteria({
    reis: { modus: 'bus', minuten: 65 },
    uren: 'daguren',
    verborgen: false,
  });
  assert.equal(res.verborgen, true);
  assert.match(res.filterReden, /1 uur/i);
});

test('Stap 1: offline of ouder dan 45 dagen wordt verborgen', () => {
  assert.equal(T.checkCriteria({ offline: true }).verborgen, true);
  const oud = T.checkCriteria({ publicatiedatum: '2026-10-01' }, '2026-12-26T12:00:00Z');
  assert.equal(oud.verborgen, true);
  assert.match(oud.filterReden, /45 dagen/);
});

test('Geen persoonlijk profiel in de code: het staat alleen in de eigen opslag (jh/profiel)', () => {
  const app = path.join(__dirname, '..');
  for (const f of ['app.js', 'tracker.js', 'sheets.js', 'app.html', 'index.html']) {
    const inhoud = fs.readFileSync(path.join(app, f), 'utf8');
    assert.doesNotMatch(inhoud, /const (PROFIEL|REIS|CV_MAP) =/, `Vast profiel gevonden in ${f}`);
    assert.doesNotMatch(inhoud, /45\s*min/i, `Oude 45 min gevonden in ${f}`);
  }
});

// --- Stap 2: Korte rijen & lege cellen ---
test('Korte rijen en lege cellen worden veilig omgezet zonder fouten', () => {
  const rijen = [
    KOP_GOED,
    ['FALSE', '10', 'Voorbeeld NV', 'Admin'], // korte rij (4 kolommen i.p.v. 15)
    ['FALSE', '', '', '', '', '', '', '', '', '', '', '', '', '', 'FALSE'], // lege rij met checkboxes
    [], // volledig lege rij
  ];
  const parsed = T.parseGoedkeuren(rijen);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].rijNr, 2);
  assert.equal(parsed[0].id, '10');
  assert.equal(parsed[0].verstuurdOp, '');
  assert.equal(parsed[0].soort, 'Sollicitatie');
  assert.equal(parsed[0].ok, false);
  assert.equal(parsed[0].aiMagVersturen, false);
});

test('parseSollicitaties verwerkt korte rijen en slaat lege rijen over', () => {
  const parsed = T.parseSollicitaties([
    KOP_SOLL,
    ['12', '2026-12-25', 'Test BV'],
    ['', '', ''],
  ]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, '12');
  assert.equal(parsed[0].status, '');
  assert.equal(parsed[0].rijNr, 2);
});

// --- Stap 2: Status bepalen (elke variant + voorrang + onbekende tekst) ---
test('bepaalStatus: eindstatus in Sollicitaties wint altijd van kolom I', () => {
  const eind = ['Afgewezen', 'Zelf afgehaakt', 'Aangenomen', 'Aanbod', 'Geen antwoord', 'Overgeslagen', 'Mislukt'];
  for (const s of eind) {
    const r = T.bepaalStatus({ status: s }, { verstuurdOp: '2026-12-24 14:00' });
    assert.equal(r.bron, 'sollicitaties_eind');
    assert.equal(r.groep, 'gesloten');
  }
});

test('bepaalStatus: herkent elke variant in kolom I (Verstuurd op)', () => {
  const nu = new Date('2026-12-26T12:00:00').getTime();
  assert.equal(T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: '2026-12-24 14:58' }, nu).status, 'verstuurd');
  assert.equal(T.bepaalStatus({ status: 'Robin vult zelf in' }, { verstuurdOp: '2026-12-24 – Robin zelf via formulier' }, nu).status, 'verstuurd');
  assert.equal(T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: 'ROBIN VULT ZELF IN – Jobat-formulier' }, nu).status, 'zelf_invullen');
  assert.equal(T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: 'NIET VERSTUURD – dubbel' }, nu).status, 'niet_verstuurd');
  assert.equal(T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: 'Vervallen – offline' }, nu).status, 'vervallen');
  assert.equal(T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: 'LINK WERKT NIET MEER' }, nu).status, 'vervallen');
  assert.equal(T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: 'CONCEPT KLAAR 2026-12-26 10:00 JobHunter' }, nu).status, 'concept_klaar');

  const bezigActief = T.bepaalStatus({ status: 'BEZIG' }, { verstuurdOp: 'BEZIG 2026-12-26 11:00 Claude' }, nu);
  assert.equal(bezigActief.status, 'bezig');
  assert.equal(bezigActief.actiefBezig, true);

  const bezigOud = T.bepaalStatus({ status: 'BEZIG' }, { verstuurdOp: 'BEZIG 2026-12-24 10:00 Claude' }, nu);
  assert.equal(bezigOud.status, 'bezig_verlopen');
  assert.equal(bezigOud.actiefBezig, false);
});

test('bepaalStatus: gewone statussen en onbekende tekst (nooit gokken)', () => {
  assert.equal(T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: '' }).status, 'concept_wacht');
  assert.equal(T.bepaalStatus({ status: 'Gesprek gepland' }, { verstuurdOp: '' }).status, 'gesprek_gepland');

  const onbekendI = T.bepaalStatus({ status: 'Concept – wacht op OK' }, { verstuurdOp: 'Misschien later eens bellen' });
  assert.equal(onbekendI.status, 'aandacht');
  assert.equal(onbekendI.groep, 'aandacht');
  assert.equal(onbekendI.onbekendeTekst, 'Misschien later eens bellen');

  const onbekendS = T.bepaalStatus({ status: 'Wacht op tante' }, { verstuurdOp: '' });
  assert.equal(onbekendS.status, 'aandacht');
  assert.equal(onbekendS.onbekendeTekst, 'Wacht op tante');
});

// --- Stap 2: Afwijkende koppen ---
test('controleerKoppen: accepteert echte koppen en zet alleenLezen bij afwijking', () => {
  assert.equal(T.controleerKoppen('Goedkeuren', [KOP_GOED]).ok, true);
  assert.equal(T.controleerKoppen('Sollicitaties', [KOP_SOLL]).ok, true);
  assert.equal(T.controleerKoppen('Logboek', [KOP_LOG]).ok, true);

  const fout = [...KOP_GOED];
  fout[4] = 'Verkeerde kolom';
  const r = T.controleerKoppen('Goedkeuren', [fout]);
  assert.equal(r.ok, false);
  assert.equal(r.alleenLezen, true);
});

// --- Stap 2: Noodstop ---
test('leesNoodstop: alleen exact "NEE" laat schrijven toe; JA, leeg, kleine letters of onleesbaar blokkeren', () => {
  assert.equal(T.leesNoodstop([['NOODSTOP', 'NEE']]).magSchrijven, true);
  assert.equal(T.leesNoodstop([['NOODSTOP', 'JA']]).magSchrijven, false);
  assert.equal(T.leesNoodstop([['NOODSTOP', '']]).magSchrijven, false);
  assert.equal(T.leesNoodstop([['NOODSTOP', 'nee']]).magSchrijven, false);
  assert.equal(T.leesNoodstop([]).magSchrijven, false);
  assert.equal(T.leesNoodstop(null).magSchrijven, false);
});

// --- Stap 2: Twee rijen met hetzelfde ID & veranderde rij ---
test('zoekRij en controleerVoorSchrijven: stopt bij twee rijen met zelfde ID zonder soort, werkt wel met soort', () => {
  const tabRijen = [
    KOP_GOED,
    ['FALSE', '40', 'Alfa NV', 'Admin', 'https://x.example/1', '', '', 'tekst', '', 'Sollicitatie', '', '', '4', '', 'FALSE'],
    ['FALSE', '40', 'Alfa NV', 'Admin', 'https://x.example/1', '', '', 'opvolg', '', 'Opvolgmail', 'th1', '', '', '', 'FALSE'],
  ];
  const parsed = T.parseGoedkeuren(tabRijen);
  const zonderSoort = T.zoekRij(parsed, { id: '40', bedrijf: 'Alfa NV' });
  assert.equal(zonderSoort.ok, false);
  assert.equal(zonderSoort.reden, 'meerdere_rijen');
  assert.equal(zonderSoort.aantal, 2);

  const metSoort = T.controleerVoorSchrijven({
    noodstopRijen: [['NOODSTOP', 'NEE']],
    tabNaam: 'Goedkeuren',
    tabRijen,
    zoekSleutel: { id: '40', bedrijf: 'Alfa NV', soort: 'Opvolgmail' },
    verwachtRecord: parsed[1],
  });
  assert.equal(metSoort.ok, true);
  assert.equal(metSoort.rijNr, 3);
});

test('controleerVoorSchrijven: blokkeert bij veranderde rij of actieve BEZIG van andere AI', () => {
  const tabRijen = [
    KOP_GOED,
    ['FALSE', '55', 'Beta BV', 'IT Support', 'https://x.example/5', '', '', 'tekst', 'CONCEPT KLAAR 2026-12-26 09:00 Claude', 'Sollicitatie', '', '', '4', '', 'FALSE'],
  ];
  const oudSnapshot = { id: '55', bedrijf: 'Beta BV', functie: 'IT Support', ok: false, verstuurdOp: '', soort: 'Sollicitatie', aiMagVersturen: false };
  const veranderd = T.controleerVoorSchrijven({
    noodstopRijen: [['NOODSTOP', 'NEE']],
    tabNaam: 'Goedkeuren',
    tabRijen,
    zoekSleutel: { id: '55', bedrijf: 'Beta BV', soort: 'Sollicitatie' },
    verwachtRecord: oudSnapshot,
  });
  assert.equal(veranderd.ok, false);
  assert.equal(veranderd.reden, 'rij_veranderd');

  const bezigRijen = [
    KOP_GOED,
    ['FALSE', '56', 'Gamma NV', 'Planner', 'https://x.example/6', '', '', 'tekst', 'BEZIG 2026-12-26 11:30 Claude', 'Sollicitatie', '', '', '4', '', 'FALSE'],
  ];
  const bezigCheck = T.controleerVoorSchrijven({
    noodstopRijen: [['NOODSTOP', 'NEE']],
    tabNaam: 'Goedkeuren',
    tabRijen: bezigRijen,
    zoekSleutel: { id: '56', bedrijf: 'Gamma NV', soort: 'Sollicitatie' },
    eigenNaam: 'JobHunter',
    nuMs: new Date('2026-12-26T12:00:00').getTime(),
  });
  assert.equal(bezigCheck.ok, false);
  assert.equal(bezigCheck.reden, 'bezig_door_ander');
});

// --- Stap 2: Formuletekst, lege rijen, nieuwId en dubbels ---
test('veiligeCelWaarde: maakt formuletekst onschadelijk', () => {
  assert.equal(T.veiligeCelWaarde('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(T.veiligeCelWaarde('+32 492 00 00 00'), "'+32 492 00 00 00");
  assert.equal(T.veiligeCelWaarde('-100'), "'-100");
  assert.equal(T.veiligeCelWaarde('@admin'), "'@admin");
  assert.equal(T.veiligeCelWaarde('Gewone tekst'), 'Gewone tekst');
});

test('eersteLegeRij negeert selectievakjes en nieuwId neemt hoogste van beide tabs + 1', () => {
  const goed = [
    KOP_GOED,
    ['FALSE', '14', 'Bedrijf A'],
    ['FALSE', '', '', '', '', '', '', '', '', '', '', '', '', '', 'FALSE'],
  ];
  const soll = [
    KOP_SOLL,
    ['18', '2026-12-25', 'Bedrijf B'],
  ];
  assert.equal(T.eersteLegeRij(goed, 1, 2), 3);
  assert.equal(T.nieuwId(soll, goed), 19);
});

test('vindDubbel: vindt dubbels op vacaturenummer, URL en bedrijf + gelijkende titel', () => {
  const bestaand = [
    { id: '1', bedrijf: 'Voorbeeld NV', functie: 'Administratief medewerker planning', link: 'https://www.vdab.be/vindeenjob/vacatures/75224159/admin' },
    { id: '2', bedrijf: 'Onbekend (uitzend)', functie: 'Magazijnier', link: 'https://accentjobs.be/nl/vacature/magazijnier-123456' },
  ];
  // Zelfde VDAB-nummer
  assert.ok(T.vindDubbel({ bedrijf: 'Andere naam', titel: 'Iets anders', url: 'https://vdab.be/vindeenjob/vacatures/75224159' }, bestaand));
  // Zelfde bedrijf (zonder NV) + sterk gelijkende titel
  assert.ok(T.vindDubbel({ bedrijf: 'Voorbeeld', titel: 'Administratief medewerker planning (m/v/x)', url: 'https://andere.example/99' }, bestaand));
  // Geen valse dubbel bij Onbekend + andere link
  assert.equal(T.vindDubbel({ bedrijf: 'Onbekend (ander kantoor)', titel: 'Magazijnier', url: 'https://andere.example/88' }, bestaand), null);
});
