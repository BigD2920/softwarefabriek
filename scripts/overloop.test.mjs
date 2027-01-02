import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOLA_OVERLOOP_DREMPEL,
  kiesProjectMetOverloop,
  verdeelOverVrijeAis,
} from './ploeg/overloop.mjs';

test('overloop (#594): als Hey Lola maar 1 vrije taak heeft, stromen overige vrije AI\'s direct door zonder dubbel claimen', () => {
  assert.equal(LOLA_OVERLOOP_DREMPEL, 2);

  const plan = verdeelOverVrijeAis({
    vrijeAis: ['kilo', 'deepseek', 'nemotron'],
    lolaVrij: [{ t: '23-antigravity', wat: 'stoel 2' }],
    overigeBouw: [472, 537, 540],
    perPotLimiet: 1,
    geheugenOk: true,
    bezigIds: new Set(['472']), // #472 al bezig: mag niet dubbel geclaimd worden
  });

  assert.equal(plan.length, 3);
  assert.deepEqual(plan[0], { ai: 'kilo', soort: 'hey-lola', taak: { t: '23-antigravity', wat: 'stoel 2' }, overloop: true });
  assert.deepEqual(plan[1], { ai: 'deepseek', soort: 'overloop', taak: 537, overloop: true });
  assert.deepEqual(plan[2], { ai: 'nemotron', soort: 'overloop', taak: 540, overloop: true });
});

test('overloop (#594): bij >= 2 vrije Hey Lola-taken blijft overloop uit', () => {
  const keuze = kiesProjectMetOverloop({
    lolaVrij: [{ t: '1-a' }, { t: '2-b' }],
    overigeBouw: [472, 537],
  });
  assert.equal(keuze.soort, 'hey-lola');
  assert.equal(keuze.overloop, false);
  assert.deepEqual(keuze.overloopKandidaten, []);
});

test('overloop (#594): geheugenrem en PERPOT-limiet blokkeren nieuwe toewijzingen', () => {
  assert.deepEqual(
    verdeelOverVrijeAis({
      vrijeAis: ['kilo', 'deepseek'],
      lolaVrij: [{ t: '23-antigravity' }],
      overigeBouw: [537],
      geheugenOk: false,
    }),
    [],
  );

  const enkel = kiesProjectMetOverloop({
    lolaVrij: [],
    overigeBouw: [537],
    vrijeSloten: 0,
  });
  assert.equal(enkel.soort, 'pauze');
  assert.equal(enkel.reden, 'perpot-limiet');
});
