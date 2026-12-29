# JobHunter J4 — desktonscherm

Scherm voor de desktop (issue #464): links de lijst, rechts het detail. Praat alleen met een bron met dezelfde methoden als `../sync/bron.js` (`lees()`, `beslis(id, keuze)`, `opVerandering(fn)`, `stand()`, `start()`, `stop()`). In deze map wordt de pagina nog gevoed door `../sync/nep-bron.js` met uitsluitend verzonnen gegevens; de koppeling met de echte bron en het web-app-adres komt bij het inpakken van de app (J5/J7). De repo bevat geen sleutel en geen adres.

## Bestanden

- `desktop.html` — de pagina.
- `desktop.css` — donkere stijl, van 1024 tot 1920 px breed; lange teksten lopen door zonder af te knippen.
- `desktop.js` — pure logica zonder DOM of netwerk: tellers, filters, zoeken, sorteren, formatteren (onbekend blijft "onbekend"), weekoverzicht en de wachtrij voor ongedaan maken (10 seconden).
- `scherm.js` — de schermlaag: tekent lijst, detail, tellers, statusbalk en de ongedaan-maakbalk; regelt muis en toetsenbord.
- `desktop.test.js` — Node-tests met uitsluitend verzonnen gegevens.

## Openen en proberen

Open `desktop.html` in een browser (of via een lokaal servertje). Met `desktop.html?aantal=200` maakt het scherm 200 verzonnen vacatures met lange titels, brieven en notities om de grote proef te bekijken.

## Wat het scherm toont

- **Tellers bovenaan**: te beslissen (`concept_wacht`), zelf nog te doen (`zelf_invullen`, `concept_klaar`, `niet_verstuurd`), wacht op antwoord (`verstuurd`, `gesprek_gepland`, `gesprek_gehad`, `lopend_contact`, `antwoord_ontvangen`).
- **Weekoverzicht**: beslist, verstuurd en antwoorden uit de geschiedenis van de laatste 7 dagen.
- **Statusbalk**: altijd `Gelijk`, `Bezig...`, `Wachtrij (aantal)` of `Fout` (met `OFFLINE` en de tijd van de laatst gekende lijst). Bij een noodstop verschijnt een waarschuwingsbalk en kan er niets beslist worden.
- **Lijst links**: score, titel, bedrijf en gemeente, reistijd, loon, kanaal, deadline en status. Afgewezen vacatures staan standaard verborgen; met het vinkje "Afgewezen tonen" komen ze tevoorschijn.
- **Detail rechts**: volledige brief, waarom deze score (notitie), notities, geschiedenis van de sollicitatie, link (alleen `http(s)` wordt klikbaar) en alle velden. Onbekende waarden staan als "onbekend".
- **Filters en sorteren**: zoeken op tekst (zonder hoofdletters of accenten, door titel, bedrijf, gemeente, brief, notitie en status), filteren op maximale reistijd, minimum loon, kanaal en status, en sorteren op score, reistijd, loon, deadline, kanaal of status. Onbekende waarden staan bij het sorteren altijd achteraan.

## Beslissen, ongedaan maken en toetsenbord

- **Goedkeuren** en **Nee** kunnen met de muis (knoppen in het detail) en met het toetsenbord: `G` en `N`. Met `L` (Later) ga je naar de volgende zonder iets te bewaren.
- Een beslissing wordt pas na **10 seconden** echt verstuurd. In die tijd staat onderaan de balk "opslaan over X s" met een knop **Ongedaan maken** (of toets `U`). Maak je een nieuwe beslissing zolang de vorige nog wacht, dan wordt de vorige meteen opgeslagen en geldt ongedaan maken voor de laatste. Sluit je het venster binnen de 10 seconden, dan wordt de wachtende beslissing alsnog verstuurd (`pagehide`).
- Pijltjes omlaag en omhoog kiezen de volgende of vorige vacature in de zichtbare lijst. `R` ververst, `/` zet de cursor in het zoekveld, `Escape` verlaat het zoekveld of maakt een openstaande beslissing ongedaan.
- Bij `VERANDERD` van de bron wordt de nieuwe stand getoond en moet de eigenaar opnieuw kiezen; het scherm overschrijft niets. Bij een offline wachtrij laat de statusbalk het aantal zien en toont de melding dat de beslissing in de wachtrij staat.

## Testen

```powershell
node --test apps/jobhunter/mobiel/desktop/desktop.test.js
```

Alleen Node-tests en een handmatige proef in de browser met de nep-bron; nog niet tegen de echte bron of de echte spreadsheet getest.
