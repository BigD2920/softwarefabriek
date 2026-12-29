import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { uitleg, naamVan, claudeStand, volgorde, managerPrompt, werkPrompt } = createRequire(import.meta.url)('./ploeg/porren.cjs');
const nu = Date.parse('2026-12-29T02:00:00Z'), u = '2026-12-29 01:51:40.4401419 +0000 UTC';

test('Claude telt alleen mee met een vers weekverbruik onder 75% en zonder limiet', () => {
  assert.equal(claudeStand({ u, p: 40, pr: 486541 }, nu).er, true);
  assert.equal(claudeStand({ u, p: 80, pr: 486541 }, nu).er, false);
  assert.equal(claudeStand({ u, p: 10, pr: 7200 }, nu).er, false, 'alleen het 5-uursvenster gekend');
  assert.equal(claudeStand({ u: u.replace('29', '27'), p: 40, pr: 486541 }, nu).er, false, 'te oud');
  assert.equal(claudeStand({ u, p: 40, pr: 486541, limiet: '2026-12-29 03:00:00 +0000 UTC' }, nu).er, false);
  assert.equal(claudeStand(undefined, nu).er, false);
});
test('vaste managers eerst, dan wie al inviel, elk programma een keer', () => {
  const s = [{ id: 's1', h: 'kiro', n: 'kiro-laptop - bouwer' }, { id: 's8', h: 'kiro', n: 'manager - praat hier' }, { id: 's4', h: 'kilocode' }, { id: 's5', h: 'opencode' }, { id: 's2', h: 'agy' }, { id: 's7', h: 'claude-code' }];
  assert.deepEqual(volgorde(s).map(x => x.id), ['s7', 's2', 's8', 's5', 's4']);
  assert.deepEqual(volgorde(s, ['s4']).map(x => x.id), ['s7', 's2', 's4', 's8', 's5']);
  assert.deepEqual(volgorde(s, [], ['opencode', 'kilocode']).map(x => x.id).slice(0, 2), ['s5', 's4']);
});
test('prompts: naam ingevuld, Drive zonder repolink', () => {
  assert.equal(naamVan({ n: 'kilolaptop - bouwer', h: 'kilocode' }), 'kilolaptop');
  assert.equal(naamVan({ n: 'manager - praat hier', h: 'kiro' }), 'kiro');
  assert.match(werkPrompt({ p: 'softwarefabriek', n: 'kilolaptop - bouwer', h: 'kilocode' }), /BigD2920\/softwarefabriek.*neem-taak\.mjs kilolaptop/);
  assert.doesNotMatch(werkPrompt({ p: 'drive', h: 'kiro' }), /github\.com/i);
  assert.match(managerPrompt('kiro', 1), /verdeelt/); assert.match(managerPrompt('kiro', 2), /neemt over/);
});
test('limieten in gewone taal', () => {
  assert.match(uitleg('Individual quota reached. Resets in 2h50m59s.'), /^limiet op tot \d\d:\d\d$|^limiet op tot /);
  assert.match(uitleg('The monthly usage limit has been reached'), /maandlimiet/);
  assert.match(uitleg('Daily free limit reached. Try again in 3h'), /limiet op tot/);
  assert.match(uitleg('Please sign in'), /niet aangemeld/);
});
