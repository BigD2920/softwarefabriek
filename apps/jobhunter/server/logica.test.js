'use strict';
/* Node-tests voor de JobHunter-serverlogica (J1, issue #462). Alleen verzonnen gegevens. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('./logica.js');

const KOP_G = ['Oké?', 'Nee?', 'Nr', 'Organisatie', 'Rol', 'Soort', 'Brief', 'Link', 'Verzonden', 'Stad', 'Reistijd', 'Loon van', 'Loon tot', 'Kanaal', 'Score', 'Deadline', 'Waarom', 'AI mag versturen'];
const KOP_S = ['Nr', 'Organisatie', 'Stand', 'Rol', 'Aantekeningen'];
const KOP_L = ['Tijd', 'Door', 'Daad', 'Nr', 'Bijzonderheden', 'Uitkomst', 'Bewijs'];

const KOPPEN = {
  goedkeuren: {
    goedkeuring: 'Oké?', afwijzing: 'Nee?', id: 'Nr', bedrijf: 'Organisatie', soort: 'Soort', verstuurd_op: 'Verzonden',
    functie: 'Rol', brief: 'Brief', link: 'Link', gemeente: 'Stad', reistijd_min: 'Reistijd', loon_van: 'Loon van',
    loon_tot: 'Loon tot', kanaal: 'Kanaal', score: 'Score', deadline: 'Deadline', waarom: 'Waarom',
  },
  sollicitaties: { id: 'Nr', bedrijf: 'Organisatie', status: 'Stand', functie: 'Rol', notities: 'Aantekeningen' },
  logboek: { tijdstip: 'Tijd', wie: 'Door', actie: 'Daad', sollicitatie_id: 'Nr', details: 'Bijzonderheden', resultaat: 'Uitkomst', bewijs: 'Bewijs' },
};

function rij(kop, waarden) {
  return kop.map((k) => (waarden[k] !== undefined ? waarden[k] : ''));
}

function basisRij(extra) {
  return rij(KOP_G, Object.assign({
    'Oké?': false, 'Nee?': false, 'Nr': '101', 'Organisatie': 'Voorbeeld BV', 'Rol': 'Magazijnmedewerker',
    'Soort': 'Sollicitatie', 'Brief': 'Beste brief', 'Link': 'https://example.invalid/v/1', 'Verzonden': '',
    'Stad': 'Gent', 'Reistijd': 25, 'Loon van': 2400, 'Loon tot': 2800, 'Kanaal': 'site', 'Score': 7,
    'Deadline': '2027-01-15', 'Waarom': 'netjes', 'AI mag versturen': false,
  }, extra || {}));
}

function basisBladen() {
  return { Goed: [KOP_G.slice(), basisRij()], Sol: [KOP_S.slice()], Log: [KOP_L.slice()] };
}

function standaardProps(extra) {
  return Object.assign({
    SLEUTEL: 'goed-123', SPREADSHEET_ID: 'test-id', NOODSTOP_CEL: 'Stop!B1',
    BLAD_GOEDKEUREN: 'Goed', BLAD_SOLLICITATIES: 'Sol', BLAD_LOGBOEK: 'Log',
    KOLOMMEN: JSON.stringify(KOPPEN), TIJDZONE: 'Europe/Brussels', AI_NAAM: 'JobHunter',
  }, extra || {});
}

function maakOmgeving(opts) {
  const o = opts || {};
  const bladen = o.bladen || basisBladen();
  const state = {
    props: standaardProps(o.props),
    noodstop: Object.prototype.hasOwnProperty.call(o, 'noodstop') ? o.noodstop : 'uit',
    cache: new Map(),
    writes: 0,
    writesLog: [],
    nu: o.nu || Date.parse('2026-12-28T09:00:00Z'),
    kapot: o.kapot || {},
    terugFout: !!o.terugFout,
    logFout: !!o.logFout,
  };
  const kloon = (x) => JSON.parse(JSON.stringify(x));
  const env = {
    state,
    bladen,
    eigenschappen: () => Object.assign({}, state.props),
    leesCel: () => { if (state.noodstop === 'GOOI') throw new Error('kapot'); return state.noodstop; },
    leesBlad: (naam) => {
      if (state.kapot[naam]) throw new Error('kapot blad');
      if (!bladen[naam]) throw new Error('geen blad');
      return kloon(bladen[naam]);
    },
    schrijfCel: (naam, rijNr, kolomNr, waarde) => {
      state.writes++;
      state.writesLog.push({ naam, rijNr, kolomNr, waarde });
      bladen[naam][rijNr - 1][kolomNr - 1] = waarde;
    },
    leesCelTerug: (naam, rijNr, kolomNr) => (state.terugFout ? 'FOUT' : bladen[naam][rijNr - 1][kolomNr - 1]),
    voegRijToe: (naam, waarden) => {
      if (state.logFout) throw new Error('logboek kapot');
      bladen[naam].push(waarden.slice());
    },
    getEigenschap: (naam) => (Object.prototype.hasOwnProperty.call(state.props, naam) ? state.props[naam] : null),
    setEigenschap: (naam, waarde) => { state.props[naam] = String(waarde); },
    verwijderEigenschap: (naam) => { delete state.props[naam]; },
    lijstEigenschappen: (prefix) => {
      const uit = {};
      for (const k of Object.keys(state.props)) if (k.indexOf(prefix) === 0) uit[k] = state.props[k];
      return uit;
    },
    cacheGet: (k) => {
      const x = state.cache.get(k);
      if (!x) return null;
      if (state.nu >= x.tot) { state.cache.delete(k); return null; }
      return x.v;
    },
    cacheSet: (k, v, s) => { state.cache.set(k, { v: String(v), tot: state.nu + s * 1000 }); },
    cacheVerwijder: (k) => { state.cache.delete(k); },
    formatteerTijd: (ms, patroon) => {
      const iso = new Date(ms).toISOString();
      return patroon.replace('yyyy-MM-dd', iso.slice(0, 10)).replace('HH:mm:ss', iso.slice(11, 19)).replace('HH:mm', iso.slice(11, 16));
    },
    nuMs: () => state.nu,
  };
  env.post = (body) => L.verwerkVerzoek(typeof body === 'string' ? body : JSON.stringify(body), env);
  env.lijst = (extra) => env.post(Object.assign({ sleutel: 'goed-123', actie: 'lijst' }, extra || {}));
  env.beslis = (item, keuze, extra) => env.post(Object.assign({
    sleutel: 'goed-123', actie: 'beslis', verzoek_id: 'vz-1', id: item.id, soort: item.soort,
    bedrijf: item.bedrijf, versie: item.versie, keuze,
  }, extra || {}));
  return env;
}

function eersteItem(env) {
  const r = env.lijst();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(r.items.length >= 1);
  return r.items[0];
}

// ---------- lijst en status ----------

test('lijst geeft het vaste antwoordcontract met getypeerde velden en nooit gegokte waarden', () => {
  const env = maakOmgeving();
  const r = env.lijst();
  assert.equal(r.ok, true);
  assert.equal(r.noodstop, false);
  assert.match(r.gelezen_op, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(r.alleen_lezen, undefined);
  const it = r.items[0];
  assert.deepEqual(Object.keys(it), ['id', 'soort', 'versie', 'titel', 'bedrijf', 'gemeente', 'reistijd_min', 'loon_van', 'loon_tot', 'kanaal', 'score', 'deadline', 'status', 'brief', 'link', 'notitie', 'geschiedenis']);
  assert.equal(it.id, '101');
  assert.equal(it.soort, 'Sollicitatie');
  assert.equal(it.titel, 'Magazijnmedewerker');
  assert.equal(it.bedrijf, 'Voorbeeld BV');
  assert.equal(it.gemeente, 'Gent');
  assert.equal(it.reistijd_min, 25);
  assert.equal(it.loon_van, 2400);
  assert.equal(it.loon_tot, 2800);
  assert.equal(it.kanaal, 'site');
  assert.equal(it.score, 7);
  assert.equal(it.deadline, '2027-01-15');
  assert.equal(it.status, 'concept_wacht');
  assert.equal(it.brief, 'Beste brief');
  assert.equal(it.link, 'https://example.invalid/v/1');
  assert.equal(it.notitie, 'netjes');
  assert.deepEqual(it.geschiedenis, []);
  assert.match(it.versie, /^v1-[0-9a-f]+$/);
});

test('lege velden en niet-numerieke waarden worden null, nooit een gok', () => {
  const bladen = basisBladen();
  bladen.Goed[1] = basisRij({ 'Stad': '', 'Reistijd': 'ongeveer een uur', 'Loon van': '', 'Score': '', 'Deadline': '', 'Brief': '', 'Link': '', 'Waarom': '', 'Rol': '' });
  const it = eersteItem(maakOmgeving({ bladen }));
  assert.equal(it.gemeente, null);
  assert.equal(it.reistijd_min, null);
  assert.equal(it.loon_van, null);
  assert.equal(it.score, null);
  assert.equal(it.deadline, null);
  assert.equal(it.brief, null);
  assert.equal(it.link, null);
  assert.equal(it.notitie, null);
  assert.equal(it.titel, null);
});

test('getallen met komma, euroteken en duizendtallen worden goed gelezen', () => {
  assert.equal(L.parseGetal('2.500,50'), 2500.5);
  assert.equal(L.parseGetal('€ 1.234,5'), 1234.5);
  assert.equal(L.parseGetal(42), 42);
  assert.equal(L.parseGetal('12'), 12);
  assert.equal(L.parseGetal('twaalf'), null);
  assert.equal(L.parseGetal(''), null);
  assert.equal(L.parseGetal(null), null);
});

test('bepaalsStatus dekt de varianten en gokt nooit bij onbekende tekst', () => {
  const nu = Date.parse('2026-12-28T09:00:00Z');
  assert.equal(L.bepaalStatus({ verstuurdOp: '2026-12-27 14:00', nuMs: nu }).status, 'verstuurd');
  assert.equal(L.bepaalStatus({ verstuurdOp: 'Annie vult zelf in - formulier', nuMs: nu }).status, 'zelf_invullen');
  assert.equal(L.bepaalStatus({ verstuurdOp: 'NIET VERSTUURD - dubbel', nuMs: nu }).status, 'niet_verstuurd');
  assert.equal(L.bepaalStatus({ verstuurdOp: 'Vervallen - offline', nuMs: nu }).status, 'vervallen');
  assert.equal(L.bepaalStatus({ verstuurdOp: 'CONCEPT KLAAR 2026-12-27 10:00', nuMs: nu }).status, 'concept_klaar');
  assert.equal(L.bepaalStatus({ verstuurdOp: 'BEZIG 2026-12-28 08:00 AndereAI', nuMs: nu }).status, 'bezig');
  assert.equal(L.bepaalStatus({ verstuurdOp: 'BEZIG 2026-12-20 08:00 AndereAI', nuMs: nu }).status, 'bezig_verlopen');
  assert.equal(L.bepaalStatus({ verstuurdOp: 'Zomaar wat', nuMs: nu }).status, 'aandacht');
  assert.equal(L.bepaalStatus({ solStatusTekst: 'Afgewezen', verstuurdOp: '2026-12-27 14:00', nuMs: nu }).status, 'afgewezen');
  assert.equal(L.bepaalStatus({ solStatusTekst: 'Onbekende stand', nuMs: nu }).status, 'aandacht');
  assert.equal(L.bepaalStatus({ goedkeuring: true, nuMs: nu }).status, 'goedgekeurd');
  assert.equal(L.bepaalStatus({ afwijzing: true, nuMs: nu }).status, 'afgewezen');
  assert.equal(L.bepaalStatus({ goedkeuring: true, afwijzing: true, nuMs: nu }).status, 'aandacht');
  assert.equal(L.bepaalStatus({ nuMs: nu }).status, 'concept_wacht');
  assert.equal(L.bepaalStatus({ solStatusTekst: 'In behandeling', statusAntwoord: 'In behandeling', nuMs: nu }).status, 'antwoord_ontvangen');
});

// ---------- noodstop ----------

test('noodstop alleen exact "uit" (met witruimte) laat schrijven toe; lijst blijft lezen', () => {
  const env = maakOmgeving({ noodstop: '  uit  ' });
  const r = env.lijst();
  assert.equal(r.noodstop, false);
  assert.equal(r.alleen_lezen, undefined);
  assert.equal(L.noodstopIsUit('uit'), true);
  assert.equal(L.noodstopIsUit(' uit '), true);
  assert.equal(L.noodstopIsUit('UIT'), false);
  assert.equal(L.noodstopIsUit('ja'), false);
  assert.equal(L.noodstopIsUit(''), false);
  assert.equal(L.noodstopIsUit(null), false);
});

test('noodstop aan, leeg of onleesbaar: lijst zegt alleen_lezen, beslis geeft NOODSTOP zonder wijziging', () => {
  for (const waarde of ['ja', '', 'NEE', 'GOOI']) {
    const env = maakOmgeving({ noodstop: waarde });
    const r = env.lijst();
    assert.equal(r.ok, true);
    assert.equal(r.noodstop, true, `waarde ${JSON.stringify(waarde)}`);
    assert.equal(r.alleen_lezen, true);
    assert.ok(r.melding && r.melding.length > 0);
    assert.equal(r.items.length, 1);
    const it = r.items[0];
    const antwoord = env.beslis(it, 'goedkeuren');
    assert.equal(antwoord.ok, false);
    assert.equal(antwoord.code, 'NOODSTOP');
    assert.equal(env.state.writes, 0);
    assert.equal(env.bladen.Goed[1][0], false);
    const log = env.bladen.Log[env.bladen.Log.length - 1];
    assert.match(log[4], /^NOODSTOP:/);
    assert.equal(log[5], 'geweigerd: NOODSTOP');
  }
});

// ---------- sleutel en snelheidslimiet ----------

test('verkeerde of ontbrekende sleutel geeft exact alleen SLEUTEL, zonder gegevens of details', () => {
  const env = maakOmgeving();
  for (const body of [
    { sleutel: 'fout', actie: 'lijst' },
    { actie: 'lijst' },
    { sleutel: 123, actie: 'beslis' },
    { sleutel: 'goed-1234', actie: 'lijst' },
  ]) {
    const r = env.post(body);
    assert.deepEqual(r, { ok: false, code: 'SLEUTEL' });
  }
  assert.equal(env.bladen.Log.length, 1);
  assert.equal(env.state.writes, 0);
});

test('zonder ingestelde sleutel in de eigenschappen wordt alles geweigerd met SLEUTEL', () => {
  const env = maakOmgeving({ props: { SLEUTEL: '' } });
  assert.deepEqual(env.post({ sleutel: '', actie: 'lijst' }), { ok: false, code: 'SLEUTEL' });
});

test('snelheidslimiet: na veel foute pogingen is ook de juiste sleutel tijdelijk geblokkeerd', () => {
  const env = maakOmgeving();
  for (let i = 0; i < L.MAX_FOUTE_POGINGEN - 1; i++) {
    assert.deepEqual(env.post({ sleutel: 'fout', actie: 'lijst' }), { ok: false, code: 'SLEUTEL' });
  }
  // 9 foute pogingen: juiste sleutel mag nog.
  assert.equal(env.lijst().ok, true);
  for (let i = 0; i < L.MAX_FOUTE_POGINGEN; i++) {
    assert.deepEqual(env.post({ sleutel: 'fout', actie: 'lijst' }), { ok: false, code: 'SLEUTEL' });
  }
  assert.deepEqual(env.lijst(), { ok: false, code: 'SLEUTEL' });
  env.state.nu += L.BLOK_MS + 1;
  assert.equal(env.lijst().ok, true);
});

test('onbekende actie en ongeldige JSON geven FOUT', () => {
  const env = maakOmgeving();
  assert.equal(env.post({ sleutel: 'goed-123', actie: 'weg' }).code, 'FOUT');
  assert.equal(env.post('{kapot').code, 'FOUT');
  assert.equal(env.post('[]').code, 'FOUT');
});

// ---------- koppen, lege en onleesbare bladen ----------

test('afwijkende kolomkop: lijst is alleen lezen met melding, beslis geeft FOUT en schrijft niets', () => {
  const env = maakOmgeving();
  env.bladen.Goed[0][0] = 'Akkoord?';
  const r = env.lijst();
  assert.equal(r.ok, true);
  assert.equal(r.alleen_lezen, true);
  assert.match(r.melding, /Oké\?/);
  assert.equal(r.items.length, 1);
  const it = r.items[0];
  const antwoord = env.beslis(it, 'goedkeuren');
  assert.equal(antwoord.ok, false);
  assert.equal(antwoord.code, 'FOUT');
  assert.equal(env.state.writes, 0);
  assert.equal(env.bladen.Goed[1][0], false);
  assert.equal(env.bladen.Log.length, 2);
});

test('dubbele kolomkop telt als afwijking', () => {
  const env = maakOmgeving();
  env.bladen.Goed[0][KOP_G.length] = 'Oké?';
  const r = env.lijst();
  assert.equal(r.alleen_lezen, true);
  assert.match(r.melding, /2 keer/);
});

test('leeg blad Goedkeuren: lijst geeft geen items en alleen_lezen met melding', () => {
  const bladen = basisBladen();
  bladen.Goed = [];
  const env = maakOmgeving({ bladen });
  const r = env.lijst();
  assert.equal(r.ok, true);
  assert.equal(r.alleen_lezen, true);
  assert.deepEqual(r.items, []);
});

test('onleesbaar blad: lijst en beslis geven FOUT, zonder te schrijven', () => {
  const env = maakOmgeving({ kapot: { Goed: true } });
  const r = env.lijst();
  assert.equal(r.ok, false);
  assert.equal(r.code, 'FOUT');
  const b = env.beslis({ id: '101', soort: 'Sollicitatie', bedrijf: 'Voorbeeld BV', versie: 'v1-x' }, 'goedkeuren');
  assert.equal(b.ok, false);
  assert.equal(b.code, 'FOUT');
  assert.equal(env.state.writes, 0);
});

test('ongeldige KOLOMMEN-configuratie geeft FOUT na geldige sleutel', () => {
  const env = maakOmgeving({ props: { KOLOMMEN: '{geen json' } });
  assert.equal(env.lijst().code, 'FOUT');
  const env2 = maakOmgeving({ props: { KOLOMMEN: JSON.stringify({ goedkeuren: {}, sollicitaties: {}, logboek: {} }) } });
  assert.equal(env2.lijst().code, 'FOUT');
});

// ---------- goedkeuren en afwijzen ----------

test('goedkeuren vinkt alleen de goedkeuringscel aan, laat AI mag versturen staan en logt', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  const r = env.beslis(it, 'goedkeuren');
  assert.equal(r.ok, true);
  assert.equal(r.item.status, 'goedgekeurd');
  assert.notEqual(r.item.versie, it.versie);
  assert.equal(env.bladen.Goed[1][0], true); // Oké?
  assert.equal(env.bladen.Goed[1][1], false); // Nee?
  assert.equal(env.bladen.Goed[1][8], ''); // Verzonden
  assert.equal(env.bladen.Goed[1][KOP_G.indexOf('AI mag versturen')], false);
  assert.equal(env.state.writes, 1);
  assert.equal(env.state.writesLog[0].naam, 'Goed');
  assert.equal(env.state.writesLog[0].waarde, true);
  assert.equal(env.bladen.Log.length, 2);
  const log = env.bladen.Log[1];
  assert.equal(log[1], 'JobHunter');
  assert.equal(log[2], 'goedkeuren');
  assert.equal(log[3], '101');
  assert.equal(log[5], 'ok');
  assert.ok(log[6].startsWith('v1-'));
});

test('afwijzen vinkt alleen de afwijzingscel aan; daarna goedkeuren geeft VERANDERD', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  const r = env.beslis(it, 'afwijzen');
  assert.equal(r.ok, true);
  assert.equal(r.item.status, 'afgewezen');
  assert.equal(env.bladen.Goed[1][1], true);
  assert.equal(env.bladen.Goed[1][0], false);
  assert.equal(env.state.writes, 1);
  const tweede = env.beslis(r.item, 'goedkeuren', { verzoek_id: 'vz-2' });
  assert.equal(tweede.ok, false);
  assert.equal(tweede.code, 'VERANDERD');
  assert.ok(tweede.item);
  assert.equal(env.bladen.Goed[1][0], false);
  assert.equal(env.bladen.Log[env.bladen.Log.length - 1][5], 'geweigerd: VERANDERD');
});

test('al goedgekeurd nog eens goedkeuren is een no-op die wel het actuele item teruggeeft', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  const a = env.beslis(it, 'goedkeuren');
  const b = env.beslis(a.item, 'goedkeuren', { verzoek_id: 'vz-2' });
  assert.equal(b.ok, true);
  assert.equal(env.state.writes, 1);
  assert.equal(b.item.status, 'goedgekeurd');
});

// ---------- versie, dubbele rijen, niet gevonden ----------

test('gewijzigde rij geeft VERANDERD met de nieuwe stand en schrijft niets', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  env.bladen.Goed[1][KOP_G.indexOf('Rol')] = 'Heftruckchauffeur';
  const r = env.beslis(it, 'goedkeuren');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'VERANDERD');
  assert.equal(r.item.titel, 'Heftruckchauffeur');
  assert.notEqual(r.item.versie, it.versie);
  assert.equal(env.state.writes, 0);
  assert.equal(env.bladen.Goed[1][0], false);
  assert.equal(env.bladen.Log.length, 2);
});

test('twee rijen met hetzelfde id, bedrijf en soort: lijst toont beide, beslis geeft DUBBEL', () => {
  const env = maakOmgeving();
  env.bladen.Goed.push(basisRij({ 'Rol': 'Tweede rol' }));
  const lijst = env.lijst();
  assert.equal(lijst.items.length, 2);
  assert.equal(lijst.items[0].id, '101');
  assert.equal(lijst.items[1].id, '101');
  const r = env.beslis(lijst.items[0], 'goedkeuren');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'DUBBEL');
  assert.equal(env.state.writes, 0);
  assert.equal(env.bladen.Log[env.bladen.Log.length - 1][5], 'geweigerd: DUBBEL');
});

test('niet gevonden bij onbekend id, ander bedrijf of andere soort', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  for (const extra of [{ id: '999' }, { bedrijf: 'Andere BV' }, { soort: 'Stage' }]) {
    const r = env.beslis(it, 'goedkeuren', Object.assign({ verzoek_id: 'vz-' + JSON.stringify(extra) }, extra));
    assert.equal(r.ok, false);
    assert.equal(r.code, 'NIET_GEVONDEN');
  }
  assert.equal(env.state.writes, 0);
});

test('twee rijen met hetzelfde id maar ander bedrijf: alleen de juiste rij telt', () => {
  const env = maakOmgeving();
  env.bladen.Goed.push(basisRij({ 'Organisatie': 'Ander Bedrijf', 'Rol': 'Iets anders' }));
  const lijst = env.lijst();
  assert.equal(lijst.items.length, 2);
  const tweede = lijst.items[1];
  const r = env.beslis(tweede, 'goedkeuren');
  assert.equal(r.ok, true);
  assert.equal(env.bladen.Goed[1][0], false);
  assert.equal(env.bladen.Goed[2][0], true);
});

test('ongeldige beslisvelden geven FOUT', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  for (const extra of [{ verzoek_id: '' }, { id: '' }, { bedrijf: '' }, { soort: '' }, { versie: '' }, { keuze: 'verwijderen' }]) {
    const r = env.beslis(it, 'goedkeuren', extra);
    assert.equal(r.ok, false, JSON.stringify(extra));
    assert.equal(r.code, 'FOUT');
  }
  assert.equal(env.state.writes, 0);
});

// ---------- duplicaat verzoek_id ----------

test('hetzelfde verzoek_id twee keer doet het werk maar één keer', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  const eerste = env.beslis(it, 'goedkeuren', { verzoek_id: 'verzoek-abc' });
  assert.equal(eerste.ok, true);
  const writesNaEerste = env.state.writes;
  const logNaEerste = env.bladen.Log.length;
  const tweede = env.beslis(it, 'goedkeuren', { verzoek_id: 'verzoek-abc' });
  assert.equal(tweede.ok, true);
  assert.equal(tweede.item.status, 'goedgekeurd');
  assert.equal(env.state.writes, writesNaEerste);
  assert.equal(env.bladen.Log.length, logNaEerste);
});

test('hetzelfde verzoek_id met een andere aanvraag geeft FOUT', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  assert.equal(env.beslis(it, 'goedkeuren', { verzoek_id: 'verzoek-abc' }).ok, true);
  const r = env.beslis(it, 'afwijzen', { verzoek_id: 'verzoek-abc' });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'FOUT');
});

test('mislukt verzoek bewaart verzoek_id niet, zodat opnieuw proberen later kan', () => {
  const env = maakOmgeving({ noodstop: 'ja' });
  const it = eersteItem(env);
  const a = env.beslis(it, 'goedkeuren', { verzoek_id: 'verzoek-abc' });
  assert.equal(a.code, 'NOODSTOP');
  env.state.noodstop = 'uit';
  const b = env.beslis(it, 'goedkeuren', { verzoek_id: 'verzoek-abc' });
  assert.equal(b.ok, true);
});

// ---------- verstuurd ----------

test('verstuurd vult de datum in als JJJJ-MM-DD UU:MM en laat andere kolommen staan', () => {
  const env = maakOmgeving();
  const it = eersteItem(env);
  const r = env.beslis(it, 'verstuurd');
  assert.equal(r.ok, true);
  assert.equal(r.item.status, 'verstuurd');
  assert.equal(env.bladen.Goed[1][KOP_G.indexOf('Verzonden')], '2026-12-28 09:00');
  assert.equal(env.bladen.Goed[1][0], false);
  assert.equal(env.state.writes, 1);
});

test('verstuurd overschrijft CONCEPT KLAAR, maar weigert zelf-invullen, NIET VERSTUURD, vervallen en onbekende tekst', () => {
  for (const waarde of ['Annie vult zelf in - formulier', 'NIET VERSTUURD - dubbel', 'Vervallen - offline', 'LINK WERKT NIET MEER', 'Zomaar wat']) {
    const env = maakOmgeving();
    env.bladen.Goed[1][KOP_G.indexOf('Verzonden')] = waarde;
    const it = eersteItem(env);
    const r = env.beslis(it, 'verstuurd');
    assert.equal(r.ok, false, waarde);
    assert.equal(r.code, 'VERANDERD');
    assert.equal(env.state.writes, 0, waarde);
    assert.equal(env.bladen.Goed[1][KOP_G.indexOf('Verzonden')], waarde);
  }
  const env = maakOmgeving();
  env.bladen.Goed[1][KOP_G.indexOf('Verzonden')] = 'CONCEPT KLAAR 2026-12-27 10:00 JobHunter';
  const it = eersteItem(env);
  const r = env.beslis(it, 'verstuurd');
  assert.equal(r.ok, true);
  assert.equal(env.bladen.Goed[1][KOP_G.indexOf('Verzonden')], '2026-12-28 09:00');
});

test('verstuurd op een rij die al een datum heeft is een no-op', () => {
  const env = maakOmgeving();
  env.bladen.Goed[1][KOP_G.indexOf('Verzonden')] = '2026-12-27 14:00';
  const it = eersteItem(env);
  assert.equal(it.status, 'verstuurd');
  const r = env.beslis(it, 'verstuurd');
  assert.equal(r.ok, true);
  assert.equal(env.state.writes, 0);
  assert.equal(env.bladen.Goed[1][KOP_G.indexOf('Verzonden')], '2026-12-27 14:00');
});

test('actieve BEZIG-melding van een andere AI blokkeert wijzigen; van jezelf niet', () => {
  const env = maakOmgeving();
  env.bladen.Goed[1][KOP_G.indexOf('Verzonden')] = 'BEZIG 2026-12-28 08:30 AndereAI';
  const it = eersteItem(env);
  assert.equal(it.status, 'bezig');
  const r = env.beslis(it, 'goedkeuren');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'VERANDERD');
  assert.equal(env.state.writes, 0);

  const env2 = maakOmgeving();
  env2.bladen.Goed[1][KOP_G.indexOf('Verzonden')] = 'BEZIG 2026-12-28 08:30 JobHunter';
  const it2 = eersteItem(env2);
  const r2 = env2.beslis(it2, 'goedkeuren');
  assert.equal(r2.ok, true);
});

// ---------- antwoord ----------

test('antwoord zonder STATUS_ANTWOORD geeft FOUT; met STATUS_ANTWOORD werkt het Sollicitaties-blad bij', () => {
  const bladen = basisBladen();
  bladen.Sol.push(rij(KOP_S, { 'Nr': '101', 'Organisatie': 'Voorbeeld BV', 'Stand': 'Concept - wacht op OK', 'Rol': 'Magazijnmedewerker', 'Aantekeningen': 'iets' }));
  const zonder = maakOmgeving({ bladen });
  const it0 = eersteItem(zonder);
  const fout = zonder.beslis(it0, 'antwoord');
  assert.equal(fout.ok, false);
  assert.equal(fout.code, 'FOUT');
  assert.equal(zonder.state.writes, 0);

  const env = maakOmgeving({ bladen, props: { STATUS_ANTWOORD: 'In behandeling' } });
  const it = eersteItem(env);
  assert.equal(it.notitie, 'netjes');
  const r = env.beslis(it, 'antwoord');
  assert.equal(r.ok, true);
  assert.equal(r.item.status, 'antwoord_ontvangen');
  assert.equal(env.bladen.Sol[1][KOP_S.indexOf('Stand')], 'In behandeling');
  assert.equal(env.bladen.Goed[1][0], false);
  assert.equal(env.state.writesLog[0].naam, 'Sol');
  const log = env.bladen.Log[env.bladen.Log.length - 1];
  assert.equal(log[2], 'antwoord');
  assert.equal(log[5], 'ok');

  // Tweede keer is een no-op.
  const r2 = env.beslis(r.item, 'antwoord', { verzoek_id: 'vz-2' });
  assert.equal(r2.ok, true);
  assert.equal(env.state.writes, 1);
});

test('antwoord: geen Sollicitaties-rij geeft NIET_GEVONDEN, dubbele Sollicitaties-rij geeft DUBBEL', () => {
  const env = maakOmgeving({ props: { STATUS_ANTWOORD: 'In behandeling' } });
  const it = eersteItem(env);
  const geen = env.beslis(it, 'antwoord');
  assert.equal(geen.ok, false);
  assert.equal(geen.code, 'NIET_GEVONDEN');

  env.bladen.Sol.push(rij(KOP_S, { 'Nr': '101', 'Organisatie': 'Voorbeeld BV', 'Stand': 'Concept - wacht op OK' }));
  env.bladen.Sol.push(rij(KOP_S, { 'Nr': '101', 'Organisatie': 'Voorbeeld BV', 'Stand': 'Concept - wacht op OK' }));
  const it2 = eersteItem(env);
  const dubbel = env.beslis(it2, 'antwoord', { verzoek_id: 'vz-2' });
  assert.equal(dubbel.ok, false);
  assert.equal(dubbel.code, 'DUBBEL');
  assert.equal(env.state.writes, 0);
});

test('antwoord op een afgesloten Sollicitaties-rij geeft VERANDERD', () => {
  const bladen = basisBladen();
  bladen.Sol.push(rij(KOP_S, { 'Nr': '101', 'Organisatie': 'Voorbeeld BV', 'Stand': 'Afgewezen' }));
  const env = maakOmgeving({ bladen, props: { STATUS_ANTWOORD: 'In behandeling' } });
  const it = eersteItem(env);
  assert.equal(it.status, 'afgewezen');
  const r = env.beslis(it, 'antwoord');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'VERANDERD');
  assert.equal(env.state.writes, 0);
});

test('antwoord schrijft veilige celwaarde bij tekst die met = + - @ begint', () => {
  const bladen = basisBladen();
  bladen.Sol.push(rij(KOP_S, { 'Nr': '101', 'Organisatie': 'Voorbeeld BV', 'Stand': 'Concept - wacht op OK' }));
  const env = maakOmgeving({ bladen, props: { STATUS_ANTWOORD: '=KWAAD()' } });
  const it = eersteItem(env);
  const r = env.beslis(it, 'antwoord');
  assert.equal(r.ok, true);
  assert.equal(env.bladen.Sol[1][KOP_S.indexOf('Stand')], "'=KWAAD()");
  assert.equal(L.veiligeCelWaarde('=1+1'), "'=1+1");
  assert.equal(L.veiligeCelWaarde('+1'), "'+1");
  assert.equal(L.veiligeCelWaarde('-1'), "'-1");
  assert.equal(L.veiligeCelWaarde('@x'), "'@x");
  assert.equal(L.veiligeCelWaarde('gewone tekst'), 'gewone tekst');
});

// ---------- robuustheid ----------

test('controle na schrijven mislukt: FOUT en fout in logboek', () => {
  const env = maakOmgeving({ terugFout: true });
  const it = eersteItem(env);
  const r = env.beslis(it, 'goedkeuren');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'FOUT');
  assert.equal(env.bladen.Log.length, 2);
  assert.equal(env.bladen.Log[1][5], 'geweigerd: FOUT');
});

test('kapot logboek overschrijft het goede antwoord niet', () => {
  const env = maakOmgeving({ logFout: true });
  const it = eersteItem(env);
  const r = env.beslis(it, 'goedkeuren');
  assert.equal(r.ok, true);
  assert.equal(r.item.status, 'goedgekeurd');
  assert.equal(env.bladen.Goed[1][0], true);
});

test('geschiedenis komt uit het logboek voor hetzelfde sollicitatie-id', () => {
  const bladen = basisBladen();
  bladen.Log.push(rij(KOP_L, { 'Tijd': '2026-12-27 10:00:00', 'Door': 'JobHunter', 'Daad': 'concept', 'Nr': '101', 'Bijzonderheden': 'brief klaar', 'Uitkomst': 'ok', 'Bewijs': '' }));
  bladen.Log.push(rij(KOP_L, { 'Tijd': '2026-12-27 11:00:00', 'Door': 'JobHunter', 'Daad': 'concept', 'Nr': '202', 'Bijzonderheden': 'andere rij', 'Uitkomst': 'ok', 'Bewijs': '' }));
  const it = eersteItem(maakOmgeving({ bladen }));
  assert.equal(it.geschiedenis.length, 1);
  assert.deepEqual(it.geschiedenis[0], { tijdstip: '2026-12-27 10:00:00', wie: 'JobHunter', actie: 'concept', details: 'brief klaar', resultaat: 'ok' });
});

test('opruimen van verzoeken houdt het aantal bewaarde verzoeken begrensd', () => {
  const env = maakOmgeving();
  let it = eersteItem(env);
  for (let i = 0; i < L.MAX_VERZOEKEN + 5; i++) {
    env.state.nu += 1000;
    const r = env.beslis(it, 'goedkeuren', { verzoek_id: 'vz-' + i });
    assert.equal(r.ok, true);
    it = r.item;
  }
  const bewaard = Object.keys(env.state.props).filter((k) => k.startsWith('vz_'));
  assert.equal(bewaard.length, L.MAX_VERZOEKEN);
  const sleutels = env.state.props;
  const tijden = bewaard.map((k) => JSON.parse(sleutels[k]).t).sort((a, b) => a - b);
  assert.ok(tijden[tijden.length - 1] > tijden[0]);
});

test('Code.gs bevat geen mail-, verwijder- of geheime functies en GET geeft geen gegevens', () => {
  const code = fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8');
  for (const verboden of ['GmailApp', 'MailApp', 'deleteRow', 'deleteRows', 'deleteSheet', 'UrlFetchApp', 'DriveApp', 'removeRow']) {
    assert.equal(code.includes(verboden), false, verboden);
  }
  assert.match(code, /function doPost\(e\)/);
  assert.match(code, /function doGet\(\)/);
  const bodyGet = code.slice(code.indexOf('function doGet'), code.indexOf('function doPost'));
  assert.equal(/getRange|SpreadsheetApp|getValues/.test(bodyGet), false);
  assert.match(code, /getRange\(rijNr, kolomNr, 1, 1\)\.setValue/);
  assert.equal(code.includes('AI mag versturen'), false);
});

// ---------- J14: reistijd en loon uit één tekstkolom (#551) ----------

test('parseReistijdUitTekst herkent duidelijke reistijd en negeert werkuren en kloktijden', () => {
  assert.equal(L.parseReistijdUitTekst('45 min'), 45);
  assert.equal(L.parseReistijdUitTekst('Reistijd: 35 minuten met bus'), 35);
  assert.equal(L.parseReistijdUitTekst('1 u 10'), 70);
  assert.equal(L.parseReistijdUitTekst('1u15 enkele rit'), 75);
  assert.equal(L.parseReistijdUitTekst('1 uur en 5 min'), 65);
  assert.equal(L.parseReistijdUitTekst('1 uur'), 60);
  assert.equal(L.parseReistijdUitTekst('1,5 uur met de trein'), 90);
  assert.equal(L.parseReistijdUitTekst('0 min reistijd'), 0);

  // Werkuren per week en werktijden naast een echte reistijd.
  assert.equal(L.parseReistijdUitTekst('38 u/week, 45 min OV, €2500/maand'), 45);
  assert.equal(L.parseReistijdUitTekst('Voltijds 38 uur, 8u30 - 17u00, 1 u 10 met trein'), 70);
  assert.equal(L.parseReistijdUitTekst('Deeltijds 24 uur per week | 20 min fietsen | €16/uur'), 20);
});

test('parseReistijdUitTekst geeft null bij leeg, onduidelijk, werkuren alleen of twee waarden', () => {
  for (const geval of [
    '',
    '   ',
    null,
    undefined,
    'dichtbij',
    'thuiswerk',
    '38 u/week',
    '38 uur per week, €2600/maand',
    'voltijds 38u, 08:30 - 17:00',
    'deeltijds 24 uur',
    '8u30 - 17u00',
    '€16/uur, 20u/week',
    '500 m van het station',
    'min. 2 jaar ervaring',
    '30-45 min',
    '30 tot 45 min met bus',
    '25 min auto of 55 min OV',
    '1 uur of 1 u 20',
  ]) {
    assert.equal(L.parseReistijdUitTekst(geval), null, String(geval));
  }
});

test('parseLoonUitTekst leest duidelijk maandloon en rekent uurloon nooit om', () => {
  assert.deepEqual(L.parseLoonUitTekst('€2400/maand'), { loon_van: 2400, loon_tot: 2400 });
  assert.deepEqual(L.parseLoonUitTekst('€ 2.400 - € 2.800 bruto/mnd'), { loon_van: 2400, loon_tot: 2800 });
  assert.deepEqual(L.parseLoonUitTekst('2400 tot 2800 euro per maand, 38u/week, 30 min'), { loon_van: 2400, loon_tot: 2800 });
  assert.deepEqual(L.parseLoonUitTekst('vanaf €2300/maand'), { loon_van: 2300, loon_tot: null });
  assert.deepEqual(L.parseLoonUitTekst('tot €2900/mnd'), { loon_van: null, loon_tot: 2900 });
  assert.deepEqual(L.parseLoonUitTekst('maandloon €2.500,50'), { loon_van: 2500.5, loon_tot: 2500.5 });

  // Uurloon naast maandloon: uurloon negeren, maandloon wel gebruiken.
  assert.deepEqual(L.parseLoonUitTekst('€16/uur (ca. €2600/maand), 38 u/week'), { loon_van: 2600, loon_tot: 2600 });
  assert.deepEqual(L.parseLoonUitTekst('uurloon €16, maandloon €2400 - €2700'), { loon_van: 2400, loon_tot: 2700 });
  assert.deepEqual(L.parseLoonUitTekst('€2500/maand + €8 maaltijdcheques + €250 ecocheques'), { loon_van: 2500, loon_tot: 2500 });
});

test('parseLoonUitTekst geeft null bij uurloon alleen, cheques, leeg of onduidelijke bedragen', () => {
  const leeg = { loon_van: null, loon_tot: null };
  for (const geval of [
    '',
    '   ',
    null,
    undefined,
    'marktconform',
    '€16,50/uur',
    '17 euro per uur, 38 u/week',
    'uurloon €15 - €18',
    '€16 p/u',
    '€8 maaltijdcheques',
    '€250 ecocheques',
    '€36.000/jaar',
    '€500/week',
    '€120/dag',
    '€2800 - €2400/maand',
    '€2400 bij start of €2900 na 2 jaar',
    '38 u/week, 45 min OV',
  ]) {
    assert.deepEqual(L.parseLoonUitTekst(geval), leeg, String(geval));
  }
});

test('voorwaarden_tekst vult reistijd en loon aan, maar aparte kolommen winnen altijd', () => {
  const koppenMetTekst = {
    goedkeuren: { ...KOPPEN.goedkeuren, voorwaarden_tekst: 'Voorwaarden' },
    sollicitaties: KOPPEN.sollicitaties,
    logboek: KOPPEN.logboek,
  };
  const kopG = KOP_G.concat(['Voorwaarden']);
  const bladen = {
    Goed: [
      kopG,
      // Rij 1: aparte kolommen leeg -> valt terug op Voorwaarden
      rij(kopG, {
        'Oké?': false, 'Nee?': false, 'Nr': '201', 'Organisatie': 'Tekst BV', 'Rol': 'Bediende',
        'Soort': 'Sollicitatie', 'Verzonden': '', 'Reistijd': '', 'Loon van': '', 'Loon tot': '',
        'Voorwaarden': '38 u/week | 1 u 10 met trein | €2300 - €2700 bruto/maand',
      }),
      // Rij 2: aparte kolommen gevuld -> aparte kolommen winnen van Voorwaarden
      rij(kopG, {
        'Oké?': false, 'Nee?': false, 'Nr': '202', 'Organisatie': 'Apart NV', 'Rol': 'Planner',
        'Soort': 'Sollicitatie', 'Verzonden': '', 'Reistijd': 20, 'Loon van': 2900, 'Loon tot': 3100,
        'Voorwaarden': '50 min OV, €2100 - €2400/maand',
      }),
      // Rij 3: alleen uurloon + onduidelijke reistijd -> blijft null
      rij(kopG, {
        'Oké?': false, 'Nee?': false, 'Nr': '203', 'Organisatie': 'Uurloon VZW', 'Rol': 'Medewerker',
        'Soort': 'Sollicitatie', 'Verzonden': '', 'Reistijd': '', 'Loon van': '', 'Loon tot': '',
        'Voorwaarden': '38 u/week, 30-45 min, €16,50/uur',
      }),
    ],
    Sol: [KOP_S],
    Log: [KOP_L],
  };
  const env = maakOmgeving({ bladen, props: { KOLOMMEN: JSON.stringify(koppenMetTekst) } });
  const r = env.lijst();
  assert.equal(r.ok, true);
  assert.equal(r.items.length, 3);

  assert.equal(r.items[0].reistijd_min, 70);
  assert.equal(r.items[0].loon_van, 2300);
  assert.equal(r.items[0].loon_tot, 2700);

  assert.equal(r.items[1].reistijd_min, 20);
  assert.equal(r.items[1].loon_van, 2900);
  assert.equal(r.items[1].loon_tot, 3100);

  assert.equal(r.items[2].reistijd_min, null);
  assert.equal(r.items[2].loon_van, null);
  assert.equal(r.items[2].loon_tot, null);
});

