'use strict';
/* Node-tests voor JobHunter J8 (issue #479). Alleen verzonnen gegevens. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('./start.js');
const { maakBron } = require('../sync/bron.js');
const { verzonnenItems } = require('../sync/nep-bron.js');

const ADRES = 'https://script.example.invalid/exec';
const SLEUTEL = 'geheim-abc-123';

function maakOpslag() {
  const data = {};
  return {
    data: data,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

function opslagBevat(opslag, tekst) {
  return Object.keys(opslag.data).some((k) => String(opslag.data[k]).indexOf(tekst) >= 0);
}

function punt(resultaat, naam) {
  return resultaat.punten.find((p) => p.naam === naam);
}

function maakServer(extra) {
  const s = Object.assign({
    sleutel: SLEUTEL,
    noodstop: false,
    aantal: 3,
    log: [],
    offline: false,
    httpFout: false,
    antwoord: null,
  }, extra || {});
  s.fetch = async (adres, init) => {
    const body = JSON.parse(init.body);
    s.log.push({ adres: adres, methode: init.method, body: body });
    if (s.offline) throw new Error('geen netwerk: ' + SLEUTEL);
    if (s.httpFout) return { ok: false, status: 500, json: async () => ({}) };
    if (s.antwoord) return { ok: true, json: async () => JSON.parse(JSON.stringify(s.antwoord)) };
    if (body.sleutel !== s.sleutel) return { ok: true, json: async () => ({ ok: false, code: 'SLEUTEL', uitleg: '' }) };
    const items = [];
    for (let i = 0; i < s.aantal; i++) items.push({ id: 'demo-' + (101 + i), soort: 'Sollicitatie', versie: 'nep-1', titel: 'Verzonnen rol ' + (i + 1), bedrijf: 'Voorbeeld BV', gemeente: 'Gent', reistijd_min: 20, loon_van: null, loon_tot: null, kanaal: 'site', score: 6, deadline: null, status: 'concept_wacht', brief: null, link: null, notitie: null, geschiedenis: [] });
    return { ok: true, json: async () => ({ ok: true, noodstop: s.noodstop, gelezen_op: '2026-12-28T09:00:00.000Z', items: items }) };
  };
  return s;
}

// ---------- adres en invoer ----------

test('adres: alleen https; een domein zonder schema krijgt https ervoor; andere schema\'s en onzin worden geweigerd', () => {
  assert.equal(S.normaliseerAdres(ADRES), ADRES);
  assert.equal(S.normaliseerAdres('  https://script.example.invalid/exec  '), ADRES);
  assert.equal(S.normaliseerAdres('script.example.invalid/exec'), ADRES);
  assert.equal(S.normaliseerAdres('https://voorbeeld.invalid'), 'https://voorbeeld.invalid/');
  assert.equal(S.normaliseerAdres('http://script.example.invalid/exec'), null);
  assert.equal(S.normaliseerAdres('javascript:alert(1)'), null);
  assert.equal(S.normaliseerAdres('ftp://voorbeeld.invalid/x'), null);
  assert.equal(S.normaliseerAdres('https://gebruiker:wachtwoord@voorbeeld.invalid/x'), null);
  assert.equal(S.normaliseerAdres(''), null);
  assert.equal(S.normaliseerAdres('   '), null);
  assert.equal(S.normaliseerAdres(null), null);
  assert.equal(S.normaliseerAdres('geen adres'), null);
  assert.equal(S.normaliseerAdres('localhost'), null);
  assert.equal(S.normaliseerAdres('https://voorbeeld.invalid/met spatie'), null);
});

test('controleerInvoer geeft duidelijke meldingen en geeft de sleutel nooit terug', () => {
  const leegAdres = S.controleerInvoer('', SLEUTEL);
  assert.equal(leegAdres.ok, false);
  assert.equal(leegAdres.veld, 'adres');
  assert.equal(leegAdres.tekst.indexOf(SLEUTEL), -1);
  assert.equal(JSON.stringify(leegAdres).indexOf(SLEUTEL), -1);

  const httpAdres = S.controleerInvoer('http://script.example.invalid/exec', SLEUTEL);
  assert.equal(httpAdres.ok, false);
  assert.equal(httpAdres.veld, 'adres');

  const geenSleutel = S.controleerInvoer(ADRES, '   ');
  assert.equal(geenSleutel.ok, false);
  assert.equal(geenSleutel.veld, 'sleutel');
  assert.equal(geenSleutel.tekst.indexOf('Plak de sleutel'), 0);

  const teLang = S.controleerInvoer(ADRES, 'x'.repeat(501));
  assert.equal(teLang.ok, false);
  assert.equal(teLang.veld, 'sleutel');
  assert.equal(JSON.stringify(teLang).indexOf('x'.repeat(501)), -1);

  const goed = S.controleerInvoer(ADRES, '  ' + SLEUTEL + '  ');
  assert.deepEqual(goed, { ok: true, adres: ADRES });
  assert.equal(JSON.stringify(goed).indexOf(SLEUTEL), -1);
});

// ---------- uitslag in gewone taal ----------

test('goede test: verbinding, sleutel, noodstop uit en aantal vacatures', () => {
  const r = S.vatTestSamen({ ok: true, noodstop: false, gelezen_op: '2026-12-28T09:00:00Z', items: verzonnenItems() });
  assert.equal(r.ok, true);
  assert.equal(r.gelukt, true);
  assert.equal(r.punten.length, 4);
  assert.deepEqual(r.punten.map((p) => p.naam), ['Verbinding', 'Sleutel', 'Noodstop', 'Vacatures']);
  assert.equal(punt(r, 'Verbinding').ok, true);
  assert.equal(punt(r, 'Verbinding').stand, 'goed');
  assert.equal(punt(r, 'Sleutel').ok, true);
  assert.equal(punt(r, 'Noodstop').ok, true);
  assert.equal(punt(r, 'Noodstop').tekst.indexOf('Uit'), 0);
  assert.equal(punt(r, 'Vacatures').ok, true);
  assert.equal(punt(r, 'Vacatures').tekst, '3 vacatures gevonden.');
  assert.ok(r.samenvatting.indexOf('Alles werkt') === 0);
  assert.equal(JSON.stringify(r).indexOf(SLEUTEL), -1);
});

test('noodstop aan: verbinding en sleutel goed, maar alleen lezen en dat staat er duidelijk', () => {
  const r = S.vatTestSamen({ ok: true, noodstop: true, items: verzonnenItems() });
  assert.equal(r.ok, true);
  assert.equal(r.gelukt, false);
  assert.equal(punt(r, 'Verbinding').ok, true);
  assert.equal(punt(r, 'Sleutel').ok, true);
  assert.equal(punt(r, 'Noodstop').ok, false);
  assert.equal(punt(r, 'Noodstop').stand, 'fout');
  assert.ok(punt(r, 'Noodstop').tekst.indexOf('noodstop staat aan') >= 0);
  assert.ok(punt(r, 'Noodstop').tekst.indexOf('alleen lezen') >= 0);
  assert.equal(punt(r, 'Vacatures').tekst, '3 vacatures gevonden.');
  assert.ok(r.samenvatting.indexOf('alleen kijken') >= 0);
});

test('aantal vacatures: 0, 1 en meer, in gewone taal', () => {
  assert.equal(punt(S.vatTestSamen({ ok: true, noodstop: false, items: [] }), 'Vacatures').tekst, '0 vacatures gevonden.');
  assert.equal(punt(S.vatTestSamen({ ok: true, noodstop: false, items: [{ id: '1' }] }), 'Vacatures').tekst, '1 vacature gevonden.');
  assert.equal(punt(S.vatTestSamen({ ok: true, noodstop: false, items: [{ id: '1' }, { id: '2' }] }), 'Vacatures').tekst, '2 vacatures gevonden.');
  assert.equal(punt(S.vatTestSamen({ ok: true, noodstop: false }), 'Vacatures').tekst, '0 vacatures gevonden.');
});

test('verkeerde sleutel: verbinding gelukt, sleutel fout, rest nog niet gecontroleerd', () => {
  const r = S.vatTestSamen({ ok: false, code: 'SLEUTEL', uitleg: '' });
  assert.equal(r.ok, false);
  assert.equal(r.gelukt, false);
  assert.equal(punt(r, 'Verbinding').ok, true);
  assert.equal(punt(r, 'Sleutel').ok, false);
  assert.ok(punt(r, 'Sleutel').tekst.indexOf('klopt niet') >= 0);
  for (const naam of ['Noodstop', 'Vacatures']) {
    assert.equal(punt(r, naam).ok, null);
    assert.equal(punt(r, naam).stand, 'onbekend');
    assert.ok(punt(r, naam).tekst.indexOf('Nog niet gecontroleerd, want de sleutel niet klopte') === 0);
  }
  assert.equal(JSON.stringify(r).indexOf(SLEUTEL), -1);
});

test('offline of onbereikbaar: geen verbinding, de rest nog niet gecontroleerd', () => {
  const r = S.vatTestSamen({ ok: false, code: 'OFFLINE', offline: true, uitleg: 'Geen verbinding; ' + SLEUTEL });
  assert.equal(r.ok, false);
  assert.equal(r.gelukt, false);
  assert.equal(punt(r, 'Verbinding').ok, false);
  assert.equal(punt(r, 'Verbinding').stand, 'fout');
  assert.ok(punt(r, 'Verbinding').tekst.indexOf('Geen verbinding') === 0);
  for (const naam of ['Sleutel', 'Noodstop', 'Vacatures']) {
    assert.equal(punt(r, naam).ok, null);
    assert.ok(punt(r, naam).tekst.indexOf('Nog niet gecontroleerd, want er geen verbinding was') === 0);
  }
  assert.equal(JSON.stringify(r).indexOf(SLEUTEL), -1);
});

test('fout van de koppeling en onduidelijk antwoord geven een veilige uitslag zonder ruwe tekst', () => {
  const fout = S.vatTestSamen({ ok: false, code: 'FOUT', uitleg: 'interne fout met ' + SLEUTEL });
  assert.equal(fout.ok, false);
  assert.equal(fout.gelukt, false);
  assert.equal(punt(fout, 'Verbinding').ok, true);
  for (const naam of ['Sleutel', 'Noodstop', 'Vacatures']) assert.equal(punt(fout, naam).ok, null);
  assert.equal(JSON.stringify(fout).indexOf(SLEUTEL), -1);
  assert.ok(fout.samenvatting.indexOf('ging iets mis') >= 0);

  for (const raar of [null, undefined, 'tekst', 42, {}, { ok: false }]) {
    const r = S.vatTestSamen(raar);
    assert.equal(r.ok, false);
    assert.equal(r.gelukt, false);
    assert.equal(r.punten.length, 4);
    assert.equal(r.punten.every((p) => p.ok === null && p.stand === 'onbekend'), true);
    assert.ok(r.samenvatting.indexOf('geen duidelijk antwoord') >= 0);
  }
});

// ---------- verbinding, opslag en echte bron ----------

test('maakVerbinding weigert zonder opslag of maakBron', () => {
  assert.throws(() => S.maakVerbinding({ maakBron: maakBron }), /opslag/);
  assert.throws(() => S.maakVerbinding({ opslag: maakOpslag() }), /bron/);
});

test('verbinden met een goede sleutel: test slaagt, adres bewaard, sleutel nergens bewaard of zichtbaar', async () => {
  const server = maakServer();
  const opslag = maakOpslag();
  const v = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });

  assert.equal(v.stand().verbonden, false);
  assert.equal(v.stand().heeftAdres, false);
  assert.equal(v.stand().heeftSleutel, false);

  const c = v.verbind(ADRES, '  ' + SLEUTEL + '  ');
  assert.deepEqual(c, { ok: true, adres: ADRES });
  assert.equal(v.stand().verbonden, true);
  assert.equal(v.stand().adres, ADRES);
  assert.equal(v.stand().heeftSleutel, true);

  // In de opslag staat alleen het adres.
  const bewaard = JSON.parse(opslag.data[S.OPSLAG_SLEUTEL]);
  assert.deepEqual(Object.keys(bewaard), ['adres']);
  assert.equal(bewaard.adres, ADRES);
  assert.equal(opslagBevat(opslag, SLEUTEL), false);

  const r = await v.testVerbinding();
  assert.equal(r.ok, true);
  assert.equal(r.resultaat.gelukt, true);
  assert.equal(punt(r.resultaat, 'Verbinding').ok, true);
  assert.equal(punt(r.resultaat, 'Sleutel').ok, true);
  assert.equal(punt(r.resultaat, 'Noodstop').ok, true);
  assert.equal(punt(r.resultaat, 'Vacatures').tekst, '3 vacatures gevonden.');
  assert.equal(JSON.stringify(r).indexOf(SLEUTEL), -1);
  assert.equal(JSON.stringify(v.stand()).indexOf(SLEUTEL), -1);
  assert.equal(opslagBevat(opslag, SLEUTEL), false, 'ook de bron-cache in de opslag bevat de sleutel niet');
  assert.equal(v.stand().laatsteTest.gelukt, true);
  assert.equal(v.stand().laatsteTest.punten.length, 4);

  // Op de koppeling: POST-JSON met lijst en de sleutel alleen in het verzoek zelf.
  assert.equal(server.log.length, 1);
  assert.equal(server.log[0].methode, 'POST');
  assert.equal(server.log[0].adres, ADRES);
  assert.equal(server.log[0].body.actie, 'lijst');
  assert.equal(server.log[0].body.sleutel, SLEUTEL);
});

test('verkeerde sleutel: verbinding gelukt, sleutel fout, geen sleutel in uitslag of opslag', async () => {
  const server = maakServer();
  const opslag = maakOpslag();
  const v = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });
  const fout = 'verkeerde-sleutel-xyz';
  v.verbind(ADRES, fout);
  const r = await v.testVerbinding();
  assert.equal(r.ok, false);
  assert.equal(r.resultaat.gelukt, false);
  assert.equal(punt(r.resultaat, 'Verbinding').ok, true);
  assert.equal(punt(r.resultaat, 'Sleutel').ok, false);
  assert.equal(punt(r.resultaat, 'Noodstop').ok, null);
  assert.equal(punt(r.resultaat, 'Vacatures').ok, null);
  assert.equal(JSON.stringify(r).indexOf(fout), -1);
  assert.equal(JSON.stringify(r).indexOf(SLEUTEL), -1);
  assert.equal(opslagBevat(opslag, fout), false);
  assert.equal(opslagBevat(opslag, SLEUTEL), false);
  assert.equal(v.stand().laatsteTest.punten.find((p) => p.naam === 'Sleutel').ok, false);
});

test('geen internet of http-fout: verbinding mislukt in gewone taal en de sleutel lekt niet', async () => {
  const offline = maakServer({ offline: true });
  const opslag = maakOpslag();
  const v = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: offline.fetch });
  v.verbind(ADRES, SLEUTEL);
  const r = await v.testVerbinding();
  assert.equal(r.ok, false);
  assert.equal(r.resultaat.gelukt, false);
  assert.equal(punt(r.resultaat, 'Verbinding').ok, false);
  assert.equal(punt(r.resultaat, 'Sleutel').ok, null);
  assert.equal(punt(r.resultaat, 'Noodstop').ok, null);
  assert.equal(punt(r.resultaat, 'Vacatures').ok, null);
  assert.equal(JSON.stringify(r).indexOf(SLEUTEL), -1);
  assert.equal(opslagBevat(opslag, SLEUTEL), false);

  const httpFout = maakServer({ httpFout: true });
  const v2 = S.maakVerbinding({ opslag: maakOpslag(), maakBron: maakBron, fetchFn: httpFout.fetch });
  v2.verbind(ADRES, SLEUTEL);
  const r2 = await v2.testVerbinding();
  assert.equal(r2.ok, false);
  assert.equal(punt(r2.resultaat, 'Verbinding').ok, false);
  assert.equal(JSON.stringify(r2).indexOf(SLEUTEL), -1);
});

test('noodstop aan via de echte bron: test toont het duidelijk en geeft ok maar niet gelukt', async () => {
  const server = maakServer({ noodstop: true, aantal: 5 });
  const v = S.maakVerbinding({ opslag: maakOpslag(), maakBron: maakBron, fetchFn: server.fetch });
  v.verbind(ADRES, SLEUTEL);
  const r = await v.testVerbinding();
  assert.equal(r.ok, false);
  assert.equal(r.resultaat.ok, true);
  assert.equal(r.resultaat.gelukt, false);
  assert.equal(punt(r.resultaat, 'Noodstop').ok, false);
  assert.ok(punt(r.resultaat, 'Noodstop').tekst.indexOf('noodstop staat aan') >= 0);
  assert.equal(punt(r.resultaat, 'Vacatures').tekst, '5 vacatures gevonden.');
  assert.ok(r.resultaat.samenvatting.indexOf('noodstop staat aan') >= 0);
});

test('na opnieuw openen is het adres er nog, maar de sleutel niet: opnieuw plakken is nodig', async () => {
  const server = maakServer();
  const opslag = maakOpslag();
  const v1 = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });
  v1.verbind(ADRES, SLEUTEL);
  await v1.testVerbinding();
  const logNaEerste = server.log.length;

  const v2 = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });
  assert.equal(v2.stand().adres, ADRES);
  assert.equal(v2.stand().heeftAdres, true);
  assert.equal(v2.stand().heeftSleutel, false);
  assert.equal(v2.stand().verbonden, false);
  const r = await v2.testVerbinding();
  assert.equal(r.ok, false);
  assert.equal(r.veld, 'sleutel');
  assert.equal(r.resultaat, null);
  assert.equal(server.log.length, logNaEerste, 'zonder sleutel wordt er niets verstuurd');

  // Na opnieuw plakken werkt het weer, zonder het adres opnieuw te typen.
  v2.verbind(v2.stand().adres, SLEUTEL);
  const r2 = await v2.testVerbinding();
  assert.equal(r2.ok, true);
  assert.equal(server.log.length, logNaEerste + 1);
});

test('zonder adres of zonder sleutel wordt de test niet verstuurd en blijft een geldige verbinding staan bij ongeldige wijziging', async () => {
  const server = maakServer();
  const opslag = maakOpslag();
  const v = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });
  const leeg = await v.testVerbinding();
  assert.equal(leeg.ok, false);
  assert.equal(leeg.veld, 'adres');
  assert.equal(server.log.length, 0);

  v.verbind(ADRES, SLEUTEL);
  const foutAdres = v.verbind('http://fout.invalid/exec', 'iets-anders');
  assert.equal(foutAdres.ok, false);
  assert.equal(foutAdres.veld, 'adres');
  const geenSleutel = v.verbind('https://ander.example.invalid/exec', '   ');
  assert.equal(geenSleutel.ok, false);
  assert.equal(geenSleutel.veld, 'sleutel');
  assert.equal(v.stand().adres, ADRES, 'de geldige verbinding is niet overschreven');
  assert.equal(v.stand().heeftSleutel, true);
  const r = await v.testVerbinding();
  assert.equal(r.ok, true);
  assert.equal(server.log[0].adres, ADRES);
});

test('verbinding wissen: adres en sleutel weg, daarna wordt er niets meer verstuurd', async () => {
  const server = maakServer();
  const opslag = maakOpslag();
  const v = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });
  v.verbind(ADRES, SLEUTEL);
  await v.testVerbinding();
  const voor = server.log.length;

  assert.deepEqual(v.wis(), { ok: true });
  assert.equal(v.stand().adres, '');
  assert.equal(v.stand().heeftAdres, false);
  assert.equal(v.stand().heeftSleutel, false);
  assert.equal(v.stand().verbonden, false);
  assert.equal(v.stand().laatsteTest, null);
  assert.equal(Object.prototype.hasOwnProperty.call(opslag.data, S.OPSLAG_SLEUTEL), false);
  assert.equal(opslagBevat(opslag, ADRES), false);
  assert.equal(opslagBevat(opslag, SLEUTEL), false);

  const r = await v.testVerbinding();
  assert.equal(r.ok, false);
  assert.equal(r.veld, 'adres');
  assert.equal(server.log.length, voor);

  // Ook na opnieuw openen is er geen oude verbinding meer.
  const v2 = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });
  assert.equal(v2.stand().heeftAdres, false);
  assert.equal(v2.stand().verbonden, false);
});

test('wijzigen naar een ander adres en nieuwe sleutel werkt meteen en bewaart alleen het nieuwe adres', async () => {
  const server = maakServer();
  const opslag = maakOpslag();
  const v = S.maakVerbinding({ opslag: opslag, maakBron: maakBron, fetchFn: server.fetch });
  v.verbind(ADRES, SLEUTEL);
  await v.testVerbinding();

  const nieuwAdres = 'https://ander.example.invalid/exec';
  const nieuweSleutel = 'nieuwe-sleutel-456';
  server.sleutel = nieuweSleutel;
  const c = v.verbind(nieuwAdres, nieuweSleutel);
  assert.equal(c.ok, true);
  assert.equal(v.stand().adres, nieuwAdres);
  assert.equal(JSON.parse(opslag.data[S.OPSLAG_SLEUTEL]).adres, nieuwAdres);
  assert.equal(opslagBevat(opslag, nieuweSleutel), false);
  assert.equal(opslagBevat(opslag, SLEUTEL), false);
  const r = await v.testVerbinding();
  assert.equal(r.ok, true);
  assert.equal(server.log[server.log.length - 1].adres, nieuwAdres);
  assert.equal(server.log[server.log.length - 1].body.sleutel, nieuweSleutel);
});
