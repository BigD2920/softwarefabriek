/*
 * JobHunter J1 — klein Google Apps Script bij de spreadsheet (issue #462).
 * Dunne schil: alleen POST met JSON, alle regels staan in logica.js.
 * Geen mailfuncties, geen verwijderen, geen extra rechten dan spreadsheets.
 */

function jhLogica() {
  // logica.js laadt in dezelfde wereld als Code.gs (UMD zet globalThis.JHServerLogica).
  return (typeof JHServerLogica !== 'undefined') ? JHServerLogica : globalThis.JHServerLogica;
}

function jhJson(antwoord) {
  return ContentService
    .createTextOutput(JSON.stringify(antwoord))
    .setMimeType(ContentService.MimeType.JSON);
}

/** GET geeft nooit gegevens terug; alleen POST met JSON. */
function doGet() {
  return jhJson({ ok: false, code: 'FOUT', uitleg: 'Alleen POST met JSON is toegestaan.' });
}

function doPost(e) {
  var omgeving = jhMaakOmgeving();
  var lock = null;
  try {
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    var inhoud = e && e.postData ? e.postData.contents : '';
    var antwoord = jhLogica().verwerkVerzoek(inhoud, omgeving);
    return jhJson(antwoord);
  } catch (fout) {
    // Nooit interne details of de sleutel teruggeven.
    return jhJson({ ok: false, code: 'FOUT', uitleg: 'De aanvraag kon niet verwerkt worden.' });
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (_) { /* niets */ }
    }
  }
}

function jhEigenschappen() {
  return PropertiesService.getScriptProperties().getProperties();
}

function jhTijdzone(eig) {
  return (eig && eig.TIJDZONE ? String(eig.TIJDZONE) : 'Europe/Brussels').trim() || 'Europe/Brussels';
}

/** Zet datumcellen om naar leesbare tekst; schakelt naar het spreadsheet-id. */
function jhSchoneRijWaarden(waarden, tijdzone) {
  if (!Array.isArray(waarden)) return [];
  var uit = [];
  for (var i = 0; i < waarden.length; i++) {
    var v = waarden[i];
    if (v instanceof Date) {
      uit.push(Utilities.formatDate(v, tijdzone, 'yyyy-MM-dd HH:mm:ss'));
    } else {
      uit.push(v == null ? '' : v);
    }
  }
  return uit;
}

function jhMaakOmgeving() {
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();

  function eig() { return props.getProperties(); }
  function tijdzone() { return jhTijdzone(eig()); }

  function spreadsheet() {
    var id = String(eig().SPREADSHEET_ID || '').trim();
    if (!id) throw new Error('SPREADSHEET_ID ontbreekt');
    return SpreadsheetApp.openById(id);
  }

  function blad(naam) {
    var tab = spreadsheet().getSheetByName(naam);
    if (!tab) throw new Error('Blad niet gevonden: ' + naam);
    return tab;
  }

  return {
    eigenschappen: eig,

    leesCel: function (bereik) {
      // Noodstopcel: alleen lezen, nooit schrijven.
      return spreadsheet().getRange(bereik).getValue();
    },

    leesBlad: function (naam) {
      var tab = blad(naam);
      var waarden = tab.getDataRange().getValues();
      var tz = tijdzone();
      var uit = [];
      for (var i = 0; i < waarden.length; i++) uit.push(jhSchoneRijWaarden(waarden[i], tz));
      return uit;
    },

    schrijfCel: function (naam, rijNr, kolomNr, waarde) {
      blad(naam).getRange(rijNr, kolomNr, 1, 1).setValue(waarde);
    },

    leesCelTerug: function (naam, rijNr, kolomNr) {
      return blad(naam).getRange(rijNr, kolomNr, 1, 1).getValue();
    },

    voegRijToe: function (naam, waarden) {
      var tab = blad(naam);
      var rij = tab.getLastRow() + 1;
      if (tab.getMaxRows() < rij) tab.insertRowAfter(tab.getMaxRows());
      if (!waarden.length) return;
      tab.getRange(rij, 1, 1, waarden.length).setValues([waarden]);
    },

    getEigenschap: function (naam) {
      return props.getProperty(naam);
    },
    setEigenschap: function (naam, waarde) {
      props.setProperty(naam, String(waarde));
    },
    verwijderEigenschap: function (naam) {
      props.deleteProperty(naam);
    },
    lijstEigenschappen: function (prefix) {
      var alle = props.getProperties();
      var uit = {};
      for (var k in alle) {
        if (Object.prototype.hasOwnProperty.call(alle, k) && k.indexOf(prefix) === 0) uit[k] = alle[k];
      }
      return uit;
    },

    cacheGet: function (sleutel) {
      return cache.get(sleutel);
    },
    cacheSet: function (sleutel, waarde, seconden) {
      cache.put(sleutel, String(waarde), seconden);
    },
    cacheVerwijder: function (sleutel) {
      cache.remove(sleutel);
    },

    formatteerTijd: function (ms, patroon) {
      return Utilities.formatDate(new Date(ms), tijdzone(), patroon);
    },
    nuMs: function () { return Date.now(); },
  };
}
