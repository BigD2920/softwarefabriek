// Statische kwaliteitscheck bij reviews (#595):
// 1. Signaleert servers met SIGINT/SIGTERM-handler zonder nette close(), process.exit(0) en fallback-timeout.
// 2. Signaleert testbestanden met vaste kalenderdatum naast onafgeschermde new Date()/Date.now().

const VASTE_DATUM_RE = /['"]20\d{2}-\d{2}-\d{2}(?:T\d{2}:\d{2}[^'"]*)?['"]/;
const LIVE_KLOK_RE = /\b(?:new\s+Date\s*\(\s*\)|Date\.now\s*\(\s*\))/;
const CLOSE_RE = /\.close\s*\(/;
const NORMALE_EXIT_RE = /process\.exit\s*\(\s*0\s*\)/;
const FALLBACK_TIMEOUT_RE = /setTimeout\s*\([\s\S]*?process\.exit\s*\(\s*(?:0|1)?\s*\)/;

function stripComments(src) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function leesBlok(src, openBraceIndex) {
  if (openBraceIndex < 0 || src[openBraceIndex] !== '{') return null;
  let depth = 0;
  let quote = null;
  for (let i = openBraceIndex; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return src.slice(openBraceIndex, i + 1);
    }
  }
  return null;
}

function vindBenoemdeHandlerBody(src, fnNaam) {
  const esc = fnNaam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patronen = [
    new RegExp(`\\bfunction\\s+${esc}\\s*\\([^)]*\\)\\s*\\{`),
    new RegExp(`\\b(?:const|let|var)\\s+${esc}\\s*=\\s*(?:async\\s+)?(?:function\\s*\\([^)]*\\)|\\([^)]*\\)\\s*=>|[A-Za-z_$][\\w$]*\\s*=>)\\s*\\{`),
  ];
  for (const re of patronen) {
    const m = re.exec(src);
    if (m) {
      const braceIdx = m.index + m[0].length - 1;
      const body = leesBlok(src, braceIdx);
      if (body) return body;
    }
  }
  // Eénregelige arrow-functie zonder accolades: const stop = () => ...;
  const kortRe = new RegExp(`\\b(?:const|let|var)\\s+${esc}\\s*=\\s*(?:async\\s+)?(?:\\([^)]*\\)|[A-Za-z_$][\\w$]*)\\s*=>\\s*([^;\\n]+)`);
  const km = kortRe.exec(src);
  return km ? km[1] : null;
}

function vindSignaalHandlers(src) {
  const resultaten = [];
  const re = /process\.(?:on|once)\s*\(\s*['"](SIGINT|SIGTERM)['"]\s*,\s*/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const signaal = m[1];
    const start = m.index + m[0].length;
    const rest = src.slice(start);
    let body = null;

    // 1. Inline functie met accolades
    const inlineBlok = rest.match(/^(?:async\s+)?(?:function\s*[A-Za-z_$]?[\w$]*\s*\([^)]*\)|(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>)\s*\{/);
    if (inlineBlok) {
      body = leesBlok(src, start + inlineBlok[0].length - 1);
    } else {
      // 2. Inline korte arrow zonder accolades
      const inlineKort = rest.match(/^(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*([^)\n]+)/);
      if (inlineKort) {
        body = inlineKort[1];
      } else {
        // 3. Benoemde handlerfunctie: process.on('SIGTERM', stopServer)
        const naamMatch = rest.match(/^([A-Za-z_$][\w$]*)\s*\)/);
        if (naamMatch) {
          body = vindBenoemdeHandlerBody(src, naamMatch[1]);
        }
      }
    }
    resultaten.push({ signaal, body: body ?? '' });
  }
  return resultaten;
}

function heeftGeinjecteerdeKlok(src) {
  // Herkent klok-injectie via property (bv. { nu: () => ..., clock: ..., getTime: ... })
  // of constante/functie-toewijzing die NIET direct een live new Date() / Date.now() leest.
  const propRe = /\b(?:nu|clock|klok|now|nuMs|today|getTime)\s*:\s*([^\n,}]+)/gi;
  let m;
  while ((m = propRe.exec(src)) !== null) {
    if (!LIVE_KLOK_RE.test(m[1])) return true;
  }
  const varRe = /\b(?:const|let|var)\s+(?:nu|clock|klok|now|nuMs|today|getTime)\s*=\s*([^\n;]+)/gi;
  while ((m = varRe.exec(src)) !== null) {
    const waarde = m[1].trim();
    if (!LIVE_KLOK_RE.test(waarde)) return true;
  }
  return false;
}

/**
 * Controleert één bestand (pad + inhoud) en geeft een lijst met waarschuwingen terug.
 * Puur en snel, zonder netwerk of echte servers.
 */
export function controleerKwaliteit(pad, inhoud) {
  const bron = stripComments(String(inhoud ?? ''));
  const naam = String(pad ?? '');
  const meldingen = [];

  // 1. SIGINT/SIGTERM per geregistreerde handler controleren op close(), process.exit(0) en fallback-timeout
  for (const { signaal, body } of vindSignaalHandlers(bron)) {
    const heeftClose = CLOSE_RE.test(body);
    const heeftNormaleExit = NORMALE_EXIT_RE.test(body);
    const heeftFallbackTimeout = FALLBACK_TIMEOUT_RE.test(body);
    if (!heeftClose || !heeftNormaleExit || !heeftFallbackTimeout) {
      const mist = [
        !heeftClose && 'server.close()',
        !heeftNormaleExit && 'process.exit(0)',
        !heeftFallbackTimeout && 'fallback-timeout met process.exit()',
      ].filter(Boolean).join(', ');
      meldingen.push({
        regel: 'nette-afsluiting',
        pad: naam,
        uitleg: `${signaal}-handler mist ${mist}; npm test of Ctrl+C kan blijven hangen (#595).`,
      });
    }
  }

  // 2. Tijdbom-test: testbestand met vaste ISO-datum én live new Date()/Date.now() zonder geïnjecteerde klok
  const isTest = /(?:\.test\.|\.spec\.|tests?\/)/i.test(naam);
  if (isTest && VASTE_DATUM_RE.test(bron) && LIVE_KLOK_RE.test(bron) && !heeftGeinjecteerdeKlok(bron)) {
    meldingen.push({
      regel: 'tijdbom-test',
      pad: naam,
      uitleg: 'Test mengt een vaste kalenderdatum met live new Date()/Date.now() zonder geïnjecteerde nu-klok (#595).',
    });
  }

  return meldingen;
}
