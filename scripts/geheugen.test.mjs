import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const {
  STANDAARD,
  grenzen,
  parseMeting,
  beslis,
  maakBewaker,
  isLokaalGesprek,
  magLokaalSlapen,
  maakPlaats,
} = createRequire(import.meta.url)('./ploeg/geheugen.cjs');

test('parseMeting zet Win32_OperatingSystem KB-waarden om naar MB en faalt veilig bij fouten', () => {
  assert.deepEqual(parseMeting('2097152 4194304'), { ok: true, ramMB: 2048, vrijMB: 4096 });
  assert.deepEqual(parseMeting('{"FreePhysicalMemory":1048576,"FreeVirtualMemory":3145728}'), { ok: true, ramMB: 1024, vrijMB: 3072 });
  assert.equal(parseMeting('').ok, false);
  assert.equal(parseMeting('niet-leesbaar').ok, false);
  assert.equal(parseMeting('{"FreePhysicalMemory":-1,"FreeVirtualMemory":1000}').ok, false);
  assert.equal(parseMeting('{kapot').ok, false);
});

test('grenzen leest porren.json met standaardwaarden en voorkomt hervat onder stop', () => {
  assert.deepEqual(grenzen(), STANDAARD);
  assert.deepEqual(grenzen({ geheugenMB: 1200 }), {
    ramStopMB: 1200,
    ramHervatMB: 1700,
    vrijStopMB: 1500,
    vrijHervatMB: 2500,
  });
  assert.deepEqual(
    grenzen({ geheugen: { ramStopMB: 2000, ramHervatMB: 1000, vrijStopMB: 3000, vrijHervatMB: 2000 } }),
    { ramStopMB: 2000, ramHervatMB: 2000, vrijStopMB: 3000, vrijHervatMB: 3000 },
  );
});

test('geheugenrem met nagemaakte getallen: genoeg, krap, tussenin, weer genoeg en niet leesbaar', () => {
  const g = grenzen({ geheugen: { ramStopMB: 1000, ramHervatMB: 1500, vrijStopMB: 2000, vrijHervatMB: 3000 } });
  const m = (ramMB, vrijMB) => ({ ok: true, ramMB, vrijMB });

  // Genoeg
  assert.equal(beslis(g, m(2000, 4000), false), false);
  // Krap op RAM
  assert.equal(beslis(g, m(900, 4000), false), true);
  // Krap op vrij uitdeelbaar geheugen (FreeVirtualMemory), ook al is RAM hoog genoeg
  assert.equal(beslis(g, m(2500, 1800), false), true);
  // Tussen stop en hervat blijft krap (geen schakelen)
  assert.equal(beslis(g, m(1200, 3500), true), true);
  assert.equal(beslis(g, m(2000, 2500), true), true);
  // Weer genoeg pas als beide boven de hervatgrens zitten
  assert.equal(beslis(g, m(1500, 3000), true), false);
  // Niet leesbaar telt altijd als vol (krap)
  assert.equal(beslis(g, { ok: false, ramMB: 0, vrijMB: 0 }, false), true);
  assert.equal(beslis(g, null, false), true);
  assert.equal(beslis(g, { ok: true, ramMB: Number.NaN, vrijMB: 5000 }, false), true);
});

test('maakBewaker onthoudt krap-toestand en herleest grenzen uit porren.json', () => {
  const map = mkdtempSync(join(tmpdir(), 'geheugen-test-'));
  const instPad = join(map, 'porren.json');
  try {
    writeFileSync(instPad, JSON.stringify({ geheugen: { ramStopMB: 1000, ramHervatMB: 1600, vrijStopMB: 2000, vrijHervatMB: 3000 } }));
    const metingen = [
      { ok: true, ramMB: 2000, vrijMB: 4000 }, // genoeg
      { ok: true, ramMB: 800, vrijMB: 4000 },  // krap (RAM)
      { ok: true, ramMB: 1300, vrijMB: 4000 }, // tussen stop en hervat -> blijft krap
      { ok: true, ramMB: 1700, vrijMB: 3200 }, // weer genoeg
      { ok: false, ramMB: 0, vrijMB: 0 },      // niet leesbaar -> telt als vol
      { ok: true, ramMB: 1400, vrijMB: 3200 }, // na niet-leesbaar nog onder hervat -> blijft krap
      { ok: true, ramMB: 1700, vrijMB: 3200 }, // weer boven hervat -> genoeg
    ];
    let i = 0;
    const bewaker = maakBewaker({ lees: () => metingen[i++], instPad });

    assert.equal(bewaker.krap(true), false);
    assert.equal(bewaker.krap(true), true);
    assert.equal(bewaker.krap(true), true);
    assert.equal(bewaker.krap(true), false);
    assert.equal(bewaker.krap(true), true);
    assert.match(bewaker.stand().reden, /niet leesbaar/);
    assert.equal(bewaker.krap(true), true);
    assert.equal(bewaker.krap(true), false);

    // Tijdelijk hoge ondergrens in porren.json (ook met UTF-8 BOM zoals PowerShell 5.1 schrijft) blokkeert meteen, en terugzetten geeft weer vrij
    writeFileSync(instPad, '\uFEFF' + JSON.stringify({ geheugenMB: 99999 }));
    const hoog = maakBewaker({ lees: () => ({ ok: true, ramMB: 4000, vrijMB: 8000 }), instPad });
    assert.equal(hoog.krap(true), true);
    writeFileSync(instPad, JSON.stringify({ geheugenMB: 900 }));
    assert.equal(hoog.krap(true), false);
  } finally {
    rmSync(map, { recursive: true, force: true });
  }
});

test('maakPlaats laat eerst de lokale AI slapen, dan stilstaande gesprekken een voor een, en stopt een bezige AI nooit', async () => {
  const log = [];
  const metingen = [
    { ok: true, ramMB: 700, vrijMB: 1000 },  // begin: krap
    { ok: true, ramMB: 950, vrijMB: 1800 },  // na lokale AI (loslaten): nog onder hervat
    { ok: true, ramMB: 1200, vrijMB: 2200 }, // na lokaal gesprek: nog onder hervat
    { ok: true, ramMB: 1800, vrijMB: 3200 }, // na 1 cloud-gesprek: weer genoeg -> stopt!
  ];
  let idx = 0;
  const bewaker = maakBewaker({
    lees: () => metingen[Math.min(idx++, metingen.length - 1)],
    inst: { geheugen: { ramStopMB: 900, ramHervatMB: 1500, vrijStopMB: 1500, vrijHervatMB: 2500 } },
  });

  const sessies = [
    { id: 's-bezig', h: 'kilocode', n: 'kilo - bezig', bezig: true },
    { id: 's-cloud-1', h: 'opencode', n: 'opencode - stil', bezig: false },
    { id: 's-lokaal-1', h: 'ollama', n: 'hermes lokaal - stil', bezig: false },
    { id: 's-cloud-2', h: 'kiro', n: 'kiro - stil', bezig: false },
    { id: 's-claude', h: 'claude-code', n: 'claude', bezig: false },
  ];

  assert.equal(isLokaalGesprek(sessies[2]), true);
  assert.equal(isLokaalGesprek(sessies[1]), false);

  const uit = await maakPlaats({
    toegestaan: true,
    krap: (vers) => bewaker.krap(vers),
    sessies,
    isBezig: (s) => s.bezig,
    magSlapen: (s) => s.h !== 'claude-code',
    slaapLokaal: async () => { log.push('lokaal-ollama'); return true; },
    laatSlapen: async (s) => { log.push(s.id); return true; },
  });

  assert.equal(uit.lokaalGestopt, true);
  assert.equal(uit.krap, false);
  // Lokale AI eerst, daarna lokaal gesprek, daarna 1 stilstaand cloud-gesprek; s-cloud-2 blijft wakker en s-bezig krijgt nooit een stop
  assert.deepEqual(log, ['lokaal-ollama', 's-lokaal-1', 's-cloud-1']);
  assert.equal(log.includes('s-bezig'), false);
  assert.equal(log.includes('s-claude'), false);
});

test('maakPlaats stopt niemand als een bezige AI pas op het laatste moment actief wordt', async () => {
  const s = { id: 's-1', h: 'kilocode', n: 'kilo', bezig: false };
  const s2 = { id: 's-2', h: 'opencode', n: 'opencode', bezig: false };
  const gestopt = [];
  const uit = await maakPlaats({
    toegestaan: true,
    krap: () => true,
    sessies: [s, s2],
    isBezig: (x) => x.bezig,
    magSlapen: () => true,
    laatSlapen: async (x) => {
      gestopt.push(x.id);
      if (x.id === 's-1') s2.bezig = true; // s-2 begint net aan werk
      return true;
    },
  });
  assert.deepEqual(gestopt, ['s-1']);
  assert.equal(uit.krap, true);
});

test('maakPlaats doet standaard niets zonder expliciete toestemming (no-stop default) en faalt veilig bij fouten', async () => {
  let lokaalAangeroepen = false;
  const gestopt = [];
  const sessies = [{ id: 's-1', h: 'kilocode', n: 'kilo', bezig: false }];

  // Zonder toegestaan: true blijft het strikt read-only
  const zonderOptIn = await maakPlaats({
    krap: () => true,
    sessies,
    isBezig: () => false,
    magSlapen: () => true,
    slaapLokaal: async () => { lokaalAangeroepen = true; return true; },
    laatSlapen: async (x) => { gestopt.push(x.id); return true; },
  });
  assert.equal(zonderOptIn.krap, true);
  assert.equal(zonderOptIn.overgeslagen, 'geen-toestemming');
  assert.equal(lokaalAangeroepen, false);
  assert.deepEqual(gestopt, []);

  // Als isBezig een fout gooit (onbekende status) -> fail-closed, nooit stoppen
  const bijFout = await maakPlaats({
    toegestaan: true,
    krap: () => true,
    sessies,
    isBezig: () => { throw new Error('db niet leesbaar'); },
    magSlapen: () => true,
    laatSlapen: async (x) => { gestopt.push(x.id); return true; },
  });
  assert.equal(bijFout.krap, true);
  assert.deepEqual(gestopt, []);
});

test('magLokaalSlapen weigert bij stale, onbekende, drukke of onbevoegde status (fail-closed)', () => {
  const nu = Date.parse('2026-12-31T21:00:00Z');
  const versVrij = { tijd: nu - 10_000, pauze: false, vraagLoopt: false };

  assert.equal(magLokaalSlapen(versVrij, nu, false), false, 'zonder toestemming nooit');
  assert.equal(magLokaalSlapen(versVrij, nu, true), true, 'vers en expliciet vrij met toestemming');
  assert.equal(magLokaalSlapen({ tijd: nu - 65_000, pauze: false, vraagLoopt: false }, nu, true), false, 'stale status');
  assert.equal(magLokaalSlapen({ tijd: nu + 5_000, pauze: false, vraagLoopt: false }, nu, true), false, 'toekomstige tijdstempel');
  assert.equal(magLokaalSlapen({ tijd: nu - 10_000, pauze: false }, nu, true), false, 'vraagLoopt onbekend');
  assert.equal(magLokaalSlapen({ tijd: nu - 10_000, pauze: false, vraagLoopt: true }, nu, true), false, 'vraag loopt');
  assert.equal(magLokaalSlapen({ tijd: nu - 10_000, pauze: true, vraagLoopt: false }, nu, true), false, 'pauze actief');
  assert.equal(magLokaalSlapen({ tijd: nu - 10_000, pauze: false, vraagLoopt: false, taak: '586' }, nu, true), false, 'actieve taak');
  assert.equal(magLokaalSlapen(null, nu, true), false, 'lege status');
});

test('maakBewaker bewaart krap-toestand tussen aparte runs via staatPad (hysteresis blijft gelden)', () => {
  const map = mkdtempSync(join(tmpdir(), 'geheugen-staat-'));
  const staatPad = join(map, 'geheugen-stand.json');
  const inst = { geheugen: { ramStopMB: 900, ramHervatMB: 1400, vrijStopMB: 1500, vrijHervatMB: 2500 } };
  try {
    // Run 1: krap (RAM 800 < 900) -> slaat krap=true op
    const run1 = maakBewaker({ lees: () => ({ ok: true, ramMB: 800, vrijMB: 4000 }), inst, staatPad });
    assert.equal(run1.krap(true), true);

    // Run 2 (nieuw proces): RAM 1150 ligt tussen 900 (stop) en 1400 (hervat) -> moet krap blijven!
    const run2 = maakBewaker({ lees: () => ({ ok: true, ramMB: 1150, vrijMB: 4000 }), inst, staatPad });
    assert.equal(run2.krap(true), true, 'hysteresis moet overleven tussen losse runs');

    // Run 3 (nieuw proces): RAM 1500 en vrij 3000 >= hervatgrenzen -> weer vrij en slaat krap=false op
    const run3 = maakBewaker({ lees: () => ({ ok: true, ramMB: 1500, vrijMB: 3000 }), inst, staatPad });
    assert.equal(run3.krap(true), false);

    // Run 4 (nieuw proces): RAM 1150 na herstel (wasKrap=false) -> blijft vrij
    const run4 = maakBewaker({ lees: () => ({ ok: true, ramMB: 1150, vrijMB: 3000 }), inst, staatPad });
    assert.equal(run4.krap(true), false);

    // Proefrun (alleenLezen: true): mag bij krap geheugen niets naar staatPad schrijven
    const proef = maakBewaker({ lees: () => ({ ok: true, ramMB: 700, vrijMB: 4000 }), inst, staatPad, alleenLezen: true });
    assert.equal(proef.krap(true), true);
    const volgendeEchte = maakBewaker({ lees: () => ({ ok: true, ramMB: 1150, vrijMB: 3000 }), inst, staatPad });
    assert.equal(volgendeEchte.krap(true), false, 'een proefrun mag de opgeslagen hysteresis niet veranderen voor de volgende echte run');
  } finally {
    rmSync(map, { recursive: true, force: true });
  }
});

test('maakPlaats wacht met hercheckPogingen tot geheugen vrijkomt na één sessie en stopt niet te veel sessies', async () => {
  const gestopt = [];
  let wachtKeer = 0;
  // Begin: krap; na stoppen s-1: 1e check nog krap (OS ruimt nog op), 2e check weer genoeg!
  const krapReeks = [true, true, false];
  let idx = 0;

  const uit = await maakPlaats({
    toegestaan: true,
    hercheckPogingen: 3,
    krap: () => krapReeks[Math.min(idx++, krapReeks.length - 1)],
    sessies: [
      { id: 's-1', h: 'kilocode', n: 'kilo' },
      { id: 's-2', h: 'opencode', n: 'opencode' },
    ],
    isBezig: () => false,
    magSlapen: () => true,
    laatSlapen: async (x) => { gestopt.push(x.id); return true; },
    wacht: async () => { wachtKeer++; },
  });

  assert.equal(uit.krap, false);
  assert.deepEqual(gestopt, ['s-1'], 's-2 mag niet gestopt worden als s-1 bij hercheck al genoeg ruimte gaf');
  assert.equal(wachtKeer, 2);
});
