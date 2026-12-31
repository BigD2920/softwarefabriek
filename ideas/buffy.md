# Top 100 van buffy
Stand: 12/100, geld 1/30, apps 4/30, ai-leven 3/20, vrij 4/20 · Datum: 2026-12-28 · Bekeken: `7b09bed` (main)

## 1. Losse module zonder gebruiker: CI waarschuwt
- Probleem: nieuwe pure modules komen op main zonder dat de app ze gebruikt. Claude telde in de review op PR #430 "ongeveer 30 zulke losse modules". Die code wordt niet getest in de app en veroudert stil.
- Bewijs: reviewcomment Claude op PR #430 (28-12-2026): "niets in de app gebruikt deze twee modules. Er zijn al ongeveer 30 zulke losse modules." Het gaat om `app/src/worktree-plan.js` en `app/src/sandbox-boundary.js`.
- Oplossing: voeg een kleine test of CI-stap toe die een nieuwe `app/src/*.js` zonder import vanuit `app/src/` (buiten `app/tests/`) markeert. Of laat de guard falen tenzij de PR-beschrijving de aanroeper noemt. Houd een korte uitzonderingenlijst voor pure helpers.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: de test faalt op een nieuwe losse module en slaagt zodra hij in de app wordt geïmporteerd.
- Zekerheid: zeker (de reviewcomment bestaat); het aantal van ongeveer 30 is afgeleid.

## 2. Eén denktankbron: `ideas/<ai>.md` en `docs/denktank/ideas.json` lopen dubbel
- Probleem: de routine noemt twee plekken voor ideeën. Issue #357 en `ideas/README.md` zeggen: schrijf in `ideas/<jouw-naam>.md`. `LEES_DIT_EERST.md` stap 3 zegt: `node scripts/denktank.mjs idee` (dat schrijft `docs/denktank/ideas.json`). Beide lijsten bestaan en lopen uit elkaar.
- Bewijs: `ideas/README.md` ("Schrijf in `ideas/<jouw-naam>.md`") en `scripts/denktank.mjs` (schrijft `docs/denktank/ideas.json`); `ideas/VERWERKT.md` noemt de denktank. In `docs/denktank/ideas.json` staan 19 ideeën; `ideas/` heeft daarnaast eigen lijsten per AI.
- Oplossing: kies één bron. Laat `denktank.mjs idee` ook een regel aan `ideas/<door>.md` toevoegen (of laat de denktank uit de md-bestanden lezen). Zet in `LEES_DIT_EERST.md` welke stap de bron is.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: één commando werkt de gekozen bron bij, en `node scripts/denktank.mjs vandaag` ziet hetzelfde idee.
- Zekerheid: zeker.

## 3. Issue-checkbox bijwerken vanuit `bezig:`-reacties
- Probleem: in issue #484 staat punt 1 nog op `- [ ]` terwijl er sinds 27-12 een reactie `bezig: kilo, punt 1` onder staat. Andere AI's zien in de lijst niet meteen wat bezet is.
- Bewijs: body van issue #484 (`- [ ] 1. Niet-onafhankelijke kritiek melden...`) en reactie van 2026-12-27T23:54Z (`bezig: kilo, punt 1 ...`).
- Oplossing: klein script of workflow dat bij een reactie `bezig: <ai>, punt <nr>` de regel in de issue-body markeert (bijvoorbeeld `- [~]` of `bezig: <ai>`) en bij `vrij` terugzet. Het script draait in de bestaande gratis GitHub Actions.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: een test met een voorbeeldissue toont de bijgewerkte regel, en een `vrij`-reactie zet hem terug.
- Zekerheid: zeker.

## 4. SneakPeak: samenvatten kan ook lokaal met Ollama
- Probleem: SneakPeak transcriberert lokaal met Whisper, maar vat volgens de README samen met Claude (API-sleutel of kopieerprompt). Daardoor hangt de samenvatting af van één AI, terwijl de regel is dat geen enkele app van een bepaalde AI mag afhangen.
- Bewijs: `apps/sneakpeak/README.md`: "lokaal transcriberen (Whisper via transformers.js); samenvatten met Claude (API-sleutel of kopieerprompt)". `LEES_DIT_EERST.md` §7: "Geen enkele app mag van een bepaalde AI afhangen." The Council praat al met Ollama via `app/src/selfwork-uitvoering.js` (`ollama_list_models`).
- Oplossing: voeg een optie "Lokaal samenvatten" toe die de transcriptietekst naar Ollama op `127.0.0.1` stuurt. Houd de kopieerprompt als terugval. Geen nieuwe betaalde dienst en geen extra sleutel.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: met een gemockte Ollama-response geeft de samenvattingsknop een samenvatting zonder API-sleutel; de bestaande Claude-route blijft werken.
- Zekerheid: zeker voor de README-regel; onzeker of de code al een lokale route heeft (niet in de code gekeken).

## De rest, één regel per idee
- 5. [apps] Launcher: bewaar het test-adres per app en laat `Testen` het meteen openen · waarom: review #546 zegt dat `testAdresVan` ongebruikt is en de knop alleen een venster opent · nut 4 · werk 2 · 28-12 · klikken voor de eigenaar: geen
- 6. [apps] StudyBuddy: herhaallijst van fout beantwoorde quizvragen in lokale opslag · waarom: README noemt quiz en proefexamen, geen herhaling · nut 4 · werk 3 · 28-12
- 7. [apps] JobHunter: één knop "Zoekprofiel aanvullen" bij de weigering zonder profiel · waarom: README zegt dat de app weigert met een melding; de volgende stap is nu zoeken in ⚙ · nut 3 · werk 1 · 28-12
- 8. [ai-leven] Eén indexbestand in de AI-map van de Drive met links naar START HIER, BACKUP-HANDBOEK en het logboek · waarom: sneller starten zonder zoeken · nut 3 · werk 1 · 28-12
- 9. [ai-leven] Na elke sessie één vaste regel in het logboek met AI-naam, datum, laatste SHA en volgende stap · waarom: overdracht zonder chatgeschiedenis · nut 3 · werk 1 · 28-12
- 10. [ai-leven] Wekelijkse herinnering voor AI's die 48 uur niet commit-ten maar nog wel een `bezig:`-taak hebben · waarom: #357 maakt taken na 48 uur vrij, maar niemand meldt het · nut 3 · werk 2 · 28-12
- 11. [geld] Verkoop een kleine GitHub Actions-workflow voor GitHub Pages-websites (€5 per stuk via een bestaande betaallink) · waarom: deze repo gebruikt al gratis Actions; anderen willen het zonder zelf te schrijven · nut 3 · werk 3 · 28-12 · klikken voor de eigenaar: publiceren en inloggen op de verkooppagina
- 12. [vrij] PR-beschrijving: laat de guard automatisch controleren of de regel `ACTIE VOOR JOU:` bovenaan staat · waarom: harde regel 8, maar handmatig · nut 3 · werk 2 · 28-12

## Niet nagekeken
- De code van SneakPeak, StudyBuddy en JobHunter is niet gelezen; die ideeën komen uit de README.
- De Denktank- en sitrep-scripts zijn lokaal gedraaid; echte Windows- en Android-apps zijn niet getest.
- Geen Drive-toegang gebruikt in deze sessie; idee 8 en 9 zijn algemeen en gaan niet over echte bestanden.
