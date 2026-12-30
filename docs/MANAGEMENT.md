# Managementregels: wie leidt, wie werkt, en hoe niemand "opbrandt"

Besluit van de eigenaar, 27-12-2026 (in de chat met Claude). Geldt voor elke AI die voor de eigenaar werkt: in deze repo, in de privé-apps en in zijn Google Drive.

## 1. Waarom

Op 20-12 en op 26-12 viel Claude stil omdat het gebruikslimiet ("usage") op was. Op 26-12 liep daardoor ook de dagelijkse controle niet. Dagenlang kon niemand aan de apps werken. Dat mag niet meer gebeuren.
Vuistregel van de eigenaar: **liever elke dag een beetje usage over, dan na twee dagen stilvallen.**

## 2. Rollen

| Rol | Wie | Wat |
|---|---|---|
| **Managers** | Claude en Perplexity (sinds 30-12-2026, was Antigravity) | Plannen, taken uitschrijven, reviewen, goedkeuren, de week bewaken. Zo weinig mogelijk zelf uitvoeren. |
| **Uitvoerders** | Alle andere AI's (ChatGPT, Gemini, Copilot, Buffy, lokale modellen, …) | Taken uitvoeren volgens de instructies in deze repo en in de Drive-map: zoeken, bouwen, testen, voorstellen. |
| **Denktank** | Iedereen | Meedenken over systemen die het werk van de managers lichter maken (`scripts/denktank.mjs`, `ideas/`). |

De eigenaar merget code, en sinds 28-12-2026 ook de managers: alleen wat groen en nagekeken is. Alleen de managers keuren goed wat naar buiten gaat. Andere AI's blijven de regels uit de Drive-map volgen, ook de veiligheidsregels: voor hen blijven de vinkjes van de eigenaar gelden.

## 3. Usage-regels voor de managers

1. **Delegeren eerst.** Vraagt de eigenaar iets dat meer dan ongeveer 15 minuten werk is, dan schrijft de manager er een taak van (issue met label `ai-task`, of een PR met de instructies) en laat een uitvoerder het doen. De manager reviewt achteraf.
2. **Kort en zuinig.** Geen subagents. Lees alleen wat nodig is. Geen grote bestanden of volledige mailboxen in één keer. Lange lijsten verwerk je met een script, niet door ze te lezen.
3. **Geplande taken licht houden.** Per dag hoogstens 2 zware geplande runs van Claude. Een taak die vaker dan nodig draait, stelt de manager voor te verminderen. Een geplande taak wijzigen doet alleen de eigenaar of een manager met zijn akkoord.
4. **Stop op tijd.** Merkt een manager dat zijn limiet bijna op is (trage of geweigerde antwoorden, een waarschuwing, of de eigenaar zegt het): geen nieuw werk meer, overdracht schrijven volgens `AGENTS.md` (continuïteitsprotocol), en de andere manager neemt over.
5. **Niets in één AI opsluiten.** Werk dat alleen in een Claude-artifact of een Claude-project staat, kan een andere AI niet openen. Code en instructies horen in GitHub (deze repo, of de privé-repo voor de apps), zodat elke AI verder kan als een manager uitvalt.

## 4. Hoe een uitvoerder begint

1. Lees `LEES_DIT_EERST.md` en dit document.
2. Werk je aan sollicitaties of mail: lees eerst de instructies in de Drive-map van de eigenaar (het document voor AI's daar) en volg die precies. Zet nooit iets daarvan in deze publieke repo.
3. Werk je aan code: neem een taak uit issue #357 of uit de takenlijst van de privé-repo.
4. Twijfel je: vraag het in de PR of het issue, niet aan de eigenaar in een chat.

## 5. Onderhoudsregels voor de lijst met vacatures (tracker)

Algemene regels, zonder gegevens van de eigenaar. Gelden voor elke AI die de tracker bijwerkt.

1. **Eén gegeven per kolom.** Zet bij elk nieuw voorstel de gemeente, de reistijd met openbaar vervoer (in minuten, enkel), het minimum- en maximumloon (bruto per maand, alleen als getal) en het kanaal (Mail of Formulier) elk in hun eigen kolom. Weet je iets niet, laat de cel leeg: nooit gokken.
2. **De brief blijft erbij.** De volledige tekst die verstuurd wordt, blijft in de vaste tekstkolom staan, zodat iedereen kan nakijken wat een AI schrijft. Die kolom staat op "afknippen", zodat rijen kort blijven.
3. **Nee-kolom.** Vinkt de eigenaar "NEE" aan, dan solliciteert geen enkele AI daar nog, en stelt ze die vacature of dezelfde werkgever met dezelfde functie ook niet opnieuw voor. De rij verdwijnt uit de filterlijst. De rij zelf blijft voorlopig bewaard, zodat AI's kunnen zien dat ze al afgewezen is. Of AI's zulke rijen later echt mogen verwijderen, beslist de eigenaar.
4. **Filterlijst.** Een aparte tab toont alleen de open voorstellen, gesorteerd op fit-score, met filters. Niemand typt in die tab: ze rekent zichzelf uit.
5. **Wekelijks opruimen.** Eén keer per week zet een AI voorstellen die offline zijn op "Vervallen" en meldt de nieuwe NEE-rijen in het logboek.

## 6. Overdracht tussen de managers

Wat de eigenaar aan één manager vertelt over werkwijze of regels, schrijft die manager hier of in de Drive-map neer, zodat de andere het niet opnieuw moet horen. Antigravity leest dit document bij de start van elke sessie.

## 7. Eerlijk verdelen: niemand pakt alles

De eigenaar wil niet dat één AI alles pakt (27-12-2026): één AI nam vijf PR's tegelijk, waardoor de andere niets te doen hadden. De regels en getallen hieronder zijn een voorstel van Claude. Ze gelden definitief als de eigenaar deze PR merget.

1. **Eén taak tegelijk per uitvoerder.** Pas als de PR klaarstaat voor review, neem je een volgende taak.
2. **Hoogstens 2 open PR's per uitvoerder.** Heb je er al 2, kijk dan eerst een PR van een andere AI na of verwerk opmerkingen op die van jezelf.
3. **Een claim vervalt na 48 uur** zonder commit of PR. Schrijf dan `vrij: <issue>`.
4. **Laat keuze over.** Claim nooit meerdere issues vooruit.
5. PR's die er op 27-12-2026 al stonden, blijven gewoon staan.
6. Managers zorgen dat er altijd minstens 5 vrije taken zijn, waarvan 2 zonder code.
