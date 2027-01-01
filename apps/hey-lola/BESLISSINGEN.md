# Hey Lola — beslissingen

Alle beslissingen van de eigenaar, met datum. **Alles wat de eigenaar zegt, wordt hier meteen een regel en daarna een stap in `02-STAPPEN.md`.** Een beslissing wordt nooit stil veranderd. Een nieuwe beslissing komt eronder, met een nieuwe datum.

## 28-12-2026

| # | Beslissing | Gevolg |
|---|---|---|
| 1 | De app heet **Lola**. Het codewoord is **"Hey Lola"**. | Overal in scherm, stem en docs. |
| 2 | **Aparte app**, los van de code en database van The Council en Job Hunter. Maar de plannen en de app staan in de **repo van The Council**, onder `apps/hey-lola/`. | AI's komen binnen via The Council en vinden daar alles. Eigen map, eigen database. |
| 3 | Later komt er een nieuwe repo **"De Softwarefabriek"** waar alle apps samenkomen. Tot Lola af is, blijft het bij de werkwijze van de Console. | Geen werk nu. Wel zo gebouwd dat verhuizen simpel is (eigen map). |
| 4 | De repo is **publiek**. | Geen persoonsgegevens, sleutels of privébestanden erin. Paden gebruiken `%USERPROFILE%`. |
| 5 | **Telefoon hoort erbij**, maar de **computer is de hoofdzaak**. Eerst werkt Lola volledig op de pc, daarna de telefoon. | T2.6 wordt verplicht, na de computer. |
| 6 | Een **sneltoets** is altijd aanwezig; als "Hey Lola" niet betrouwbaar lukt, is de sneltoets de noodoplossing. | Zit in T4.1 en T4.2. |
| 7 | **Twee managers**: Claude en Antigravity. Zijn die er niet ("de mist in" of op), dan nemen **de twee beste AI's van dat moment** (hoogste Citrep) de twee stoelen over, **bij voorkeur van verschillende providers**. | Zie `03` §1. De pool wordt zo breed en gespreid mogelijk gebruikt, zodat geen enkele AI te snel op is. |
| 8 | **Usage moet uitgesmeerd worden**: geen enkele AI krijgt te veel; geen enkele valt uit. Zwakke AI's zakken op de ranglijst. | T5.10 en `07` §9. |
| 9 | **Desktop maatje**: een schattig **keeshondje**. Stijl en foto's volgen later van de eigenaar. | T7.1 (fase 7). Eerst de rest functioneel. |
| 10 | **Alles wat de eigenaar zegt wordt meteen vastgelegd** als beslissing en omgezet in stappen. Niet wachten, niet opnieuw vragen wat al beslist is. | Dit bestand + `02-STAPPEN.md`. |
| 11 | **Eerst functioneel, dan mooi.** Thema's, layout en stijl mogen later bijgeschaafd worden. | Volgorde: werken → testen → thema's verfijnen. |
| 12 | **Veel testen**: proofs, stressproeven, alles aantoonbaar. | `09-TESTEN-EN-BEWIJS.md`. |
| 13 | **Iedereen mag meedenken**: elke AI die meebouwt, mag ideeën en verbeteringen voorstellen. | `ideeen/<naam>.md`; regels in `09` §6. |

## 28-12-2026 (tweede ronde)

| # | Beslissing | Gevolg |
|---|---|---|
| 14 | De **sitrep van The Council mag in Lola** worden getoond. Ingang: **tandwiel (Instellingen) onderaan → Agents → bovenaan Citrep**. | Agents-pagina met blok "Sitrep" (alleen lezen). Zie `02c` T3.11 en `08` §7. |
| 15 | De **Citrep moet eerlijk zijn**: AI's geven elkaar geen voorkeursscores en niet steeds hetzelfde cijfer. Je moet kunnen zien wie van de gratis AI's overall het beste werkt, **in depth**. | Eerlijkheidsregels (ijkvragen, jury-controle, harde feiten, rotatie) in `03` §4b en taak T3.10. Diepgaand blad per AI in T3.11. |
| 16 | **Ontwerp 3** van het Google Sites-voorbeeld van de eigenaar is het startpunt voor de look. De mic-knop moet mooier. | Taak T2.10. Later aangevuld met de 3 Gemini-ontwerpborden (zie 17–20). |

## 28-12-2026 (derde ronde — 3 ontwerpborden van Gemini)

| # | Beslissing | Gevolg |
|---|---|---|
| 17 | **Hoofdstijl = bord 1** (`docs/ontwerp/hoofdscherm.webp`): donker, kaarten, keeshond-mascotte, "Lola luistert…" met golf in teal→violet. **Vervangt de oude console-stijl.** | Thema "Lola" wordt standaard; kleurcodes in `docs/ontwerp/ONTWERP.md` §1; taak T2.11 en T2.14. |
| 18 | **Thema's in Instellingen = de 10 thema's van bord 2** (`thema-bord.webp`): Kalmthoutse Natuur, Cosmic Nebula, Premium Obsidian, Frosted Glass, Cyberpunk HUD, Nordic Minimalist, Eco-Tech, Retro-Futuristisch, Sci-Fi Operator, Art Deco. | Taak T2.12; namen en sfeer in `ONTWERP.md` §2. |
| 19 | **Workflow-weergave = bord 3** (`workflow-bord.webp`): standaard de **modulaire kaartketen** (concept 04). Schakelaar "Lijst" / "Stroom". Per thema mag de vorm verschillen (bv. natuurpad, HUD). | Taak T2.13; uitleg in `ONTWERP.md` §3. |
| 20 | **De 3 beelden staan in de repo** onder `apps/hey-lola/docs/ontwerp/` (verkleind als webp). Plakprompt voor een bouwer-AI: `ONTWERP-PROMPT.md`. | Klaar in deze PR. |

## 28-12-2026 (vierde ronde — na de analyse van de eerste versie)

| # | Beslissing | Gevolg |
|---|---|---|
| 21 | Hey Lola wordt een **nieuwe, eigen app** in de repo `BigD2920/HeyLola`. **Vervangt de plaats uit beslissing 2.** | Code daar, plannen hier. De techniek is Node en TypeScript, niet Python. |
| 22 | De eigenaar gaf Claude de vrije hand ("doe maar alles wat je lijkt dat nodig is") na het advies om bruikbare delen van PR #503 over te nemen. **Verruimt beslissing 2** op dit punt. | Wekwoord en Claude-aanroep: #520 en #522. De database en de rest blijven gescheiden. |
| 23 | **Claude en Antigravity mogen zelf mergen.** | Alleen wat groen en nagekeken is. Betalen, versturen, wissen en publiceren blijven zijn eigen klik. |

## 28-12-2026 (vijfde ronde)

| # | Beslissing | Gevolg |
|---|---|---|
| 24 | Lola moet **zo snel mogelijk** bruikbaar zijn. De eigenaar praat met Claude en Antigravity, en die sturen zelf de andere AI's aan **zonder telkens toestemming**. | [BOUWPLAN.md](BOUWPLAN.md) stap 1 tot 6. Betalen, versturen, wissen en publiceren blijven een ja vragen. |
| 25 | Het plan bevat **alle technische details van begin tot einde**, met tests en stresstests. | [BOUWPLAN.md](BOUWPLAN.md), en stap 9. |
| 26 | Alle gratis Nederlandse stemmen erin, ook **Vlaamse en vrouwenstemmen**. | Stap 6, #523. |
| 27 | De workflow krijgt **wisselbare weergaven** achter een klein, bijna verstopt tandwieltje, in plaats van één gekozen ontwerp. | #548: één set gegevens, losse skins. |
| 28 | Staat Lola niet op de voorgrond, dan is er een **kleine Lola op het bureaublad**. | Stap 11, #549. |
| 29 | Er staan **altijd twee managers**. De beste gratis AI's vallen in als interim, op verdienste. | Regels en rechten: [werkwijze/5](../../werkwijze/5-managers.md). |
| 30 | De eigenaar kan **met zijn stem goedkeuren**, in hetzelfde gesprek na "Hey Lola", terwijl de managers zichtbaar aan het werk gaan. | [BOUWPLAN.md](BOUWPLAN.md) stap 4 en 6. |
| 31 | Een AI die stilstaat, krijgt automatisch een por. Helpt dat niet, dan gaat haar taak naar een andere. Wie klaar is, krijgt meteen nieuw werk. | Stap 5. |

## Nog onbekend (geen beslissing van de eigenaar nodig; moet getest worden)

- Werken `claude` en `agy` headless met de login van de eigenaar, en mag dat? (T3.1)
- Lukt "Hey Lola" lokaal betrouwbaar? (T4.1)
- Wat kan de gratis Gemini API met beeld en video? (T5.8)
- Kloppen de gratis limieten uit het Gemini-rapport (27-12-2026) nog? (bij elke bouw + maandelijks)
