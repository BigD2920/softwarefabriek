/**
 * Owner-only JobHunter, read-only variant. Install in a separate private
 * Apps Script project: do NOT also install the original Code.gs.
 * Everything except the two entry points is private to google.script.run.
 */
function eigenaarToegang_() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const vergelijk = (v) => String(v || '').trim().toLowerCase();
  const eigenaar = vergelijk(props.OWNER_EMAIL);
  const actief = vergelijk(Session.getActiveUser().getEmail());
  const uitvoerder = vergelijk(Session.getEffectiveUser().getEmail());
  if (!eigenaar || !actief || !uitvoerder || actief !== eigenaar || uitvoerder !== eigenaar) return null;
  return props;
}

function doGet() {
  try {
    if (eigenaarToegang_()) return HtmlService.createHtmlOutputFromFile('JobHunter')
      .setTitle('JobHunter').addMetaTag('viewport', 'width=device-width,initial-scale=1,viewport-fit=cover');
  } catch (_) { /* Afgesloten bij twijfel; geen technische details publiek. */ }
  return HtmlService.createHtmlOutput('Geen toegang.');
}

function eigenaarBereik_(blad, bereik = '') {
  return "'" + String(blad).replace(/'/g, "''") + "'" + (bereik ? '!' + bereik : '');
}

// Sheets serials start on 1899-12-30; the fractional day is local wall-clock
// time, not an instant in UTC. UTC arithmetic here avoids shifting that time
// through the server's timezone or DST. Keep text/status markers untouched.
function eigenaarSerialDatum_(waarde) {
  if (typeof waarde !== 'number' || !Number.isFinite(waarde)) return waarde;
  const datum = new Date(Date.UTC(1899, 11, 30) + Math.round(waarde * 86400000));
  if (!Number.isFinite(datum.getTime()) || datum.getUTCFullYear() < 2000) return 'Datum onbekend';
  const iso = datum.toISOString();
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso)) return waarde;
  if (iso.endsWith('T00:00:00.000Z')) return iso.slice(0, 10);
  return iso.replace('T', ' ').replace(/\.000Z$/, '').replace(/Z$/, '');
}

function eigenaarNormaliseerDatums_(rijen, index, velden) {
  const posities = velden.map(veld => index[veld]).filter(i => Number.isInteger(i));
  return rijen.map((rij, i) => {
    if (i === 0 || !Array.isArray(rij)) return rij;
    const resultaat = rij.slice();
    for (const positie of posities) {
      if (positie < resultaat.length) resultaat[positie] = eigenaarSerialDatum_(resultaat[positie]);
    }
    return resultaat;
  });
}

function jhLijstVoorEigenaar() {
  try {
    const props = eigenaarToegang_();
    if (!props) return { ok: false, code: 'GEEN_TOEGANG', alleen_lezen: true };
    const logica = globalThis.JHServerLogica;
    // De gedeelde read-only logica valideert de overige configuratie.
    // SLEUTEL is een intern contractveld, geen authenticatie of clientgeheim.
    const cfg = logica.leesConfig(Object.assign({}, props, { SLEUTEL: 'alleen-lezen-intern' }));
    if (!cfg.ok) return { ok: false, code: 'CONFIG', alleen_lezen: true };
    const c = cfg.config;
    // Existing tracker uses a 1–5 scale unless its owner specifies otherwise.
    const ruweScore = props.SCORE_MAX == null ? '' : String(props.SCORE_MAX).trim();
    const scoreMax = ruweScore === '' ? 5 : Number(ruweScore);
    if (![5, 10, 100].includes(scoreMax)) return { ok:false, code:'CONFIG', alleen_lezen:true };
    const bladen = [c.bladen.goedkeuren, c.bladen.sollicitaties, c.bladen.logboek];
    const resultaat = Sheets.Spreadsheets.Values.batchGet(c.spreadsheetId, {
      ranges: [eigenaarBereik_(bladen[0]), eigenaarBereik_(bladen[1]), eigenaarBereik_(bladen[2], '1:1'), c.noodstopCel],
      // Keep salaries, scores, travel times and checkbox booleans raw.
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'SERIAL_NUMBER',
    });
    const data = resultaat.valueRanges;
    if (!Array.isArray(data) || data.length !== 4) return { ok: false, code: 'LEZEN', alleen_lezen: true };
    // Do not return incomplete/mis-mapped data as if the connection works.
    const veldnamen = ['goedkeuren', 'sollicitaties', 'logboek'];
    const koppen = veldnamen.map((naam, i) => logica.controleerKoppen(data[i].values || [], c.koppen[naam]));
    if (koppen.some(kop => !kop.ok)) {
      return { ok: false, code: 'CONFIG', alleen_lezen: true };
    }
    // Only the two mapped date fields in the current shared Item contract
    // need serial conversion. Never accidentally turn wages or IDs into dates.
    const goedkeuren = eigenaarNormaliseerDatums_(data[0].values || [], koppen[0].index, ['verstuurd_op', 'deadline']);
    const aangewezenStop = data[3].values && data[3].values[0] && data[3].values[0][0];
    const alleenLezen = {
      leesBlad: (naam) => {
        const positie = bladen.indexOf(naam);
        if (positie < 0) throw new Error('Onbekend blad');
        return positie === 0 ? goedkeuren : data[positie].values || [];
      },
      leesCel: () => aangewezenStop,
    };
    const lijst = logica.verwerkLijst(alleenLezen, c, Date.now());
    if (!lijst.ok) return { ok: false, code: 'LEZEN', alleen_lezen: true };
    // Ook wanneer de noodstop uit staat, is schrijven in deze app onmogelijk.
    lijst.alleen_lezen = true;
    lijst.score_max = scoreMax;
    // Keep only what the canonical cards render; logbook and notes are not
    // exposed to the browser. The logbook read above needs just its headers.
    const velden = ['id','titel','bedrijf','gemeente','reistijd_min','loon_van','loon_tot',
      'kanaal','score','deadline','status','brief','link'];
    lijst.items = lijst.items.map((item) => Object.fromEntries(velden.map((k) => [k, item[k] == null ? null : item[k]])));
    return lijst;
  } catch (_) {
    return { ok: false, code: 'LEZEN', alleen_lezen: true };
  }
}
