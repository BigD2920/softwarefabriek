import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  filterItems,
  formatBrief,
  formatDeadline,
  formatGemeente,
  formatKanaal,
  formatLoon,
  formatReistijd,
  formatScore,
  formatSyncToestand,
  maakBeslisWachtrij,
  magGoedkeuren,
  sorteerBesteEerst,
  veiligeLink,
} from '../logica.js';

const require = createRequire(import.meta.url);
const { maakNepBron, verzonnenItems } = require('../../mobiel/sync/nep-bron.js');

function maakNepKlok() {
  let nu = 0;
  let teller = 0;
  const taken = new Map();
  return {
    zetTimeout(fn, ms) {
      const id = ++teller;
      taken.set(id, { id, op: nu + ms, fn });
      return id;
    },
    wisTimeout(id) {
      taken.delete(id);
    },
    async spoel(ms) {
      nu += ms;
      const klaar = [...taken.values()].filter((t) => t.op <= nu).sort((a, b) => a.op - b.op);
      for (const t of klaar) {
        if (!taken.has(t.id)) continue;
        taken.delete(t.id);
        await t.fn();
      }
    },
    aantalOpen: () => taken.size,
  };
}

test('sorteerBesteEerst: hoogste score eerst, dan vroegste deadline, dan kortste reistijd, zonder score onderaan', () => {
  const lijst = [
    { id: 'zonder-score-ver', score: null, deadline: '2027-01-05', reistijd_min: 40 },
    { id: 'laag', score: 6, deadline: '2027-01-01', reistijd_min: 10 },
    { id: 'hoog-laat', score: 8, deadline: '2027-01-20', reistijd_min: 10 },
    { id: 'hoog-vroeg-ver', score: 8, deadline: '2027-01-10', reistijd_min: 35 },
    { id: 'hoog-vroeg-dichtbij', score: 8, deadline: '2027-01-10', reistijd_min: 15 },
    { id: 'zonder-score-dichtbij', score: undefined, deadline: '2027-01-05', reistijd_min: 12 },
  ];
  const kopie = JSON.stringify(lijst);
  const gesorteerd = sorteerBesteEerst(lijst);

  assert.equal(JSON.stringify(lijst), kopie, 'originele lijst blijft ongewijzigd');
  assert.deepEqual(
    gesorteerd.map((x) => x.id),
    [
      'hoog-vroeg-dichtbij',
      'hoog-vroeg-ver',
      'hoog-laat',
      'laag',
      'zonder-score-dichtbij',
      'zonder-score-ver',
    ],
  );
});

test('ontbrekende score, reistijd, brief, loon en link tonen duidelijke tekst en nooit null of undefined', () => {
  const leeg = {
    id: 'x1',
    titel: 'Administratief bediende',
    bedrijf: null,
    gemeente: null,
    reistijd_min: null,
    loon_van: null,
    loon_tot: undefined,
    kanaal: 'Mail',
    score: null,
    deadline: null,
    brief: '   \n  ',
    link: 'javascript:alert(1)',
  };

  assert.deepEqual(formatScore(leeg), { bekend: false, tekst: 'score onbekend', klasse: 'onbekend' });
  assert.equal(formatReistijd(leeg), 'reistijd onbekend');
  assert.equal(formatGemeente(leeg), 'gemeente onbekend');
  assert.equal(formatLoon(leeg), 'loon onbekend');
  assert.equal(formatDeadline(leeg), 'geen deadline');
  assert.equal(formatKanaal(leeg), 'Mail');
  assert.deepEqual(formatBrief(leeg), { heeftBrief: false, tekst: 'nog geen mail' });
  assert.equal(veiligeLink(leeg.link), null);
  assert.equal(veiligeLink('https://example.invalid/v/1'), 'https://example.invalid/v/1');

  // Mail zonder brief schakelt Goedkeuren uit bij kanaal Mail
  const checkMail = magGoedkeuren(leeg);
  assert.equal(checkMail.mag, false);
  assert.match(checkMail.reden, /Nog geen mail/i);

  // Brief met regeleinden blijft exact bewaard
  const metBrief = { ...leeg, brief: 'Beste,\n\nHierbij mijn sollicitatie.\n\nVriendelijke groeten' };
  assert.deepEqual(formatBrief(metBrief), {
    heeftBrief: true,
    tekst: 'Beste,\n\nHierbij mijn sollicitatie.\n\nVriendelijke groeten',
  });
  assert.equal(magGoedkeuren(metBrief).mag, true);

  // Niet-Mail kanaal zonder brief mag nog wel goedgekeurd worden
  assert.equal(magGoedkeuren({ ...leeg, kanaal: 'Formulier' }).mag, true);
});

test('filterItems werkt met Item-vorm uit mobiel/sync/nep-bron.js', () => {
  const items = verzonnenItems();
  const standaard = filterItems(items);
  assert.deepEqual(standaard.map((x) => x.id), ['demo-103', 'demo-101', 'demo-102']);

  const dichtbij = filterItems(items, { reistijdMax: 25 });
  assert.deepEqual(dichtbij.map((x) => x.id), ['demo-103', 'demo-101']);

  const hoogLoon = filterItems(items, { loonMin: 2400 });
  assert.deepEqual(hoogLoon.map((x) => x.id), ['demo-101']);

  const kanaal = filterItems(items, { kanaal: 'SITE' });
  assert.deepEqual(kanaal.map((x) => x.id), ['demo-101']);
});

test('twee snelle beslissingen na elkaar: pas na 10s opslaan en ongedaan maken herstelt precies de juiste vacature', async () => {
  const klok = maakNepKlok();
  const opgeslagen = [];
  const bron = maakNepBron();
  await bron.lees();

  const origineleBeslis = bron.beslis.bind(bron);
  const bronSpy = {
    ...bron,
    async beslis(id, keuze) {
      opgeslagen.push({ id, keuze });
      return origineleBeslis(id, keuze);
    },
  };

  const items = verzonnenItems();
  const a = items[0]; // demo-101
  const b = items[2]; // demo-103

  const wachtrij = maakBeslisWachtrij({
    bron: bronSpy,
    wachttijdMs: 10_000,
    zetTimeout: klok.zetTimeout,
    wisTimeout: klok.wisTimeout,
  });

  // Twee snelle beslissingen 1 seconde na elkaar
  wachtrij.plan(a, 'goedkeuren');
  await klok.spoel(1_000);
  wachtrij.plan(b, 'afwijzen');

  assert.equal(opgeslagen.length, 0, 'nog niets opgeslagen binnen 10 seconden');
  assert.deepEqual(wachtrij.wachtendeLijst().map((x) => x.id), ['demo-101', 'demo-103']);

  // Maak precies de eerste (demo-101) ongedaan
  const hersteld = wachtrij.ongedaanMaken('demo-101');
  assert.equal(hersteld.ok, true);
  assert.equal(hersteld.id, 'demo-101');
  assert.deepEqual(wachtrij.wachtendeLijst().map((x) => x.id), ['demo-103']);

  // Na nog 9 seconden (10s voor A, 9s voor B): nog steeds niets opgeslagen
  await klok.spoel(9_000);
  assert.equal(opgeslagen.length, 0, 'demo-101 werd geannuleerd, demo-103 is pas op 9s');

  // Na nog 1 seconde (10s voor B): alleen demo-103 wordt opgeslagen
  await klok.spoel(1_000);
  assert.deepEqual(opgeslagen, [{ id: 'demo-103', keuze: 'afwijzen' }]);
  assert.equal(wachtrij.wachtendeLijst().length, 0);
});

test('Later slaat nooit op bij de bron en kan ook ongedaan gemaakt worden', async () => {
  const klok = maakNepKlok();
  let aanroepen = 0;
  const wachtrij = maakBeslisWachtrij({
    bron: { async beslis() { aanroepen += 1; return { ok: true }; } },
    wachttijdMs: 10_000,
    zetTimeout: klok.zetTimeout,
    wisTimeout: klok.wisTimeout,
  });

  const item = verzonnenItems()[0];
  wachtrij.plan(item, 'later');
  assert.equal(wachtrij.laterIds().has(item.id), true);
  await klok.spoel(10_000);
  assert.equal(aanroepen, 0, 'Later schrijft nooit naar de bron');
  assert.equal(wachtrij.laterIds().has(item.id), true);

  wachtrij.wisLater();
  assert.equal(wachtrij.laterIds().size, 0);
});

test('VERANDERD en noodstop: niets opslaan en duidelijke uitleg tonen', async () => {
  const klok = maakNepKlok();
  const fouten = [];
  const bron = maakNepBron();
  await bron.lees();
  // Maak demo-101 eerst al afgewezen zodat goedkeuren VERANDERD geeft
  await bron.beslis('demo-101', 'afwijzen');

  let noodstopAan = false;
  const wachtrij = maakBeslisWachtrij({
    bron,
    wachttijdMs: 10_000,
    zetTimeout: klok.zetTimeout,
    wisTimeout: klok.wisTimeout,
    isGeblokkeerd: () => ({ geblokkeerd: noodstopAan, reden: noodstopAan ? 'Noodstop actief.' : '' }),
    opFout: (f) => fouten.push(f),
  });

  // VERANDERD
  wachtrij.plan(verzonnenItems()[0], 'goedkeuren');
  await klok.spoel(10_000);
  assert.equal(fouten.length, 1);
  assert.equal(fouten[0].code, 'VERANDERD');
  assert.equal(fouten[0].item.status, 'afgewezen');

  // Noodstop aangezet tijdens de 10 seconden -> blokkeert opslag voordat bron.beslis aangeroepen wordt
  wachtrij.plan(verzonnenItems()[2], 'goedkeuren');
  noodstopAan = true;
  await klok.spoel(10_000);
  assert.equal(fouten.length, 2);
  assert.equal(fouten[1].code, 'NOODSTOP');
  assert.match(fouten[1].uitleg, /Noodstop/i);

  // Sync-toestanden
  assert.equal(formatSyncToestand({ toestand: 'gelijk' }).label, 'Gelijk');
  assert.equal(formatSyncToestand({ toestand: 'bezig' }).label, 'Bezig');
  assert.equal(formatSyncToestand({ toestand: 'wachtrij', aantal: 2 }).label, 'Wachtrij (2)');
  assert.match(formatSyncToestand({ toestand: 'fout', code: 'VERANDERD' }).uitleg, /aangepast/i);
  assert.equal(formatSyncToestand({ toestand: 'gelijk' }, { noodstop: true }).label, 'Noodstop');
});

test('regressies: gelijke ontbrekende deadlines sorteren op reistijd, offline in_wachtrij blijft verborgen, versie-wijziging tijdens 10s annuleert en ALLEEN_LEZEN blijft apart', async () => {
  // 1. Gelijke ontbrekende deadlines mogen Infinity-Infinity=NaN niet teruggeven, maar vallen terug op reistijd
  const zonderDeadlines = sorteerBesteEerst([
    { id: 'ver', score: 7, deadline: null, reistijd_min: 45 },
    { id: 'dichtbij', score: 7, deadline: null, reistijd_min: 12 },
  ]);
  assert.deepEqual(zonderDeadlines.map((x) => x.id), ['dichtbij', 'ver']);

  // 2. Offline in_wachtrij houdt de kaart verborgen na de 10s-timer tot de wachtrij leeg is
  const klok = maakNepKlok();
  const bronOffline = maakNepBron({ offline: true });
  await bronOffline.lees();
  const w1 = maakBeslisWachtrij({
    bron: bronOffline,
    wachttijdMs: 10_000,
    zetTimeout: klok.zetTimeout,
    wisTimeout: klok.wisTimeout,
  });
  const item = verzonnenItems()[0];
  w1.plan(item, 'goedkeuren');
  await klok.spoel(10_000);
  assert.equal(w1.wachtendeLijst().length, 0, 'undo verdwijnt na 10s');
  assert.equal(w1.verborgenIds().has(item.id), true, 'kaart blijft verborgen zolang in bron-wachtrij');
  w1.synchroniseerBronWachtrij(0);
  assert.equal(w1.verborgenIds().has(item.id), false);

  // 3. Versie verandert tijdens 10s -> annuleer met VERANDERD zonder bron.beslis aan te roepen en zonder het oude v1-item terug te schrijven
  const fouten = [];
  let beslisAanroepen = 0;
  const actueleItems = [{ ...item, titel: 'Oude stand', versie: 'nep-1' }];
  const w2 = maakBeslisWachtrij({
    bron: { async beslis() { beslisAanroepen += 1; return { ok: true }; } },
    wachttijdMs: 10_000,
    zetTimeout: klok.zetTimeout,
    wisTimeout: klok.wisTimeout,
    huidigeVersie: (id) => actueleItems.find((x) => x.id === id)?.versie ?? null,
    opFout: (f) => {
      fouten.push(f);
      if (f.code === 'VERANDERD' && f.item) {
        const idx = actueleItems.findIndex((x) => x.id === f.item.id);
        if (idx >= 0) actueleItems[idx] = f.item;
      }
    },
  });
  w2.plan(actueleItems[0], 'goedkeuren');
  // Intussen vernieuwde de lijst met v2
  actueleItems[0] = { ...item, titel: 'Nieuwe stand', versie: 'nep-2' };
  await klok.spoel(10_000);
  assert.equal(beslisAanroepen, 0);
  assert.equal(fouten[0]?.code, 'VERANDERD');
  assert.equal(fouten[0]?.item ?? null, null, 'lokale VERANDERD mag het oude v1-item niet teruggeven');
  assert.equal(actueleItems[0].versie, 'nep-2', 'nieuwe versie blijft behouden');
  assert.equal(actueleItems[0].titel, 'Nieuwe stand', 'nieuwe titel blijft behouden');

  // 4. Alleen-lezen geeft ALLEEN_LEZEN terug, niet NOODSTOP
  const w3 = maakBeslisWachtrij({
    bron: { async beslis() { return { ok: true }; } },
    isGeblokkeerd: () => ({ geblokkeerd: true, code: 'ALLEEN_LEZEN', reden: 'Alleen lezen.' }),
    opFout: (f) => fouten.push(f),
  });
  w3.plan(item, 'goedkeuren');
  assert.equal(fouten.at(-1)?.code, 'ALLEEN_LEZEN');

  // 5. heeftOnopgeslagen() is alleen true voor echte openstaande beslissingen (niet voor Later)
  const klok5 = maakNepKlok();
  const w5 = maakBeslisWachtrij({
    bron: { async beslis() { return { ok: true }; } },
    wachttijdMs: 10_000,
    zetTimeout: klok5.zetTimeout,
    wisTimeout: klok5.wisTimeout,
  });
  assert.equal(w5.heeftOnopgeslagen(), false);
  w5.plan(item, 'later');
  assert.equal(w5.heeftOnopgeslagen(), false, 'Later hoeft niet te waarschuwen bij sluiten');
  w5.ongedaanMaken(item.id);
  w5.plan(item, 'goedkeuren');
  assert.equal(w5.heeftOnopgeslagen(), true, 'wachtende goedkeuring telt als onopgeslagen');
  w5.ongedaanMaken(item.id);
  assert.equal(w5.heeftOnopgeslagen(), false, 'na ongedaan maken niets meer onopgeslagen');
  w5.plan(item, 'afwijzen');
  await klok5.spoel(10_000);
  assert.equal(w5.heeftOnopgeslagen(), false, 'na opslaan niets meer onopgeslagen');
});

test('snelle afwijsreden verstuurt direct met notitie en ongedaan maken annuleert zonder netwerkverzoek (#591)', async () => {
  const { AFWIJS_REDENEN, maakBeslisWachtrij } = await import('../logica.js');
  assert.deepEqual([...AFWIJS_REDENEN], ['Te ver', 'Loon te laag', 'Verkeerde rol', 'Anders']);

  const aanroepen = [];
  const timers = new Map();
  let nextTimer = 1;
  const wachtrij = maakBeslisWachtrij({
    bron: {
      beslis: async (id, keuze, extra) => {
        aanroepen.push({ id, keuze, extra });
        return { ok: true, item: { id, status: 'overgeslagen' } };
      },
    },
    wachttijdMs: 5000,
    zetTimeout: (fn) => { const tid = nextTimer++; timers.set(tid, fn); return tid; },
    wisTimeout: (tid) => { timers.delete(tid); },
  });

  // 1. Mis-tik: ongedaan maken binnen venster verstuurt niets
  wachtrij.plan({ id: 'v1', titel: 'Rol A', versie: '1' }, 'afwijzen');
  assert.equal(wachtrij.ongedaanMaken('v1').ok, true);
  assert.equal(aanroepen.length, 0);
  assert.equal(timers.size, 0);

  // 2. Tik op reden-chip verstuurt direct met notitie
  wachtrij.plan({ id: 'v2', titel: 'Rol B', versie: '1' }, 'afwijzen');
  const bevestigd = wachtrij.bevestigMetReden('v2', 'Te ver');
  assert.equal(bevestigd.ok, true);
  assert.equal(timers.size, 0);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(aanroepen.length, 1);
  assert.deepEqual(aanroepen[0], { id: 'v2', keuze: 'afwijzen', extra: { notitie: 'Te ver' } });
});
