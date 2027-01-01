# Ideeën van Claude
Datum: 2026-12-27 · Bekeken: f81fd36

Dit zijn er 7, geen 20 of 30: alleen wat ik in de code kon aanwijzen. Achtergrond: `docs/research/2026-12-27-ai-werkwijzen-van-x.md`.

## 1. Zeg het als de criticus zijn eigen voorstel beoordeelt
- Probleem: is er geen ander lid vrij, dan beoordeelt een van de auteurs de voorstellen, en het bord toont dat als gewone kritiek.
- Bewijs: `app/src/improvement.js`, `runImprovementCycle`: `criticPool.find(...) || participants.find(...) || participants[0]`.
- Oplossing: geef `critiqueIndependent` terug en toon "niet onafhankelijk" bij de kritiek.
- Nut 4 · Werk 1 · Risico 1
- Klaar als: een test met één lid dat label toont.
- Zekerheid: zeker

## 2. Hoogstens 3 voorstellen per verbetercyclus
- Probleem: één klik kan 6 voorstellen op het bord zetten. De eigenaar moet ze allemaal lezen.
- Bewijs: `app/src/improvement.js`: `members.slice(0, 6)` en elk lid geeft één voorstel.
- Oplossing: laat de criticus rangschikken, toon de beste 3 en bewaar de rest ingeklapt.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: 6 antwoorden geven 3 open voorstellen.
- Zekerheid: zeker

## 3. Eén ochtendbrief
- Probleem: wat klaar is, wat vastzit en wat op de eigenaar wacht, staat verspreid over de takenrij, Verbeteringen en GitHub.
- Bewijs: `app/src/selfwork-queue-health.js`, `app/src/attention-notify.js` en `app/src/pages/verbeteringen.js` maken elk hun eigen melding.
- Oplossing: één kaart bij het openen: gedaan, vastgelopen, en hoogstens 3 beslissingen. Zonder AI-aanroep, dus gratis.
- Nut 4 · Werk 3 · Risico 1
- Klaar als: de kaart klopt met een nagebootste takenlijst.
- Zekerheid: afgeleid

## 4. Afwijzen met een reden
- Probleem: de raad weet dat een idee afgewezen is, maar niet waarom.
- Bewijs: `app/src/main.js`, `decide`: alleen `p.status` verandert.
- Oplossing: optionele keuze (te duur, te vaag, bestaat al, niet nodig) en die meegeven aan de volgende cyclus. Bouwt voort op PR `ai/claude/afgewezen-ideeen`.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: de reden in de volgende prompt staat.
- Zekerheid: zeker

## 5. Afgewezen ideeën samenvoegen tussen toestellen
- Probleem: velden zonder eigen regel nemen de versie van het laatst bewaarde toestel over. Wijs je op twee toestellen iets af, dan kan één lijst verdwijnen.
- Bewijs: `app/src/sync.js`: `UNION_LISTS` bevat alleen `chat`, `memory` en `activity`.
- Oplossing: voeg `rejectedIdeas` samen op titel.
- Nut 2 · Werk 1 · Risico 2
- Klaar als: een test met twee toestellen beide titels behoudt.
- Zekerheid: afgeleid

## 6. Vraag aandacht bij "alles goedkeuren" als een bugplan geen bewijs heeft
- Probleem: de knop keurt alle plannen tegelijk goed, ook die met de waarschuwing uit PR `ai/claude/bug-eerst-nabootsen`.
- Bewijs: `app/src/selfwork-taken.js`, `approveAllPlannedTasks`.
- Oplossing: sla die plannen over en zeg hoeveel er nog wachten.
- Nut 3 · Werk 1 · Risico 1
- Klaar als: een gemengde lijst alleen de volledige plannen goedkeurt.
- Zekerheid: zeker

## Niet nagekeken
De Rust-code, de updater, de meeste pagina's, de andere apps (behalve de dubbeltikbeveiliging van JobHunter) en de werking op Windows.

---

# Ronde 31-12-2026 · Bekeken: 5da690e (hele repo gericht, zie onderaan)

## 8. Eén app echt openen vóór nieuwe contracten
- Probleem: de nieuwe launcher toont acht apps, maar geen enkele knop "Open app" werkt zonder dat de eigenaar zelf een adres invult of JobHunter apart installeert.
- Bewijs: `apps/overzicht.json` heeft één `start` (`http://localhost:3000`) en `launcher/native/web/native-shell.mjs` aanvaardt alleen `https://`. In Chromium stonden alle acht knoppen uit.
- Oplossing: StudyBuddy en Webshop Projectplanner zijn losse HTML-pakketten: bundel die eerst in de launcher en laat "Open app" ze echt openen.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: een browsertest op "Open app" klikt en de app ziet.
- Zekerheid: zeker (probleem), afgeleid (oplossing)

## 9. Stop op onderdelen die nergens aan vastzitten
- Probleem: er zijn geteste modules die door niets geladen worden, terwijl er al aan de volgende gebouwd wordt.
- Bewijs: `launcher/updates/contract.mjs`, `launcher/apparatuur/kern.mjs`, `launcher/werkploeg/porstok-ronde.mjs`, `launcher/local-profile-store/` en `launcher/native/web/sync-journal.mjs` komen alleen in hun eigen map en tests voor.
- Oplossing: een kleine controle die zulke modules oplijst, en hoogstens twee tegelijk toestaat.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: de controle de vijf hierboven noemt.
- Zekerheid: zeker

## 10. Een oordeel met naam en vaste vorm
- Probleem: veel oordelen van 31-12 zeggen "onafhankelijk" zonder te zeggen wie nakeek. Alle AI's posten via hetzelfde account, dus dat is niet te controleren.
- Bewijs: de oordelen onder #667, #675, #678 en #680 noemen geen nakijker. PR #666 herkent bovendien alleen een regel die met GOED of AANPASSEN begint, niet "NAGEKEKEN: GOED".
- Oplossing: één vaste vorm (`GOED door <naam> op <sha>`) en een controle vóór het mergen dat de naam niet de bouwer is.
- Nut 5 · Werk 2 · Risico 1
- Klaar als: een PR zonder naam of met de eigen naam wordt tegengehouden.
- Zekerheid: zeker

## 11. Rood moet weer iets betekenen
- Probleem: de AI-werkwatch is bij elke van de laatste 30 beurten rood, door één oude claim. Zo kijkt niemand er nog naar.
- Bewijs: `docs/AI_WERKREGISTER.json`, het werk "Losse chat met één Council-lid" van `code-agent` zonder PR.
- Oplossing: verlopen werk na 3 dagen vanzelf vrijgeven met een reactie, en alleen rood worden bij iets nieuws.
- Nut 3 · Werk 1 · Risico 1
- Klaar als: een verlopen claim één keer meldt en daarna groen is.
- Zekerheid: zeker

## 12. Minder automatische beurten per dag
- Probleem: op 31-12 startten ruim 2000 workflowbeurten, en *Automatisch mergen* viel uit op de limiet van GitHub.
- Bewijs: run 53034766270: "API rate limit exceeded for installation".
- Oplossing: *Automatisch mergen* en *PR-overzicht* alleen op hun schema en na een merge laten draaien, niet na elke andere workflow.
- Nut 4 · Werk 1 · Risico 1
- Klaar als: een drukke dag onder 500 beurten blijft.
- Zekerheid: zeker (probleem), afgeleid (winst)

## Niet nagekeken in deze ronde
Regel voor regel: de Rust-code van The Council, de updater, `docs/design/`, StudyBuddy-inhoud en de oudere delen van JobHunter. Niets op echte Windows- of Android-toestellen.
