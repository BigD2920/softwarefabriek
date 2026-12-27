'use strict';
/* Node-tests voor JobHunter J2 (issue #463). Alleen verzonnen gegevens. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { maakBron, STANDAARD_OPSLAG_SLEUTEL, VERVERS_MS } = require('./bron.js');
const { maakNepBron, verzonnenItems } = require('./nep-bron.js');

const SLEUTEL = 'geheim-abc-123';
const ADRES = 'https://script.example.invalid/exec';

function kopie(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }

function item(id, extra) {
  return Object.assign({
    id: id, soort: 'Sollicitatie', versie: 'v-0', titel: 'Verzonnen rol', bedrijf: 'Voorbeeld BV',
    gemeente: 'Gent', reistijd_min: 20, loon_van: null, loon_tot: null, kanaal: 'site', score: 6,
    deadline: null, status: 'concept_wacht', brief: null, link: 'https://example.invalid/v/' + id,
    notitie: null, geschiedenis: [],
  }, extra || {});
}

function maakOpslag() {
  const data = {};
  const opslag = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
  return { data, opslag };
}

function maakServer() {
  const s = {
    sleutel: SLEUTEL,
    noodstop: false,
    items: [item('101', { versie: 'v-1' }), item('102', { versie: 'v-2', bedrijf: 'Fictie NV' })],
    verwerkt: new Map(),
    log: [],
    effecten: [],
    versieTeller: 10,
    offline: false,
    breekAf: null,       // (body) => true: verbinding weg vóór verwerking
    verliesAntwoord: null, // (body) => true: verwerkt, maar antwoord komt niet aan
  };
  function verwerk(body) {
    if (!body || body.sleutel !== s.sleutel) return { ok: false, code: 'SLEUTEL', uitleg: '' };
    if (body.actie === 'lijst') {
      return { ok: true, noodstop: s.noodstop, gelezen_op: '2026-12-28T09:00:00.000Z', items: kopie(s.items) };
    }
    if (body.actie !== 'beslis') return { ok: false, code: 'FOUT', uitleg: 'Onbekende actie.' };
    if (s.verwerkt.has(body.verzoek_id)) return kopie(s.verwerkt.get(body.verzoek_id));
    if (s.noodstop) return { ok: false, code: 'NOODSTOP', uitleg: 'De noodstop staat niet op uit.' };
    const i = s.items.findIndex((x) => x.id === body.id && x.soort === body.soort && x.bedrijf === body.bedrijf);
    if (i < 0) return { ok: false, code: 'NIET_GEVONDEN', uitleg: 'Geen rij gevonden.' };
    const it = s.items[i];
    if (it.versie !== body.versie) return { ok: false, code: 'VERANDERD', uitleg: 'De rij is intussen gewijzigd.', item: kopie(it) };
    if (body.keuze === 'goedkeuren' && it.status === 'afgewezen') return { ok: false, code: 'VERANDERD', uitleg: 'Al afgewezen.', item: kopie(it) };
    if (body.keuze === 'afwijzen' && it.status === 'goedgekeurd') return { ok: false, code: 'VERANDERD', uitleg: 'Al goedgekeurd.', item: kopie(it) };
    if (['goedkeuren', 'afwijzen', 'verstuurd', 'antwoord'].indexOf(body.keuze) < 0) return { ok: false, code: 'FOUT', uitleg: 'Onbekende keuze.' };
    const nieuw = kopie(it);
    if (body.keuze === 'goedkeuren') nieuw.status = 'goedgekeurd';
    if (body.keuze === 'afwijzen') nieuw.status = 'afgewezen';
    if (body.keuze === 'verstuurd') nieuw.status = 'verstuurd';
    if (body.keuze === 'antwoord') nieuw.status = 'antwoord_ontvangen';
    nieuw.versie = 'v-' + (++s.versieTeller);
    s.items[i] = nieuw;
    s.effecten.push({ id: body.id, keuze: body.keuze, verzoek_id: body.verzoek_id });
    const antwoord = { ok: true, item: kopie(nieuw) };
    s.verwerkt.set(body.verzoek_id, antwoord);
    return kopie(antwoord);
  }
  s.fetch = async (adres, init) => {
    const body = JSON.parse(init.body);
    s.log.push({ adres: adres, methode: init.method, body: body });
    if (s.offline) throw new Error('geen netwerk');
    if (s.breekAf && s.breekAf(body)) throw new Error('verbinding weg');
    const antwoord = verwerk(body);
    if (s.verliesAntwoord && s.verliesAntwoord(body)) throw new Error('antwoord kwijt');
    return { ok: true, json: async () => kopie(antwoord) };
  };
  return s;
}

function maakTestBron(server, opslagBak, extra) {
  const e = extra || {};
  const intervals = [];
  const env = {
    zichtbaar: true,
    fetchFn: server.fetch,
    krijgSleutel: () => server.sleutel,
    intervals,
  };
  const bron = maakBron(Object.assign({
    adres: ADRES,
    opslag: opslagBak.opslag,
    krijgSleutel: env.krijgSleutel,
    fetchFn: (adres, init) => env.fetchFn(adres, init),
    nu: () => Date.parse('2026-12-28T09:00:00Z'),
    zichtbaar: () => env.zichtbaar,
    zetInterval: (fn, ms) => { intervals.push({ fn: fn, ms: ms, gestopt: false }); return intervals.length; },
    wisInterval: (id) => { if (intervals[id - 1]) intervals[id - 1].gestopt = true; },
    zetTimeout: () => 1,
    wisTimeout: () => {},
  }, e.opties || {}));
  bron._env = env;
  return bron;
}

function verzamel(bron) {
  const events = [];
  bron.opVerandering((s) => events.push(s));
  return events;
}

// ---------- lees en verversen ----------

test('lees haalt de lijst op, bewaart die zonder sleutel en meldt de toestand gelijk', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  const events = verzamel(bron);
  const r = await bron.lees();
  assert.equal(r.ok, true);
  assert.equal(r.offline, false);
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].id, '101');
  assert.equal(r.gelezen_op, '2026-12-28T09:00:00.000Z');
  assert.equal(r.noodstop, false);
  assert.equal(events[0].toestand, 'gelijk');
  assert.equal(bron.stand().toestand, 'gelijk');
  const bewaard = bak.data[STANDAARD_OPSLAG_SLEUTEL];
  assert.ok(bewaard);
  assert.equal(bewaard.includes(SLEUTEL), false);
  assert.equal(JSON.stringify(bron.stand()).includes(SLEUTEL), false);
  assert.equal(server.log[0].methode, 'POST');
  assert.equal(server.log[0].adres, ADRES);
  assert.equal(server.log[0].body.sleutel, SLEUTEL);
  assert.equal(server.log[0].body.actie, 'lijst');
});

test('start ververst bij openen, daarna elke 60 seconden alleen zolang de app zichtbaar is; stop stopt de timer', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  await bron.start();
  assert.equal(server.log.length, 1);
  assert.equal(bron._env.intervals.length, 1);
  assert.equal(bron._env.intervals[0].ms, VERVERS_MS);
  assert.equal(VERVERS_MS, 60000);
  // App op de achtergrond: geen verversing.
  bron._env.zichtbaar = false;
  bron._env.intervals[0].fn();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(server.log.length, 1);
  // Weer zichtbaar: de volgende tik ververst wel.
  bron._env.zichtbaar = true;
  bron._env.intervals[0].fn();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(server.log.length, 2);
  bron.stop();
  assert.equal(bron._env.intervals[0].gestopt, true);
});

test('tik op de knop (ververs) haalt opnieuw op', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  await bron.lees();
  server.items[0].titel = 'Nieuwe verzonnen titel';
  const r = await bron.ververs();
  assert.equal(r.ok, true);
  assert.equal(r.items[0].titel, 'Nieuwe verzonnen titel');
  assert.equal(server.log.length, 2);
});

// ---------- online beslissen ----------

test('beslis goedkeuren werkt online bij, ververst daarna en laat de sleutel nergens achter', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  const events = verzamel(bron);
  await bron.lees();
  const r = await bron.beslis('101', 'goedkeuren');
  assert.equal(r.ok, true);
  assert.equal(r.item.status, 'goedgekeurd');
  assert.equal(server.effecten.length, 1);
  assert.equal(server.effecten[0].id, '101');
  assert.deepEqual(server.log.map((x) => x.body.actie), ['lijst', 'beslis', 'lijst']);
  const beslisBody = server.log[1].body;
  assert.equal(beslisBody.id, '101');
  assert.equal(beslisBody.soort, 'Sollicitatie');
  assert.equal(beslisBody.bedrijf, 'Voorbeeld BV');
  assert.equal(beslisBody.versie, 'v-1');
  assert.equal(beslisBody.keuze, 'goedkeuren');
  assert.ok(beslisBody.verzoek_id && beslisBody.verzoek_id.length > 5);
  assert.equal(events[events.length - 1].toestand, 'gelijk');
  assert.ok(events.some((e) => e.toestand === 'bezig'));
  assert.equal(JSON.stringify(events).includes(SLEUTEL), false);
  assert.equal(JSON.stringify(r).includes(SLEUTEL), false);
  assert.equal(bak.data[STANDAARD_OPSLAG_SLEUTEL].includes(SLEUTEL), false);
  assert.equal(JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]).items[0].status, 'goedgekeurd');
});

test('"later" schrijft niets, verstuurt niets en verandert de wachtrij niet', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  await bron.lees();
  const voor = server.log.length;
  const r = await bron.beslis('101', 'later');
  assert.equal(r.ok, true);
  assert.equal(r.later, true);
  assert.equal(server.log.length, voor);
  assert.equal(JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]).wachtrij.length, 0);
});

test('onbekende keuze of onbekend item geeft FOUT zonder iets te versturen', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  await bron.lees();
  const voor = server.log.length;
  assert.equal((await bron.beslis('101', 'verwijderen')).code, 'FOUT');
  assert.equal((await bron.beslis('bestaat-niet', 'goedkeuren')).code, 'FOUT');
  assert.equal(server.log.length, voor);
});

// ---------- offline en wachtrij ----------

test('zonder internet toont lees de laatst gekende lijst met tijd en de toestand fout', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  await bron.lees();
  server.offline = true;
  const r = await bron.lees();
  assert.equal(r.ok, false);
  assert.equal(r.offline, true);
  assert.equal(r.code, 'OFFLINE');
  assert.equal(r.items.length, 2);
  assert.equal(r.gelezen_op, '2026-12-28T09:00:00.000Z');
  assert.equal(bron.stand().toestand, 'fout');
  assert.equal(bron.stand().offline, true);
  assert.equal(bron.stand().code, 'OFFLINE');
});

test('offline beslissingen gaan in volgorde de wachtrij in en worden later met dezelfde verzoek_id verstuurd', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  await bron.lees();
  server.offline = true;
  const a = await bron.beslis('101', 'goedkeuren');
  assert.equal(a.ok, true);
  assert.equal(a.in_wachtrij, true);
  assert.equal(a.aantal, 1);
  const b = await bron.beslis('102', 'afwijzen');
  assert.equal(b.ok, true);
  assert.equal(b.in_wachtrij, true);
  assert.equal(b.aantal, 2);
  assert.equal(bron.stand().toestand, 'wachtrij');
  assert.equal(bron.stand().aantal, 2);

  const wachtrij = JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]).wachtrij;
  assert.equal(wachtrij.length, 2);
  assert.equal(wachtrij[0].id, '101');
  assert.equal(wachtrij[0].keuze, 'goedkeuren');
  assert.equal(wachtrij[1].id, '102');
  assert.equal(wachtrij[1].keuze, 'afwijzen');
  assert.equal(wachtrij[0].verzoek_id, a.verzoek_id);
  assert.equal(wachtrij[1].verzoek_id, b.verzoek_id);
  assert.equal(server.effecten.length, 0);

  server.offline = false;
  const r = await bron.ververs();
  assert.equal(r.ok, true);
  assert.equal(server.effecten.length, 2);
  assert.deepEqual(server.effecten.map((x) => x.id + ':' + x.keuze), ['101:goedkeuren', '102:afwijzen']);
  assert.deepEqual(server.effecten.map((x) => x.verzoek_id), [a.verzoek_id, b.verzoek_id]);
  assert.equal(JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]).wachtrij.length, 0);
  assert.equal(bron.stand().toestand, 'gelijk');
  const na = await bron.lees();
  assert.equal(na.items.find((x) => x.id === '101').status, 'goedgekeurd');
  assert.equal(na.items.find((x) => x.id === '102').status, 'afgewezen');
});

test('internet valt weg tijdens versturen: de beslissing blijft in de wachtrij en opnieuw sturen gebruikt hetzelfde verzoek_id zonder dubbele werking', async () => {
  const server = maakServer();
  server.verliesAntwoord = (body) => body.actie === 'beslis';
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  await bron.lees();
  const eerste = await bron.beslis('101', 'goedkeuren');
  assert.equal(eerste.ok, true);
  assert.equal(eerste.in_wachtrij, true);
  assert.equal(bron.stand().toestand, 'wachtrij');
  assert.equal(server.effecten.length, 1, 'de server heeft de beslissing wel verwerkt');
  const bewaard = JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]);
  assert.equal(bewaard.wachtrij.length, 1);
  const verzoekId = bewaard.wachtrij[0].verzoek_id;
  assert.equal(verzoekId, eerste.verzoek_id);
  assert.equal(bewaard.wachtrij[0].keuze, 'goedkeuren');

  server.verliesAntwoord = null;
  const r = await bron.ververs();
  assert.equal(r.ok, true);
  assert.equal(server.effecten.length, 1, 'geen tweede keer uitgevoerd');
  assert.deepEqual(server.effecten.map((x) => x.verzoek_id), [verzoekId]);
  assert.equal(JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]).wachtrij.length, 0);
  assert.equal(bron.stand().toestand, 'gelijk');
  assert.equal(server.items.find((x) => x.id === '101').status, 'goedgekeurd');
});

test('app sluit met volle wachtrij: nieuwe bron op dezelfde opslag verstuurt alles in volgorde', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  await bron1Test();
  async function bron1Test() {
    const bron1 = maakTestBron(server, bak);
    await bron1.lees();
    server.offline = true;
    await bron1.beslis('101', 'goedkeuren');
    await bron1.beslis('102', 'afwijzen');
    bron1.stop();
  }
  const bewaard = JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]);
  assert.equal(bewaard.wachtrij.length, 2);
  const ids = bewaard.wachtrij.map((x) => x.verzoek_id);

  // Nieuwe app-start, alsof de app opnieuw geopend wordt.
  server.offline = false;
  const bron2 = maakTestBron(server, bak);
  assert.equal(bron2.stand().toestand, 'wachtrij');
  assert.equal(bron2.stand().aantal, 2);
  const r = await bron2.start();
  assert.equal(r.ok, true);
  assert.equal(server.effecten.length, 2);
  assert.deepEqual(server.effecten.map((x) => x.verzoek_id), ids);
  assert.deepEqual(server.effecten.map((x) => x.id + ':' + x.keuze), ['101:goedkeuren', '102:afwijzen']);
  assert.equal(JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]).wachtrij.length, 0);
  assert.equal(bron2.stand().toestand, 'gelijk');
  bron2.stop();
});

// ---------- twee toestellen ----------

test('twee toestellen beslissen anders over dezelfde vacature: de tweede krijgt VERANDERD, ziet de nieuwe stand en overschrijft niets', async () => {
  const server = maakServer();
  const bakA = maakOpslag();
  const bakB = maakOpslag();
  const toestelA = maakTestBron(server, bakA);
  let bOffline = false;
  const toestelB = maakTestBron(server, bakB, {
    opties: { fetchFn: (adres, init) => { if (bOffline) throw new Error('geen netwerk'); return server.fetch(adres, init); } },
  });
  const eventsB = verzamel(toestelB);

  await toestelA.lees();
  await toestelB.lees();
  assert.equal(toestelA.stand().gelezen_op, toestelB.stand().gelezen_op);
  const versieB = JSON.parse(bakB.data[STANDAARD_OPSLAG_SLEUTEL]).items[0].versie;
  assert.equal(versieB, 'v-1');

  // A keurt goed terwijl B even geen internet heeft.
  const a = await toestelA.beslis('101', 'goedkeuren');
  assert.equal(a.ok, true);
  assert.equal(a.item.status, 'goedgekeurd');
  assert.equal(server.effecten.length, 1);

  bOffline = true;
  const b = await toestelB.beslis('101', 'afwijzen');
  assert.equal(b.ok, true);
  assert.equal(b.in_wachtrij, true);
  assert.equal(server.effecten.length, 1, 'B heeft nog niets naar de server gestuurd');

  // B krijgt weer internet: de wachtrij gaat in volgorde en de oude versie botst.
  bOffline = false;
  await toestelB.ververs();
  assert.equal(server.effecten.length, 1, 'B heeft de beslissing van A niet overschreven');
  assert.equal(server.items.find((x) => x.id === '101').status, 'goedgekeurd');
  const veranderd = eventsB.filter((e) => e.toestand === 'fout' && e.code === 'VERANDERD');
  assert.ok(veranderd.length >= 1, 'B heeft de nieuwe stand getoond');
  assert.equal(veranderd[veranderd.length - 1].item.status, 'goedgekeurd');
  assert.equal(JSON.parse(bakB.data[STANDAARD_OPSLAG_SLEUTEL]).wachtrij.length, 0);
  const naB = await toestelB.lees();
  assert.equal(naB.items.find((x) => x.id === '101').status, 'goedgekeurd');
  assert.notEqual(naB.items.find((x) => x.id === '101').versie, versieB);
});

// ---------- fouten en sleutel ----------

test('NOODSTOP van de server haalt de beslissing uit de wachtrij en toont fout zonder sleutel', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  const bron = maakTestBron(server, bak);
  const events = verzamel(bron);
  await bron.lees();
  server.noodstop = true;
  const r = await bron.beslis('101', 'goedkeuren');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'NOODSTOP');
  assert.equal(server.effecten.length, 0);
  assert.equal(JSON.parse(bak.data[STANDAARD_OPSLAG_SLEUTEL]).wachtrij.length, 0);
  assert.equal(bron.stand().toestand, 'fout');
  assert.equal(bron.stand().code, 'NOODSTOP');
  assert.equal(JSON.stringify(events).includes(SLEUTEL), false);
  assert.equal(JSON.stringify(r).includes(SLEUTEL), false);
});

test('zonder sleutel wordt er niets verstuurd en bevatten fout en opslag de sleutel niet', async () => {
  const server = maakServer();
  const bak = maakOpslag();
  let sleutel = null;
  const bron = maakTestBron(server, bak, { opties: { krijgSleutel: () => sleutel } });
  // Eerst een lijst in de cache zetten met een geldige sleutel.
  sleutel = SLEUTEL;
  await bron.lees();
  const voor = server.log.length;
  sleutel = null;
  const r = await bron.beslis('101', 'goedkeuren');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'SLEUTEL');
  assert.equal(r.uitleg, '');
  assert.equal(server.log.length, voor, 'er is niets naar het adres gestuurd');
  assert.equal(JSON.stringify(r).includes(SLEUTEL), false);
  assert.equal(bak.data[STANDAARD_OPSLAG_SLEUTEL].includes(SLEUTEL), false);
  assert.equal(bron.stand().code, 'SLEUTEL');
});

// ---------- nep-bron ----------

test('nep-bron werkt met verzonnen gegevens: lezen, beslissen, wachtrij en opVerandering', async () => {
  const items = verzonnenItems();
  assert.equal(items.length, 3);
  for (const it of items) {
    for (const veld of ['id', 'soort', 'versie', 'titel', 'bedrijf', 'gemeente', 'reistijd_min', 'loon_van', 'loon_tot', 'kanaal', 'score', 'deadline', 'status', 'brief', 'link', 'notitie', 'geschiedenis']) {
      assert.ok(Object.prototype.hasOwnProperty.call(it, veld), veld);
    }
  }
  const nep = maakNepBron();
  const events = [];
  nep.opVerandering((s) => events.push(s));
  const lijst = await nep.lees();
  assert.equal(lijst.ok, true);
  assert.equal(lijst.items.length, 3);
  assert.equal(nep.stand().toestand, 'gelijk');

  const later = await nep.beslis('demo-101', 'later');
  assert.equal(later.later, true);
  assert.equal((await nep.beslis('demo-101', 'goedkeuren')).item.status, 'goedgekeurd');
  assert.equal(events[events.length - 1].toestand, 'gelijk');

  await nep.zetOffline();
  const q1 = await nep.beslis('demo-102', 'afwijzen');
  assert.equal(q1.in_wachtrij, true);
  assert.equal(q1.aantal, 1);
  assert.equal(nep.stand().toestand, 'wachtrij');
  await nep.zetOnline(true);
  assert.equal(nep.stand().toestand, 'gelijk');
  const na = await nep.lees();
  assert.equal(na.items.find((x) => x.id === 'demo-102').status, 'afgewezen');
  nep.stop();
});
