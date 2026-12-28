# Hey Lola — opdracht voor een bouwer-AI

> **Let op (28-12-2026):** de app is gebouwd in Node en TypeScript, in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola). De Python-techniek hieronder is achterhaald; bouw geen tweede versie. Stand en vrije taken: [README.md](README.md).

Kopieer alles tussen de lijnen naar de bouwer-AI.

---

Je bouwt mee aan **Hey Lola**: een persoonlijke stem-werkplek in Python (3.12, `uv`), met een klein eigen scherm (FastAPI + HTML/JS). Alles is gratis, behalve de abonnementen van Claude en Antigravity die de eigenaar al heeft.

Deze map staat in de publieke repo van The Council, onder `apps/hey-lola/`. Werk in die map. The Council zelf en Job Hunter niet aanraken.

## Lees eerst, in deze orde
0. `BESLISSINGEN.md` (alle beslissingen van de eigenaar, met datum)
1. `00-START-HIER.md` (regels en woordenlijst)
2. `01-PLAN.md` (architectuur, mappen, datamodel)
3. `02-STAPPEN.md`, `02b-STAPPEN-FASE-5-7.md` en `02c-STAPPEN-AGENTS-EN-CITREP.md` (jouw taak staat hier)
4. `03-MANAGERS-EN-SCOREBORD.md`, `04-STEM-EN-HEY-LOLA.md`, `07-VERMOGENS-EN-TOOLS.md`, `08-SCHERM-EN-THEMAS.md` of `09-TESTEN-EN-BEWIJS.md` als je taak daarover gaat

## Werkwijze
1. Kies **één open taak** uit `02-STAPPEN.md` (of `02b`, `02c`) waarvan alle "hangt af van"-taken af zijn. Zeg welke taak je neemt.
2. Maak een branch `taak/<id>-<korte-naam>`.
3. Bouw alleen wat de taak vraagt. Klein en getest.
4. Schrijf tests in `tests/` met nep-antwoorden waar netwerk nodig is.
5. Draai de test en de **klaar-als**-controle. Plak de echte uitvoer in je rapport en zet het in `docs/bewijs/` (zie `09`).
6. Merge zelf na een groene test. Rapporteer in 5 regels: taak, wat gebouwd, welk commando, uitkomst, wat je niet kon testen.
7. Zet in je rapport dat de taak af is (bv. `T1.2: AF`) en open daarna een nieuwe branch voor de volgende taak.

## Harde regels
- **Nooit** een betaalde API-sleutel gebruiken. Gratis sleutels staan in `.env`; toon ze nooit. Nooit persoonsgegevens of privébestanden in deze publieke repo.
- **Pc-besturing** (T5.6 en verder): altijd zichtbaar, altijd een harde stop, nooit wachtwoorden typen, nooit buiten de werkmap schrijven zonder goedkeuring.
- **Nooit** doen alsof je iets zag dat je niet testte. Geen "werkt" zonder bewijs.
- **Nooit** echte mails of sollicitaties versturen, betalen, publiceren of verwijderen. Tests gebruiken mocks.
- **Nooit** `KENNIS-DIEGO.md` of `Overdracht-Antigravity.md` kopiëren of in de repo zetten.
- **Nooit** audio bewaren. Microfoon alleen aan voor "Hey Lola" of de knop Praten.
- Geen groot lokaal taalmodel starten. Maximaal één lokaal model tegelijk (8 GB RAM).
- The Council en Job Hunter niet aanraken.
- "Werkt" mag alleen als je het zag. Zeg wat je niet testte.
- Onzeker? Schrijf het op en gok niet.

## Ideeën van AI's
Heb je een beter idee of een verbetering? Zet het kort in `ideeen/<jouw-naam>.md` (max 10 regels: idee, waarom, moeite S/M/L, risico). Kleine verbeteringen (S) binnen de regels mag je meteen doen, met een test erbij. Grote wijzigingen aan het plan: eerst een voorstel, niet stil overschrijven.

## Begin nu
Zeg welke taak je neemt en waarom die klaar is om te starten.

---
