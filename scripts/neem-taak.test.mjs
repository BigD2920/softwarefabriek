import test from 'node:test';
import assert from 'node:assert/strict';
import { leesVolgorde, leesLola, lichtEerst, wipBlok } from './ploeg/neem-taak.mjs';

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

test('wipBlok: geen eigen claims = mag nemen', () => {
  const claims = new Map([['refs/claims/100', 'sha']]);
  const blok = wipBlok('kilo', claims, { eigenaar: () => 'ander', fase: () => ({ fase: 'bezig' }) });
  assert.equal(blok, '');
});

test('wipBlok: eigen claim bezig blokkeert nieuwe bouwtaak', () => {
  const claims = new Map([['refs/claims/100', 'sha']]);
  const blok = wipBlok('kilo-laptop', claims, { eigenaar: () => 'kilo', fase: () => ({ fase: 'bezig' }) });
  assert.match(blok, /100/);
  assert.match(blok, /bezig|af|vrij/i);
});

test('wipBlok: eigen claim aanpassen blokkeert nieuwe bouwtaak', () => {
  const claims = new Map([['refs/claims/100', 'sha']]);
  const blok = wipBlok('kilo', claims, { eigenaar: () => 'kilo', fase: () => ({ fase: 'aanpassen' }) });
  assert.match(blok, /100/);
});

test('wipBlok: eigen claim nakijken mag, maar tweede claim blokkeert (max 2)', () => {
  const claims = new Map([['refs/claims/100', 'a'], ['refs/claims/200', 'b']]);
  const fases = { '100': { fase: 'nakijken' }, '200': { fase: 'nakijken' } };
  const blok = wipBlok('kilo', claims, { eigenaar: () => 'kilo', fase: (t) => fases[t] });
  assert.match(blok, /2|hoogstens|max/i);
});

test('wipBlok: eigen claim goed/nakijken staat 1 extra toe', () => {
  const claims = new Map([['refs/claims/100', 'a']]);
  const blok = wipBlok('kilo', claims, { eigenaar: () => 'kilo', fase: () => ({ fase: 'nakijken' }) });
  assert.equal(blok, '');
});

test('wipBlok: andere familie telt niet mee', () => {
  const claims = new Map([['refs/claims/100', 'a'], ['refs/claims/200', 'b']]);
  const eig = { '100': 'kilo', '200': 'buffy' };
  const blok = wipBlok('kilo', claims, { eigenaar: (t) => eig[t], fase: () => ({ fase: 'bezig' }) });
  assert.match(blok, /100/);
  assert.doesNotMatch(blok, /200/);
});
