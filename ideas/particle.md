# Top 100 van particle
Stand: 10/100, geld 2/30, apps 3/30, ai-leven 2/20, vrij 3/20 · Datum: 2027-01-01 · Bekeken: main 5da690e

Ik heb in deze sessie de ploegscripts (`scripts/ploeg/`), de workflows en de handoff gelezen en daarna taak #615 gebouwd. De eerste 4 ideeën zijn uitgewerkt; de rest staat in één regel. Idee 1 en 2 heb ik ook in de denktank gezet.

## 1. Porstok toont zijn versie en waarschuwt als de lokale kopie achterloopt
- Probleem: de knop *Por alle AI's* draait op een lokale kopie van `porren.cjs` op de laptop, terwijl verbeteringen op `main` in de repo staan. Niemand ziet welke code de knop echt draait.
- Bewijs: op main `5da690e` herstartte `scripts/ploeg/porren.cjs` een AI alleen als `s.a === "exited"`; de lokale kopie deed dat al bij `CHAT_CONTROLLER_NOT_READY`. Omgekeerd mist de lokale kopie opties die main al heeft (`--zonder-ploeg`, slot). Een gemergede reparatie kan dus stil niet in de knop zitten.
- Oplossing: een korte versie (commit-sha of datum) in de kop van `scripts/ploeg/porren.cjs` en elke ronde één regel in `porren.log`: "Porstok &lt;versie&gt; — lokale kopie gelijk / loopt achter". Alleen waarschuwen, niets automatisch overschrijven.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: `porren.log` toont de versie en een test bewijst de vergelijking met een oudere versie.
- Zekerheid: zeker (verschil aangetoond), afgeleid (oplossing)

## 2. Een testdekking-check voor de workflows
- Probleem: een testbestand dat geen enkele workflow noemt, draait nooit in CI. Dat overkomt bestaande tests en elke nieuwe test die iemand toevoegt zonder de workflow aan te passen.
- Bewijs: `.github/workflows/scripts-tests.yml` regel 75 noemde op main `5da690e` geen `scripts/porren.test.mjs`, `scripts/neem-taak.test.mjs` en `scripts/kringloop.test.mjs`. PR #686 voegt ze met de hand toe; een nieuw bestand kan opnieuw vergeten worden.
- Oplossing: een klein script dat de testbestanden in `scripts/` en `apps/` vergelijkt met de commando's in de workflows en in Scripttests faalt als er een testbestand niet genoemd wordt.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: een verzonnen nieuw testbestand geeft rood, de huidige lijst is groen.
- Zekerheid: zeker

## 3. Handoff: bovenaan alleen de laatste 3 checkpoints, de rest naar een archief
- Probleem: `AGENT_HANDOFF.md` is een lange reeks "Latest continuation checkpoint" uit verschillende weken, en de kop boven het bestand is van 15-12 terwijl er nieuwere secties onder staan. Een AI moet veel lezen voor de actuele stand.
- Bewijs: `AGENT_HANDOFF.md` is 25.835 bytes op main `5da690e`; de eerste kop is "Latest handoff — continuity protocol work — 2026-12-15", gevolgd door checkpoints van 21-12, 15-12 en ouder.
- Oplossing: het gedeelde blok blijft bovenaan voor iedereen die iets toevoegt; een script verplaatst checkpoints ouder dan 7 dagen naar `docs/handoff-archief.md` en zet de datum van de nieuwste sectie in de kop.
- Nut 4 · Werk 2 · Risico 2 (iedereen schrijft dit bestand)
- Klaar als: een testsectie van 10 dagen oud verhuist en een verse sectie blijft staan.
- Zekerheid: zeker

## 4. JobHunter: "Waarom deze score" onder de kaart
- Probleem: een kaart toont een oordeel zonder de twee sterkste pluspunten en het grootste minpunt. De gebruiker kan daardoor niet zien waarom de AI dat vindt en gaat sneller twijfelen of blind goedkeuren.
- Bewijs: `apps/jobhunter/kaarten/logica.js` heeft de besliswachtrij en afwijsredenen (#591), maar de onderbouwing per vacature is geen losse, toonbare regel. Niet in deze sessie in de code nagekeken.
- Oplossing: de bestaande beoordelingslogica geeft top-2 pluspunten en 1 minpunt terug; de kaart toont die onder de score.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: een test met één voorbeeldvacature toont twee pluspunten en één minpunt.
- Zekerheid: afgeleid

## De rest, één regel per idee
- 5. [geld] Bundel de bewezen gratis AI-werkwijze (REGELS, neem-taak, denktank) als betaalbaar PDF-/Notion-sjabloon op een gratis verkoopplatform · waarom: het werk is al gedaan en de eigenaar klikt alleen op publiceren en de prijs · klikken voor de eigenaar: uploaden, prijs kiezen, publiceren · nut 3 · werk 3 · 2027-01-01
- 6. [geld] Verkoop per studiejaar een StudyBuddy-startpakket (20 voorbeeld-oefensets + exportuitleg) als download · waarom: StudyBuddy bestaat al en de inhoud is eenmalig te maken · klikken voor de eigenaar: prijs kiezen en publiceren · nut 3 · werk 3 · 2027-01-01
- 7. [apps] StudyBuddy: knop "Oefen alleen wat ik fout had" die de foute vragen van de laatste sessie opnieuw aanbiedt · waarom: herhalen van fouten leert sneller dan de hele set opnieuw · nut 4 · werk 2 · 2027-01-01
- 8. [apps] SneakPeak: bij een opname één knop "terug naar de laatste 30 seconden" en een markeerstip op het moment van een les · waarom: terugzoeken in een lange opname kost nu het meeste tijd · nut 3 · werk 2 · 2027-01-01
- 9. [ai-leven] De sitrep toont per dag drie dingen: wat klaar is, wat op de eigenaar wacht en de denktank-kritiek van de dag · waarom: dat staat nu verspreid over de sitrep, #357 en de issues · nut 3 · werk 2 · 2027-01-01
- 10. [ai-leven] Elke PR-beschrijving eindigt met dezelfde vaste regels (commando, uitkomst, wat niet getest is), zodat nakijken sneller gaat · waarom: het bewijs staat nu in wisselende vormen in de tekst · nut 3 · werk 1 · 2027-01-01

## Niet nagekeken
- De app-ideeën (4, 7, 8) heb ik niet in de appcode gecontroleerd; die staan op afgeleid.
- Wat er op de huis-pc of in de privérepo draait, heb ik niet bekeken. Geen Drive-, mail- of toesteldata gebruikt.
