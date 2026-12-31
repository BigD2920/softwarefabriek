# JobHunter-spreadsheetscript installeren (J1)

Dit script hoort bij de spreadsheet van JobHunter. Het beantwoordt twee vragen via een web-adres:

- **`lijst`**: "Welke rijen staan er in Goedkeuren, en hoe staat het met de bijbehorende sollicitaties?"
- **`beslis`**: "De eigenaar heeft op een knop gedrukt. Verwerk die keuze veilig in het blad."

Wat het script **niet** doet: mail versturen, rijen verwijderen, bladen aanmaken, iets aanvinken in de kolom "AI mag versturen" of rechten vragen buiten de spreadsheet. Nieuwe rijen toevoegen hoort pas bij een latere taak (J11); nu alleen bestaande rijen bijwerken en één regel in het Logboek schrijven.

> **Nog niet met echte gegevens getest.** Alle tests draaien met een verzonnen voorbeeldtabel. De eerste keer op een echte spreadsheet is dus een proef: zet de noodstop eerst op iets anders dan `uit`, kijk wat `lijst` teruggeeft, en test daarna pas met één rij.

## 1. Voorbeeldspreadsheet (verzonnen)

Maak of open een spreadsheet met drie bladen. De namen mogen anders zijn; je vult ze straks in bij de scripteigenschappen. De kolomkoppen mogen ook anders zijn, zolang je ze exact (hoofdletters en spaties tellen mee) in `KOLOMMEN` zet.

| Blad | Verzonnen koppen (volgorde maakt niet uit) |
|---|---|
| Goedkeuren | `Oké?`, `Nee?`, `Nr`, `Organisatie`, `Rol`, `Soort`, `Brief`, `Link`, `Verzonden`, `Stad`, `Reistijd`, `Loon van`, `Loon tot`, `Kanaal`, `Score`, `Deadline`, `Waarom` |
| Sollicitaties | `Nr`, `Organisatie`, `Stand`, `Rol`, `Aantekeningen` |
| Logboek | `Tijd`, `Door`, `Daad`, `Nr`, `Bijzonderheden`, `Uitkomst`, `Bewijs` |

In dit voorbeeld staat op blad `Stop` cel `B1` de noodstop. Andere kolommen, zoals een kolom `AI mag versturen`, mogen in het blad staan; het script kent ze niet en raakt ze nooit aan.

Zo'n rij in Goedkeuren kan er zo uitzien:

| Oké? | Nee? | Nr | Organisatie | Rol | Soort | Verzonden | ... |
|---|---|---|---|---|---|---|---|
| ☐ | ☐ | 101 | Voorbeeld BV | Magazijnmedewerker | Sollicitatie | (leeg) | ... |

Gebruik voor `Oké?` en `Nee?` het vinkje-type van Google Sheets (Invoegen > selectievakje), zodat de cel echt `WAAR`/`ONWAAR` is. Tekst zoals `TRUE`, `JA` of `✓` wordt ook herkend, maar een echt vinkje is het duidelijkst.

## 2. Apps Script openen

1. Open de spreadsheet.
2. Klik op **Extensies > Apps Script**.
3. Hernoem het project naar bijvoorbeeld `JobHunter J1`.
4. Maak twee bestanden in het project: `Code.gs` (bestaat al) en `logica.js` (nieuw bestand, type Script).
5. Vervang de inhoud van `Code.gs` door `apps/jobhunter/server/Code.gs` en plak in `logica.js` de inhoud van `apps/jobhunter/server/logica.js`.
6. Sla op.

## 3. Scripteigenschappen instellen

Klik links op **Projectinstellingen** (tandwiel) en scrol naar **Scripteigenschappen > Eigenschappen toevoegen**. Voeg precies deze namen toe:

| Eigenschap | Verzonnen voorbeeld | Wat het betekent |
|---|---|---|
| `SLEUTEL` | `verzin-een-lange-geheime-tekst-123` | Gedeeld geheim dat elke aanvraag meestuurt. Gebruik iets langer en onvoorspelbaars; zet het nooit in de code of in een publieke repo. |
| `SPREADSHEET_ID` | `1AbCdEfGhIjKlMnOpQrStUvWxYz` | Het lange nummer uit het spreadsheet-adres tussen `/d/` en `/edit`. |
| `NOODSTOP_CEL` | `Stop!B1` | De cel met de noodstop, met bladnaam ervoor. Alleen exact `uit` (spaties eromheen mogen) laat wijzigen toe. |
| `BLAD_GOEDKEUREN` | `Goedkeuren` | Naam van het blad met de voorstellen. |
| `BLAD_SOLLICITATIES` | `Sollicitaties` | Naam van het blad met de sollicitaties. |
| `BLAD_LOGBOEK` | `Logboek` | Naam van het blad waar elke poging in komt. |
| `KOLOMMEN` | zie hieronder | JSON die per logische kolom de exacte kolomkop noemt. |
| `TIJDZONE` | `Europe/Brussels` | Mag weg; dit is de standaard. |
| `AI_NAAM` | `JobHunter` | Naam die in het Logboek bij `Door` komt. Mag weg. |
| `STATUS_ANTWOORD` | `In behandeling` | Alleen nodig voor de keuze `antwoord`: de tekst die in `Stand` (Sollicitaties) komt. Verzin hier je eigen term; de echte waarde hoort alleen in de scripteigenschappen, niet in de publieke repo. |

`KOLOMMEN` is één regel JSON. Voor het verzonnen voorbeeld:

```json
{"goedkeuren":{"goedkeuring":"Oké?","afwijzing":"Nee?","id":"Nr","bedrijf":"Organisatie","soort":"Soort","verstuurd_op":"Verzonden","functie":"Rol","brief":"Brief","link":"Link","gemeente":"Stad","reistijd_min":"Reistijd","loon_van":"Loon van","loon_tot":"Loon tot","kanaal":"Kanaal","score":"Score","deadline":"Deadline","waarom":"Waarom"},"sollicitaties":{"id":"Nr","bedrijf":"Organisatie","status":"Stand","functie":"Rol","notities":"Aantekeningen"},"logboek":{"tijdstip":"Tijd","wie":"Door","actie":"Daad","sollicitatie_id":"Nr","details":"Bijzonderheden","resultaat":"Uitkomst","bewijs":"Bewijs"}}
```

Verplicht in `goedkeuren`: `goedkeuring`, `afwijzing`, `id`, `bedrijf`, `soort`, `verstuurd_op`. De rest mag weg; die velden worden dan `null` in de lijst. Verplicht in `sollicitaties`: `id`, `bedrijf`, `status`. Verplicht in `logboek`: `tijdstip`, `wie`, `actie`, `details`, `resultaat`; `sollicitatie_id` en `bewijs` mogen weg. Zet nooit een kolom voor "AI mag versturen" in `KOLOMMEN`; het script kent die kolom bewust niet.

### Eén tekstkolom voor loon, uren en reistijd (`voorwaarden_tekst`)
Staan reistijd, werkuren en loon samen als vrije tekst in één kolom (in plaats van aparte kolommen `reistijd_min`, `loon_van` en `loon_tot`)? Voeg dan de optionele sleutel `"voorwaarden_tekst"` toe aan `KOLOMMEN.goedkeuren` met de exacte kop van die kolom, bijvoorbeeld `"voorwaarden_tekst":"Voorwaarden"`.

- **Reistijd:** wordt alleen gelezen bij een duidelijke reistijd (zoals `45 min`, `1 u 10` of `1 uur`). Werkuren per week (`38 u/week`), werktijden (`8u30 - 17u00`) of twee mogelijke waarden (`30-45 min`, `25 min auto of 50 min bus`) geven `null`, nooit een gok.
- **Loon:** alleen een duidelijk maandloon (enkel bedrag of bereik, bv. `€2400 - €2800/maand`). Uurloon (`€16/uur`), dag-/week-/jaarloon en cheques worden nooit omgerekend naar maandloon.
- **Voorrang:** bestaat er een aparte kolom (`reistijd_min`, `loon_van` of `loon_tot`) met een geldige waarde, dan wint die altijd.

## 4. Noodstop instellen

Zet in de noodstopcel (voorbeeld `Stop!B1`) precies:

```
uit
```

- `uit` of `  uit  `: wijzigen mag.
- Al het andere (`ja`, `NEE`, leeg, `UIT`, een getal, een fout bij het lezen): **alleen lezen**. `lijst` werkt nog wel en meldt `noodstop: true` en `alleen_lezen: true`; `beslis` antwoordt met `NOODSTOP` en wijzigt niets.
- De noodstop wordt vlak vóór elke wijziging opnieuw gelezen. Staat hij niet op `uit`, dan stopt het script direct.
- Het script schrijft nooit in de noodstopcel.

## 5. Publiceren als web-app

1. Klik rechtsboven op **Implementeren > Nieuwe implementatie**.
2. Kies bij type **Web-app**.
3. Uitvoeren als: **Ik** (de eigenaar). Toegang: **Iedereen met de link** (nodig zodat de app op het toestel van de eigenaar het adres kan aanroepen; de sleutel in de aanvraag is de tweede slot).
4. Klik **Implementeren**, keur de toestemming voor de spreadsheet goed en kopieer het web-app-adres (eindigt op `/exec`).
5. Zet dat adres in de app-configuratie van JobHunter; zet de sleutel nooit in een publieke repo.

Het script gebruikt alleen `SpreadsheetApp`, `PropertiesService`, `LockService`, `CacheService`, `ContentService`, `Utilities` en `Session`-vrije standaarddiensten. Er wordt niets met Gmail of Drive-bestanden gedaan.

## 6. Uitproberen

Alle aanvragen zijn **POST** met een JSON-body. `GET` geeft altijd alleen een weigering terug en nooit gegevens.

`lijst` (vervang het adres en de sleutel):

```powershell
$adres = "https://script.google.com/macros/s/JOUW-ADRES/exec"
$body = '{"sleutel":"verzin-een-lange-geheime-tekst-123","actie":"lijst"}'
Invoke-RestMethod -Method Post -Uri $adres -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 8
```

Antwoord (vereenvoudigd):

```json
{
  "ok": true,
  "noodstop": false,
  "gelezen_op": "2026-12-28T09:00:00.000Z",
  "items": [
    {
      "id": "101", "soort": "Sollicitatie", "versie": "v1-1a2b3c4d5e6f70", "titel": "Magazijnmedewerker",
      "bedrijf": "Voorbeeld BV", "gemeente": "Gent", "reistijd_min": 25, "loon_van": 2400, "loon_tot": 2800,
      "kanaal": "site", "score": 7, "deadline": "2027-01-15", "status": "concept_wacht",
      "brief": "Beste brief", "link": "https://example.invalid/v/1", "notitie": "netjes", "geschiedenis": []
    }
  ]
}
```

`beslis` met de `versie` en het `id` uit de lijst:

```powershell
$body = '{"sleutel":"verzin-een-lange-geheime-tekst-123","actie":"beslis","verzoek_id":"proef-1","id":"101","soort":"Sollicitatie","bedrijf":"Voorbeeld BV","versie":"v1-1a2b3c4d5e6f70","keuze":"goedkeuren"}'
Invoke-RestMethod -Method Post -Uri $adres -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 8
```

Antwoord: `{"ok":true,"item":{...}}` met de bijgewerkte rij. Gebruik voor elke nieuwe poging een nieuw `verzoek_id`; stuur je per ongeluk twee keer hetzelfde `verzoek_id` met dezelfde aanvraag, dan gebeurt het werk maar één keer en krijg je hetzelfde `ok`-antwoord met de actuele stand.

### Wat elke keuze doet

| Keuze | Schrijft naar | Voorwaarde |
|---|---|---|
| `goedkeuren` | `Oké?` in Goedkeuren op `WAAR` | Rij is nog niet afgewezen. `Nee?` en `AI mag versturen` blijven ongemoeid. |
| `afwijzen` | `Nee?` in Goedkeuren op `WAAR` | Rij is nog niet goedgekeurd. |
| `verstuurd` | `Verzonden` in Goedkeuren op datum-tijd `JJJJ-MM-DD UU:MM` | Alleen als de cel leeg is, `CONCEPT KLAAR ...` bevat, een oude `BEZIG`-melding van jezelf is, of al een datum heeft (dan gebeurt er niets). Zelf-invullen, `NIET VERSTUURD`, vervallen of onbekende tekst wordt geweigerd met `VERANDERD`. |
| `antwoord` | `Stand` in Sollicitaties op de tekst van `STATUS_ANTWOORD` | Precies één Sollicitaties-rij met hetzelfde `Nr` en dezelfde `Organisatie`; geen eindstatus. |

Een `antwoord`-status uit `STATUS_ANTWOORD` krijgt in `lijst` de status `antwoord_ontvangen`.

### Foutcodes

| Code | Betekenis | Wat je doet |
|---|---|---|
| `SLEUTEL` | Verkeerde of ontbrekende sleutel, of te veel foute pogingen. Het antwoord bevat alleen deze code, nooit uitleg of gegevens. Na 10 foute pogingen binnen korte tijd is alles 10 minuten geblokkeerd. | Sleutel controleren; daarna opnieuw proberen. |
| `VERANDERD` | De rij is intussen gewijzigd (nieuwe `versie`), of de keuze botst met de huidige stand (bijvoorbeeld al afgewezen, of een actieve `BEZIG`-melding van een andere AI). Het antwoord bevat `item` met de nieuwe stand. | Lijst verversen en de keuze opnieuw doen met de nieuwe `versie` en een nieuw `verzoek_id`. |
| `NOODSTOP` | De noodstopcel staat niet exact op `uit` of kon niet gelezen worden. | Eerst de noodstop bekijken; pas daarna verder. |
| `NIET_GEVONDEN` | Geen rij met dat `Nr`, die `Organisatie` en dat `Soort` (of bij `antwoord`: geen rij in Sollicitaties). | Lijst verversen. |
| `DUBBEL` | Meerdere rijen passen bij hetzelfde `Nr`, `Organisatie` (en `Soort`). Er is niets gewijzigd. | De dubbele rijen in de spreadsheet zelf opschonen. |
| `FOUT` | Ongeldige aanvraag, ontbrekende instelling, afwijkende kolomkop, of de controle na het schrijven mislukte. | `melding` bij `lijst` of de uitleg bekijken; kolomkoppen en instellingen controleren. |

## 7. Wat het script veilig houdt

- **Vergrendeling**: elke POST draait onder een scriptvergrendeling, zodat twee aanvragen elkaar niet kruisen.
- **Koppen controleren**: elke kolom uit `KOLOMMEN` moet precies één keer in de koprij staan. Wijkt iets af, dan gaat alles op alleen-lezen en meldt `lijst` wat er afwijkt.
- **Opnieuw lezen**: de noodstop wordt vlak vóór het schrijven opnieuw gelezen; de rij wordt gevonden op `Nr` + `Organisatie` + `Soort` en de `versie` moet nog kloppen.
- **Losse cellen**: er wordt per keer maar één cel geschreven, daarna teruggelezen en vergeleken. Er wordt nooit een rij of blad verwijderd.
- **Logboek**: elke geslaagde of geweigerde `beslis` krijgt een regel in het Logboek (behalve bij een foute sleutel; dan wordt niets gelezen of geschreven).
- **Formulebeveiliging**: tekst die met `=`, `+`, `-` of `@` begint, krijgt een apostrof ervoor wanneer die in een cel of het logboek belandt.
- **Idempotent**: verwerkte `verzoek_id`'s worden in scripteigenschappen bewaard (de oudste worden opgeruimd boven de 100). Hetzelfde `verzoek_id` met een andere aanvraag geeft `FOUT`.

## 8. Lokaal testen (voor ontwikkelaars)

```powershell
node --test apps/jobhunter/server/logica.test.js
```

De tests gebruiken uitsluitend verzonnen namen en koppen. Controleer vóór het pushen dat er geen echte namen, e-mailadressen, bedrijven of spreadsheet-adressen in de nieuwe bestanden staan.

## 9. Open punten

- Niet getest met echte spreadsheetgegevens of een echte implementatie; de eerste proef moet bij de eigenaar.
- Nieuwe rijen toevoegen (`voeg_toe`), mailconcepten en het verwijderen van rijen horen niet bij J1.
- De betekenis van de vier keuzes en de waarde van `STATUS_ANTWOORD` zijn ontwerpkeuzes van J1; pas ze aan via de scripteigenschappen als de privé-afspraken daarvan afwijken.
- De web-app is bereikbaar voor iedereen met de link; de sleutel in de body is de toegangspoort. Houd de sleutel geheim en deel het `/exec`-adres niet publiek.
