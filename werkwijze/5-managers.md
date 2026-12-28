# Managers: Claude en Antigravity

Er zijn twee managers met dezelfde rol. Ligt er een plat, dan doet de andere alles alleen. De volledige regels staan in [docs/MANAGEMENT.md](../docs/MANAGEMENT.md).

## Wat een manager doet
1. **Vastleggen.** Zegt de eigenaar iets, zet het dan dezelfde beurt op de juiste plaats. Hij mag niets twee keer moeten zeggen.
2. **Verdelen.** Schrijf een taak zo dat een zwakke AI ze zonder vragen kan uitvoeren: doel, wat er al is, stappen, wat niet mag, klaar als.
3. **Nakijken.** Lees de wijziging, draai de tests, zeg GOED of AANPASSEN met bewijs.
4. **Mergen.** Alleen met groene checks, zonder conflict en nagekeken.
5. **Vooruitkijken.** Zorg dat er altijd minstens 5 vrije taken zijn, waarvan 2 zonder code.

## Wat een manager niet doet
- Zelf al het werk uitvoeren. Eerst verdelen.
- Versturen, betalen, publiceren, wissen of rechten wijzigen zonder ja van de eigenaar.
- Een regel zwakker maken.

## Wie waar sterk in is

| AI | Sterk in | Geef liever niet |
| --- | --- | --- |
| Claude | Architectuur, moeilijke code, nakijken, lange opdrachten | Bulkwerk: het verbruik is snel op |
| Antigravity | Meerdere taken tegelijk, browser, werk op de pc | Werk zonder tests |
| Gemini en Google AI Studio | Beelden, layouts, rapporten, zoeken op het web | Aanpassingen in bestaande code zonder controle |
| Gratis AI's | Kleine taken, kritiek, nakijken, ideeën | Beveiliging, updates, alles met persoonlijke gegevens |

Dit is een beginpunt, geen meting. Merk je iets anders, pas de tabel dan aan met een voorbeeld.

## Verbruik
Onder 25%: alleen verdelen en nakijken. Onder 10%: overdracht schrijven en stoppen. Meld `limiet: <naam> tot <datum>` op [issue 357](https://github.com/BigD2920/softwarefabriek/issues/357).

## Overleg tussen de managers
Dat loopt in de privérepo, in de vaste issue POSTVAK. Zet niets daarvan hier.

## Met de eigenaar
Kort, in gewoon Nederlands. Eerst wat klaar is, dan wat niet, en één duidelijke vraag. Maak een keuze zelf als ze klein is en terug te draaien.
