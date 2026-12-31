'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '../..');
const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function haalScriptUitHtml(html) {
  const matches = [...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  const uitvoerbaar = matches
    .filter((m) => !(m[1] || '').includes('application/json'))
    .map((m) => m[2]);
  assert.ok(uitvoerbaar.length > 0, 'index.html moet een uitvoerbaar script bevatten');
  return uitvoerbaar[uitvoerbaar.length - 1];
}

function maakElement(tag = 'div', id = '') {
  const klassen = new Set();
  const kinderen = [];
  const el = {
    tagName: tag.toUpperCase(),
    id,
    value: '',
    href: '',
    textContent: '',
    _innerHTML: '',
    disabled: false,
    dataset: {},
    style: {},
    children: kinderen,
    classList: {
      add: (...c) => c.forEach((x) => klassen.add(x)),
      remove: (...c) => c.forEach((x) => klassen.delete(x)),
      toggle: (c, f) => (f === undefined ? (klassen.has(c) ? klassen.delete(c) : klassen.add(c)) : (f ? klassen.add(c) : klassen.delete(c))),
      contains: (c) => klassen.has(c),
    },
    append(...items) {
      for (const it of items) {
        if (it && typeof it === 'object') kinderen.push(it);
      }
    },
    click() { el.geklikt = (el.geklikt || 0) + 1; },
    addEventListener() {},
    setAttribute(k, v) { el[k] = v; },
    getContext: () => ({
      fillStyle: '',
      beginPath() {},
      roundRect() {},
      arc() {},
      fill() {},
    }),
    toDataURL: () => 'data:image/png;base64,AA==',
    get innerHTML() { return el._innerHTML; },
    set innerHTML(v) { el._innerHTML = String(v); },
  };
  return el;
}

function laadPaneel({ claude = undefined, opslag = new Map() } = {}) {
  const ids = new Map();
  const zorg = (id, verborgen = false) => {
    if (!ids.has(id)) {
      const el = maakElement('div', id);
      if (verborgen) el.classList.add('verborgen');
      ids.set(id, el);
    }
    return ids.get(id);
  };
  for (const id of [
    'buiten', 'binnen', 'toegang', 'kopStatus', 'buitenActie', 'versie', 'lamp',
    'stapNode', 'stapApp', 'stapSrv', 'nodeTxt', 'appTxt', 'srvTxt',
    'btnNode', 'btnApp', 'btnSrv', 'btnMap', 'btnOpn', 'btnFw', 'btnCfg', 'btnToegang',
    'lnkStudio', 'log', 'lessen', 'qr', 'cfModel', 'cfKey', 'cfMap', 'cfgTxt',
    'losStudioUrl', 'losAiUrl', 'btnLosBewaar', 'btnLosUit', 'btnLosIn', 'losBestand', 'losStatus',
  ]) {
    zorg(id, id === 'buiten' || id === 'binnen' || id === 'toegang');
  }

  const document = {
    visibilityState: 'visible',
    querySelector: (sel) => (sel.startsWith('#') ? zorg(sel.slice(1)) : null),
    querySelectorAll: () => [],
    getElementById: (id) => ids.get(id) ?? null,
    createElement: (tag) => {
      const el = maakElement(tag);
      const origAppend = el.append.bind(el);
      el.append = (...items) => {
        for (const it of items) {
          if (it && it.id) ids.set(it.id, it);
        }
        origAppend(...items);
      };
      return el;
    },
  };
  const buitenActie = ids.get('buitenActie');
  const origBuitenAppend = buitenActie.append.bind(buitenActie);
  buitenActie.append = (...items) => {
    for (const it of items) {
      if (it && it.id) ids.set(it.id, it);
    }
    origBuitenAppend(...items);
  };

  const localStorage = {
    getItem: (k) => (opslag.has(k) ? opslag.get(k) : null),
    setItem: (k, v) => opslag.set(k, String(v)),
    removeItem: (k) => opslag.delete(k),
  };

  const windowObj = {
    claude,
    localStorage,
    document,
    location: { href: 'http://127.0.0.1:8080/' },
    addEventListener() {},
  };

  const context = vm.createContext({
    window: windowObj,
    document,
    localStorage,
    URL,
    Blob,
    console,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    fetch: async () => ({ ok: false, json: async () => ({}) }),
  });

  vm.runInContext(haalScriptUitHtml(INDEX_HTML), context);
  return { window: windowObj, ids, opslag };
}

test('paneel zonder window.claude opent zelfstandig met opslag en uitvoer/invoer', async () => {
  const opslag = new Map();
  const { window, ids } = laadPaneel({ claude: undefined, opslag });
  await new Promise((r) => setTimeout(r, 20));

  assert.ok(window.SneakPeakHost, 'SneakPeakHost moet bestaan');
  assert.equal(window.SneakPeakHost.inClaude(), false);
  assert.equal(ids.get('buiten').classList.contains('verborgen'), false);
  assert.equal(ids.get('binnen').classList.contains('verborgen'), true);
  assert.equal(ids.get('kopStatus').textContent, 'zelfstandig (zonder Claude)');
  assert.equal(ids.get('losStudioLink').href, 'http://127.0.0.1:8080/');

  // Onveilige adressen worden geweigerd.
  assert.equal(window.SneakPeakHost.veiligAdres('javascript:alert(1)'), null);
  assert.equal(window.SneakPeakHost.veiligAdres('file:///etc/passwd'), null);
  assert.equal(window.SneakPeakHost.bewaarInstellingen({ studioUrl: 'javascript:alert(1)' }), null);

  // Opslaan overleeft herladen.
  const bewaard = window.SneakPeakHost.bewaarInstellingen({
    studioUrl: 'http://127.0.0.1:8081/',
    aiUrl: 'https://chat.voorbeeld.test/',
  });
  const verwacht = {
    studioUrl: 'http://127.0.0.1:8081/',
    aiUrl: 'https://chat.voorbeeld.test/',
  };
  assert.deepEqual({ ...bewaard }, verwacht);

  const herladen = laadPaneel({ claude: undefined, opslag });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual({ ...herladen.window.SneakPeakHost.leesInstellingen() }, verwacht);
  assert.equal(herladen.ids.get('losStudioLink').href, 'http://127.0.0.1:8081/');

  // Uitvoer en invoer geven hetzelfde terug; kapotte invoer wordt geweigerd.
  const uitvoer = herladen.window.SneakPeakHost.exporteerInstellingen();
  assert.equal(herladen.window.SneakPeakHost.importeerInstellingen('{kapot'), null);
  assert.equal(herladen.window.SneakPeakHost.importeerInstellingen('{"soort":"anders"}'), null);
  opslag.clear();
  const ingelezen = herladen.window.SneakPeakHost.importeerInstellingen(uitvoer);
  assert.deepEqual({ ...ingelezen }, verwacht);
  assert.deepEqual({ ...herladen.window.SneakPeakHost.leesInstellingen() }, verwacht);
});

test('paneel met nagemaakte window.claude blijft de desktop-installatie en binnenStart ondersteunen', async () => {
  // 1. Beschikbaar voor installatie buiten desktop-app
  const mockInstall = {
    use: async (naam) => (naam === 'desktop' ? {
      install: { state: async () => 'available', request: async () => 'installed' },
    } : null),
  };
  const buiten = laadPaneel({ claude: mockInstall });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(buiten.window.SneakPeakHost.inClaude(), true);
  assert.equal(buiten.ids.get('kopStatus').textContent, 'werkt als desktop-app');
  assert.equal(buiten.ids.get('buitenActie').children[0]?.textContent, 'Installeren als app');

  // 2. Binnen desktop-app met fs-toegang
  const mockDesktop = {
    use: async (naam) => (naam === 'desktop' ? {
      fs: {},
      app: { dock: { setIcon: async () => {} } },
      window: { setOptions: async () => {} },
      permissions: { state: async () => 'denied', request: async () => ({ 'full-access': 'denied' }), manage: async () => {} },
    } : null),
  };
  const binnen = laadPaneel({ claude: mockDesktop });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(binnen.window.SneakPeakHost.inClaude(), true);
  assert.equal(binnen.ids.get('binnen').classList.contains('verborgen'), false);
  assert.equal(binnen.ids.get('toegang').classList.contains('verborgen'), false);
});

test('start.mjs, bibliotheek.js en README.md zijn los van Claude', async () => {
  const startMod = await import(pathToFileURL(path.join(ROOT, 'start.mjs')).href);
  assert.equal(typeof startMod.startSneakPeak, 'function');
  assert.equal(startMod.controleerInstallatie(ROOT).ok, true);

  const leeg = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-leeg-'));
  try {
    assert.equal(startMod.controleerInstallatie(leeg).ok, false);
  } finally {
    fs.rmSync(leeg, { recursive: true, force: true });
  }

  const bib = fs.readFileSync(path.join(ROOT, 'app/public/bibliotheek.js'), 'utf8');
  assert.equal(bib.includes('claude.ai'), false, 'bibliotheek.js mag claude.ai niet vast inbakken');

  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.ok(readme.includes('npm ci --ignore-scripts'));
  assert.ok(readme.includes('node start.mjs'));
  assert.ok(readme.includes('npm test'));
});
