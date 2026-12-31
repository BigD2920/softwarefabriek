import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NAKIJK_VERVAL_MS,
  extraheerGetesteHead,
  extraheerNakijker,
  formatPrNakijkOpdracht,
  heeftOnafhankelijkeReview,
  isLimietMelding,
  kiesOpenPrVoorNakijken,
} from './ploeg/pr-nakijken.mjs';

const NU = Date.parse('2026-12-31T20:00:00Z');
const COMMIT_TIJD = '2026-12-31T19:00:00Z';

test('eigen PR en PR van dezelfde AI-familie worden nooit als NAKIJKEN toegewezen (#619)', () => {
  const prs = [
    { number: 701, title: 'feat: eigen werk', headRef: 'ai/kilo-laptop/taak', headSha: 'aaaa1111bbbb', headCommitDate: COMMIT_TIJD, reviews: [], comments: [] },
    { number: 702, title: 'feat: andere familie', headRef: 'ai/deepseek/taak', headSha: 'bbbb2222cccc', headCommitDate: COMMIT_TIJD, reviews: [], comments: [] },
  ];
  const keuze = kiesOpenPrVoorNakijken({ naam: 'kilo', prs, nuMs: NU });
  assert.equal(keuze?.number, 702);

  // Alleen eigen PR open -> null
  assert.equal(kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [prs[0]], nuMs: NU }), null);
});

test('al nagekeken PR op de laatste commit (REST en opdracht-formaat) wordt niet opnieuw toegewezen (#619)', () => {
  const pr = {
    number: 703,
    title: 'feat: al gereviewed',
    headRef: 'ai/deepseek/taak',
    headSha: 'cccc3333dddd',
    reviews: [],
    comments: [{
      user: { login: 'BigD2920' },
      body: 'GOED — alle tests lokaal gedraaid (10/10).\nNakijker: buffy\nGeteste head: cccc3333',
      created_at: '2026-12-31T19:15:00Z',
    }],
  };
  assert.equal(extraheerNakijker(pr.comments[0].body), 'buffy');
  assert.equal(extraheerGetesteHead(pr.comments[0].body), 'cccc3333');
  assert.equal(heeftOnafhankelijkeReview(pr, pr.reviews, pr.comments), true);
  assert.equal(kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], nuMs: NU }), null);

  // Ook 'ondertekend met' blijft ondersteund
  const ondertekend = {
    ...pr,
    comments: [{
      user: { login: 'BigD2920' },
      body: "GOED — head cccc3333 getest, ondertekend met 'buffy'.",
      created_at: '2026-12-31T19:15:00Z',
    }],
  };
  assert.equal(heeftOnafhankelijkeReview(ondertekend, [], ondertekend.comments), true);

  // GitHub REST formal review met commit_id + Nakijker telt op huidige head, niet op verouderde commit_id
  const restGoed = {
    ...pr,
    comments: [],
    reviews: [{
      user: { login: 'BigD2920' },
      state: 'APPROVED',
      commit_id: 'cccc3333dddd',
      submitted_at: '2026-12-31T19:16:00Z',
      body: 'GOED — rate limit handling in code netjes getest.\nNakijker: buffy',
    }],
  };
  assert.equal(heeftOnafhankelijkeReview(restGoed, restGoed.reviews, []), true);

  const restOud = {
    ...restGoed,
    reviews: [{ ...restGoed.reviews[0], commit_id: '999988887777' }],
  };
  assert.equal(heeftOnafhankelijkeReview(restOud, restOud.reviews, []), false);

  // Review zonder herkenbare nakijkernaam telt NIET (gedeeld GitHub-account)
  const anoniem = {
    ...restGoed,
    reviews: [{ ...restGoed.reviews[0], body: 'LGTM' }],
  };
  assert.equal(heeftOnafhankelijkeReview(anoniem, anoniem.reviews, []), false);

  // Zelf-review door dezelfde familie telt NIET
  const zelf = {
    ...pr,
    comments: [{
      user: { login: 'BigD2920' },
      body: 'GOED\nNakijker: deepseek-laptop\nGeteste head: cccc3333',
      created_at: '2026-12-31T19:15:00Z',
    }],
  };
  assert.equal(heeftOnafhankelijkeReview(zelf, [], zelf.comments), false);

  // Bot-comments tellen nooit als onafhankelijke review
  const botComment = {
    ...pr,
    comments: [{
      user: { login: 'coderabbitai[bot]' },
      body: 'GOED\nNakijker: coderabbit\nGeteste head: cccc3333',
      created_at: '2026-12-31T19:15:00Z',
    }],
  };
  assert.equal(heeftOnafhankelijkeReview(botComment, [], botComment.comments), false);
});

test('limietmelding van een online reviewer telt nooit als review, normale vermelding van rate limit wel (#619)', () => {
  const limietTekst = 'You have reached your Codex usage limits for code reviews. Try again later.';
  assert.equal(isLimietMelding(limietTekst), true);
  assert.equal(isLimietMelding('GOED — rate limit handling en backoff geverifieerd.\nNakijker: buffy'), false);

  const pr = {
    number: 704,
    title: 'feat: codex zat op limiet',
    headRef: 'ai/deepseek/taak',
    headSha: 'dddd4444eeee',
    reviews: [{ user: { login: 'BigD2920' }, state: 'APPROVED', commit_id: 'dddd4444eeee', body: `${limietTekst}\nNakijker: codex` }],
    comments: [{ user: { login: 'BigD2920' }, body: `GOED — ${limietTekst}\nNakijker: codex\nGeteste head: dddd4444`, created_at: '2026-12-31T19:11:00Z' }],
  };
  assert.equal(heeftOnafhankelijkeReview(pr, pr.reviews, pr.comments), false);
  const keuze = kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], nuMs: NU });
  assert.equal(keuze?.number, 704);
});

test('actieve nakijk-claim blokkeert ook andere instantie uit dezelfde familie, en vervalt na 2 uur stilte (#619)', () => {
  const pr = {
    number: 705,
    title: 'feat: wacht op nakijker',
    headRef: 'ai/deepseek/taak',
    headSha: 'eeee5555ffff',
    reviews: [],
    comments: [],
  };

  // Claim van andere instantie binnen dezelfde familie (kilo-laptop) blokkeert kilo (< 2 uur)
  const zelfdeFamilie = new Map([[705, { wie: 'kilo-laptop', sindsMs: NU - 1800 * 1000 }]]);
  assert.equal(kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], actieveClaims: zelfdeFamilie, nuMs: NU }), null);

  // Claim > 2 uur oud maar recente activiteit (< 2 uur) blijft nog actief
  const actief = new Map([[705, { wie: 'buffy', sindsMs: NU - NAKIJK_VERVAL_MS - 600_000, laatsteActiviteitMs: NU - 600_000 }]]);
  assert.equal(kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], actieveClaims: actief, nuMs: NU }), null);

  // Claim > 2 uur stil -> verlopen, andere AI neemt vanzelf over
  const verlopen = new Map([[705, { wie: 'buffy', sindsMs: NU - NAKIJK_VERVAL_MS - 1000 }]]);
  const keuze = kiesOpenPrVoorNakijken({ naam: 'kilo', prs: [pr], actieveClaims: verlopen, nuMs: NU });
  assert.equal(keuze?.number, 705);
  assert.equal(keuze?.overgenomenVan, 'buffy');

  const tekst = formatPrNakijkOpdracht('kilo', 'BigD2920/softwarefabriek', keuze);
  assert.match(tekst, /NAKIJKEN PR #705/);
  assert.match(tekst, /overgenomen na >2 uur stilte van buffy/);
  assert.match(tekst, /Nakijker: kilo/);
  assert.match(tekst, /Geteste head: eeee5555/);
  assert.match(tekst, /merge niets automatisch/);

  // Een oordeel geschreven volgens formatPrNakijkOpdracht wordt direct als afgeronde review herkend
  const oordeelBody = `GOED — gecontroleerd op alle punten.\nNakijker: kilo\nGeteste head: eeee5555`;
  assert.equal(heeftOnafhankelijkeReview(pr, [], [{ user: { login: 'BigD2920' }, body: oordeelBody }]), true);
});
