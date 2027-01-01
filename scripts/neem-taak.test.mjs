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
