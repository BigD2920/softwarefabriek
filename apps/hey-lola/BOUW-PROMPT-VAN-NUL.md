# Hey Lola — bouwprompt van nul tot werkende app (A tot Z)

> **Let op (28-12-2026):** de app is gebouwd in Node en TypeScript, in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola). De Python-techniek hieronder is achterhaald; bouw geen tweede versie. Stand en vrije taken: [README.md](README.md).

Kopieer alles tussen de lijnen naar een bouwer-AI die in de repo van The Council kan werken. Alles komt in `apps/hey-lola/`.

---

Je bouwt **Hey Lola** van nul op, in `apps/hey-lola/`. Werk in fases. Houd na elke fase halt en meld kort: wat werkt, wat niet, en de echte uitvoer van je test.

## Lees eerst (in deze orde)
1. `apps/hey-lola/BESLISSINGEN.md`
2. `apps/hey-lola/01-PLAN.md` (architectuur, mappen, datamodel §6)
3. `apps/hey-lola/02-STAPPEN.md`, `02b-STAPPEN-FASE-5-7.md`, `02c-STAPPEN-AGENTS-EN-CITREP.md`, `02d-STAPPEN-ONTWERP.md` (alle taken)
4. `apps/hey-lola/03-MANAGERS-EN-SCOREBORD.md` (§4b eerlijke scores), `08-SCHERM-EN-THEMAS.md`, `docs/ontwerp/ONTWERP.md`, `09-TESTEN-EN-BEWIJS.md`, `07-VERMOGENS-EN-TOOLS.md` (voor fase 5)
5. `apps/hey-lola/ONTWERP-PROMPT.md` (look) en `06-OPDRACHT-VOOR-BOUWER.md` (afspraken)

## Harde regels
- Python 3.12 via `uv`. FastAPI + uvicorn op `127.0.0.1:8787`. LiteLLM proxy op `127.0.0.1:4000` (pin `1.108.35` of `1.115.1`). SQLite `data/lola.db` (WAL). Scherm: eigen HTML/CSS/JS in `web/`, geen framework.
- Gratis AI's alleen: Groq, Google AI Studio, OpenRouter `:free`. Managers via lokale CLI's `claude` en `agy` met eigen login. Geen betaalde sleutels. Geen groot lokaal model (8 GB RAM; Ollama staat uit).
- Nooit: sleutels in git of database; echte mails of sollicitaties versturen; betalen; publiceren; verwijderen; instellingen wijzigen zonder goedkeuring. Geen persoonsgegevens in de repo (paden met `%USERPROFILE%`).
- Modelnamen en limieten staan in `config/providers.yaml`, nooit hard in code. Onzekere dingen (gratis limieten, CLI's, waakwoord) schrijf je op als onzeker; gok niet.
- "Werkt" mag je alleen zeggen als je de test of uitvoer zelf zag. Anders: "niet getest".

## Fases met haltes (zo kan de eigenaar de app functioneel checken)

### Fase 0 — fundament (T0.1–T0.3)
`uv init --python 3.12`; pin `fastapi uvicorn httpx pydantic pyyaml faster-whisper piper-tts "litellm[proxy]==1.115.1" pytest`. `.gitignore`: `.env data/ *.wav .venv/ __pycache__/`. `.env.example`: `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`. `config/`: `litellm.yaml`, `providers.yaml`, `managers.yaml`, `policy.yaml` (uit `voorbeelden/`). `lola/db.py` met de tabellen uit `01` §6: messages, usage, cooldown, tasks, scores, approvals, memory, manager_calls (`PRAGMA journal_mode=WAL`).
**Halte 1:** `uv run python -c "import fastapi, litellm, faster_whisper; print('ok')"` geeft `ok`; `uv run pytest` groen; `git status` toont geen `.env` of `data/`.

### Fase 1 — tekst (T1.1–T1.6)
LiteLLM-proxy: aliassen `lola-fast`, `lola-long`, `lola-private` (uit), failover, cooldown 60 s. `lola/ledger.py`: elke aanroep in `usage`, limieten uit `providers.yaml`, HTTP 429 → cooldown 15 min, `kies_provider(taaksoort)` volgens ladder, alles op → nette melding met tijd. `lola/pool.py`: `denktank(vraag)` = 3 verschillende families parallel, timeout 20 s, 4e model vat samen in het Nederlands. `lola/router.py`: eerst regels, dan snel model met JSON `{soort, naar, waarom}`, bij fout terug naar regels. `lola/providers.py` + `config/providers.yaml`. CLI: `uv run lola vraag "…" [--denktank]` toont antwoord + bron-AI + resterende limiet.
**Halte 2:** 5 echte vragen werken; zet 1 sleutel fout → antwoord komt via de volgende provider; 30 router-zinnen: minstens 24 juist.

### Fase 2 — scherm en stem (T2.1–T2.10, T2.11–T2.14)
FastAPI serveert `web/`. Look volgens `docs/ontwerp/ONTWERP.md` + `ONTWERP-PROMPT.md`: achtergrond `#0B1220`, kaarten `#16213A`, accents teal `#2DD4BF` / violet `#8B7CF6`, status groen/oranje/rood, keeshond-mascotte, golf bij "Lola luistert…". `GET /api/status`, `POST /api/chat`. Stem: `POST /api/stem/stt` (faster-whisper `small` int8 nl, audio nooit bewaren; >30 s → Groq Whisper) en `POST /api/stem/tts` (Piper `nl_BE-nathalie-medium` naar `data/stemmen/`). Spraaklus: klik Praten = hands-free, stilte 1,2 s stuurt, onderbreken stopt audio. Foutkaarten met knop "Opnieuw". Thema's: `themes/<naam>/theme.json`; eerst Lola, Papier, Dennenbos, daarna de 10 van bord 2 (T2.12) met hover-voorbeeld en "minder beweging". Activiteitenbalk: `GET /api/activiteit`, max 5 rijen (bolletje + 2–4 woorden + tijd), klik = detailpaneel; schakelaar "Lijst" / "Stroom" (modulaire kaartketen, bord 3 concept 04). Navigatie: Home, Sessies, Projecten, Instellingen (tandwiel onderaan). Sneltoetsen: `Esc`, `Ctrl+K`, `Ctrl+,`. Mic-knop: ronde knop, plat icoon, standen rust/luistert/denkt/spreekt, min. 56 px op telefoon, spatiebalk = praten.
**Halte 3:** typen en praten werkt; thema wisselen met hover-voorbeeld; balk toont stappen; noodstopscherm rood. Telefoon (T2.6) pas na de computer.

### Fase 3 — managers en Citrep (T3.1–T3.11)
`lola/managers.py`: CLI's via `config/managers.yaml`, timeout 120 s, uitval herkennen (exitcode, quota, not logged in, unavailable) → stoel leeg + cooldown 6 u, elke aanroep in `manager_calls`. `lola/citrep.py`: score 1–5, ranglijst = gemiddelde laatste 30 oordelen (ouder dan 14 d telt half), onder 5 oordelen = N/B. Jury: 2 andere modellen, blind, nooit eigen familie, ongeldige score weigeren. Eerlijkheid (T3.10): ijkvragen, jurygewicht (te mild/streng/plat → 0,5 of 0), voorkeurscontrole (>1,5 punt verschil → waarschuwing + minder gewicht), rotatie (max 2×/week per kandidaat), harde feiten (snelheid, fouten, aanpassing nodig) wegen mee; gewichten jury 60 / feiten 25 / duim 15 uit `providers.yaml`. Stoelen: Claude = stoel 1 (plan, review), Antigravity = stoel 2 (verdelen); leeg → hoogste Citrep-invaller, bij voorkeur andere provider; beide op → top 2; na cooldown → stoel terug. Achtergrondrondjes: 6 u, max 3/dag, 07:00–23:00, niet tijdens gesprek. Tegoedwacht per manager per dag (waarschuwing op 80%). Werkvolg voor plan/code/risico: max 3 manager-aanroepen. Agents-pagina: tandwiel → Agents → bovenaan **Citrep**: scorekaart (beste eerst, per taaksoort, trend), diepgaand blad per AI, jury-controle, sitrep-blok (alleen als het bestand bestaat). `GET /api/citrep`, `GET /api/sitrep`.
**Halte 4:** scherm toont echte scores; 1 manager op cooldown → invaller verschijnt; groot werk loopt door de stoelen.

### Fase 4 — "Hey Lola" (T4.1–T4.4)
Waakwoord in deze orde testen: Vosk klein NL met woordlijst → openWakeWord eigen model → Porcupine. Noodoplossing: wereldwijde sneltoets `Ctrl+Alt+L` + knop. Waakproces (`lola/wake.py`, `start-lola.cmd`): start de server alleen als die nog niet loopt, opent het scherm, Lola zegt "Ja, ik luister.", microfoon aan; 60 s stilte → waakstand. Autostart via taakplanner, uit te zetten. Overal "Hey Lola" en "Lola", nergens "Council".
**Halte 5:** 5× handsfree "Hey Lola"; anders de sneltoets; eerlijk zeggen wat werkte.

### Fase 5 — vermogens (T5.1–T5.10)
Eerst `lola/policy.py`: `policy.mag(actie, details)` vóór elke tool, riskante acties → `approvals`-rij + kaart Goed/Nee, `data/KILL_SWITCH` of Noodstop → alles weigert, auditlog zonder sleutels. Dan geheugen (`memory` + `data/memory.md`), agenda/Drive alleen lezen, browser (Playwright MCP + extensie; nooit op Verzenden klikken), pc-besturing (`pyautogui` + `pywinauto`, cursor zichtbaar, `Ctrl+Alt+Q` stopt binnen 0,5 s), agent + skills (`data/skills/<naam>/SKILL.md`), media (T5.8), wizard "AI toevoegen" (sleutel naar `.env`, nooit in db of scherm), uitsmeerplan (max 70% per uur, lichte modus, wachtrij met reset-tijd). Lees vóór deze fase `07-VERMOGENS-EN-TOOLS.md`.
**Halte 6:** goedkeuringskaart wacht op klik; noodstop stopt; 1 pc-actie; 1 AI toegevoegd.

### Fase 6 — bewijs (T6.1–T6.3)
`uv run pytest` groen; Playwright-test; 13 stressproeven uit `09` §3 met echte uitvoer; checklist §4; `docs/bewijs/` gevuld; `README.md` met 5 installatiestappen en 1 schermafbeelding.

## Klaar als (totaal)
- `uv run pytest` groen; `start-lola.cmd` start server + proxy + waakproces; app op `http://127.0.0.1:8787`.
- Handmatige check voor de eigenaar: typen, praten, denktank, groot werk, invaller, thema wisselen, Citrep-scorekaart + diepgaand blad, goedkeuring, noodstop.
- Alles wat niet werkt of niet getest is, staat in je rapport.

---
