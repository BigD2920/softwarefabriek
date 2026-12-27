import test from 'node:test';
import assert from 'node:assert/strict';
import { lees, beslis, ongedaanMaken, filter, STATUSSEN } from '../bron.js';

test('lees() retourneert alle vacatures met status nieuw', () => {
  const jobs = lees();
  assert.equal(jobs.length, 8);
  assert.ok(jobs.every((j) => j.status === STATUSSEN.nieuw));
  assert.ok(jobs.every((j) => j.id && j.titel && j.gemeente));
});

test('beslis() markeert een vacature als goedgekeurd', () => {
  const jobs = lees();
  const updated = beslis(jobs, 'v1', STATUSSEN.goedgekeurd);
  const v1 = updated.find((j) => j.id === 'v1');
  assert.equal(v1.status, STATUSSEN.goedgekeurd);
  assert.ok(v1.beslistOp);
  // Andere vacatures ongewijzigd
  assert.equal(updated.find((j) => j.id === 'v2').status, STATUSSEN.nieuw);
});

test('beslis() markeert een vacature als afgewezen', () => {
  const jobs = lees();
  const updated = beslis(jobs, 'v3', STATUSSEN.afgewezen);
  assert.equal(updated.find((j) => j.id === 'v3').status, STATUSSEN.afgewezen);
});

test('beslis() markeert een vacature als later', () => {
  const jobs = lees();
  const updated = beslis(jobs, 'v5', STATUSSEN.later);
  assert.equal(updated.find((j) => j.id === 'v5').status, STATUSSEN.later);
});

test('beslis() gooit fout bij ongeldige keuze', () => {
  const jobs = lees();
  assert.throws(() => beslis(jobs, 'v1', 'ongeldig'));
});

test('beslis() gooit fout bij onbekend id', () => {
  const jobs = lees();
  assert.throws(() => beslis(jobs, 'niet-bestaand', STATUSSEN.goedgekeurd));
});

test('beslis() muteert niet de originele lijst', () => {
  const jobs = lees();
  const original = jobs.map((j) => ({ ...j }));
  beslis(jobs, 'v1', STATUSSEN.goedgekeurd);
  assert.deepEqual(jobs, original);
});

test('ongedaanMaken() zet status terug op nieuw', () => {
  const jobs = lees();
  const approved = beslis(jobs, 'v1', STATUSSEN.goedgekeurd);
  const restored = ongedaanMaken(approved, 'v1');
  assert.equal(restored.find((j) => j.id === 'v1').status, STATUSSEN.nieuw);
  assert.equal(restored.find((j) => j.id === 'v1').beslistOp, undefined);
});

test('filter() op reistijd', () => {
  const jobs = lees();
  const gefilterd = filter(jobs, { reistijdMax: 20 });
  assert.ok(gefilterd.every((j) => j.reistijdMin <= 20));
  assert.ok(gefilterd.length < jobs.length);
});

test('filter() op loon', () => {
  const jobs = lees();
  const gefilterd = filter(jobs, { loonMin: 2500 });
  assert.ok(gefilterd.every((j) => j.loonVan >= 2500));
});

test('filter() op kanaal', () => {
  const jobs = lees();
  const gefilterd = filter(jobs, { kanaal: 'Formulier' });
  assert.ok(gefilterd.every((j) => j.kanaal === 'Formulier'));
});

test('filter() zonder filters retourneert alles', () => {
  const jobs = lees();
  const gefilterd = filter(jobs, {});
  assert.equal(gefilterd.length, jobs.length);
});

test('STATUSSEN heeft de verwachte waarden', () => {
  assert.equal(STATUSSEN.nieuw, 'nieuw');
  assert.equal(STATUSSEN.goedgekeurd, 'goedgekeurd');
  assert.equal(STATUSSEN.afgewezen, 'afgewezen');
  assert.equal(STATUSSEN.later, 'later');
});
