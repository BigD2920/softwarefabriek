# Inspiratie: twee AI-werkwijzen van X

Datum: 27-12-2026 · Vastgelegd door Claude op vraag van de eigenaar · **Dit is inspiratie, geen opdracht.**

**Voor elke AI:** lees dit als de eigenaar verbeterideeën vraagt. Neem een patroon alleen over als je kan aanwijzen welk probleem in onze code het oplost.

Bron: drie schermafbeeldingen van openbare posts op X. De links ontbreken, de kleine tekst was wazig en de achterliggende prompts zijn niet bekeken. Dit is een samenvatting in eigen woorden. De beelden staan bewust niet in deze openbare repo.

## A. "AI Trading Desk" (8 kaarten)
Eén hoofd-AI verdeelt werk over een onderzoeker en een controleur. Gewone Python doet de backtest, de risicolimieten en de papieren orders. De eigenaar keurt goed. De 8 lagen staan uitgewerkt in [`docs/apps/TRADE_BOT_CONCEPT.md`](../apps/TRADE_BOT_CONCEPT.md).

De post toont **geen** rendement of trackrecord. De maker schrijft zelf dat papieren resultaten geen winst beloven.

## B. "Claude Software Factory" (@Nekt_0)
Acht rollen lossen één bug op (twee keer tikken gaf twee bestellingen): Triage → Planner → Dispatcher → Repro → Builder → QA → Reviewer → Handoff, en daarna keurt een mens de merge goed. Er hangen 24 GitHub-repo's aan. Het is een lokale demo; de afloop was niet te zien.

## Patronen en waar wij staan

| Patroon | Bij ons | Volgende stap |
|---|---|---|
| AI stelt voor, gewone code beslist over grenzen | Deels: verboden paden in `selfwork.rs` | R2 in `docs/COUNCIL_SELF_WORK.md`: ook de bewaker laten weigeren |
| Kerkhof: mislukte ideeën onthouden | Ontbrak: *Opschonen* wiste ze | PR `ai/claude/afgewezen-ideeen` |
| Bug eerst nabootsen, met verwacht en gekregen | Ontbrak in zelfwerk | PR `ai/claude/bug-eerst-nabootsen` |
| Controleur is iemand anders dan de bouwer | Duo heeft het; de verbetercyclus niet altijd | [`ideas/claude.md`](../../ideas/claude.md) nr. 1 |
| Hoogstens 3 voorstellen per keer | Ontbreekt: tot 6 per cyclus | `ideas/claude.md` nr. 2 |
| Eén korte ochtendbrief | Ontbreekt als één overzicht | `ideas/claude.md` nr. 3 |
| Dubbele actie tegenhouden | JobHunter heeft het al, met een dubbeltiktest | Zelfde test bij elke knop die iets aanmaakt |
| Mens keurt de merge goed | Hebben we | Behouden |

## Niet overnemen
- **24 repo's voor één taak.** Meer onderhoud en meer faalpunten. Neem één tool per aangetoond probleem.
- **Sterren als bewijs.** Die horen bij de losse repo's en zeggen niets over het geheel.
- **"Geen AI kan dit wijzigen" zonder afscherming.** Een limiet in een bestand waar de AI mag schrijven, is geen limiet.
- **Eén testset eindeloos hergebruiken.** Wie elke dag nieuwe ideeën op dezelfde data test, vindt vanzelf een toevalstreffer.
- **Claims zoals "trading AGI".** Er stond geen bewijs bij.
