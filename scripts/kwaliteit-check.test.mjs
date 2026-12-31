import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { controleerKwaliteit } from './ploeg/kwaliteit-check.mjs';

test('kwaliteit-check (#595): signaleert SIGINT/SIGTERM zonder close() of process.exit()', () => {
  const fout = controleerKwaliteit('server.mjs', `
    process.on('SIGTERM', () => { console.log('stop'); });
  `);
  assert.equal(fout.length, 1);
  assert.equal(fout[0].regel, 'nette-afsluiting');
  assert.match(fout[0].uitleg, /server\.close\(\)/);
  assert.match(fout[0].uitleg, /process\.exit\(\)/);

  const goed = controleerKwaliteit('server.mjs', `
    process.once('SIGTERM', () => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    });
  `);
  assert.deepEqual(goed, []);
});

test('kwaliteit-check (#595): signaleert tijdbom-test zonder geïnjecteerde klok, laat nette nu-test door', () => {
  const tijdbom = controleerKwaliteit('tests/datum.test.mjs', `
    const d = '2026-12-31T10:00:00Z';
    assert.ok(Date.parse(d) <= Date.now());
  `);
  assert.equal(tijdbom.length, 1);
  assert.equal(tijdbom[0].regel, 'tijdbom-test');

  const netjes = controleerKwaliteit('tests/datum.test.mjs', `
    const nu = () => Date.parse('2026-12-31T10:00:00Z');
    assert.ok(nu() > 0);
  `);
  assert.deepEqual(netjes, []);
});

test('scripts/ploeg/REGELS.md bevat beide #595-kwaliteitsregels', () => {
  const regels = fs.readFileSync(path.resolve(import.meta.dirname, 'ploeg', 'REGELS.md'), 'utf8');
  assert.match(regels, /Geen tijdbom-tests/);
  assert.match(regels, /Nette server-afsluiting/);
});
