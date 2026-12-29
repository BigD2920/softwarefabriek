import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const map = mkdtempSync(join(tmpdir(), 'kringloop-')), bron = join(map, 'bron.git'), werk = join(map, 'werk');
const g = (...a) => execFileSync('git', ['-C', werk, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bron]); execFileSync('git', ['init', '-q', '-b', 'main', werk]);
const zet = (pad, tekst) => { mkdirSync(join(werk, pad, '..'), { recursive: true }); writeFileSync(join(werk, pad), tekst); };
const tak = (naam, taak, pad, tekst) => { g('checkout', '-q', '-B', `ai/${naam}/${taak}`, 'main'); zet(pad, tekst); g('add', '-A'); g('commit', '-qm', taak); g('push', '-qf', bron, `HEAD:refs/heads/ai/${naam}/${taak}`); };
zet('scripts/a.test.mjs', "import test from 'node:test'; import a from 'node:assert'; import { x } from '../x.mjs'; test('x', () => a.equal(x, 1));\n"); zet('x.mjs', 'export const x = 1;\n');
g('add', '-A'); g('commit', '-qm', 'begin'); g('push', '-q', bron, 'main');
process.env.PLOEG_URL = bron; process.chdir(werk);
const k = await import('./ploeg/kringloop.mjs');
const bewijs = 'x.mjs nagelezen, de test leest de echte waarde en die klopt.';

test('van klaar tot werkversie, alleen na een oordeel van een andere AI', () => {
  tak('kiro', '1', 'y.mjs', 'export const y = 2;\n');
  k.zetRef('refs/claims/1', 'kiro neemt 1');
  assert.equal(k.fase('1').fase, 'bezig');
  k.meldKlaar('kiro', '1');
  assert.equal(k.fase('1').fase, 'nakijken');
  assert.throws(() => k.samenvoegen('1'), /geen andere AI/);
  assert.throws(() => k.geefOordeel('kiro-laptop', '1', 'GOED', bewijs), /eigen werk/);
  assert.throws(() => k.geefOordeel('kilo', '1', 'GOED', 'ok'), /bewijs/);
  k.geefOordeel('kilo', '1', 'AANPASSEN', bewijs);
  assert.equal(k.fase('1').fase, 'aanpassen');
  tak('kiro', '1', 'y.mjs', 'export const y = 3;\n');
  k.meldKlaar('kiro', '1');
  assert.equal(k.fase('1').fase, 'nakijken', 'een nieuwe versie vraagt een nieuw oordeel');
  assert.match(k.geefOordeel('kilo', '1', 'GOED', bewijs), /werkversie/);
  assert.equal(k.fase('1').fase, 'samengevoegd');
});
test('rode tests, bewaakte bestanden en sleutels komen er niet in', () => {
  const probeer = (n, pad, tekst) => { tak('kiro', n, pad, tekst); k.meldKlaar('kiro', n); return () => k.geefOordeel('kilo', n, 'GOED', bewijs); };
  assert.throws(probeer('2', 'x.mjs', 'export const x = 9;\n'), /falen de tests/);
  assert.throws(probeer('3', 'scripts/ploeg/z.mjs', '1;\n'), /bewaakte/);
  assert.throws(probeer('4', 'z.mjs', `const s = "ghp_${'a1B2'.repeat(9)}";\n`), /sleutel/);
  assert.equal(k.isSamen('2') || k.isSamen('3') || k.isSamen('4'), false);
});

test('geblokkeerd geeft de taak vrij, te groot telt niet, en stille claims vervallen', () => {
  k.zetRef('refs/claims/91', 'kilo neemt 91');
  assert.throws(() => k.meldGeblokkeerd('kilo', '91', 'Te groot voor een sessie, beter als aparte kleinere taak.'), /geen blokkade/);
  assert.ok(k.refs('refs/claims/91').size);
  k.meldGeblokkeerd('kilo', '91', 'npm ci faalt: het pakket sherpa ontbreekt op Windows, ook na opnieuw proberen.');
  assert.equal(k.refs('refs/claims/91').size, 0);
  assert.ok(k.overslaan('kilolaptop').has('91')); assert.ok(!k.overslaan('kiro').has('91'));
  assert.ok(k.overslaan('kiro', ['refs/geblokkeerd/91/kilo', 'refs/geblokkeerd/91/opencode']).has('91'));
  k.zetRef('refs/claims/92', 'kiro neemt 92');
  assert.deepEqual(k.ruimOud(), []);
  assert.deepEqual(k.ruimOud(Date.now() + 13 * 3600e3).filter(x => x.startsWith('92')), ['92 (kiro)']);
});
