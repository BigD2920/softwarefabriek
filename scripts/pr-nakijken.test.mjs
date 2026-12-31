import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NAKIJK_VERVAL_MS,
  formatPrNakijkOpdracht,
  heeftOnafhankelijkeReview,
  isLimietMelding,
  kiesOpenPrVoorNakijken,
} from './ploeg/pr-nakijken.mjs';

const NU = Date.parse('2026-12-31T20:00:00Z');
const COMMIT_TIJD = '2026-12-31T19:00:00Z';

test('eigen PR en PR van dezelfde AI-familie worden nooit als NAKIJKEN toegewezen (#619)', () => {
  const prs = [
    { number: 701, title: 'feat: eigen werk', headRef: 'ai/kilo-laptop/taak', headSha: 'aaaa1111', headCommitDate: COMMIT_TIJD, reviews: [], comments: [] },
    { number: 702, title: 'feat: andere familie', headRef: 'ai/deepseek/taak', headSha: 'bbbb2222', headCommitDate: COMMIT_TIJD, reviews: [], comments: [] },
  ];
  const keuze = kiesOpenPrVoorNakijken({ naam: 'kilo', prs, nuMs: NU });
  assert.equal(keuze?.number, 702);

  // Alleen eigen PR open -> null
  assert.equal(kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [prs[0]], nuMs: NU }), null);
});

test('al nagekeken PR op de laatste commit wordt niet opnieuw toegewezen (#619)', () => {
  const pr = {
    number: 703,
    title: 'feat: al gereviewed',
    headRef: 'ai/deepseek/taak',
    headSha: 'cccc3333',
    headCommitDate: COMMIT_TIJD,
    reviews: [],
    comments: [{ body: 'GOED — review door buffy op cccc3333', createdAt: '2026-12-31T19:15:00Z' }],
  };
  assert.equal(heeftOnafhankelijkeReview(pr, pr.reviews, pr.comments), true);
  assert.equal(kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], nuMs: NU }), null);

  // Zelf-review door dezelfde familie telt NIET
  const zelf = {
    ...pr,
    comments: [{ body: 'GOED — review door deepseek op cccc3333', createdAt: '2026-12-31T19:15:00Z' }],
  };
  assert.equal(heeftOnafhankelijkeReview(zelf, zelf.reviews, zelf.comments), false);
});

test('limietmelding van een online reviewer telt nooit als review (#619)', () => {
  const limietTekst = 'You have reached your Codex usage limits for code reviews. Try again later.';
  assert.equal(isLimietMelding(limietTekst), true);

  const pr = {
    number: 704,
    title: 'feat: codex zat op limiet',
    headRef: 'ai/deepseek/taak',
    headSha: 'dddd4444',
    headCommitDate: COMMIT_TIJD,
    reviews: [{ author: 'codex-reviewer', state: 'APPROVED', body: limietTekst, createdAt: '2026-12-31T19:10:00Z' }],
    comments: [{ body: `GOED — ${limietTekst}`, createdAt: '2026-12-31T19:11:00Z' }],
  };
  assert.equal(heeftOnafhankelijkeReview(pr, pr.reviews, pr.comments), false);
  const keuze = kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], nuMs: NU });
  assert.equal(keuze?.number, 704);
});

test('actieve nakijk-claim blokkeert < 2 uur en komt na 2 uur stilte vanzelf vrij (#619)', () => {
  const pr = {
    number: 705,
    title: 'feat: wacht op nakijker',
    headRef: 'ai/deepseek/taak',
    headSha: 'eeee5555',
    headCommitDate: COMMIT_TIJD,
    reviews: [],
    comments: [],
  };

  // Claim van 1 uur oud -> nog bezet, niet dubbel uitdelen
  const vers = new Map([[705, { wie: 'buffy', sindsMs: NU - 3600 * 1000 }]]);
  assert.equal(kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], actieveClaims: vers, nuMs: NU }), null);

  // Claim van 2 uur en 1 seconde oud -> verlopen, andere AI neemt vanzelf over
  const verlopen = new Map([[705, { wie: 'buffy', sindsMs: NU - NAKIJK_VERVAL_MS - 1000 }]]);
  const keuze = kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], actieveClaims: verlopen, nuMs: NU });
  assert.equal(keuze?.number, 705);
  assert.equal(keuze?.overgenomenVan, 'buffy');

  const tekst = formatPrNakijkOpdracht('kilo', 'BigD2920/softwarefabriek', keuze);
  assert.match(tekst, /NAKIJKEN PR #705/);
  assert.match(tekst, /overgenomen na >2 uur stilte van buffy/);
  assert.match(tekst, /merge niets automatisch/);
});
