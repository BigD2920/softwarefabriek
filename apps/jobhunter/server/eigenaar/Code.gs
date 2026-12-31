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
    if (eigenaarToegang_()) return HtmlService.createHtmlOutputFromFile('JobHunter').setTitle('JobHunter');
  } catch (_) { /* Afgesloten bij twijfel; geen technische details publiek. */ }
  return HtmlService.createHtmlOutput('Geen toegang.');
}

function eigenaarBereik_(blad, bereik = 'A:AZ') {
  return "'" + String(blad).replace(/'/g, "''") + "'!" + bereik;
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
    const bladen = [c.bladen.goedkeuren, c.bladen.sollicitaties, c.bladen.logboek];
    const resultaat = Sheets.Spreadsheets.Values.batchGet(c.spreadsheetId, {
      ranges: [eigenaarBereik_(bladen[0]), eigenaarBereik_(bladen[1]), eigenaarBereik_(bladen[2], 'A1:AZ1'), c.noodstopCel],
      valueRenderOption: 'FORMATTED_VALUE',
    });
    const data = resultaat.valueRanges;
    if (!Array.isArray(data) || data.length !== 4) return { ok: false, code: 'LEZEN', alleen_lezen: true };
    // Do not return incomplete/mis-mapped data as if the connection works.
    const veldnamen = ['goedkeuren', 'sollicitaties', 'logboek'];
    if (veldnamen.some((naam, i) => !logica.controleerKoppen(data[i].values || [], c.koppen[naam]).ok)) {
      return { ok: false, code: 'CONFIG', alleen_lezen: true };
    }
    const aangewezenStop = data[3].values && data[3].values[0] && data[3].values[0][0];
    const alleenLezen = {
      leesBlad: (naam) => {
        const positie = bladen.indexOf(naam);
        if (positie < 0) throw new Error('Onbekend blad');
        return data[positie].values || [];
      },
      leesCel: () => aangewezenStop,
    };
    const lijst = logica.verwerkLijst(alleenLezen, c, Date.now());
    if (!lijst.ok) return { ok: false, code: 'LEZEN', alleen_lezen: true };
    // Ook wanneer de noodstop uit staat, is schrijven in deze app onmogelijk.
    lijst.alleen_lezen = true;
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
