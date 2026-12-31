// Tests voor studio-kit/onderdelen/opslag (#474). Draaien zonder browser: node test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const StudioOpslag = require('./opslag.js');

function nepOpslag() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    _map: m,
  };
}

test('opslag per app en per toestel: dezelfde documentpaden en vormen, niets hernoemd', async () => {
  const toestel = nepOpslag();
  const sb = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: toestel });
  const jh = StudioOpslag.maakOpslag({ app: 'jobhunter', opslag: toestel });
  const voortgang = { done: { x1: { v: true, t: 1 } }, streak: 4 };
  await sb.db.collection('data/users/lokaal').doc('progress').set(voortgang);
  await sb.db.doc('studio/instellingen').set({ thema: 'donker' });
  await jh.db.doc('data/users/lokaal/progress').set({ anders: true });

  // Zelfde paden als vroeger, maar per app gescheiden onder de eigen sleutel.
  assert.equal(toestel.getItem('studio-opslag:studybuddy:data/users/lokaal/progress'), JSON.stringify(voortgang));
  assert.ok(toestel.getItem('studio-opslag:jobhunter:data/users/lokaal/progress'));
  assert.deepEqual(sb.sleutels(), ['data/users/lokaal/progress', 'studio/instellingen']);
  assert.deepEqual([...(await jh.db.collection('data/users/lokaal').get()).docs].map((d) => d.id), ['progress']);

  // Teruglezen geeft exact dezelfde vorm, en de gebruiker is lokaal.
  const snap = await sb.db.collection('data/users/lokaal').doc('progress').get();
  assert.equal(snap.exists, true);
  assert.deepEqual(snap.data(), voortgang);
  assert.equal(await sb.user.id(), 'lokaal');

  // Opnieuw openen op hetzelfde toestel: gegevens staan er nog.
  const sb2 = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: toestel });
  assert.deepEqual(sb2.lees('data/users/lokaal/progress'), voortgang);

  // Onbekend document en wissen.
  assert.equal((await sb.db.doc('bestaat/niet').get()).exists, false);
  await sb.db.collection('data/users/lokaal').doc('progress').delete();
  assert.equal((await sb.db.doc('data/users/lokaal/progress').get()).exists, false);
  assert.deepEqual(await jh.db.doc('data/users/lokaal/progress').get().then((s) => s.data()), { anders: true }, 'andere app merkt niets');
});

test('onSnapshot meldt wijzigingen per document', async () => {
  const sb = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: nepOpslag() });
  const gezien = [];
  const stop = sb.db.doc('data/users/lokaal/progress').onSnapshot((s) => gezien.push([s.exists, s.data()]));
  await sb.db.doc('data/users/lokaal/progress').set({ a: 1 });
  await sb.db.doc('data/users/lokaal/progress').set({ a: 2 });
  stop();
  await sb.db.doc('data/users/lokaal/progress').set({ a: 3 });
  assert.deepEqual(gezien, [[true, { a: 1 }], [true, { a: 2 }]]);
});

test('uitvoer en daarna invoer geeft exact dezelfde gegevens', async () => {
  const bron = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: nepOpslag() });
  await bron.db.doc('data/users/lokaal/progress').set({ done: { a: 1 }, nl: 'tekst met regeleinden\nen "aanhalingstekens"' });
  await bron.db.doc('studio/instellingen').set({ thema: 'licht', grootte: 112 });
  await bron.db.doc('data/users/lokaal/feedback').set({ items: [{ score: 9 }, { score: 10 }] });
  const tekst = bron.uitvoerTekst();
  const bestand = JSON.parse(tekst);
  assert.equal(bestand.soort, StudioOpslag.SOORT);
  assert.equal(bestand.app, 'studybuddy');

  const doel = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: nepOpslag() });
  const v = StudioOpslag.voorbeeldImport(doel, tekst);
  assert.deepEqual(v, { geldig: true, fout: '', app: 'studybuddy', andereApp: false, aantal: 3, nieuw: 3, overschrijft: 0 });
  assert.equal(doel.sleutels().length, 0, 'voorbeeld wijzigt niets');

  const r = StudioOpslag.voerIn(doel, tekst);
  assert.equal(r.ok, true);
  assert.equal(r.geschreven, 3);
  assert.deepEqual(JSON.parse(doel.uitvoerTekst()).documenten, bron.uitvoer().documenten);
  assert.deepEqual(doel.lees('data/users/lokaal/progress'), bron.lees('data/users/lokaal/progress'));
});

test('kapot of half bestand wordt geweigerd zonder iets te wijzigen', async () => {
  const opslag = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: nepOpslag() });
  await opslag.db.doc('data/users/lokaal/progress').set({ done: { a: 1 } });
  const voor = JSON.stringify(opslag.uitvoer().documenten);
  const kapot = [
    '',
    '   ',
    '{',
    '{"soort":"softwarefabriek-opslag","versie":1,"app":"studybuddy","documenten":{"a":',
    '[]',
    'null',
    JSON.stringify({ soort: 'iets-anders', versie: 1, app: 'studybuddy', documenten: { a: 1 } }),
    JSON.stringify({ soort: StudioOpslag.SOORT, versie: 2, app: 'studybuddy', documenten: { a: 1 } }),
    JSON.stringify({ soort: StudioOpslag.SOORT, versie: 1, app: 'studie buddy', documenten: { a: 1 } }),
    JSON.stringify({ soort: StudioOpslag.SOORT, versie: 1, app: 'studybuddy', documenten: [] }),
    JSON.stringify({ soort: StudioOpslag.SOORT, versie: 1, app: 'studybuddy', documenten: {} }),
    JSON.stringify({ soort: StudioOpslag.SOORT, versie: 1, app: 'studybuddy', documenten: { '../boos': 1 } }),
    JSON.stringify({ soort: StudioOpslag.SOORT, versie: 1, app: 'studybuddy', documenten: { '/los': 1 } }),
    JSON.stringify({ soort: StudioOpslag.SOORT, versie: 1, app: 'studybuddy', documenten: { 'goed/pad': 1, 'fout//pad': 2 } }),
  ];
  for (const tekst of kapot) {
    const v = StudioOpslag.voorbeeldImport(opslag, tekst);
    assert.equal(v.geldig, false, tekst.slice(0, 60));
    assert.ok(v.fout.length > 10, 'duidelijke uitleg bij: ' + tekst.slice(0, 60));
    const r = StudioOpslag.voerIn(opslag, tekst, { overschrijven: true });
    assert.equal(r.ok, false, tekst.slice(0, 60));
    assert.equal(JSON.stringify(opslag.uitvoer().documenten), voor, 'er is niets veranderd bij: ' + tekst.slice(0, 60));
  }
});

test('nooit stil overschrijven: eerst voorbeeld, dan pas met overschrijven=true', async () => {
  const opslag = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: nepOpslag() });
  await opslag.db.doc('data/users/lokaal/progress').set({ done: { oud: true } });
  const tekst = JSON.stringify({
    soort: StudioOpslag.SOORT, versie: 1, app: 'studybuddy',
    documenten: { 'data/users/lokaal/progress': { done: { nieuw: true } }, 'data/users/lokaal/feedback': { items: [] } },
  });
  const v = StudioOpslag.voorbeeldImport(opslag, tekst);
  assert.equal(v.geldig, true);
  assert.equal(v.overschrijft, 1);
  assert.equal(v.nieuw, 1);
  assert.deepEqual(opslag.lees('data/users/lokaal/progress'), { done: { oud: true } }, 'voorbeeld wijzigt niets');

  const r = StudioOpslag.voerIn(opslag, tekst);
  assert.equal(r.ok, false);
  assert.match(r.fout, /al 1 gegeven/i);
  assert.deepEqual(opslag.lees('data/users/lokaal/progress'), { done: { oud: true } }, 'zonder bevestiging niets vervangen');
  assert.equal(opslag.lees('data/users/lokaal/feedback'), undefined, 'ook het nieuwe gegeven is niet geplaatst');

  const r2 = StudioOpslag.voerIn(opslag, tekst, { overschrijven: true });
  assert.equal(r2.ok, true);
  assert.equal(r2.geschreven, 2);
  assert.equal(r2.overschreven, 1);
  assert.deepEqual(opslag.lees('data/users/lokaal/progress'), { done: { nieuw: true } });
  assert.deepEqual(opslag.lees('data/users/lokaal/feedback'), { items: [] });
});

test('bestand van een andere app wordt geweigerd zonder iets te wijzigen', async () => {
  const bron = StudioOpslag.maakOpslag({ app: 'jobhunter', opslag: nepOpslag() });
  await bron.db.doc('data/users/lokaal/progress').set({ x: 1 });
  const tekst = bron.uitvoerTekst();
  const doel = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: nepOpslag() });
  const v = StudioOpslag.voorbeeldImport(doel, tekst);
  assert.equal(v.geldig, true);
  assert.equal(v.andereApp, true);
  const r = StudioOpslag.voerIn(doel, tekst, { overschrijven: true });
  assert.equal(r.ok, false);
  assert.match(r.fout, /andere app/i);
  assert.equal(doel.sleutels().length, 0);
});

test('zonder internet en zonder Claude: opslag werkt, en zonder AI-verbinding werkt de rest ook', async () => {
  // Geen localStorage, geen window, geen netwerk: de module gebruikt geheugen en werkt.
  const op = StudioOpslag.maakOpslag({ app: 'studybuddy' });
  await op.db.doc('data/users/lokaal/progress').set({ streak: 2 });
  assert.deepEqual(op.lees('data/users/lokaal/progress'), { streak: 2 });

  const ai = StudioOpslag.maakAi({});
  assert.equal(ai.beschikbaar, false);
  const antwoord = await ai.vraag('Wat is 1+1?');
  assert.equal(antwoord.ok, false);
  assert.match(antwoord.melding, /geen AI-verbinding/i);
  assert.deepEqual(op.lees('data/users/lokaal/progress'), { streak: 2 }, 'opslag blijft gewoon werken');

  const met = StudioOpslag.maakAi({ verbinding: async (v) => 'Antwoord op: ' + v });
  assert.equal(met.beschikbaar, true);
  assert.deepEqual(await met.vraag('hoi'), { ok: true, antwoord: 'Antwoord op: hoi' });

  const stuk = StudioOpslag.maakAi({ verbinding: async () => { throw new Error('offline'); } });
  const fout = await stuk.vraag('hoi');
  assert.equal(fout.ok, false);
  assert.match(fout.melding, /werkt niet/i);
});

test('volle of geblokkeerde opslag geeft een duidelijke fout en een half ingevoerd bestand draait terug', async () => {
  const opslag = StudioOpslag.maakOpslag({ app: 'studybuddy', opslag: nepOpslag() });
  await opslag.db.doc('a/een').set({ waarde: 1 });
  const tekst = JSON.stringify({
    soort: StudioOpslag.SOORT, versie: 1, app: 'studybuddy',
    documenten: { 'a/een': { waarde: 2 }, 'a/twee': { waarde: 3 }, 'a/drie': { waarde: 4 } },
  });

  // Laat de opslag bij het tweede nieuwe gegeven weigeren (vol).
  const echteSchrijf = opslag.schrijf;
  const volleOpslag = {
    app: opslag.app,
    sleutels: () => opslag.sleutels(),
    lees: (pad) => opslag.lees(pad),
    wis: (pad) => opslag.wis(pad),
    schrijf: (pad, waarde) => {
      if (pad === 'a/twee') { const e = new Error('De opslag op dit toestel is vol of geblokkeerd. De gegevens zijn niet bewaard.'); e.code = 'OPSLAG_VOL'; throw e; }
      return echteSchrijf(pad, waarde);
    },
  };
  const r = StudioOpslag.voerIn(volleOpslag, tekst, { overschrijven: true });
  assert.equal(r.ok, false);
  assert.match(r.fout, /vol of geblokkeerd/i);
  assert.equal(opslag.sleutels().length, 1, 'teruggedraaid naar de stand van voor het invoeren');
  assert.deepEqual(opslag.lees('a/een'), { waarde: 1 });
});

test('paden zijn streng: geen lege delen, geen .., geen rare tekens', () => {
  for (const goed of ['a', 'data/users/lokaal/progress', 'studio/instellingen', 'a_b/c-1.d']) assert.equal(StudioOpslag.isPad(goed), true, goed);
  for (const fout of ['', '/a', 'a/', 'a//b', '../a', 'a/../b', 'a b', 'a?b', '<script>', 'a'.repeat(201)]) assert.equal(StudioOpslag.isPad(fout), false, fout.slice(0, 30));
});
