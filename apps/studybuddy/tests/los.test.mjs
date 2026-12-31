// Gebruik: node --test tests/los.test.mjs
// Test StudyBuddy zonder externe pakketten (node:test + node:vm):
// - zonder window.claude: opstarten zonder fouten, lokale opslag over herladen, uitvoer + invoer round-trip, weigeren van kapotte bestanden, app-adres instelling, browserdownload, zelf nakijken met modeloplossing en offline quiz
// - met nagemaakte window.claude: gebruikt db (data/users/<id>), user, sample en downloads ongewijzigd
// - met vervangbare AI-functie (StudyBuddyHost.zetAI) zonder window.claude
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { bouw } from '../bouw.mjs';

const VOORBEELD = fileURLToPath(new URL('../voorbeeld', import.meta.url));
const GEBOUWD_HTML = bouw(VOORBEELD);
const SCRIPT_BLOKKEN = [...GEBOUWD_HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const VERSIE = (GEBOUWD_HTML.match(/name="app-version" content="([\d.]+)"/) || [])[1] || '1.0.11';

function maakOpslag(map = new Map()) {
  return {
    _map: map,
    get length() { return map.size; },
    key(i) { return [...map.keys()][i] ?? null; },
    getItem(k) { return map.has(String(k)) ? map.get(String(k)) : null; },
    setItem(k, v) { map.set(String(k), String(v)); },
    removeItem(k) { map.delete(String(k)); },
    clear() { map.clear(); },
  };
}

function maakMiniDom(url = 'http://localhost:8765/') {
  class MiniEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = !!init.bubbles;
      this.key = init.key || '';
      this.code = init.code || '';
      this.defaultPrevented = false;
      this.target = null;
    }
    preventDefault() { this.defaultPrevented = true; }
    stopPropagation() {}
  }

  class MiniText {
    constructor(tekst) {
      this.nodeType = 3;
      this.parentNode = null;
      this._text = String(tekst ?? '');
    }
    get textContent() { return this._text; }
    set textContent(v) { this._text = String(v ?? ''); }
    remove() {
      if (this.parentNode) {
        const idx = this.parentNode.childNodes.indexOf(this);
        if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
        this.parentNode = null;
      }
    }
  }

  function matchEnkel(el, sel) {
    if (!el || el.nodeType !== 1) return false;
    let s = sel.trim();
    if (!s || s === '*') return true;
    // :not([hidden])
    if (s.includes(':not([hidden])')) {
      if (el.hidden || el.hasAttribute('hidden')) return false;
      s = s.replace(/:not\(\[hidden\]\)/g, '');
      if (!s) return true;
    }
    const attrRe = /\[([\w-]+)(?:(\^=|=)"([^"]*)")?\]/g;
    let m;
    while ((m = attrRe.exec(s))) {
      const [, naam, op, verw] = m;
      if (!op) { if (!el.hasAttribute(naam)) return false; }
      else {
        const w = el.getAttribute(naam);
        if (w === null) return false;
        if (op === '=' && w !== verw) return false;
        if (op === '^=' && !w.startsWith(verw)) return false;
      }
    }
    s = s.replace(attrRe, '');
    const idM = /#([\w-]+)/.exec(s);
    if (idM && el.id !== idM[1]) return false;
    s = s.replace(/#[\w-]+/g, '');
    const classes = [...s.matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
    for (const c of classes) if (!el.classList.contains(c)) return false;
    s = s.replace(/\.[\w-]+/g, '').trim();
    if (s && el.tagName !== s.toUpperCase()) return false;
    return true;
  }

  function matchKeten(el, delen, idx = delen.length - 1) {
    if (!matchEnkel(el, delen[idx])) return false;
    if (idx === 0) return true;
    const comb = delen[idx - 1];
    if (comb === '>') return !!el.parentNode && el.parentNode.nodeType === 1 && matchKeten(el.parentNode, delen, idx - 2);
    let p = el.parentNode;
    while (p && p.nodeType === 1) {
      if (matchKeten(p, delen, idx - 1)) return true;
      p = p.parentNode;
    }
    return false;
  }

  function parseSelector(sel) {
    return sel.split(',').map((g) => {
      const tokens = [];
      g.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/).filter(Boolean).forEach((t) => tokens.push(t));
      return tokens;
    }).filter((g) => g.length > 0);
  }

  class MiniElement {
    constructor(tag, doc) {
      this.nodeType = 1;
      this.tagName = String(tag || 'div').toUpperCase();
      this.ownerDocument = doc;
      this.parentNode = null;
      this.childNodes = [];
      this._attrs = new Map();
      this._listeners = new Map();
      this._classes = new Set();
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.selectionStart = 0;
      this.selectionEnd = 0;
      this.scrollTop = 0;
      this.scrollHeight = 100;
      this.clientHeight = 100;
      this.scrollWidth = 360;
      this.clientWidth = 360;
      this.offsetWidth = 40;
      this._hidden = false;
      const styles = new Map();
      this.style = new Proxy({
        setProperty: (k, v) => styles.set(k, String(v)),
        getPropertyValue: (k) => styles.get(k) || '',
      }, {
        get: (t, p) => (p in t ? t[p] : (styles.get(String(p)) || '')),
        set: (_t, p, v) => { styles.set(String(p), String(v)); return true; },
      });
      this.classList = {
        add: (...cs) => { cs.filter(Boolean).forEach((c) => this._classes.add(c)); this._syncClass(); },
        remove: (...cs) => { cs.forEach((c) => this._classes.delete(c)); this._syncClass(); },
        toggle: (c, force) => {
          const on = force === undefined ? !this._classes.has(c) : !!force;
          if (on) this._classes.add(c); else this._classes.delete(c);
          this._syncClass();
          return on;
        },
        contains: (c) => this._classes.has(c),
      };
      this.dataset = new Proxy({}, {
        get: (_t, k) => {
          const attr = 'data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          return this._attrs.has(attr) ? this._attrs.get(attr) : undefined;
        },
        set: (_t, k, v) => {
          const attr = 'data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          this._attrs.set(attr, String(v));
          return true;
        },
        deleteProperty: (_t, k) => {
          const attr = 'data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          this._attrs.delete(attr);
          return true;
        },
      });
    }
    _syncClass() {
      if (this._classes.size) this._attrs.set('class', [...this._classes].join(' '));
      else this._attrs.delete('class');
    }
    get id() { return this._attrs.get('id') || ''; }
    set id(v) { if (v) this._attrs.set('id', String(v)); else this._attrs.delete('id'); }
    get className() { return [...this._classes].join(' '); }
    set className(v) {
      this._classes.clear();
      String(v || '').split(/\s+/).filter(Boolean).forEach((c) => this._classes.add(c));
      this._syncClass();
    }
    get hidden() { return this._hidden; }
    set hidden(v) { this._hidden = !!v; if (v) this._attrs.set('hidden', ''); else this._attrs.delete('hidden'); }
    get href() { return this._attrs.get('href') || ''; }
    set href(v) { this._attrs.set('href', String(v)); }
    get src() { return this._attrs.get('src') || ''; }
    set src(v) { this._attrs.set('src', String(v)); }
    get content() { return this._attrs.get('content') || ''; }
    set content(v) { this._attrs.set('content', String(v)); }
    get download() { return this._attrs.get('download') || ''; }
    set download(v) { this._attrs.set('download', String(v)); }
    get isConnected() {
      let n = this;
      while (n.parentNode) n = n.parentNode;
      return n === this.ownerDocument.documentElement;
    }
    get firstChild() { return this.childNodes[0] || null; }
    get nextSibling() {
      if (!this.parentNode) return null;
      const i = this.parentNode.childNodes.indexOf(this);
      return i >= 0 ? (this.parentNode.childNodes[i + 1] || null) : null;
    }
    get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
    get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
    set textContent(v) {
      this.childNodes.forEach((c) => { c.parentNode = null; });
      this.childNodes = v === '' || v === null || v === undefined ? [] : [this._adopt(new MiniText(v))];
    }
    get innerText() { return this.textContent; }
    set innerText(v) { this.textContent = v; }
    get innerHTML() { return this.textContent; }
    set innerHTML(v) { this.textContent = String(v || '').replace(/<[^>]+>/g, ''); }
    _adopt(node) {
      if (typeof node === 'string') node = new MiniText(node);
      if (node.nodeType === 11) {
        const kids = [...node.childNodes];
        node.childNodes = [];
        return kids;
      }
      if (node.parentNode) node.remove();
      node.parentNode = this;
      return node;
    }
    appendChild(node) {
      const a = this._adopt(node);
      if (Array.isArray(a)) a.forEach((k) => { if (k.parentNode) k.remove(); k.parentNode = this; this.childNodes.push(k); });
      else this.childNodes.push(a);
      return node;
    }
    append(...nodes) { nodes.forEach((n) => { if (n != null) this.appendChild(n); }); }
    prepend(...nodes) {
      const items = [];
      nodes.forEach((n) => {
        if (n == null) return;
        const a = this._adopt(n);
        if (Array.isArray(a)) a.forEach((k) => { k.parentNode = this; items.push(k); });
        else items.push(a);
      });
      this.childNodes.unshift(...items);
    }
    replaceChildren(...nodes) {
      this.childNodes.forEach((c) => { c.parentNode = null; });
      this.childNodes = [];
      this.append(...nodes);
    }
    replaceWith(...nodes) {
      if (!this.parentNode) return;
      const p = this.parentNode;
      const idx = p.childNodes.indexOf(this);
      if (idx < 0) return;
      this.parentNode = null;
      const items = [];
      nodes.forEach((n) => {
        if (n == null) return;
        const a = p._adopt(n);
        if (Array.isArray(a)) a.forEach((k) => { k.parentNode = p; items.push(k); });
        else items.push(a);
      });
      p.childNodes.splice(idx, 1, ...items);
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.childNodes.indexOf(this);
      if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
      this.parentNode = null;
    }
    setAttribute(k, v) {
      const naam = String(k);
      if (naam === 'class') { this.className = v; return; }
      if (naam === 'hidden') { this._hidden = true; }
      this._attrs.set(naam, String(v));
    }
    getAttribute(k) { return this._attrs.has(String(k)) ? this._attrs.get(String(k)) : null; }
    hasAttribute(k) { return this._attrs.has(String(k)); }
    removeAttribute(k) {
      const naam = String(k);
      if (naam === 'class') { this.className = ''; return; }
      if (naam === 'hidden') this._hidden = false;
      this._attrs.delete(naam);
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const l = this._listeners.get(type);
      if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    }
    dispatchEvent(ev) {
      ev.target = ev.target || this;
      const ls = [...(this._listeners.get(ev.type) || [])];
      ls.forEach((fn) => fn.call(this, ev));
      if (typeof this['on' + ev.type] === 'function') this['on' + ev.type].call(this, ev);
      return !ev.defaultPrevented;
    }
    click() {
      if (this.disabled) return;
      if (this.tagName === 'A' && this.download && this.ownerDocument._downloads) {
        this.ownerDocument._downloads.push({ filename: this.download, href: this.href });
      }
      this.dispatchEvent(new MiniEvent('click', { bubbles: true }));
    }
    focus() { this.ownerDocument.activeElement = this; }
    select() {}
    scrollIntoView() {}
    scrollTo() {}
    pause() { this.paused = true; }
    async play() { this.paused = false; }
    setRangeText(txt, start, end) {
      this.value = this.value.slice(0, start) + txt + this.value.slice(end);
    }
    closest(sel) {
      const groepen = parseSelector(sel);
      let n = this;
      while (n && n.nodeType === 1) {
        if (groepen.some((g) => matchKeten(n, g))) return n;
        n = n.parentNode;
      }
      return null;
    }
    contains(other) {
      let n = other;
      while (n) { if (n === this) return true; n = n.parentNode; }
      return false;
    }
    querySelectorAll(sel) {
      const groepen = parseSelector(sel);
      const out = [];
      const loop = (ouder) => {
        for (const k of ouder.childNodes) {
          if (k.nodeType === 1) {
            if (groepen.some((g) => matchKeten(k, g))) out.push(k);
            loop(k);
          }
        }
      };
      loop(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  class MiniFragment {
    constructor() { this.nodeType = 11; this.childNodes = []; }
    appendChild(n) {
      if (typeof n === 'string') n = new MiniText(n);
      this.childNodes.push(n);
      return n;
    }
    append(...ns) { ns.forEach((n) => { if (n != null) this.appendChild(n); }); }
  }

  const doc = {
    _listeners: new Map(),
    _downloads: [],
    visibilityState: 'visible',
    hidden: false,
    fullscreenElement: null,
    fullscreenEnabled: false,
    activeElement: null,
    hasFocus: () => true,
    exitFullscreen: async () => {},
    elementFromPoint: () => null,
    execCommand: () => true,
    createElement: (tag) => new MiniElement(tag, doc),
    createElementNS: (_ns, tag) => new MiniElement(tag, doc),
    createTextNode: (t) => new MiniText(t),
    createDocumentFragment: () => new MiniFragment(),
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const l = this._listeners.get(type);
      if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    },
    dispatchEvent(ev) {
      [...(this._listeners.get(ev.type) || [])].forEach((fn) => fn(ev));
      return true;
    },
    getElementById(id) { return this.documentElement.querySelector('#' + id); },
    querySelector(sel) { return this.documentElement.querySelector(sel); },
    querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); },
  };

  doc.documentElement = new MiniElement('html', doc);
  doc.head = new MiniElement('head', doc);
  doc.body = new MiniElement('body', doc);
  doc.documentElement.append(doc.head, doc.body);

  const meta = doc.createElement('meta');
  meta.setAttribute('name', 'app-version');
  meta.setAttribute('content', VERSIE);
  doc.head.appendChild(meta);

  const header = doc.createElement('header');
  const nav = doc.createElement('nav');
  ['home', 'csharp', 'webtech', 'quiz', 'podcast', 'planning', 'bronnen'].forEach((n) => {
    const a = doc.createElement('a');
    a.dataset.nav = n;
    a.href = '#' + n;
    nav.appendChild(a);
  });
  const streak = doc.createElement('span'); streak.id = 'streak'; streak.textContent = '🔥 0';
  const fbbtn = doc.createElement('button'); fbbtn.id = 'fbbtn';
  const voorlees = doc.createElement('button'); voorlees.id = 'voorleesBtn';
  const gear = doc.createElement('span'); gear.id = 'studioGear';
  header.append(nav, streak, fbbtn, voorlees, gear);
  const view = doc.createElement('main'); view.id = 'view';
  doc.body.append(header, view);

  const winListeners = new Map();
  let curHash = '';
  const parsedUrl = new URL(url);
  const location = {
    get href() { return parsedUrl.origin + parsedUrl.pathname + curHash; },
    origin: parsedUrl.origin,
    pathname: parsedUrl.pathname,
    get hash() { return curHash; },
    set hash(v) {
      const next = !v ? '' : (String(v).startsWith('#') ? String(v) : '#' + v);
      const changed = next !== curHash;
      curHash = next;
      if (changed) [...(winListeners.get('hashchange') || [])].forEach((fn) => fn(new MiniEvent('hashchange')));
    },
    reload() {},
  };

  return { doc, location, winListeners, MiniEvent };
}

async function startOmgeving({ lsMap = new Map(), url = 'http://localhost:8765/', claude = undefined, ai = undefined } = {}) {
  const { doc, location, winListeners, MiniEvent } = maakMiniDom(url);
  const localStorage = maakOpslag(lsMap);
  const sessionStorage = maakOpslag();
  const timers = new Set();
  const intervals = new Set();
  const fouten = [];

  const sandbox = {
    console: {
      log: () => {},
      info: () => {},
      warn: () => {},
      error: (...a) => fouten.push(a.map(String).join(' ')),
    },
    document: doc,
    localStorage,
    sessionStorage,
    location,
    navigator: {
      userAgent: 'Mozilla/5.0 Chrome/131.0.0.0',
      clipboard: { writeText: async () => {} },
      mediaSession: { setActionHandler: () => {} },
    },
    CSS: { escape: (s) => String(s).replace(/([^\w-])/g, '\\$1') },
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} disconnect() {} },
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    getComputedStyle: () => ({ lineHeight: '21px', paddingTop: '8px', paddingBottom: '8px', paddingLeft: '8px', paddingRight: '8px', fontSize: '15px', getPropertyValue: () => '' }),
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    scrollTo: () => {},
    innerWidth: 1280,
    innerHeight: 800,
    Event: MiniEvent,
    CustomEvent: MiniEvent,
    Blob,
    URL: Object.assign(function (...a) { return new URL(...a); }, {
      createObjectURL: () => 'blob:http://localhost:8765/1',
      revokeObjectURL: () => {},
    }),
    TextEncoder,
    TextDecoder,
    AbortController,
    fetch: async () => ({ ok: true, text: async () => '', blob: async () => new Blob(['']), arrayBuffer: async () => new ArrayBuffer(0) }),
    setTimeout: (fn, ms, ...a) => {
      // Korte timers wel uitvoeren, lange UI-timeouts (> 500 ms) parkeren zodat node:test niet wacht
      if ((ms || 0) > 500) return 0;
      const id = setTimeout(() => { timers.delete(id); fn(...a); }, ms || 0);
      timers.add(id);
      return id;
    },
    clearTimeout: (id) => { timers.delete(id); clearTimeout(id); },
    setInterval: () => { const id = intervals.size + 1; intervals.add(id); return id; },
    clearInterval: (id) => { intervals.delete(id); },
  };
  if (claude !== undefined) sandbox.claude = claude;
  if (ai !== undefined) sandbox.StudyBuddyAI = ai;
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  sandbox.addEventListener = (type, fn) => {
    if (!winListeners.has(type)) winListeners.set(type, []);
    winListeners.get(type).push(fn);
  };
  sandbox.removeEventListener = (type, fn) => {
    const l = winListeners.get(type);
    if (!l) return;
    const i = l.indexOf(fn);
    if (i >= 0) l.splice(i, 1);
  };
  sandbox.dispatchEvent = (ev) => {
    [...(winListeners.get(ev.type) || [])].forEach((fn) => fn(ev));
    return true;
  };
  sandbox.open = () => null;

  const ctx = vm.createContext(sandbox);
  // Script 0 is js-beautify; Script 1 is StudyBuddy + StudioMenu
  for (let i = 1; i < SCRIPT_BLOKKEN.length; i++) {
    vm.runInContext(SCRIPT_BLOKKEN[i], ctx);
  }
  await new Promise((r) => setTimeout(r, 25));

  return {
    window: sandbox,
    document: doc,
    localStorage,
    lsMap,
    fouten,
    wacht: (ms = 20) => new Promise((r) => setTimeout(r, ms)),
    ruimOp: () => { timers.forEach((id) => clearTimeout(id)); timers.clear(); },
  };
}

const kloon = (v) => JSON.parse(JSON.stringify(v));

test('gebouwde pagina bevat geen vaste claude.ai-links meer', () => {
  assert.doesNotMatch(GEBOUWD_HTML, /claude\.ai\/artifact/i);
});

test('zonder window.claude: opent alle hoofdroutes zonder fouten en bewaart gegevens na herladen', async (t) => {
  const gedeeldeOpslag = new Map();
  const app1 = await startOmgeving({ lsMap: gedeeldeOpslag });
  t.after(() => app1.ruimOp());

  const host = app1.window.StudyBuddyHost;
  assert.ok(host, 'StudyBuddyHost moet beschikbaar zijn');
  assert.deepEqual(kloon(host.status()), {
    inClaude: false,
    opslag: 'toestel',
    uid: 'lokaal',
    ai: false,
    appUrl: 'http://localhost:8765/',
  });

  // Alle routes bezoeken zonder fouten
  for (const r of ['home', 'vak-csharp', 'vak-webtech', 'quiz', 'podcast', 'planning', 'bronnen', 'fouten', 'gsm', 'arrays', 'examen', 'proef', 'o-csharp-01-01', 'o-webtech-01-01']) {
    app1.window.location.hash = r;
    await app1.wacht(10);
  }
  assert.deepEqual(app1.fouten, []);

  // Oefening maken en zonder AI zelf nakijken met modeloplossing
  app1.window.location.hash = 'o-csharp-01-01';
  await app1.wacht(15);
  const codeVak = app1.document.querySelector('textarea.code');
  assert.ok(codeVak, 'code-editor aanwezig');
  const testCode = 'public static void Greeting()\n{\n    Console.WriteLine("Dag Sam!");\n}';
  codeVak.value = testCode;
  codeVak.dispatchEvent(new app1.window.Event('input'));
  codeVak.dispatchEvent(new app1.window.Event('blur'));

  const knoppen = app1.document.querySelectorAll('button');
  const nakijkKnop = knoppen.find((b) => b.textContent.includes('✅ Nakijken'));
  assert.ok(nakijkKnop);
  nakijkKnop.click();
  await app1.wacht(15);

  const fb = app1.document.querySelector('section.fb');
  assert.equal(fb.hidden, false);
  assert.match(fb.textContent, /Zelf nakijken/);
  assert.match(fb.textContent, /Officiële modeloplossing/);

  const afvinkZelf = fb.querySelectorAll('button').find((b) => b.textContent.includes('Mijn code klopt'));
  assert.ok(afvinkZelf);
  afvinkZelf.click();
  await app1.wacht(20);

  // Offline quiz (meerkeuze zonder AI)
  app1.window.location.hash = 'quiz';
  await app1.wacht(15);
  const startQuiz = app1.document.querySelectorAll('button').find((b) => b.textContent.includes('Start de quiz'));
  startQuiz.click();
  await app1.wacht(20);
  const optie = app1.document.querySelector('.mcopt');
  assert.ok(optie, 'offline quiz toont meerkeuze-optie');
  optie.click();
  await app1.wacht(20);

  // App-adres instellen (weigert javascript:, accepteert https://)
  assert.equal(host.zetAppUrl('javascript:alert(1)').ok, false);
  assert.equal(host.zetAppUrl('https://voorbeeld.invalid/mijn-sb').ok, true);
  assert.equal(host.appUrl(), 'https://voorbeeld.invalid/mijn-sb');

  // Browserdownload zonder window.claude
  await host.uitvoeren();
  assert.equal(app1.document._downloads.length, 1);
  assert.match(app1.document._downloads[0].filename, /^studybuddy-gegevens-.*\.json$/);

  // Herladen in nieuwe instantie met dezelfde localStorage
  const app2 = await startOmgeving({ lsMap: gedeeldeOpslag });
  t.after(() => app2.ruimOp());
  const uitNaHerladen = await app2.window.StudyBuddyHost.maakUitvoer();
  assert.equal(uitNaHerladen.progress.done['cs:H1-Greeting'].v, true);
  assert.equal(uitNaHerladen.saved['lab-H1-Greeting'].code, testCode);
  assert.ok(Object.keys(uitNaHerladen.progress.res).length >= 1);
  assert.equal(app2.window.StudyBuddyHost.appUrl(), 'https://voorbeeld.invalid/mijn-sb');
  assert.deepEqual(app2.fouten, []);
});

test('uitvoer + invoer geeft exact dezelfde gegevens terug en weigert kapotte bestanden', async (t) => {
  const bronOpslag = new Map();
  const bron = await startOmgeving({ lsMap: bronOpslag });
  t.after(() => bron.ruimOp());

  // Zet gegevens klaar
  bron.window.location.hash = 'vak-webtech';
  await bron.wacht(10);
  bron.window.StudyBuddyHost.zetAppUrl('https://voorbeeld.invalid/export-test');
  bron.window.location.hash = 'o-csharp-01-01';
  await bron.wacht(15);
  const ta = bron.document.querySelector('textarea.code');
  ta.value = 'public static void Greeting()\n{\n    Console.WriteLine("Rondrit!");\n}';
  ta.dispatchEvent(new bron.window.Event('blur'));
  const doneBtn = bron.document.querySelector('.donebar button');
  doneBtn.click();
  await bron.wacht(25);

  const uit1 = await bron.window.StudyBuddyHost.maakUitvoer();
  const jsonTekst = JSON.stringify(uit1);

  // Nieuw leeg toestel
  const doelOpslag = new Map();
  const doel = await startOmgeving({ lsMap: doelOpslag });
  t.after(() => doel.ruimOp());

  // Kapot of vreemd bestand wordt geweigerd zonder iets te wijzigen
  assert.equal((await doel.window.StudyBuddyHost.voerIn('{ kapot')).ok, false);
  assert.equal((await doel.window.StudyBuddyHost.voerIn(JSON.stringify({ app: 'AndereApp', progress: {} }))).ok, false);
  assert.equal((await doel.window.StudyBuddyHost.voerIn(JSON.stringify({ formaat: 'studybuddy-gegevens', progress: 'fout' }))).ok, false);
  assert.deepEqual(kloon((await doel.window.StudyBuddyHost.maakUitvoer()).progress.done), {});

  // Geldig bestand invoeren en herladen
  const voorbeeld = doel.window.StudyBuddyHost.leesInvoer(jsonTekst);
  assert.equal(voorbeeld.ok, true);
  assert.equal(voorbeeld.overzicht.oefeningenAf, 1);
  assert.equal(voorbeeld.overzicht.uitwerkingen, 1);

  const ingevoerd = await doel.window.StudyBuddyHost.voerIn(voorbeeld, { modus: 'vervang' });
  assert.equal(ingevoerd.ok, true);

  const naHerladen = await startOmgeving({ lsMap: doelOpslag });
  t.after(() => naHerladen.ruimOp());
  const uit2 = await naHerladen.window.StudyBuddyHost.maakUitvoer();

  assert.deepEqual(kloon(uit2.progress), kloon(uit1.progress));
  assert.deepEqual(kloon(uit2.saved), kloon(uit1.saved));
  assert.deepEqual(kloon(uit2.voorkeuren), kloon(uit1.voorkeuren));
});

test('met nagemaakte window.claude: gebruikt db (data/users/<id>), sample en downloads', async (t) => {
  const dbStore = {
    'data/users/student-7/progress': { res: { 'csharp-01-01': '11' }, zwak: {}, done: {}, days: {}, typed: {}, slides: {} },
  };
  const dbWrites = [];
  const dlSaves = [];
  const aiCalls = [];

  const doc = (pad) => ({
    get: async () => ({ id: pad.split('/').pop(), exists: !!dbStore[pad], data: () => dbStore[pad] && JSON.parse(JSON.stringify(dbStore[pad])) }),
    set: async (d) => { dbWrites.push(pad); dbStore[pad] = JSON.parse(JSON.stringify(d)); },
    delete: async () => { delete dbStore[pad]; },
    onSnapshot: () => () => {},
  });
  const collection = (c) => ({
    doc: (id) => doc(c + '/' + id),
    get: async () => ({
      docs: Object.keys(dbStore)
        .filter((k) => k.startsWith(c + '/') && !k.slice(c.length + 1).includes('/'))
        .map((k) => ({ id: k.slice(c.length + 1), exists: true, data: () => JSON.parse(JSON.stringify(dbStore[k])) })),
    }),
  });
  const sample = async (prompt, opts) => {
    aiCalls.push('tekst');
    const text = 'Claude-uitleg voor test.';
    if (opts && opts.onText) opts.onText({ text });
    return { text };
  };
  sample.json = async () => {
    aiCalls.push('json');
    return { compileert: true, score: 10, samenvatting: 'Uitstekend opgelost!', output: 'Dag!', fouten: [], minpunten: [], goed: ['Netjes'] };
  };
  sample.limits = async () => ({ images: false });
  const downloads = { save: async ({ filename }) => { dlSaves.push(filename); } };

  const mockClaude = {
    use: async (n) => (n === 'db' ? { doc, collection } : n === 'user' ? { id: async () => 'student-7' } : n === 'sample' ? sample : n === 'downloads' ? downloads : null),
  };

  const app = await startOmgeving({ claude: mockClaude });
  t.after(() => app.ruimOp());

  const host = app.window.StudyBuddyHost;
  assert.equal(host.status().inClaude, true);
  assert.equal(host.status().opslag, 'extern');
  assert.equal(host.status().uid, 'student-7');
  assert.equal(host.status().ai, true);

  // Bestaande voortgang uit data/users/student-7 geladen
  const begin = await host.maakUitvoer();
  assert.equal(begin.progress.res['csharp-01-01'], '11');

  // Oefening nakijken gebruikt sample.json en schrijft naar data/users/student-7/...
  app.window.location.hash = 'o-csharp-01-01';
  await app.wacht(15);
  const ta = app.document.querySelector('textarea.code');
  ta.value = 'public static void Greeting()\n{\n    Console.WriteLine("Dag!");\n}';
  const nakijk = app.document.querySelectorAll('button').find((b) => b.textContent.includes('✅ Nakijken'));
  nakijk.click();
  await app.wacht(30);

  assert.ok(aiCalls.includes('json'));
  assert.ok(dbWrites.includes('data/users/student-7/lab-H1-Greeting'));
  assert.ok(dbWrites.includes('data/users/student-7/progress'));

  // Uitvoeren gebruikt window.claude downloads
  await host.uitvoeren();
  assert.equal(dlSaves.length, 1);
  assert.match(dlSaves[0], /^studybuddy-gegevens-.*\.json$/);
  assert.deepEqual(app.fouten, []);
});

test('vervangbare AI-laag (StudyBuddyHost.zetAI) werkt buiten Claude', async (t) => {
  const app = await startOmgeving();
  t.after(() => app.ruimOp());

  let aangeroepen = 0;
  app.window.StudyBuddyHost.zetAI(async () => {
    aangeroepen++;
    return 'Uitleg via gekoppelde gratis AI.';
  });
  assert.equal(app.window.StudyBuddyHost.heeftAI(), true);

  const r = await app.window.StudyBuddyHost.aiTekst('Testvraag');
  assert.equal(r.text, 'Uitleg via gekoppelde gratis AI.');
  assert.equal(aangeroepen, 1);
});
