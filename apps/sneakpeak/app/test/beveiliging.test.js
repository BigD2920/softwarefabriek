'use strict';
// Eenheidstests voor lib/beveiliging.js — draaien met: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const b = require('../lib/beveiliging');

const TOKEN = 'a'.repeat(64);
const req = (path, headers = {}, method = 'GET') => ({ method, path, headers: { host: 'localhost:8080', ...headers } });
const check = r => b.controleerStudioVerzoek(r, { poort: 8080, token: TOKEN });

test('gelijkGeheim', () => {
  assert.equal(b.gelijkGeheim('abc', 'abc'), true);
  assert.equal(b.gelijkGeheim('abc', 'abd'), false);
  assert.equal(b.gelijkGeheim('abc', 'abcd'), false);
  assert.equal(b.gelijkGeheim('', ''), false, 'lege sleutel mag nooit gelden');
  assert.equal(b.gelijkGeheim(undefined, 'x'), false);
});

test('leesCookie', () => {
  assert.equal(b.leesCookie('lr=1; lrs=2', 'lrs'), '2');
  assert.equal(b.leesCookie('lrs=2; lr=1', 'lr'), '1');
  assert.equal(b.leesCookie('xlrs=9', 'lrs'), null);
  assert.equal(b.leesCookie(undefined, 'lrs'), null);
});

test('studiopagina zonder token bereikbaar, API niet', () => {
  assert.equal(check(req('/')).ok, true);
  assert.equal(check(req('/studio.js')).ok, true);
  assert.deepEqual(check(req('/api/info')).status, 401);
  assert.deepEqual(check(req('/media/x/y.webm')).status, 401);
  assert.deepEqual(check(req('/gsm/tunnel')).status, 401);
});

test('token via header of cookie', () => {
  assert.equal(check(req('/api/info', { 'x-lr-token': TOKEN })).ok, true);
  assert.equal(check(req('/api/info', { cookie: 'lrs=' + TOKEN })).ok, true);
  assert.equal(check(req('/api/info', { 'x-lr-token': 'b'.repeat(64) })).status, 401);
});

test('DNS-rebinding: vreemde Host geweigerd, ook met token', () => {
  assert.equal(check(req('/api/info', { host: 'evil.example:8080', 'x-lr-token': TOKEN })).status, 403);
  assert.equal(check(req('/', { host: 'evil.example:8080' })).status, 403);
  assert.equal(check(req('/', { host: 'localhost:9999' })).status, 403);
  assert.equal(check(req('/', { host: '127.0.0.1:8080' })).ok, true);
  assert.equal(check(req('/', { host: '' })).status, 403);
});

test('Origin van een andere site geweigerd', () => {
  assert.equal(check(req('/api/lessen', { origin: 'https://evil.example', cookie: 'lrs=' + TOKEN }, 'POST')).status, 403);
  assert.equal(check(req('/api/lessen', { origin: 'null', cookie: 'lrs=' + TOKEN }, 'POST')).status, 403);
  assert.equal(check(req('/api/lessen', { origin: 'http://localhost:8443', cookie: 'lrs=' + TOKEN }, 'POST')).status, 403);
  assert.equal(check(req('/api/lessen', { origin: 'http://localhost:8080', cookie: 'lrs=' + TOKEN }, 'POST')).ok, true);
});

test('Fetch-metadata: alleen navigatie van buitenaf', () => {
  const nav = { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' };
  assert.equal(check(req('/', nav)).ok, true, 'link "Studio openen" uit het paneel');
  assert.equal(check(req('/api/info', { ...nav, cookie: 'lrs=' + TOKEN })).status, 403);
  assert.equal(check(req('/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' })).status, 403);
  assert.equal(check(req('/', { 'sec-fetch-site': 'same-site', 'sec-fetch-mode': 'cors' }, 'POST')).status, 403);
  assert.equal(check(req('/api/info', { 'sec-fetch-site': 'same-origin', cookie: 'lrs=' + TOKEN })).ok, true);
});

test('gsmOriginOk', () => {
  assert.equal(b.gsmOriginOk('https://192.168.1.5:8443', '192.168.1.5:8443'), true);
  assert.equal(b.gsmOriginOk('https://evil.example', '192.168.1.5:8443'), false);
  assert.equal(b.gsmOriginOk('https://abc.trycloudflare.com', 'localhost:8443', ['https://abc.trycloudflare.com']), true);
  assert.equal(b.gsmOriginOk('https://abc.trycloudflare.com', 'localhost:8443', [null]), false);
  assert.equal(b.gsmOriginOk(undefined, 'x'), true, 'geen browser: sleutel blijft de controle');
});

test('maakLimiet', () => {
  let t = 0;
  const ok = b.maakLimiet(2, 1000, () => t);
  assert.equal(ok(), true); assert.equal(ok(), true); assert.equal(ok(), false);
  t = 1001; assert.equal(ok(), true);
});

test('nieuwGeheim', () => {
  assert.match(b.nieuwGeheim(32), /^[a-f0-9]{64}$/);
  assert.notEqual(b.nieuwGeheim(), b.nieuwGeheim());
});
