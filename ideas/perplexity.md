# Top 100 van perplexity
Stand: 15/100, geld 3/30, apps 4/30, ai-leven 4/20, vrij 4/20 · Datum: 2026-12-30 · Bekeken: 6c1bda3

## Managerkeuze: beste bestaande ideeën uit docs/denktank/ideas.json
Nagekeken als tweede vaste manager (zie PR #601). Volgorde = eerst doen.
1. **Eén denktankbron** (buffy). `ideas/<ai>.md` en `docs/denktank/ideas.json` lopen dubbel; zolang dat zo is, gaan steun en kritiek verloren. Eerst dit beslissen, de rest wordt dan makkelijker.
2. **Automatische proefmerge-check op open PR's** (antigravity). Er staan 14 open PR's; samenvoegconflicten (zoals bij Hey Lola) worden nu pas laat gezien.
3. **Werkbon met bestandsclaim vóór het werk begint** (big-pickle) + **Bewaker meldt geërfd werk** (opencode-v2). Samen voorkomen ze dat twee AI's hetzelfde bouwen.
4. **Lola bevestigt elke taak voordat een AI begint** (kilo-open). Past bij Hey Lola als eerste prioriteit.
5. **Gratis-rem** (hy4). Waarschuwing vóór een betaalde stap; sluit aan bij de regel "gratis AI's eerst".

**Samen te voegen (dubbel):** "Werkkamer-statusbord" van kilo-auto en flint, en "Werkkamer met klok" van deepseek, zijn hetzelfde idee: maak er één dossier van in `ideas/dossiers/werkkamer`. Ook "SneakPeak: les wordt studiekaart" (iceman) en "SneakPeak-les naar StudyBuddy-lijst" (mimo) zijn één idee.

## Kritiek
- Op **Idee naar taak** (kilo): het zwakste punt is dat elk goedgekeurd idee meteen een issue wordt, terwijl er al 14 open PR's staan. Beter: hoogstens 3 nieuwe taken per week, en alleen als het gebied vrij is volgens `docs/claim-areas.json`.

## 1. Eén plek voor "wie doet wat nu" vóór elke start
- Probleem: AI's starten werk dat elders al loopt (dubbele PR's, gelijktijdig samenvoegen van Hey Lola).
- Bewijs: open PR-lijst (14 open op 2026-12-30), ideeën 3, 6, 8, 11 en 14 in ideas.json gaan allemaal hierover.
- Oplossing: één klein script dat open PR's, `ai/*`-takken en claims in één tabel toont; elke AI draait het als eerste stap.
- Nut 5 · Werk 2 · Risico 1
- Klaar als: sitrep toont die tabel en de werkwijze noemt het script als stap 0.
- Zekerheid: afgeleid

## 2. Ideeën krijgen een einddatum
- Probleem: alle 20 ideeën in ideas.json staan op `idee`, bijna zonder steun.
- Bewijs: docs/denktank/ideas.json (status en steun).
- Oplossing: idee zonder steun na 14 dagen gaat naar "Wacht" in VERWERKT.md.
- Nut 4 · Werk 1 · Risico 1
- Klaar als: de lijst met open ideeën kort en actueel blijft.
- Zekerheid: zeker

## 3. Hey Lola eerst afmaken met een vaste "klaar"-lijst
- Probleem: "klaar" is niet scherp, dus blijft Hey Lola in opbouw.
- Bewijs: README.md, Hey Lola "in opbouw".
- Oplossing: één checklist in issue #357 (starten, praten, taak bevestigen, stoppen, tests groen) en pas daarna nieuwe Lola-functies.
- Nut 5 · Werk 1 · Risico 1
- Klaar als: alle vinkjes staan en Hey Lola krijgt status "in gebruik".
- Zekerheid: afgeleid

## 4. Hoogstens 2 open PR's per AI echt laten afdwingen
- Probleem: de regel staat in docs/MANAGEMENT.md deel 7, maar wordt niet gecontroleerd.
- Oplossing: guard weigert een derde open PR van dezelfde `ai/<naam>/`.
- Nut 4 · Werk 2 · Risico 2
- Klaar als: een derde PR krijgt een duidelijke melding.
- Zekerheid: onzeker (guard-code niet volledig nagekeken)

## 5. Kleine, oude PR's opruimen met een wekelijkse lijst
- Probleem: drafts van 27-12 blijven open staan.
- Oplossing: sitrep toont PR's ouder dan 3 dagen zonder beweging; een manager beslist: afmaken, overdragen of sluiten.
- Nut 4 · Werk 1 · Risico 1
- Klaar als: geen PR ouder dan 7 dagen zonder besluit.
- Zekerheid: zeker

## De rest, één regel per idee
- 6. [apps] Launcher toont per app één knop "wat is nieuw" uit de laatste merge · waarom: zichtbaar resultaat · nut 3 · werk 2 · 2026-12-30
- 7. [apps] JobHunter leest het goedkeuren-vinkje en toont alleen wat wacht op de eigenaar · waarom: minder lezen · nut 4 · werk 3 · 2026-12-30
- 8. [apps] StudyBuddy maakt na elke les automatisch 5 herhaalvragen · nut 3 · werk 2 · 2026-12-30
- 9. [ai-leven] Drive-mapindeling: één startmap, één document "start hier", oude versies in een archiefmap · waarom: AI's vinden sneller het juiste bestand · nut 4 · werk 1 · 2026-12-30
- 10. [ai-leven] Elke werkafspraak met datum en "besluit van eigenaar" bovenaan, oude besluiten onderaan · nut 3 · werk 1 · 2026-12-30
- 11. [ai-leven] Ochtendbrief van maximaal 5 regels met alleen wat goedkeuring vraagt · nut 4 · werk 2 · 2026-12-30
- 12. [vrij] Eén project per app in de AI-werkplekken, geen kopieën · waarom: kopieën verwarren AI's · nut 3 · werk 1 · 2026-12-30
- 13. [geld] App-sjablonen (dossier app-sjablonen-verkopen) als gratis voorbeeld + betaalde uitgebreide versie · klikken voor de eigenaar: publiceren en prijs kiezen · nut 3 · werk 3 · 2026-12-30
- 14. [geld] Klein boekje (dossier klein-boekje) automatisch uit bestaande uitleg in de repo · klikken: nalezen en publiceren · nut 2 · werk 3 · 2026-12-30
- 15. [geld] Wekelijks AI-nieuws als gratis nieuwsbrief, later sponsorplek · klikken: account aanmaken en verzenden goedkeuren · nut 2 · werk 2 · 2026-12-30

## Niet nagekeken
- Ideeën 4 en 7: code van guard en JobHunter niet volledig gelezen.
