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

test('overloop (#594): bij 1 vrije Hey Lola-taak en 3 vrije AI\'s krijgt AI 1 Hey Lola en stromen AI 2 en 3 atomisch door', async () => {
  const { kiesEnClaimBouwTaak } = await import('./ploeg/neem-taak.mjs');
  const geclaimd = new Set();
  const claimFn = (taak) => {
    const key = String(taak);
    if (geclaimd.has(key)) return false;
    geclaimd.add(key);
    return true;
  };
  const isVrij = (t) => !geclaimd.has(String(t));
  const lola = [{ t: '23-stap', wat: 'enige vrije lola-stap' }];
  const bouw = [472, 537, 540];

  const r1 = await kiesEnClaimBouwTaak({ naam: 'kilo', lola, bouw, isVrij, claimFn });
  const r2 = await kiesEnClaimBouwTaak({ naam: 'deepseek', lola, bouw, isVrij, claimFn });
  const r3 = await kiesEnClaimBouwTaak({ naam: 'nemotron', lola, bouw, isVrij, claimFn });

  assert.equal(r1?.soort, 'hey-lola');
  assert.equal(r1?.taak?.t, '23-stap');
  assert.equal(r1?.overloop, true);
  assert.equal(r2?.soort, 'overloop');
  assert.equal(r2?.taak, 472);
  assert.equal(r3?.soort, 'overloop');
  assert.equal(r3?.taak, 537);
  assert.deepEqual([...geclaimd], ['23-stap', '472', '537']);
});
