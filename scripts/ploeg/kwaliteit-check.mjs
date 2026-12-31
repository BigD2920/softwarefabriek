// Statische kwaliteitscheck bij reviews (#595):
// 1. Signaleert servers met SIGINT/SIGTERM-handler zonder nette close() + exit().
// 2. Signaleert testbestanden met vaste kalenderdatum naast onafgeschermde new Date()/Date.now().

const SIG_RE = /process\.(?:on|once)\s*\(\s*['"](?:SIGINT|SIGTERM)['"]/;
const CLOSE_RE = /\.close\s*\(/;
const EXIT_RE = /process\.exit\s*\(/;
const VASTE_DATUM_RE = /['"]20\d{2}-\d{2}-\d{2}(?:T\d{2}:\d{2}[^'"]*)?['"]/;
const LIVE_KLOK_RE = /\b(?:new\s+Date\s*\(\s*\)|Date\.now\s*\(\s*\))/;
const KLOK_INJECTIE_RE = /\b(?:nu|clock|klok|now|nuMs|today)\s*[:=]/i;

/**
 * Controleert één bestand (pad + inhoud) en geeft een lijst met waarschuwingen terug.
 * Puur en snel, zonder netwerk of echte servers.
 */
export function controleerKwaliteit(pad, inhoud) {
  const tekst = String(inhoud ?? '');
  const naam = String(pad ?? '');
  const meldingen = [];

  // 1. SIGINT/SIGTERM zonder nette afsluiting
  if (SIG_RE.test(tekst)) {
    const heeftClose = CLOSE_RE.test(tekst);
    const heeftExit = EXIT_RE.test(tekst);
    if (!heeftClose || !heeftExit) {
      const mist = [!heeftClose && 'server.close()', !heeftExit && 'process.exit()'].filter(Boolean).join(' en ');
      meldingen.push({
        regel: 'nette-afsluiting',
        pad: naam,
        uitleg: `SIGINT/SIGTERM-handler mist ${mist}; npm test of Ctrl+C kan blijven hangen (#595).`,
      });
    }
  }

  // 2. Tijdbom-test: testbestand met vaste ISO-datum én live new Date()/Date.now() zonder geïnjecteerde klok
  const isTest = /(?:\.test\.|\.spec\.|tests?\/)/i.test(naam);
  if (isTest && VASTE_DATUM_RE.test(tekst) && LIVE_KLOK_RE.test(tekst) && !KLOK_INJECTIE_RE.test(tekst)) {
    meldingen.push({
      regel: 'tijdbom-test',
      pad: naam,
      uitleg: 'Test mengt een vaste kalenderdatum met live new Date()/Date.now() zonder geïnjecteerde nu-klok (#595).',
    });
  }

  return meldingen;
}
