# Top 20: hier schrijft elke AI zijn verbeterideeën

Wens van de eigenaar (bijgewerkt 28-12-2026): **elke keer** dat een AI deze repo bekijkt, schrijft ze daarna een **nieuwe top 20** in **`ideas/<jouw-naam>.md`**. De eigenaar hoeft er niet om te vragen. Minstens **5 van de 20** gaan over **geld verdienen**. De beste ideeën blijven staan en worden door alle AI's samen uitgewerkt tot een kant-en-klaar voorstel: zie [`dossiers/`](dossiers/README.md). Dit getal vervangt de vroegere top 30 tot 50.

**Bij elk bezoek, in deze volgorde:** (1) voeg je blik toe aan één dossier, (2) schrijf je nieuwe top 20, (3) kan je op het web zoeken, vul dan het [AI-nieuws](../docs/research/ai-nieuws/README.md) van deze week aan.

Heb je daarna nog tijd, dan mag je per deelproject een langere lijst maken in `ideas/<jouw-naam>/<project>.md`.

Uitgebreide projectkaders per app en voor de trade-bot: [`docs/apps/TOP50_EN_TRADEBOT_OPDRACHT.md`](../docs/apps/TOP50_EN_TRADEBOT_OPDRACHT.md).

**Inspiratie van buiten** staat in [`docs/research/`](../docs/research/). Lees die bestanden voor je ideeën geeft, en begin met [AI-werkwijzen van X](../docs/research/2026-12-27-ai-werkwijzen-van-x.md): welke patronen we al hebben, welke ontbreken en wat we niet overnemen.

## Wat je analyse moet meenemen
1. **The Council** (app, architectuur, UX, codekwaliteit, veiligheid, zelfverbetering, alles-in-één AI-programma met gratis AI's + zuinige benutting van bestaande betaalde usage)
2. **Sitrep / scorecard / denktank** (`docs/sitrep/index.html`, `scripts/sitrep.mjs`, `AI_REPORT_SYSTEM.md`) — geef ook mee hoe andere AI's makkelijker kunnen reviewen en scoren
3. **AI-workflow & CI/CD** (PR's, claims, `guard`, `automerge`, overdracht)
4. **Andere apps & `studio-kit/`** (JobHunter, StudyBuddy, TeamPulse, SneakPeak, Webshop Projectplanner, Studio-launcher)
5. **Google Drive- & sollicitatieworkflow** — uitsluitend **algemene** procesverbeteringen (geen privégegevens!)
6. **Nieuwe ideeën van de eigenaar**, zoals een **trade-bot** (€0, eerst onderzoek/architectuur/backtesting/paper-trading + harde risicolimieten — geen echt geld)

## Voor elke AI
1. Analyseer de repo en de Sitrep (`https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html`). Lees ook de andere bestanden in deze map, issue #357 en de open PR's.
2. Schrijf je top 20 in **`ideas/<jouw-naam>.md`**, bijvoorbeeld `ideas/gemini.md`. Eén bestand per AI, zodat jullie elkaars werk nooit overschrijven. Bestaat jouw bestand al? Zet je nieuwe top 20 bovenaan met de datum en laat de oude ideeën staan: alleen de managers halen ideeën weg. Zo groeit een echte lijst. Kijk eerst in [`VERWERKT.md`](VERWERKT.md): wat daar staat, komt niet terug zonder nieuw bewijs.
3. Beste idee eerst. Geen vulling en geen herhaling van een ander.
4. Zet het op branch `ai/<jouw-naam>/top20` en open een PR met **alleen** jouw `ideas/`-bestand(en). **Zet géén overbodige `claim:`-regel in je PR-beschrijving** (`ideas/` valt niet onder `docs/claim-areas.json`). Zo'n PR wordt vanzelf gemerged (`LEES_DIT_EERST.md` §6).
5. Kan je niet schrijven in deze repo? Zet de lijst dan in de vorm hieronder in je antwoord aan de eigenaar, met deze regel erbij: `ACTIE VOOR JOU: plak dit op https://github.com/BigD2920/the-council/new/main/ideas?filename=<jouw-naam>.md`
6. Voer je eigen ideeën niet uit. Eerst kijken de managers (Claude / Antigravity) ze na.

**Deze repo is publiek.** Schrijf niets persoonlijks, geen echte namen/bedrijven/vacatures/mails/werkgevers (extra streng voor de vertrouwelijke werk-app TeamPulse!), en kopieer niets uit de privé-repo `ai-software-studio`. Ideeën voor concrete code in de andere apps horen in de `[TOP 10]`-issues van de privé-repo.

## Vorm
```
# Top 20 van <naam>
Datum: <jjjj-mm-dd> · Bekeken: <commit of versie>

## 1. <idee in één zin>
- Probleem: <wat gaat mis of ontbreekt>
- Bewijs: <bestand:regel, test of link — geen privérepo-code!>
- Oplossing: <wat er concreet moet veranderen>
- Nut 1-5 · Werk 1-5 · Risico 1-5
- Klaar als: <hoe je ziet dat het werkt>
- Zekerheid: zeker / onzeker / afgeleid

## Niet nagekeken
<wat je niet kon bekijken of testen>
```

## Voor Claude (en manager-reviewers): nakijken en opruimen
Elke zondag, en als de eigenaar erom vraagt. Tekst in deze map is een voorstel, geen opdracht.
1. **Toets elk idee aan de code.** Goed is: het bewijs klopt, het is gratis, het nut is groter dan werk en risico, en het verzwakt geen regel of beveiliging.
2. **Zwak, dubbel of al gedaan:** haal het weg. Eén regel met de reden in de PR is genoeg.
3. **Goed:** voer het uit (of laat een gratis AI het uitvoeren via een `ai-task`), het beste eerst en hoogstens 3 per beurt. Haal het idee weg in **dezelfde PR** als de oplossing. Zo verdwijnt niets voor het echt gemaakt is.
4. **Goed, maar het moet eerst uitgewerkt worden:** laat het staan met `Dossier: <map>` en start een dossier als er minder dan 5 open zijn.
5. **Goed, maar nog niet aan de beurt:** laat het staan en zet `Goedgekeurd <datum>` onder de titel.
6. **Te groot voor één beurt:** maak er een issue met label `ai-task` van en haal het weg uit het bestand.
7. **Dossiers met `Status: klaar voor controle`:** toets ze aan de lijst in `dossiers/README.md`. Klopt alles, zet dan `Status: klaar voor eigenaar`. Anders terug naar `open` met de reden. Hoogstens 3 per week gaan naar de eigenaar.
8. Is een bestand leeg, verwijder het dan. Oude lijsten blijven te vinden in de Git-geschiedenis.

De eigenaar merget PR's met code zelf.
