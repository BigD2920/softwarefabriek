# Huis-pc: schermpje, lokale AI en rustmodus

Voor elke AI (of mens) die dit moet herstellen of aanpassen. Draait zonder Claude en Antigravity. Hoort bij #585.
Gemaakt voor een Windows-pc met 8 GB geheugen en een AMD Radeon RX 6700 XT (12 GB). Doelmap: `<thuis>\ao\huis`.

| Bestand | Taak |
|---|---|
| `zet-op.mjs` | Neemt het schermpje, `lokaal.mjs` en `por-nu.mjs` van de laptop (HeyLola, tak `ploeg/samen`, `.ploeg/baas/`) en past ze aan. Klopt een vervanging niet meer, dan stopt het zonder iets te schrijven: pas dan de lijst in dat bestand aan. |
| `aanzetten.mjs` | Zet aan wat uit staat of vastzit. Windows-taak "Huis bewaker" doet dit elke 5 minuten en bij het aanmelden, en start de porstok als het tijd is. |
| `huis.mjs` | Schrijft `status.json` voor het schermpje. Laat stilstaande en vastgelopen AI's in Orchestrator slapen; gesprek en werkmap blijven. |
| `warmte.ps1` | Leest warmte van de kaart (driver van AMD) en vrij geheugen, naar `warmte.json`. |
| `koeling.mjs` | De hitterem. Leest `warmte.json`. |
| `wakker.ps1` | Houdt de pc wakker zolang Por of Lokaal aan staat. |
| `rust.ps1` | Toont welke programma's dicht zouden gaan, sluit ze netjes na bevestiging, en opent ze weer met `-Heropen`. Forceert nooit. |
| `bijwerken.cmd [tak]` | Haalt de laatste scripts op (standaard `main`). Daarna `herstart.ps1`. |
| `herstart.ps1` | Stopt alleen de eigen onderdelen en zet ze weer aan. |

## Hitte en veiligheid
AMD noemt 110 graden op het heetste punt het maximum. Deze pc is oud en niet alle ventilatoren zijn te controleren, dus de grenzen liggen veel lager.

| | Kaart | Heetste punt |
|---|---|---|
| Afkoelen tussen twee opdrachten | 60 | 74 |
| Meteen stoppen, vanzelf verder na afkoelen | 66 | 82 |
| **Noodstop** | 72 | 90 |

Ook een noodstop: 15 graden stijging binnen 30 seconden, een ventilator die stilstaat terwijl de kaart 60 graden of warmer is, of een minuut geen meting. Na een noodstop staat de reden in `lokaal.pauze` en rood in het schermpje. De lokale AI blijft dan uit, ook na een herstart, tot een mens Lokaal weer aanzet. **Een AI of script mag `lokaal.pauze` nooit zelf wissen.** `warmte.ps1` heeft een eigen slot dat Ollama stopt als `lokaal.mjs` zelf vastzit.

Andere grenzen, om te testen: `koeling.json`, bijvoorbeeld `{"stop":54,"hervat":50}`. Processor, kastventilatoren en voeding zijn zonder extra stuurprogramma niet te meten.

**Na een crash** (Windows noteert gebeurtenis 41) zet `aanzetten.mjs` Por en Lokaal uit, met een rode regel in het schermpje. Ze blijven uit tot een mens ze aanzet. Het slot zit in `crash.json`.

## Geheugen
Het model neemt ongeveer 8 GB van wat Windows kan uitdelen (geheugen en wisselbestand samen). Het laadt pas als er 9 GB vrij is en laat los onder 0,7 GB. Daarom werken er hoogstens 2 andere AI's tegelijk (`ao/porren.json`: `"maxBezig":2,"tegelijk":2`).

## Lokale AI
Eén taak na de andere: ze schrijft tests die een ingebouwde fout vangen. Vijf goede tests worden één tak `ai/qwen-huis/…` met een PR naar `ploeg/samen` in HeyLola. Ze voegt nooit samen. `prive-woorden.txt` (zelf maken, niet in de repo) houdt privéwoorden tegen.

## Als iets hapert
`bewaker.log`, `lokaal.log`, `huis.fout`, `warmte.fout`, `schermpje.fout` in de doelmap. Alles stoppen: maak een bestand `stop` in de doelmap.
