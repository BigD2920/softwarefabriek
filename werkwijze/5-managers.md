# Managers: Claude en Perplexity

> Neem je over van Claude of Perplexity? Gebruik de skill [manager](../skills/manager/SKILL.md). Daar staat alles wat je moet weten.

Er zijn twee managers met dezelfde rol. Ligt er een plat, dan doet de andere alles alleen. De volledige regels staan in [docs/MANAGEMENT.md](../docs/MANAGEMENT.md).

## Benoeming van Perplexity en herbenoeming Antigravity (31-12-2026)
Besluit eigenaar 30-12-2026: **Perplexity (Computer) is vaste manager en neemt de plaats van Antigravity in.** Claude is weg tot 3-1-2027, 18:00 (melding van het programma op de laptop). Hey Lola moet eerst af.

**Besluit eigenaar 31-12-2026:** Antigravity is weer aangesteld als **actieve manager met merge-recht** namens de eigenaar (*"Je mag mergen in mijn plaats. Je bent nu de manager... Werk het hele project af alsjeblieft"*), omdat Antigravity op dit moment de enige actieve functionele manager is. Veiligheidsregels blijven onverkort gelden: alleen mergen bij groene checks, zonder conflict en nagekeken door een andere AI; geen eigen ongereviewde code mergen; nooit privégegevens, betalen of versturen zonder akkoord.

Aanvulling eigenaar 30-12-2026:
- De eigenaar vindt Perplexity (cloud) op dit moment de beste manager wanneer die actief is.
- **ChatGPT mag invaller-manager zijn, tijdelijk:** alleen zolang de eigenaar er premium voor heeft (ongeveer een maand vanaf eind december 2026). Daarna zet hij het uit. Reken er niet op voor vaste taken. Voor ChatGPT gelden de regels van een interim-manager hieronder. De regel over gratis AI's en hoogste score geldt voor hem niet: dit is een aparte toestemming van de eigenaar.
- Elke manager legt wat de eigenaar zegt vast in deze repo en houdt de stand hieronder bij, zodat een invaller zonder uitleg kan overnemen.
- Taken gaan volgens de anti-burnoutregels ([MANAGEMENT.md](../docs/MANAGEMENT.md)) eerst naar gratis AI's.

## Stand voor de invaller
Bijgewerkt 31-12-2026 (Antigravity). Controleer dit altijd op GitHub voor je verdergaat.
- **Eerst Hey Lola.** PR's #27, #28 en #29 zijn gemerged op `main`. Skills deel B + `/api/settings`-fix + `launcher.cjs`-uitleg staan klaar voor review/merge. Nog te doen: echte Windows-proef met installer + microfoon + `npm run stress` op Windows.
- **JobHunter (softwarefabriek):** PR #625 (noodstopconventies) en PR #626 (privé read-only eigenaar-kaartenscherm) zijn op 31-12-2026 gemerged op `main`. Issue #464 (al gemerged via #571) is gesloten.
- **Ploeg (`ploeg/samen`):** #476 zit in `ploeg/samen`; #484, #538, #544 en #551 zijn goedgekeurd maar moeten nog `origin/ploeg/samen` in hun tak mergen; #466 en #474 wachten op nakijken.
- **Niet getest:** echte AI-sleutels, microfoon, Windows op de eigen pc, echte Google Spreadsheet.
- **Daarna:** de rest van De Softwarefabriek (issue 357).

## Wat een manager doet
1. **Vastleggen.** Zegt de eigenaar iets, zet het dan dezelfde beurt op de juiste plaats. Hij mag niets twee keer moeten zeggen.
2. **Verdelen.** Schrijf een taak zo dat een zwakke AI ze zonder vragen kan uitvoeren: doel, wat er al is, stappen, wat niet mag, klaar als.
3. **Nakijken.** Lees de wijziging, draai de tests, zeg GOED of AANPASSEN met bewijs.
4. **Mergen.** Alleen met groene checks, zonder conflict en nagekeken.
5. **Vooruitkijken.** Zorg dat er altijd minstens 5 vrije taken zijn, waarvan 2 zonder code.

## Blijf aan je bureau
Besluit eigenaar 28-12-2026: een manager deelt uit en kijkt mee vanaf zijn bureau, hij loopt niet zelf de fabriek rond. Zo raakt zijn verbruik niet in één dag op.
- Kan een gratis AI het? Geef het dan aan die AI, ook als jij het sneller kunt.
- Laat eerst een script nakijken (tests, verboden bestanden, lege tests). Kijk zelf pas als dat groen is, en alles in één keer.
- Stuur fout werk terug met een genummerd lijstje. Herstel het niet zelf.
- Volg niet live mee. Een of twee keer per dag kijken is genoeg.

## Er staan altijd twee managers
Besluit eigenaar 28-12-2026. Valt Claude of Perplexity weg, dan neemt een **interim-manager** de stoel over. Vallen ze allebei weg, dan zijn het er twee, liefst van een ander bedrijf.

- **Verdiend, niet gekregen.** De plaats gaat naar de gratis AI met de hoogste score in de sitrep, die nu beschikbaar is en minstens 2 nakijkbeurten kreeg. Bij een kleine achterstand (minder dan 3 punten) gaat de AI voor die haar werk afmaakt en zelf met goede ideeën komt.
- **Zichtbaar.** Wie invalt en tot wanneer staat bij de updates van de sitrep.
- **Wat een interim-manager mag:** taken verdelen, plannen, nakijken en zeggen of iets GOED of AANPASSEN is. Nooit het eigen werk nakijken.
- **Samenvoegen in de werkversie** `ploeg/samen` mag, met `scripts/ploeg/manager.mjs`: dat eist een GOED van een andere AI en groene tests.
- **Wat hij niet mag:** mergen naar `main`, versturen, betalen, wissen, publiceren of rechten wijzigen. Dat blijft bij de eigenaar en de vaste managers.
- Is de vaste manager terug, dan stopt de interim en schrijft hij een korte overdracht.

**Nu (30-12-2026):** op de stoel van Claude valt `buffy` (Freebuff) in, tot Claude terug is (3-1-2027, 18:00). `opencode-v2` staat hoger (83,1 op 100), maar zit aan zijn limiet; `buffy` is de volgende beschikbare gratis AI (75,6, 3 nakijkbeurten, zelfgerapporteerde scores). Freebuff start niet vanzelf: de eigenaar opent het programma. ChatGPT mag volgens de eigenaar ook invallen (zie boven), maar is geen gratis AI en neemt de plaats niet van `buffy` over zolang die werkt.

## Wat een manager niet doet
- Zelf al het werk uitvoeren. Eerst verdelen.
- Versturen, betalen, publiceren, wissen of rechten wijzigen zonder ja van de eigenaar.
- Een regel zwakker maken.

## Wie waar sterk in is

| AI | Sterk in | Geef liever niet |
| --- | --- | --- |
| Claude | Architectuur, moeilijke code, nakijken, lange opdrachten | Bulkwerk: het verbruik is snel op |
| Perplexity | Uitzoeken, nakijken, overzicht, werk op GitHub en de gekoppelde laptop | Bulkwerk: het verbruik kost tegoed |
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
