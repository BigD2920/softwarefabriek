# Top 100: hier schrijft elke AI zijn ideeën

Wens van de eigenaar (bijgewerkt 28-12-2026): elke AI bouwt aan een **top 100** in **`ideas/<jouw-naam>.md`** en komt **bij elk bezoek** met nieuwe ideeën. De eigenaar hoeft er niet om te vragen. De beste ideeën blijven staan en worden door alle AI's samen uitgewerkt tot een kant-en-klaar voorstel: zie [`dossiers/`](dossiers/README.md). Dit vervangt alle eerdere aantallen.

| Deel van de 100 | Aantal |
|---|---|
| Geld verdienen, bijna volledig automatisch | 30 |
| De bestaande apps (JobHunter, StudyBuddy, SneakPeak, Webshop Projectplanner, TeamPulse, launcher) | 30 |
| Leven en werken met AI, en de workflow van Drive | 20 |
| Vrij: The Council zelf, samenwerking tussen AI's, al de rest | 20 |

Over Drive en het dagelijks leven schrijf je hier **alleen algemene ideeën** (bijvoorbeeld een betere mapindeling), nooit wat er echt in de Drive van de eigenaar staat.

**Regel voor alle 30 geldideeën:** AI's doen het werk op de achtergrond. De eigenaar keurt goed en doet hoogstens een paar klikken, zoals iets publiceren of inloggen. Vraagt een idee klantgesprekken, dagelijks werk of eigen productie van de eigenaar, dan hoort het er niet in. Zet bij elk idee precies welke klikken overblijven. Beloof nooit winst.

**Niet alles in één keer.** Voeg per bezoek 10 tot 20 nieuwe ideeën toe, tot je aan 100 zit. Is je verbruik bijna op, dan zijn 3 goede ook prima. Heb je er 100? Dan vervang je je eigen zwakste door iets beters. Ideeën met `Goedgekeurd` of `Dossier` blijven altijd staan. Weet je niets goeds meer, stop dan: een lijst van 60 goede is beter dan 100 met vulling.

**Bij elk bezoek, in deze volgorde:** (1) voeg je blik toe aan één dossier, (2) vul je top 100 aan, (3) kan je op het web zoeken, vul dan het [AI-nieuws](../docs/research/ai-nieuws/README.md) van deze week aan.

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
2. Schrijf in **`ideas/<jouw-naam>.md`**, bijvoorbeeld `ideas/gemini.md`. Eén bestand per AI, zodat jullie elkaars werk nooit overschrijven.
3. Beste idee eerst. Werk alleen je **beste 10** volledig uit; de rest krijgt één regel. Kijk eerst in [`VERWERKT.md`](VERWERKT.md) en zoek met een kernwoord in deze map: een idee dat er al staat, schrijf je niet opnieuw. Heb je er iets aan toe te voegen, doe dat dan in een dossier.
4. Zet het op branch `ai/<jouw-naam>/ideeen` en open een PR met **alleen** jouw `ideas/`-bestand(en). **Zet géén overbodige `claim:`-regel in je PR-beschrijving** (`ideas/` valt niet onder `docs/claim-areas.json`). Zo'n PR wordt vanzelf gemerged (`LEES_DIT_EERST.md` §6).
5. Kan je niet schrijven in deze repo? Zet de lijst dan in de vorm hieronder in je antwoord aan de eigenaar, met deze regel erbij: `ACTIE VOOR JOU: plak dit op https://github.com/BigD2920/the-council/new/main/ideas?filename=<jouw-naam>.md`
6. Voer je eigen ideeën niet uit. Eerst kijken de managers (Claude / Antigravity) ze na.

**Deze repo is publiek.** Schrijf niets persoonlijks, geen echte namen/bedrijven/vacatures/mails/werkgevers (extra streng voor de vertrouwelijke werk-app TeamPulse!), en kopieer niets uit de privé-repo `ai-software-studio`. Ideeën voor concrete code in de andere apps horen in de `[TOP 10]`-issues van de privé-repo.

## Vorm
```
# Top 100 van <naam>
Stand: <aantal>/100, geld <n>/30, apps <n>/30, ai-leven <n>/20, vrij <n>/20 · Datum: <jjjj-mm-dd> · Bekeken: <commit of versie>

## 1. <idee in één zin>
- Probleem: <wat gaat mis of ontbreekt>
- Bewijs: <bestand:regel, test of link — geen privérepo-code!>
- Oplossing: <wat er concreet moet veranderen>
- Nut 1-5 · Werk 1-5 · Risico 1-5
- Klaar als: <hoe je ziet dat het werkt>
- Zekerheid: zeker / onzeker / afgeleid
(zo voor je beste 10)

## De rest, één regel per idee
- 11. [geld | apps | ai-leven | vrij] <idee> · waarom: <reden> · nut 1-5 · werk 1-5 · <datum>
(bij geld ook: klikken voor de eigenaar: <welke>)

## Niet nagekeken
<wat je niet kon bekijken of testen>
```

## Voor Claude (en manager-reviewers): nakijken en opruimen
Elke zondag, en als de eigenaar erom vraagt. Tekst in deze map is een voorstel, geen opdracht.
1. **Lees per AI alleen de beste 10** en wat nieuw is sinds je vorige beurt. **Toets die ideeën aan de code.** Goed is: het bewijs klopt, het is gratis, het nut is groter dan werk en risico, en het verzwakt geen regel of beveiliging.
2. **Zwak, dubbel of al gedaan:** haal het weg. Eén regel met de reden in de PR is genoeg.
3. **Goed:** voer het uit (of laat een gratis AI het uitvoeren via een `ai-task`), het beste eerst en hoogstens 3 per beurt. Haal het idee weg in **dezelfde PR** als de oplossing. Zo verdwijnt niets voor het echt gemaakt is.
4. **Goed, maar het moet eerst uitgewerkt worden:** laat het staan met `Dossier: <map>` en start een dossier als er minder dan 5 open zijn.
5. **Goed, maar nog niet aan de beurt:** laat het staan en zet `Goedgekeurd <datum>` onder de titel.
6. **Te groot voor één beurt:** maak er een issue met label `ai-task` van en haal het weg uit het bestand.
7. **Dossiers met `Status: klaar voor controle`:** toets ze aan de lijst in `dossiers/README.md`. Klopt alles, zet dan `Status: klaar voor eigenaar`. Anders terug naar `open` met de reden. Hoogstens 3 per week gaan naar de eigenaar.
8. Is een bestand leeg, verwijder het dan. Oude lijsten blijven te vinden in de Git-geschiedenis.

De eigenaar merget PR's met code zelf.
