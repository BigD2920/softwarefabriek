# Hey Lola — bouwstappen (aanvulling: Agents-pagina, eerlijke Citrep, mic-knop)

> **Let op (28-12-2026):** de app is gebouwd in Node en TypeScript, in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola). De Python-techniek hieronder is achterhaald; bouw geen tweede versie. Stand en vrije taken: [README.md](README.md).

Dit is een aanvulling op `02-STAPPEN.md` en `02b-STAPPEN-FASE-5-7.md`. Zelfde afspraken en werkwijze.
Datum: 28-12-2026. Beslissing van de eigenaar: zie `BESLISSINGEN.md` nrs. 14–16.

- **T2.10** hoort bij fase 2 (scherm).
- **T3.10 en T3.11** horen bij fase 3 (Citrep en scherm).

---

### T3.10 — Eerlijke Citrep (voorkeur en platte scores eruit)
- **Doel:** scores die kloppen. Geen vriendjes-scores, geen jury die altijd hetzelfde cijfer geeft.
- **Hangt af van:** T3.4 (jury), T3.3 (opslag).
- **Bestanden:** `lola/citrep.py` (eerlijkheidsdeel), `tests/test_citrep_eerlijk.py`, uitleg in `03-MANAGERS-EN-SCOREBORD.md` §4b.
- **Stappen:**
  1. **Ijkvragen:** 10 vaste oefenvragen met een bekend goed antwoord (3 goed, 3 half, 3 fout, 1 leeg). Elke beoordelaar krijgt af en toe een ijkvraag. Zo zie je of hij streng of mild is en of hij foute antwoorden herkent.
  2. **Kwaliteit van de jury meten:** per beoordelaar: gemiddelde, spreiding (standaardafwijking), hoe vaak hij hetzelfde cijfer geeft, hoe vaak hij afwijkt van de andere beoordelaar. Te mild/te streng/te vlak → zijn score telt minder zwaar (gewicht 0,5 of 0).
  3. **Verdeling forceren:** een jury die voor één kandidaat 3× hetzelfde cijfer geeft, moet een korte reden + één concreet punt geven. Anders telt de score niet.
  4. **Rotatie:** een beoordelaar beoordeelt dezelfde kandidaat max 2× per week; per kandidaat minstens 3 verschillende beoordelaars over tijd.
  5. **Blind + familie uit:** zoals in `03` (nooit eigen model/familie, willekeurige volgorde, namen verborgen).
  6. **Harde feiten wegen mee:** snelheid (gemeten ms), mislukkingen/timeouts, en of het antwoord een aanpassing nodig had (manager zei "AANPASSEN" of gebruiker klikte "fout"). Voorstel van gewicht: jury 60%, harde feiten 25%, jouw duim 15%. De gewichten staan in `config/providers.yaml` (aanpasbaar).
  7. **Controle op voorkeur:** als beoordelaar X kandidaat Y steeds veel hoger geeft dan andere beoordelaars (verschil > 1,5 punt), krijgt die combinatie minder gewicht en komt een waarschuwing op het scherm ("jury X lijkt mild voor Y").
  8. **N/B is toegestaan:** een AI zonder genoeg oordelen staat op "nog niet beoordeeld", nooit op een verzonnen score.
- **Klaar als:** tests met verzonnen jury's: (a) een jury die altijd 5 geeft → gewicht omlaag/zakt uit; (b) een jury die één kandidaat voortrekt → waarschuwing + gewicht omlaag; (c) een AI met 4 oordelen → N/B; (d) harde feiten veranderen de ranglijst; (e) ijkvragen detecteren een goede en een slechte jury.
- **Maat:** M.

### T3.11 — De Agents-pagina: tandwiel → Agents → Citrep
- **Doel:** één plek waar je ziet wie de AI's zijn, wie het beste werkt en hoe eerlijk dat is.
- **Hangt af van:** T3.6 (scherm Ranglijst), T3.10.
- **Bestanden:** `web/app.js`, `web/index.html`, `lola/server.py` (`GET /api/citrep`, `/api/sitrep`), `tests/test_agents_pagina.py`.
- **Stappen:**
  - Ingaan: **tandwiel (Instellingen) onderaan → Agents**. (Dezelfde pagina mag ook via de statusbalk bereikbaar zijn.)
  - **Bovenaan de pagina: het kopje "Citrep"** met de scorekaart (zie `08-SCHERM-EN-THEMAS.md` §7).
  - Vier blokken, van boven naar onder:
    1. **Citrep — scorekaart:** alle AI's, gesorteerd van beste naar zwakste, met per AI: totaalscore, score per taaksoort (tekst, code, plan, samenvatten), aantal oordelen, prijs (gratis), status (aan/uit/cooldown), en een kleine trendpijl (7 dagen). Boven de kaart: "hoe eerlijk is dit?" (4 regels, uitklapbaar): blind, familie uit, ijkvragen, harde feiten wegen mee.
    2. **Diepgaand per AI:** klik op een AI → zijn eigen blad: score per categorie met balkjes, trend 7/30 dagen, aantal oordelen, gemiddelde snelheid, mislukkingen, voorbeelden (2 sterke en 2 zwakke antwoorden met de reden van de jury), van wie de oordelen kwamen, gewicht van zijn score, en "laatste ronde". Alles uit de database.
    3. **Jury-controle:** de beoordelaars zelf: gemiddelde, spreiding, ijkvraagscores, gewicht, waarschuwingen.
    4. **Sitrep (optioneel blok):** de sitrep van The Council (dezelfde gegevens als `docs/sitrep`), ingebed als kaart of een knop "Open sitrep". Alleen tonen als het bestand bereikbaar is; anders staat het blok uit. Geen gedeelde database nodig: alleen de weergegeven tekst/JSON lezen.
  - Alles in gewoon Nederlands en kort; geen ruwe tabellen met 40 kolommen. "Alles tonen" klapt de ruwe cijfers open.
- **Klaar als:** test met verzonnen data: sortering klopt, doorklikken toont de juiste AI, "hoe eerlijk" klapt open, jury-waarschuwing verschijnt, sitrep-blok verbergt zich netjes als er geen sitrep is. Live: het scherm toont de echte stand.
- **Maat:** M.

### T2.10 — Mic-knop en ontwerp 3 (look)
- **Doel:** de microfoonknop mooi en strak maken; ontwerp 3 als startpunt voor de look.
- **Hangt af van:** T2.4 (spraaklus), T2.7 (thema's).
- **Bestanden:** `web/app.js`, `web/style.css`, `web/index.html`, eventueel `docs/ontwerp/` (beelden van de eigenaar).
- **Stappen:**
  - **Startpunt:** ontwerp 3 van het voorbeeld van de eigenaar (Google Sites). De beelden staan nog niet in de repo; vraag ze aan de eigenaar of haal ze uit `files/` zodra hij ze uploadt. Tot dan de basislook uit `08`.
  - **Mic-knop (richtlijn):** één ronde knop, plat icoon (lijntekening, geen 3D/gradient), zachte accentkleur van het thema, duidelijke labeltjes eronder. Standen: rust (stil), luistert (dunne ring die ademt, niet knipperen), denkt (kleine stip), spreekt (ring). Drukken = praten; nog eens = stoppen. Op de telefoon groot en goed te raken (min. 56 px). Contrast ≥ 4,5:1; ook met toetsenbord te bedienen (spatiebalk) en met schermlezer ("Praten, knop").
  - Neem ontwerp 3 over waar het kan (kleuren, ronding, typografie) zonder de leesbaarheid of de thema's te breken.
- **Klaar als:** test: knopstanden kloppen bij luisteren/denken/spreken; toetsenbord werkt. Schermafbeelding van de knop in de 4 standen (rust, luistert, denkt, spreekt) in `docs/bewijs/`. **Wacht op de beelden van de eigenaar voor het definitieve uiterlijk.**
- **Maat:** S/M.
