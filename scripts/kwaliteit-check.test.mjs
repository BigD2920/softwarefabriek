import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { controleerKwaliteit } from './ploeg/kwaliteit-check.mjs';

test('kwaliteit-check (#595): signaleert SIGINT/SIGTERM zonder close(), process.exit(0) of fallback-timeout', () => {
  const fout = controleerKwaliteit('server.mjs', `
    process.on('SIGTERM', () => { console.log('stop'); });
  `);
  assert.equal(fout.length, 1);
  assert.equal(fout[0].regel, 'nette-afsluiting');
  assert.match(fout[0].uitleg, /server\.close\(\)/);
  assert.match(fout[0].uitleg, /process\.exit\(0\)/);
  assert.match(fout[0].uitleg, /fallback-timeout/);

  // Zonder fallback-timeout faalt de check ook
  const zonderTimeout = controleerKwaliteit('server.mjs', `
    process.once('SIGTERM', () => {
      server.close(() => process.exit(0));
    });
  `);
  assert.equal(zonderTimeout.length, 1);
  assert.match(zonderTimeout[0].uitleg, /fallback-timeout/);

  // process.exit(1) op het normale pad volstaat niet (normaal afsluiten hoort code 0 te zijn)
  const verkeerdeExit = controleerKwaliteit('server.mjs', `
    process.once('SIGTERM', () => {
      server.close(() => process.exit(1));
      setTimeout(() => process.exit(1), 3000).unref();
    });
  `);
  assert.equal(verkeerdeExit.length, 1);
  assert.match(verkeerdeExit[0].uitleg, /process\.exit\(0\)/);

  // Volledige inline handler slaagt
  const goed = controleerKwaliteit('server.mjs', `
    process.once('SIGTERM', () => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    });
  `);
  assert.deepEqual(goed, []);
});

test('kwaliteit-check (#595): negeert comments en ongerelateerde close/exit elders, volgt benoemde handler', () => {
  // Alleen in comment genoemd -> geen waarschuwing
  const alleenComment = controleerKwaliteit('server.mjs', `
    // Voorbeeld: process.on('SIGTERM', () => {})
    export const ok = true;
  `);
  assert.deepEqual(alleenComment, []);

  // Losse server.close() en process.exit(0) buiten de handler mogen de handler niet groen maken
  const elders = controleerKwaliteit('server.mjs', `
    function cleanupElders() {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 1000);
    }
    process.on('SIGTERM', () => { console.log('alleen log'); });
  `);
  assert.equal(elders.length, 1);
  assert.equal(elders[0].regel, 'nette-afsluiting');

  // Benoemde handlerfunctie wordt gevolgd
  const benoemdGoed = controleerKwaliteit('server.mjs', `
    function sluitNetjes() {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 3000).unref();
    }
    process.once('SIGINT', sluitNetjes);
  `);
  assert.deepEqual(benoemdGoed, []);
});

test('kwaliteit-check (#595): signaleert tijdbom-test ook als nu = Date.now(), accepteert echte klok-injectie (incl. getTime)', () => {
  const tijdbom = controleerKwaliteit('tests/datum.test.mjs', `
    const d = '2026-12-31T10:00:00Z';
    assert.ok(Date.parse(d) <= Date.now());
  `);
  assert.equal(tijdbom.length, 1);
  assert.equal(tijdbom[0].regel, 'tijdbom-test');

  // Een variabele 'nu = Date.now()' is GEEN klok-injectie maar juist een live klok!
  const schijnInjectie = controleerKwaliteit('tests/datum.test.mjs', `
    const nu = Date.now();
    const d = '2026-12-31T10:00:00Z';
    assert.ok(Date.parse(d) <= nu);
  `);
  assert.equal(schijnInjectie.length, 1);
  assert.equal(schijnInjectie[0].regel, 'tijdbom-test');

  // Echte geïnjecteerde klok (nu of getTime) zonder live Date.now() of als optie doorgegeven
  const netjes = controleerKwaliteit('tests/datum.test.mjs', `
    const nu = () => Date.parse('2026-12-31T10:00:00Z');
    assert.ok(nu() > 0);
  `);
  assert.deepEqual(netjes, []);

  const metGetTime = controleerKwaliteit('tests/datum.test.mjs', `
    const start = Date.now();
    const res = bereken({ getTime: () => Date.parse('2026-12-31T10:00:00Z') });
    assert.ok(res && start >= 0);
  `);
  assert.deepEqual(metGetTime, []);
});

test('scripts/ploeg/REGELS.md bevat beide #595-kwaliteitsregels', () => {
  const regels = fs.readFileSync(path.resolve(import.meta.dirname, 'ploeg', 'REGELS.md'), 'utf8');
  assert.match(regels, /Geen tijdbom-tests/);
  assert.match(regels, /Nette server-afsluiting/);
});
