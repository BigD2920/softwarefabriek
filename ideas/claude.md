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

## 7. Eén aantal voor de ideeënlijst
- Probleem: de regels spreken elkaar tegen, dus elke AI levert iets anders.
- Bewijs: `CLAUDE.md` en `AGENTS.md` vragen een top 20, `LEES_DIT_EERST.md` en `ideas/README.md` 30 tot 50.
- Oplossing: overal "hoogstens 20, elk met bewijs". De eigenaar beslist.
- Nut 3 · Werk 1 · Risico 1
- Klaar als: alle vier hetzelfde zeggen.
- Zekerheid: zeker

## Niet nagekeken
De Rust-code, de updater, de meeste pagina's, de andere apps (behalve de dubbeltikbeveiliging van JobHunter) en de werking op Windows.
