import test from 'node:test';
import assert from 'node:assert/strict';
import { leesVolgorde, leesLola } from './ploeg/neem-taak.mjs';

test('volgorde: bouwtaken en denkwerk apart, later en Hey Lola overgeslagen', () => {
  const v = leesVolgorde(`uitleg #1
## Neem de bovenste taak die vrij is
**Prioriteit 1: Hey Lola** (plan #9)
- Zonder code: #527 nakijken
- Nu: #520 Claude
**Prioriteit 2: De Softwarefabriek**
- Nu: #472 kiezen \u00b7 #539 schetsen (geen code) \u00b7 #538 thema's
- Als laatste: #478 breken
**A. Denkwerk**
- #512 Controlekamer
**B. JobHunter** (plan #461)
- **Eerst:** #550 gsm. Tegelijk mag #551
- Later: #479`);
  assert.deepEqual(v, { bouw: [472, 538, 550, 551], denk: [527, 539, 512] });
});

test('Hey Lola: alleen taken waarvan alles ervoor klaar is en die niemand heeft', () => {
  const tabel = `| Taak | Wat | Pas na | Bestanden |
|---|---|---|---|
| 1-a | een | niets | x |
| 2-b | twee | 1-a | x |
| 3-c | drie | 2-b | x |
| x-1-a | jacht | 1-a | x |`;
  assert.deepEqual(leesLola(tabel, new Set(['1-a']), ['refs/heads/ai/kiro/x-1-a']), [{ t: '2-b', wat: 'twee' }]);
});

test('WIP-limiet (#590): hoogstens 1 actief bouw/aanpas-werk per familie, max 2 open claims totaal, samengevoegd telt niet mee en eigenaar volgt huidige claim', async () => {
  const { controleerWipLimiet, effectieveClaimStatus } = await import('./ploeg/neem-taak.mjs');

  // Geen eigen claims -> mag
  assert.equal(controleerWipLimiet('kilo', []).toegestaan, true);

  // Andere familie bezig -> mag
  assert.equal(controleerWipLimiet('kilo', [{ taak: '501', bouwer: 'deepseek', fase: 'bezig' }]).toegestaan, true);

  // Samengevoegde taken tellen nooit mee als open claim
  assert.equal(controleerWipLimiet('kilo', [
    { taak: '501', bouwer: 'kilo', fase: 'samengevoegd' },
    { taak: '502', bouwer: 'kilo-laptop', fase: 'samengevoegd' },
  ]).toegestaan, true);
  assert.equal(effectieveClaimStatus('501', 'kilo', { fase: 'samengevoegd' }), null);

  // Verouderde refs/klaar van eerdere eigenaar (deepseek) telt niet voor nieuwe eigenaar (kilo -> bezig)
  assert.deepEqual(
    effectieveClaimStatus('506', 'kilo', { fase: 'nakijken', bouwer: 'deepseek' }),
    { taak: '506', bouwer: 'kilo', fase: 'bezig' },
  );

  // Zelfde familie (kilo-laptop vs kilo) bezig of aanpassen -> geblokkeerd
  const blokBezig = controleerWipLimiet('kilo', [{ taak: '502', bouwer: 'kilo-laptop', fase: 'bezig' }]);
  assert.equal(blokBezig.toegestaan, false);
  assert.match(blokBezig.reden, /WIP-limiet/);

  const blokAanpas = controleerWipLimiet('kilo-laptop', [{ taak: '503', bouwer: 'kilo', fase: 'aanpassen' }]);
  assert.equal(blokAanpas.toegestaan, false);

  // 1 eigen claim in fase 'nakijken' -> 1 extra taak mag nog (totaal < 2)
  assert.equal(controleerWipLimiet('kilo', [{ taak: '504', bouwer: 'kilo', fase: 'nakijken' }]).toegestaan, true);

  // 2 eigen claims in fase 'nakijken'/'goed' -> geblokkeerd (max 2 totaal)
  const blokTwee = controleerWipLimiet('kilo', [
    { taak: '504', bouwer: 'kilo', fase: 'nakijken' },
    { taak: '505', bouwer: 'kilo-laptop', fase: 'goed' },
  ]);
  assert.equal(blokTwee.toegestaan, false);
  assert.match(blokTwee.reden, /maximum 2/);
});

test('overloop (#594): bij 1 vrije Hey Lola-taak en 3 vrije AI\'s krijgt AI 1 Hey Lola en stromen AI 2 en 3 atomisch door', async () => {
  const { kiesEnClaimBouwTaak } = await import('./ploeg/neem-taak.mjs');
  const geclaimd = new Set();
  const claimFn = (taak) => {
    const key = String(taak);
    if (geclaimd.has(key)) return false;
    geclaimd.add(key);
    return `sha-${key}`;
  };
  const isVrij = (t) => !geclaimd.has(String(t));
  const lola = [{ t: '23-stap', wat: 'enige vrije lola-stap' }];
  const bouw = [472, 537, 540];

  const r1 = await kiesEnClaimBouwTaak({ naam: 'kilo', lola, bouw, isVrij, claimFn });
  const r2 = await kiesEnClaimBouwTaak({ naam: 'deepseek', lola, bouw, isVrij, claimFn });
  const r3 = await kiesEnClaimBouwTaak({ naam: 'nemotron', lola, bouw, isVrij, claimFn });

  assert.equal(r1?.soort, 'hey-lola');
  assert.equal(r1?.taak?.t, '23-stap');
  assert.equal(r1?.sha, 'sha-23-stap');
  assert.equal(r1?.overloop, true);
  assert.equal(r2?.soort, 'overloop');
  assert.equal(r2?.taak, 472);
  assert.equal(r2?.sha, 'sha-472');
  assert.equal(r3?.soort, 'overloop');
  assert.equal(r3?.taak, 537);
  assert.deepEqual([...geclaimd], ['23-stap', '472', '537']);
});

test('overloop (#594): geheugenOk=false en vrijeSloten=0 blokkeren echte dispatch zonder claimFn aan te roepen', async () => {
  const { kiesEnClaimBouwTaak } = await import('./ploeg/neem-taak.mjs');
  let claimCalls = 0;
  const claimFn = () => { claimCalls++; return 'sha-mag-niet'; };
  const lola = [{ t: '23-stap', wat: 'enige vrije stap' }];
  const bouw = [472, 537];

  const rMem = await kiesEnClaimBouwTaak({ naam: 'kilo', lola, bouw, geheugenOk: false, claimFn });
  assert.deepEqual(rMem, { soort: 'pauze', reden: 'geheugenrem', overloop: false, taak: null });

  const rSlot = await kiesEnClaimBouwTaak({ naam: 'kilo', lola, bouw, vrijeSloten: 0, claimFn });
  assert.deepEqual(rSlot, { soort: 'pauze', reden: 'perpot-limiet', overloop: false, taak: null });
  assert.equal(claimCalls, 0);
});

test('overloop (#594): bij claim-race (CAS weigert eerste kandidaat) en dependency-geblokkeerde Hey Lola-stappen stroomt dispatch veilig door', async () => {
  const { kiesEnClaimBouwTaak } = await import('./ploeg/neem-taak.mjs');
  const tabel = `| Taak | Wat | Pas na | Bestanden |
|---|---|---|---|
| 1-a | klaar | niets | x |
| 2-b | vrij | 1-a | x |
| 3-c | geblokkeerd door 2-b | 2-b | x |`;
  // 3-c wacht op 2-b, dus slechts 1 echt vrije Hey Lola-taak (< 2 -> overloop actief)
  const lola = leesLola(tabel, new Set(['1-a']), []);
  assert.deepEqual(lola, [{ t: '2-b', wat: 'vrij' }]);

  const pogingen = [];
  const claimFn = (taak) => {
    pogingen.push(String(taak));
    // Simuleer verloren CAS-race op 2-b en 472; pas 537 lukt
    return String(taak) === '537' ? 'sha-537' : false;
  };
  const res = await kiesEnClaimBouwTaak({ naam: 'kilo', lola, bouw: [472, 537], claimFn });
  assert.equal(res?.soort, 'overloop');
  assert.equal(res?.taak, 537);
  assert.equal(res?.sha, 'sha-537');
  assert.deepEqual(pogingen, ['2-b', '472', '537']);
});
