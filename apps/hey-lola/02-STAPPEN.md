# Hey Lola — alle bouwstappen

> **Let op (28-12-2026):** de app is gebouwd in Node en TypeScript, in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola). De Python-techniek hieronder is achterhaald; bouw geen tweede versie. Stand en vrije taken: [README.md](README.md).

Datum: 28-12-2026. Elke taak heeft een **klaar-als** (een test of controle). Een taak is pas af als die controle slaagt.
Nieuwe beslissing van de eigenaar? Zet ze eerst in `BESLISSINGEN.md` en maak er dan hier een taak of stap van.

## Afspraken voor bouwer-AI's

- Werk **één taak per keer**. Maak een branch `taak/T1.2-denktank` en merge zelf na een groene test. (De eigenaar: "die mergen ook zelf".)
- Volg de volgorde hieronder. Een taak met "hangt af van" mag pas als die taak af is. Taken zonder onderlinge afhankelijkheid mogen parallel.
- **Testen:** elke taak krijgt tests in `tests/`. Gebruik nep-antwoorden (mocks) voor netwerk. Echte aanroepen alleen voor de "live"-controle, met gratis sleutels.
- **Nooit** in tests: echte mails of sollicitaties versturen, betalen, publiceren, sleutels loggen, het privé-kennisbestand of `Overdracht-Antigravity.md` lezen of kopiëren.
- **Geen betaalde API-sleutels.** Enkel gratis sleutels van Groq, Google AI Studio en OpenRouter.
- **Rapporteer** na elke taak kort: wat je deed, welk commando de test draaide, wat er faalde of niet getest is. Geen "werkt" zeggen als je het niet zag.
- **Onbekend?** Schrijf het op in het commit- of PR-bericht. Gok niet.
- **Modellen en limieten** komen uit `config/providers.yaml`, nooit hard in de code.
- **Sleutels** staan in `.env` (buiten git). `.env.example` toont alleen de namen.

## Overzicht en volgorde

```
FASE 0  fundament             T0.1 → T0.2 → T0.3
FASE 1  gratis denktank       T1.1 → T1.2 → T1.3 → T1.4 → T1.5 → T1.6
FASE 2  stem + scherm         T2.1 → T2.2 → T2.3 → T2.4 → T2.5 → T2.7 → T2.8 → T2.9 → T2.6 (telefoon, na de computer)
FASE 3  managers + Citrep     T3.1 → T3.3 → T3.4 → T3.2 → T3.5 → T3.6 → T3.7 → T3.8 → T3.9
FASE 4  "Hey Lola"            T4.1 → T4.2 → T4.3 → T4.4
FASE 5  vermogens             T5.1 → T5.2 → T5.3 → T5.4 → T5.6 → T5.7 → T5.8 → T5.9 → T5.10 → T5.5
FASE 6  proeven en afwerking  T6.1 → T6.2 → T6.3   (na alle fases)
FASE 7  later                 niet in versie 1
```

Na fase 1 heb je een tekst-assistent. Na fase 2 kun je praten, met thema's en de activiteitenbalk. Na fase 3 zijn er altijd twee managers en het scorebord. Na fase 4 start het met "Hey Lola". Na fase 5 kan Lola de pc en de browser overnemen, code laten maken, media maken, AI's en skills toevoegen. Fase 6 bewijst met proeven dat alles echt werkt.

**Stopmomenten voor de eigenaar:** na fase 1, 2, 4, 5 en 6 even laten proberen.
**Lees vóór fase 5:** `07-VERMOGENS-EN-TOOLS.md`. **Lees vóór fase 2 (scherm):** `08-SCHERM-EN-THEMAS.md`. **Lees vóór fase 6:** `09-TESTEN-EN-BEWIJS.md`.

---

## FASE 0 — Fundament

### T0.1 — Project, git en Python-omgeving
- **Doel:** leeg maar werkend project met vaste pakketten.
- **Bestanden:** `pyproject.toml`, `.gitignore`, `.env.example`, `README.md`, `uv.lock`.
- **Stappen:** `uv init --python 3.12`; pakketten toevoegen (vast pinnen): `fastapi`, `uvicorn`, `httpx`, `pydantic`, `pyyaml`, `faster-whisper`, `piper-tts`, `litellm[proxy]` (pin `1.108.35` of `1.115.1`), `pytest`. Zet in `.gitignore`: `.env`, `data/`, `*.wav`, `.venv/`, `__pycache__/`. Zet in `.env.example`: `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`.
- **Klaar als:** `uv run python -c "import fastapi, litellm, faster_whisper; print('ok')"` geeft `ok`. `git status` toont geen `.env` of `data/`.
- **Maat:** S.

### T0.2 — Configbestanden
- **Doel:** alle instellingen op één plek.
- **Bestanden:** `config/litellm.yaml`, `config/providers.yaml`, `config/managers.yaml`, `config/policy.yaml` (gebruik `voorbeelden/` als start).
- **Stappen:** neem de voorbeelden over. Zet in `providers.yaml` de ladder: `groq → gemini → openrouter` (Ollama uit met een vlag). Zet de daglimieten erin met een datum "gecontroleerd op".
- **Klaar als:** een test laadt alle 4 bestanden en controleert de verplichte velden. LiteLLM leest zijn config zonder fout (`uv run litellm --config config/litellm.yaml --dry-run` of gelijkwaardig).
- **Maat:** S.

### T0.3 — Database
- **Doel:** alle tabellen uit `01-PLAN.md` §6.
- **Bestanden:** `lola/db.py`, `tests/test_db.py`.
- **Stappen:** maak de verbinding met WAL (`PRAGMA journal_mode=WAL`), maak de tabellen aan als ze niet bestaan. Eén functie `verbind(pad)` voor tests.
- **Klaar als:** test maakt een tijdelijke db, controleert alle tabellen en kolommen, sluit en heropent zonder fout.
- **Maat:** S.

---

## FASE 1 — Gratis denktank en router (tekst)

### T1.1 — LiteLLM-proxy aan de praat
- **Doel:** één lokaal adres (`127.0.0.1:4000`) met aliassen `lola-fast`, `lola-long`, `lola-private`, automatische failover.
- **Hangt af van:** T0.2.
- **Bestanden:** `config/litellm.yaml`, `scripts/start-litellm.py` (of commando in `start-lola.cmd`).
- **Stappen:** aliassen met de gratis modellen uit het rapport (Groq `gpt-oss-120b`/`gpt-oss-20b` voor kort; Google AI Studio `gemini-3.5-flash-lite`/`gemini-3.8-flash`/`gemma-4-31b`; OpenRouter `:free` als laatste). `cooldown_time` 60 s, 1 herhaling. `lola-private` = alleen lokaal (Ollama) en staat standaard uit.
- **Klaar als:** proxy start; `GET /v1/models` toont de 3 aliassen; één vraag via `lola-fast` geeft antwoord met een gratis sleutel. Zet daarna tijdelijk één sleutel fout → antwoord komt nog steeds, via de volgende provider. Leg het bewijs vast.
- **Let op:** modelnamen en limieten zijn "volgens rapport 27-12-2026". Controleer ze in de provider-dashboard en pas aan.
- **Maat:** M.

### T1.2 — Denktank (3 meningen + 1 samenvatting)
- **Doel:** `pool.denktank(vraag)` vraagt 3 verschillende gratis modellen parallel en laat een 4e samenvatten.
- **Hangt af van:** T1.1.
- **Bestanden:** `lola/pool.py`, `tests/test_pool.py`.
- **Stappen:** kies 3 modellen uit verschillende families (niet 3× hetzelfde). Timeout per model (bv. 20 s); mislukte antwoorden vallen af. Samenvatter krijgt de 3 antwoorden en een vaste instructie: "Vat samen in het Nederlands, noem waar ze verschillen." Geef terug: lijst antwoorden + samenvatting + gebruik.
- **Klaar als:** unit-test met mocks (1 model faalt → 2 antwoorden + samenvatting). Live: `uv run lola vraag --denktank "Geef 3 meningen over thuiswerken"` geeft 3 antwoorden en een samenvatting in max 20 s.
- **Maat:** M.

### T1.3 — Ledger (teller, limieten, cooldown)
- **Doel:** nooit ongemerkt over een limiet gaan; bijna op → overschakelen.
- **Hangt af van:** T0.3.
- **Bestanden:** `lola/ledger.py`, `tests/test_ledger.py`.
- **Stappen:** lees limieten uit `providers.yaml` (per minuut en per dag). Elke aanroep wordt in `usage` gezet. Bij HTTP 429 of "quota" in de fout: `cooldown` tot nu + 15 min (of `Retry-After`). `kies_provider(taaksoort)` geeft de eerste uit de ladder die niet in cooldown zit en onder de daglimiet is. Nul providers over → duidelijke Nederlandse foutmelding.
- **Klaar als:** tests: (1) limiet bereikt → volgende provider; (2) 429 → cooldown en overslaan; (3) alles op → nette melding "Alle gratis AI's zijn even op. Probeer het om HH:MM opnieuw."; (4) teller klopt na 10 aanroepen.
- **Maat:** M.

### T1.4 — Router (simpel, denktank of groot werk)
- **Doel:** in < 1 seconde beslissen wat voor taak het is.
- **Hangt af van:** T1.1.
- **Bestanden:** `lola/router.py`, `tests/test_router.py` + `tests/data/router_zinnen.json` (30 voorbeeldzinnen met het juiste antwoord).
- **Stappen:** eerst regels (korte begroeting, "stop", "herhaal", "wat is…", lengte < 60 tekens → simpel). Daarna een snel gratis model met vast JSON-antwoord: `{"soort": "simpel|denktank|plan|code|risico", "naar": "worker|managers", "waarom": "..."}`. Model faalt of antwoord niet geldig → terug naar regels (nooit crashen).
- **Klaar als:** test: minstens 24 van de 30 voorbeeldzinnen juist. Meting: de modelstap duurt < 1 s (mediaan). Test: ongeldig JSON-antwoord → veilige terugval.
- **Maat:** M.

### T1.6 — Provider-catalogus: elke AI toevoegen
- **Doel:** nieuwe AI's toevoegen zonder code te wijzigen.
- **Hangt af van:** T0.2.
- **Bestanden:** `config/providers.yaml` (sjabloon in `07-VERMOGENS-EN-TOOLS.md` §6), `lola/providers.py`, `tests/test_providers.py`.
- **Stappen:** lees de providerlijst uit het yaml (type `api`, `cli`, `browser`, `media`). Elke provider heeft: naam, type, gratis, basis_url, sleutelnaam, modellen, limieten, geschikt_voor, `aan` (aan/uit), `proef_tot` (mag leeg zijn). Zet minstens 4 voorbeelden erin (Groq, Gemini, OpenRouter, Ollama uit). Fout in één provider mag de rest niet stukmaken.
- **Klaar als:** test: provider toevoegen in het yaml → verschijnt in de lijst; `aan: false` → wordt nooit gebruikt; ontbrekende sleutel → duidelijke melding, geen crash.
- **Maat:** S.

### T1.5 — Tekst-proef van begin tot eind
- **Doel:** `uv run lola vraag "..."` werkt: router → worker of denktank → antwoord + welke AI het gaf.
- **Hangt af van:** T1.2, T1.3, T1.4.
- **Bestanden:** `lola/__main__.py`, `lola/antwoord.py`.
- **Stappen:** koppel router, pool en ledger. Toon onder het antwoord: gebruikte AI's, resterende daglimiet.
- **Klaar als:** live: 3 verschillende vragen geven een antwoord met bron-AI. Zet één sleutel fout → antwoord komt van de volgende. Alle 3 voorbeelden in `tests/` slagen.
- **Maat:** S.
- **Stopmoment voor de eigenaar:** probeer 5 vragen.

---

## FASE 2 — Stem en scherm

### T2.1 — Scherm
- **Doel:** lokale pagina op `http://127.0.0.1:8787`.
- **Hangt af van:** T1.5.
- **Bestanden:** `lola/server.py`, `web/index.html`, `web/app.js`, `web/style.css`.
- **Stappen:** FastAPI serveert `web/`. Bovenaan: naam "Hey Lola", statusbalk (actieve AI's, managers, "invaller actief"). Midden: gesprek (jouw tekst links, Lola rechts), tekstvak + knop Praten. Rechts of onder: tabbladen "Ranglijst" en "Managers" (mogen nog leeg). Tekstchat werkt via `POST /api/chat`.
- **Klaar als:** pagina opent; typ een vraag → antwoord verschijnt met bron-AI; `GET /api/status` geeft JSON.
- **Maat:** M.

### T2.2 — Spraak naar tekst
- **Doel:** microfoon → tekst, lokaal.
- **Bestanden:** `lola/voice/stt.py`, `tests/test_stt.py`.
- **Stappen:** neem audio op in de browser (MediaRecorder → WAV/WebM) en stuur naar `POST /api/stem/stt`. Lokaal: `faster-whisper` `small`, `int8`, CPU, taal `nl`. Audio nooit bewaren (na verwerking weg). Lange opname (> 30 s) of twijfel: Groq Whisper als terugval (via ledger). Model één keer laden en in geheugen houden (8 GB RAM-regel: 1 model).
- **Klaar als:** live: 5 Nederlandse zinnen worden goed omgezet; tijd gemeten; RAM gemeten (< 1,5 GB). Test: lege audio → nette melding. Test: terugval wordt gekozen als lokaal faalt.
- **Maat:** M.
- **Onzeker:** snelheid op deze pc. Meet het en zet de uitkomst in de notities.

### T2.3 — Tekst naar spraak
- **Doel:** antwoord horen in het Nederlands/Vlaams.
- **Bestanden:** `lola/voice/tts.py`, `tests/test_tts.py`.
- **Stappen:** Piper met `nl_BE-nathalie-medium` (anders `nl_NL-alex-medium`). Stemmen worden één keer gedownload naar `data/stemmen/` (niet in git). `POST /api/stem/tts` geeft audio terug; de pagina speelt het af. Snelheid instelbaar (0,85–1,3×). Knop Stop breekt audio direct af.
- **Klaar als:** live: tekst → hoorbare Vlaamse stem in < 2 s. Test: onbekende stem → duidelijke fout en terugval naar de andere stem.
- **Maat:** M.

### T2.4 — Spraaklus
- **Doel:** praten als een gesprek.
- **Hangt af van:** T2.2, T2.3.
- **Bestanden:** `web/app.js`, `lola/server.py`, `lola/voice/lus.py`.
- **Stappen:** knop "Praten" (vasthouden of 1× klikken = hands-free). Stilte van 1,2 s → automatisch versturen. Live transcript tijdens het praten. Lola's stem start pas na het antwoord. Druk op Praten tijdens Lola's stem → audio stopt (onderbreken). Eén gesprek = één sessie in `messages`.
- **Klaar als:** live: 3 vragen heen en weer zonder muis (behalve de eerste klik). Test: stilte-drempel werkt; onderbreken stopt audio.
- **Maat:** M.

### T2.5 — Foutkaarten
- **Doel:** nooit een dode pagina of stilte.
- **Bestanden:** `web/app.js`, `lola/server.py`, `tests/test_fouten.py`.
- **Stappen:** vaste meldingen in gewoon Nederlands voor: microfoon geweigerd, geen internet, alle AI's op (met tijd), STT duurt te lang, TTS mislukt, onbekende fout. Altijd een knop "Opnieuw".
- **Klaar als:** test: elke fout code geeft de juiste melding en de app blijft werken.
- **Maat:** S.
- **Stopmoment voor de eigenaar:** probeer een gesprek.

### T2.7 — Thema's met hover-voorbeeld
- **Doel:** kleurthema's en stijlthema's, zoals bij The Council (concept).
- **Hangt af van:** T2.1.
- **Bestanden:** `themes/<naam>/theme.json` (+ optioneel `background.svg`, `motion.css`), `web/themes.js`, `tests/test_themes.js`.
- **Stappen:** begin met 3 thema's: **Lola** (standaard, zacht roze op donker), **Papier** (licht) en **Dennenbos** (donkergroen met dennenbomen op de achtergrond). Instellingen → Thema: raster met kleurstalen; hover = voorbeeld meteen; klik = opslaan; "terug naar standaard". Contrast tekst/achtergrond ≥ 4,5:1; beweging heel subtiel en uit te zetten via "minder beweging". Thema per toestel onthouden.
- **Klaar als:** test: onbekend thema → standaard; hover verandert het scherm zonder op te slaan; klik slaat op na herladen. Schermafbeelding van de 3 thema's in `docs/bewijs/`. Richtlijnen: `08-SCHERM-EN-THEMAS.md` §5.
- **Maat:** M.

### T2.8 — Activiteitenbalk met kleurbolletjes en detailpaneel
- **Doel:** zien wat er gebeurt zonder rommel; klik = details.
- **Hangt af van:** T2.4, T0.3.
- **Bestanden:** `lola/activiteit.py`, `lola/server.py` (`GET /api/activiteit`), `web/app.js`, `tests/test_activiteit.py`.
- **Stappen:** elke stap van een taak wordt een rij in de tijdlijn (`tasks`/stappen): wat, wie (AI, stoel/invaller), tool, status, tijd. Kleur: grijs wacht, blauw bezig, groen klaar, oranje wacht op goedkeuring, rood fout. Balk toont max 5 rijen: bolletje + 2–4 woorden + tijd. Klik → paneel met vraag, antwoord, duur, tokens, tool, foutreden, en knoppen Goed/Nee bij oranje. Alles bewaard in de database.
- **Klaar als:** test: stappen verschijnen en kleuren kloppen; klik opent het juiste paneel. Live: één denktankvraag → balk toont 3–4 stappen; klik toont wie wat deed.
- **Maat:** M.

### T2.9 — Navigatie: Home, Sessies, Projecten, Instellingen
- **Doel:** strakke indeling zonder menurommel.
- **Hangt af van:** T2.1, T0.3.
- **Bestanden:** `web/index.html`, `web/app.js`, `lola/server.py`, `tests/test_sessies.py`.
- **Stappen:** Home = chat van nu + laatste sessies + projecten. Sessies = lijst gegroepeerd per project, zoeken bovenaan, klik = verder praten. Projecten: aanmaken (+ Project), 3 regels context die meegaat in prompts, sessies erin. Instellingen = onderaan, één kolom (lijst in `08-SCHERM-EN-THEMAS.md` §4) met alleen wat al bestaat; de rest volgt later. Sneltoetsen: `Esc` stoppen, `Ctrl+K` zoeken, `Ctrl+,` instellingen.
- **Klaar als:** test: sessie aanmaken, sluiten, terugvinden en verder praten; projectcontext komt in de prompt. Live: `Ctrl+K` vindt een oude sessie.
- **Maat:** M.

### T2.6 — Telefoon erbij (verplicht, na de computer)
- **Doel:** dezelfde pagina op de gsm via huis-wifi.
- **Hangt af van:** T2.9. Doe deze taak pas als de computer volledig werkt (beslist 28-12: computer is de hoofdzaak, telefoon hoort er ook bij).
- **Stappen:** server luistert op het thuisnetwerk (0.0.0.0) met een eenvoudige pincode per sessie; toon het adres in de app. Geen poort openzetten naar buiten.
- **Klaar als:** gsm opent de pagina en kan praten. Test: verkeerde pincode → geen toegang.
- **Maat:** S. **Verplicht in versie 1, na de computer** (beslist 28-12).
- **Stopmoment voor de eigenaar:** probeer een gesprek, het thema Dennenbos en de activiteitenbalk.

---

## FASE 3 — Twee managers en de Citrep

Zie `03-MANAGERS-EN-SCOREBORD.md` voor de regels. Hier alleen de taken.

### T3.1 — Manager-koppeling (CLI's)
- **Doel:** Lola kan Claude en Antigravity aanroepen via hun lokale CLI met de login van de eigenaar.
- **Hangt af van:** T0.2.
- **Bestanden:** `lola/managers.py`, `tests/test_managers.py`.
- **Stappen:** lees `config/managers.yaml`. Roep het commando aan met timeout (bv. 120 s) en zonder shell-injectie. Herken uitval: exitcode ≠ 0, "quota", "limit", "not logged in", "unavailable" → stoel leeg + cooldown (standaard 6 u, instelbaar). Elke aanroep in `manager_calls`. Prompts voor de rollen (plan, verdeel, review) staan in `managers.yaml`.
- **Klaar als:** tests met mocks: normaal antwoord, timeout, quota-fout, CLI ontbreekt. Live: één eenvoudige vraag aan elke CLI; leg vast of het werkt en hoe lang het duurde.
- **Onzeker:** of beide CLI's headless mogen en werken. Lukt er één niet, schrijf dat op; de stoel gebruikt dan altijd de invaller.
- **Maat:** M.

### T3.3 — Citrep-opslag en ranglijst
- **Doel:** scorebord per AI per taaksoort.
- **Hangt af van:** T0.3.
- **Bestanden:** `lola/citrep.py`, `tests/test_citrep.py`.
- **Stappen:** score = 1–5. Ranglijst per taaksoort (`tekst`, `code`, `plan`, `samenvatten`) = gemiddelde van de laatste 30 oordelen; ouder dan 14 dagen telt half. Een AI komt pas op de ranglijst na **minstens 5 oordelen**. `GET /api/citrep` geeft de lijst.
- **Klaar als:** tests met verzonnen scores: gemiddelde, minimum, veroudering, gelijke stand → snellere AI eerst.
- **Maat:** M.

### T3.4 — Jury (AI's geven elkaar scores)
- **Doel:** na een denktank of groot antwoord geven 2 andere AI's blind een score.
- **Hangt af van:** T3.3, T1.2.
- **Bestanden:** `lola/citrep.py` (jurydeel), `tests/test_jury.py`.
- **Stappen:** kies 2 beoordelaars uit de gratis pool: nooit hetzelfde model of dezelfde familie als de kandidaat, en niet dezelfde als elkaar. Verberg modelnamen (blind). Vaste juryvraag per criterium (juist, Nederlands, nuttig) met antwoord 1–5 en één regel reden. Sla op in `scores`. Beoordelaars tellen ook mee in `usage`.
- **Klaar als:** live ronde: 3 antwoorden → 6 oordelen in `scores` → ranglijst verandert. Test: eigen familie wordt nooit beoordelaar; ongeldige score wordt geweigerd.
- **Maat:** M.

### T3.2 — Twee stoelen en de invaller
- **Doel:** er zijn altijd twee managers, ook als Claude of Antigravity op is.
- **Hangt af van:** T3.1, T3.3.
- **Bestanden:** `lola/managers.py` (stoelendeel), `tests/test_stoelen.py`.
- **Stappen:** twee stoelen: stoel 1 = Claude (plan, review), stoel 2 = Antigravity (verdelen, uitvoer). Stoel leeg (cooldown of CLI faalt)? → vul met de **hoogste Citrep-score** voor die taaksoort (min. 5 oordelen) die geen manager is. Coolt de manager af, dan mag hij terug. Beide managers op → twee beste AI's van dat moment, bij voorkeur van verschillende providers. Geen invaller met genoeg oordelen? → meld het en werk met workers alleen. Log elke wissel in `tasks`/`manager_calls`.
- **Klaar als:** tests: (1) Antigravity op → invaller #1 op stoel 2; (2) beide op → top 2 gratis AI's op de stoelen; (3) hoogste is zelf de uitvoerder → volgende kiezen; (4) manager terug na cooldown → stoel terug.
- **Maat:** M.

### T3.5 — Achtergrondrondjes voor de Citrep
- **Doel:** scores blijven vers zonder dat jij werkt.
- **Hangt af van:** T3.4.
- **Bestanden:** `lola/citrep.py` (rondjes), `config/providers.yaml` (aan/uit, interval).
- **Stappen:** elke 6 u (instelbaar, standaard alleen als de pc aan staat en Lola niet in gesprek) één korte gratis oefenvraag: 3 AI's antwoorden, 2 andere beoordelen. Max 3 rondjes per dag. 's Nachts uit tussen 23:00 en 07:00. Telt mee in de ledger.
- **Klaar als:** test: rondje draait, blijft binnen daglimiet, stopt bij gesprek. Live: één rondje, gebruik in `usage`.
- **Maat:** M.

### T3.6 — Scherm Ranglijst en Managers
- **Doel:** zien wie er werkt en wie de beste is.
- **Hangt af van:** T3.2, T3.4.
- **Bestanden:** `web/app.js`, `lola/server.py`.
- **Stappen:** tab "Ranglijst": per AI de score, aantal oordelen, laatste ronde. Tab "Managers": wie zit op stoel 1 en 2, "invaller actief" als dat zo is, cooldown-tijd, aantal aanroepen vandaag/deze week. Alles via `GET /api/status` en `/api/citrep`.
- **Klaar als:** live: het scherm toont de echte stand uit de database.
- **Maat:** S.

### T3.7 — Tegoedwacht
- **Doel:** de twee managers nooit ongemerkt opmaken.
- **Hangt af van:** T3.2.
- **Bestanden:** `lola/managers.py`, `lola/server.py`, `web/app.js`.
- **Stappen:** tel manager-aanroepen per dag en week. In Instellingen: zachte grens per manager per dag (bv. 20). Op 80%: waarschuwing in de statusbalk. Op 100%: managers alleen nog voor riskant werk; de rest via invaller. Toon "manager is op" als een aanroep met een quota-fout faalt. Echte restwaarde van het abonnement kan Lola niet lezen: toon alleen eigen telling en laat dat duidelijk zien.
- **Klaar als:** tests: grens bereikt → gedrag zoals boven; Instellingen bewaren de waarden.
- **Maat:** M.

### T3.8 — Manager als planner en controleur (de werkvolg)
- **Doel:** groot werk loopt via de stoelen, niet via één worker.
- **Hangt af van:** T3.2, T1.2.
- **Bestanden:** `lola/antwoord.py`, `lola/managers.py`, `tests/test_werkvolg.py`.
- **Stappen:** bij `soort` = plan/code/risico: stoel 1 maakt een kort plan (stappen, wat klaar is); stoel 2 kiest de workers en verdeelt; workers voeren uit (gratis pool, parallel waar kan); stoel 1 of 2 keurt het eindantwoord goed/af met één regel reden. Antwoord + plan + wie wat deed naar het scherm.
- **Klaar als:** live: één samengestelde vraag ("Vergelijk 3 laptops voor programmeerwerk en zeg welke") loopt door de werkvolg; aantal manager-aanroepen ≤ 3; log toont de stappen.
- **Maat:** M.
- **Stopmoment voor de eigenaar:** kijk hoe een gesprek met een "groot" werk loopt.

### T3.9 — Gratis periodes en aanbiedingenwacht
- **Doel:** officiële gratis periodes (bv. 3 of 6 maanden) netjes benutten, en op tijd waarschuwen.
- **Hangt af van:** T1.6, T3.7.
- **Bestanden:** `config/providers.yaml` (veld `proef_tot` + `bron`), `lola/aanbiedingen.py`, `web/app.js`, `tests/test_aanbiedingen.py`.
- **Stappen:** bij elke provider: einddatum en bron. Waarschuwing 14, 7 en 3 dagen voor de einddatum in de statusbalk. Daarna schakelt de ledger automatisch over. Kaart in het scherm: wat je krijgt, hoe lang, wat ze vragen, officiële link. Toevoegen doet de eigenaar zelf. Regel in `policy.yaml`: nooit een betaalmiddel invullen, nooit meerdere accounts. Optioneel (uit): 1× per week gratis op het web zoeken naar officiële gratis lagen die nog niet in de lijst staan, als voorstel — nooit zelf toevoegen.
- **Klaar als:** tests: waarschuwing op de juiste dagen; na einddatum geen aanroepen meer; voorstel wordt nooit automatisch actief. Live: één testaanbieding met einddatum morgen → waarschuwing verschijnt.
- **Maat:** S.

---

## FASE 4 — "Hey Lola"

Zie `04-STEM-EN-HEY-LOLA.md`. Het waakwoord is **onbekend** tot het getest is. Volg orde (a) → (b) → (c) → noodoplossing.

### T4.1 — Waakwoord onderzoeken en kiezen
- **Doel:** "Hey Lola" lokaal herkennen, licht en betrouwbaar.
- **Bestanden:** `docs/waakwoord-onderzoek.md` (resultaten), `tests/data/waakwoord/` (proefopnames, niet in git).
- **Stappen:** test in deze orde:
  - (a) **Vosk** klein Nederlands model met een woordlijst (grammar) die alleen "hey lola" en "lola" toelaat.
  - (b) **openWakeWord** met een eigen getraind model voor "Hey Lola".
  - (c) **Porcupine** gratis persoonlijke sleutel met eigen trefwoord (controleer voorwaarden).
  - Noodoplossing: wereldwijde sneltoets (bv. Ctrl+Alt+L) + knop.
- **Klaar als:** meetverslag: 20× "Hey Lola" op 1–3 m → minstens 18 keer herkend, maximaal 2 valse treffers per uur, CPU < 5%, RAM < 500 MB. Lukt (a) niet, probeer (b). Noteer wat werkte.
- **Maat:** M/L. **Risico:** kan mislukken → noodoplossing is dan de keuze.
- **Let op:** microfoon alleen aan voor het waakwoord; niets opslaan; er gaat geen audio weg.

### T4.2 — Waakproces
- **Hangt af van:** T4.1, T2.1.
- **Bestanden:** `lola/wake.py`, `lola/__main__.py`, `start-lola.cmd`.
- **Stappen:** apart licht proces. Bij treffer: start de server als die nog niet loopt, open het scherm (browser in app-venster of Edge `--app`), stuur "start gesprek". Lola zegt "Ja, ik luister." en zet de microfoon van de gesprekslus aan. Na 60 s stilte: terug naar waakstand.
- **Klaar als:** live: 5× handsfree "Hey Lola" → scherm open + Lola praat. Test: server draait al → geen dubbele start.
- **Maat:** M.

### T4.3 — Automatisch opstarten
- **Doel:** waakproces start bij aanmelden van Windows, zonder zwart venster.
- **Bestanden:** `scripts/installeer-autostart.ps1`, `scripts/verwijder-autostart.ps1`.
- **Stappen:** Taakplanner (Task Scheduler) bij aanmelden, verborgen. Geen beheerdersrechten als het kan. Uit te zetten in de app.
- **Klaar als:** na opnieuw aanmelden werkt "Hey Lola" zonder iets te starten. Test: uitzetten verwijdert de taak.
- **Maat:** S.

### T4.4 — Naam en stem van Lola
- **Doel:** overal "Hey Lola" en "Lola".
- **Bestanden:** `web/index.html`, `lola/server.py`, `lola/voice/tts.py`.
- **Stappen:** venstertitel "Hey Lola", begroeting "Ja, ik luister.", afscheid "Tot straks." Verwijder overal "Council".
- **Klaar als:** titel, begroeting en spraak zeggen Lola. Test: geen "Council" in de zichtbare teksten.
- **Maat:** S.
- **Stopmoment voor de eigenaar:** echte proef met "Hey Lola".