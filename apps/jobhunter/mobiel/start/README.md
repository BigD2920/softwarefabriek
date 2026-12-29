# JobHunter J8 — eerste start en uitleg

Eerste start van de JobHunter-app (issue #479): drie korte schermen zodat iemand zonder technische kennis in minder dan drie minuten weet wat de app doet, hoe je verbindt en of het werkt. Daarnaast instellingen om de verbinding later te wijzigen of te wissen, en een voorbeeldmodus om rond te kijken zonder verbinding.

## Bestanden

- `start.html` — de pagina met de schermen: 1 wat is dit, 2 verbinden, 3 testen, plus instellingen en voorbeeld.
- `start.css` — rustige donkere stijl, grote tikdoelen, werkt van smalle gsm tot 1920 px.
- `start.js` — pure logica zonder DOM: adres controleren (alleen `https`), invoer controleren, de uitslag van de test in gewone taal zetten en de verbinding bewaren.
- `scherm.js` — schermlaag: knoppen, meldingen, testpunten, instellingen en voorbeeldvacatures.
- `start.test.js` — 17 Node-tests met uitsluitend verzonnen gegevens.

## De drie schermen

1. **Wat doet JobHunter?** In gewone taal: jij beslist, goedkeuren verstuurt nooit meteen iets, er wordt nooit een mail verstuurd of iets verwijderd. Knoppen: *Verder* en *Rondkijken met voorbeeldvacatures*.
2. **Verbinden.** Plak het web-adres (van de eigenaar, begint met `https://`) en de sleutel. *Verbinden en testen* controleert de invoer en gaat meteen naar het testscherm.
3. **Testen.** Vier punten met een icoon en uitleg in gewone taal: **Verbinding**, **Sleutel**, **Noodstop** (aan = alleen lezen) en **Vacatures** (aantal gevonden). Een punt dat nog niet gecontroleerd kon worden staat als "onbekend" met de reden erbij. Knoppen: *Klaar*, *Opnieuw testen* en *Adres of sleutel wijzigen*.

## De sleutel

- De sleutel staat na het plakken alleen in het geheugen van deze sessie. Hij komt **nooit** in de opslag, nooit in de instellingen, nooit in een melding of testuitslag en wordt na het indienen meteen uit het invoerveld gewist.
- In de opslag van het toestel staat alleen het adres (sleutel `jh-verbinding-v1`). Na opnieuw openen is het adres dus al ingevuld en volstaat het de sleutel opnieuw te plakken.
- *Instellingen* toont het adres en of er in deze sessie een sleutel is ("In deze sessie ingesteld (niet zichtbaar)"). *Verbinding wissen* haalt het adres uit de opslag en de sleutel uit het geheugen.

## Voorbeeldmodus

Zonder verbinding kun je rondkijken met drie verzonnen vacatures uit `../sync/nep-bron.js`, met een grote **VOORBEELD**-band erboven. Er wordt niets bewaard of verstuurd.

## Openen en testen

Open `start.html` in een browser (of via een lokaal servertje). De pagina gebruikt `../sync/bron.js` (`JHSyncBron.maakBron`) voor de test en `../sync/nep-bron.js` (`JHNepBron`) voor de voorbeeldvacatures. Nog geen echte koppeling met de app, het web-app-adres of de spreadsheet; dat hoort bij het inpakken van de app (J5/J7).

```powershell
node --test apps/jobhunter/mobiel/start/start.test.js
```

De Node-tests dekken ook de gelukkige test (goede sleutel, noodstop aan en uit, aantal vacatures) en verkeerde sleutel, offline en fout via de echte `../sync/bron.js` tegen een nageschoven `fetch`. In de browser is de flow met een lokaal servertje gecontroleerd tot de offline-uitslag, de instellingen, wissen en herladen; de succesvolle verbinding is daar niet tegen een echte https-koppeling getest.
