// Gebruik: node --test tests/bouw.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bouw } from '../bouw.mjs';
import { startServer } from '../start.mjs';

const VOORBEELD = fileURLToPath(new URL('../voorbeeld', import.meta.url));
const kopie = (t) => { const d = mkdtempSync(join(tmpdir(), 'sb-inhoud-')); t.after(() => rmSync(d, { recursive: true, force: true })); cpSync(VOORBEELD, d, { recursive: true }); return d; };

test('de voorbeeldinhoud vult alle plaatsen in', () => {
  assert.doesNotMatch(bouw(VOORBEELD), /\/\*INHOUD:[A-Z_]+\*\/|%%[A-Z_]+%%/);
});

test('elk scriptblok van de gebouwde pagina is geldige JavaScript', () => {
  for (const [, code] of bouw(VOORBEELD).matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new Function(code));
});

test('ontbrekende inhoud geeft een duidelijke fout', (t) => {
  const d = kopie(t);
  rmSync(join(d, 'POD.js'));
  assert.throws(() => bouw(d), /Inhoud ontbreekt: .*POD\.js/);
});

test('een ontbrekende sleutel in tekst.json geeft een duidelijke fout', (t) => {
  const d = kopie(t);
  const tekst = JSON.parse(readFileSync(join(d, 'tekst.json'), 'utf8'));
  delete tekst.NAAM;
  writeFileSync(join(d, 'tekst.json'), JSON.stringify(tekst));
  assert.throws(() => bouw(d), /Tekst ontbreekt in tekst\.json: NAAM/);
});

test('startServer bouwt indien nodig en serveert StudyBuddy lokaal zonder pad-traversal', async (t) => {
  const uitMap = mkdtempSync(join(tmpdir(), 'sb-dist-'));
  t.after(() => rmSync(uitMap, { recursive: true, force: true }));
  const srv = await startServer({ map: uitMap, poort: 0 });
  t.after(() => srv.sluit());

  const r1 = await fetch(srv.url);
  assert.equal(r1.status, 200);
  assert.match(r1.headers.get('content-type') || '', /text\/html/);
  const html = await r1.text();
  assert.match(html, /StudyBuddy/);

  const r2 = await fetch(`http://127.0.0.1:${srv.poort}/..%2fbouw.mjs`);
  assert.ok(r2.status === 403 || r2.status === 404);
});
