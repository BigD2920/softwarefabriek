# Hey Lola — plan en architectuur

> **Let op (28-12-2026):** de app is gebouwd in Node en TypeScript, in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola). De Python-techniek hieronder is achterhaald; bouw geen tweede versie. Stand en vrije taken: [README.md](README.md).

Datum: 28-12-2026. Bron: de woorden van de eigenaar (28-12), het Gemini-rapport "The Council: Technische Architectuur…" (27-12-2026) en de eerdere plannen in `voice-werkplek-bouwplan.md`.
Labels: **zeker** = officiële bron of de eigen woorden van de eigenaar. **volgens rapport** = uit het Gemini-rapport, niet zelf nagekeken. **onzeker** = niet getest. **onbekend** = weet ik niet.

## 1. Wat de eigenaar wil

- Nieuwe app, nieuwe start. Los van The Council en Job Hunter. (zeker)
- De app heet **Lola**. Het codewoord is **"Hey Lola"**. (zeker)
- "Hey Lola" laten zeggen → het programma start op, opent het scherm en begint meteen een stemgesprek, zonder toets. (zeker, ontwerp)
- **Altijd twee managers**: Claude en Antigravity. Zij overzien, verdelen en controleren. (zeker)
- **Zijn die op**, dan neemt de gratis AI met de hoogste score op de **Citrep** over. (zeker, ontwerp)
- **Citrep** = het scorebord. AI's geven elkaar **constant** scores. (zeker, de woorden van de eigenaar)
- Daarna een **werkvolg**: gratis AI's doen het werk. (zeker)
- Alles gratis, behalve de abonnementen van de twee managers. (zeker)
- Lokaal: 8 GB RAM, grafische kaart wordt te warm. Geen groot lokaal taalmodel. (zeker)
- Bouwpakket moet zo klaar zijn dat gratis bouwer-AI's het zelfstandig afwerken en mergen. (zeker)

## 2. Wat Lola doet (5 dagelijkse situaties)

1. **"Hey Lola"** → app open, Lola zegt "Ja, ik luister." → jij praat → antwoord in spraak en tekst.
2. **Simpele vraag**: "Wat is de hoofdstad van Peru?" → 1 gratis model, direct antwoord.
3. **Mening of vergelijking**: "Geef me 3 meningen over X en vat samen." → denktank: 3 gratis AI's + 1 samenvatter.
4. **Groot of riskant werk**: "Zoek 3 vacatures en zet ze klaar." → stoel 1 plant, stoel 2 verdeelt, workers doen het, manager controleert. Versturen wacht op jouw klik.
5. **Manager op**: "Lola, wat is mijn agenda vandaag?" terwijl Antigravity op is → de invaller (hoogste Citrep-score) neemt de stoel en handelt af. Het scherm toont "invaller actief".

## 3. Architectuur (5 lagen, naar het Gemini-rapport, aangepast)

```
[JIJ: spraak "Hey Lola" ── microfoon]
              │
              ▼
  0. WAAKPROCES (lokaal, licht)        "Hey Lola" → start server + opent scherm
              │
              ▼
  1. STEM & SCHERM (browser-pagina + FastAPI)
     STT lokaal (faster-whisper) → tekst     TTS lokaal (Piper nl_BE) → stem
     Scherm: praten, chat, ranglijst, managers, goedkeuringen
              │
              ▼
  2. LOLA-RONDE (router)
     regels (<50 ms) + snel gratis model → simpel | denktank | groot werk
              │
              ├──► 3A. TWEE STOELEN (managers)
              │        Stoel 1: Claude (plan, review)
              │        Stoel 2: Antigravity (verdelen, uitvoer)
              │        leeg? → INVALLER = hoogste Citrep-score
              │
              ├──► 3B. GRATIS POOL (workers + denktank)
              │        via LiteLLM-proxy: Groq, Google AI Studio, OpenRouter :free
              │        Ollama alleen als laatste redmiddel (uit door default)
              │
              └──► 3C. CITREP (scorebord)
                       elke taak: 2 andere AI's geven blind een score
                       achtergrondrondjes houden de scores vers
              │
              ▼
  4. REGELS, GEHEUGEN EN TOOLS (lokaal)
     policy.yaml + goedkeuringskaart + auditlog + KILL_SWITCH
     SQLite lola.db (gesprekken, gebruik, scores, goedkeuringen) + memory.md
     later: Google Workspace, browser met jouw klik (Playwright)
```

## 4. Gekozen techniek (en waarom)

| Laag | Keuze | Waarom | Zekerheid |
|---|---|---|---|
| Taal | Python 3.12 via `uv` | Eén commando installeert alles; meeste AI-tools zijn Python; goede Windows-steun | zeker |
| Scherm | Kleine eigen webpagina, geserveerd door FastAPI (lokaal, poort 8787) | Geen extra platform; werkt ook op de telefoon via huis-wifi; snel te bouwen | zeker |
| Failover-router | **LiteLLM Proxy** op `127.0.0.1:4000`, gepind (LTS `1.108.35` of `1.115.1`) | Bewezen failover, limieten, cooldown, één OpenAI-eindpunt | volgens rapport; versiepin i.v.m. veiligheidslekken |
| Router "simpel of groot" | Regels eerst, daarna een snel gratis model met vast JSON-antwoord | < 1 seconde; werkt ook als model faalt | ontwerp |
| Gratis providers | Groq (kort/snel), Google AI Studio (lang, 1M tokens), OpenRouter `:free` (overloop) | Volgens rapport: gratis limieten in dec 2026 | volgens rapport, **controleer bij bouwen** |
| Niet gratis meer | Cerebras en Mistral | Volgens rapport: Cerebras enkel $5 promo (kaart nodig), Mistral blokkeert gratis API met 402 | volgens rapport, onzeker |
| Managers | Lokale CLI's met de eigen login van de eigenaar: Claude Code (`claude`) en Antigravity (`agy`) | Abonnement, geen betaalde API-sleutel | **onzeker**: of `agy`/`claude` headless zo mogen en werken, moet getest |
| STT | Lokaal `faster-whisper` (small, int8, CPU) als hoofd; Groq Whisper als terugval voor lange stukken | Gratis, privé, geen daglimiet; ~1 GB RAM | volgens rapport deels; snelheid op deze pc **onzeker** |
| TTS | **Piper**, stem `nl_BE-nathalie-medium` (Vlaams) | Gratis, licht, stabiel op Windows | volgens rapport, onzeker |
| Extra TTS | Kyutai Pocket TTS v4 (NL) | Natuurlijker, maar enkel via Python-server | volgens rapport, optioneel |
| Geheugen | SQLite (WAL) `data/lola.db` + `data/memory.md` | Simpel, geen server | zeker |
| Waakwoord | Eigen licht proces; volgorde testen: Vosk klein NL met woordlijst → openWakeWord eigen model → Porcupine → noodoplossing: sneltoets | "Hey Lola" bestaat niet kant-en-klaar | **onbekend of het lukt** |
| Browser-tools (fase 5) | Playwright MCP + browser-extensie | Vult formulieren in jouw eigen browser, jij klikt op Verzenden | volgens rapport |
| Pc-besturing (fase 5) | `pyautogui` + `pywinauto` + schermlezen | Nodig voor programma's buiten de browser; altijd zichtbaar en met harde stop | onzeker op deze pc |
| Media (fase 5) | Gemini Pro (rapport, afbeelding, video) | Sterkte van het abonnement van de eigenaar; deels via eigen login | onzeker wat gratis API kan |
| Skills & plugins (fase 5) | `SKILL.md`-mappen + `mcp_servers.json` | Open vorm; andere AI's kunnen skills bijdragen | zeker als ontwerp |

**Niet doen in versie 1:** Open WebUI (grote extra laag, eigen scherm is beter), Pipecat (te veel installatie; later eventueel), A2A-sdk, LangGraph/CrewAI, betaalde API-sleutels, grote lokale taalmodellen, The Council-code knippen en plakken (alleen ideeën overnemen), echte mails of sollicitaties versturen.

**Vermogens (fase 5, zie `07-VERMOGENS-EN-TOOLS.md`):** pc-besturing (`pyautogui` + `pywinauto`, altijd zichtbaar, harde stop) · browser (Playwright MCP + extensie in de eigen browser van de eigenaar, nooit op Verzenden klikken) · code laten maken door `claude`/`agy`/workers in een projectmap op een eigen branch · media via Gemini Pro (rapport, afbeelding, video; deels onzeker) · skills, plugins en MCP (incl. "skills share") · elke AI toevoegen via sjabloon en wizard · gratis periodes en aanbiedingenwacht · uitsmeerplan zodat Lola nooit zonder AI valt.

**Scherm en thema's (zie `08-SCHERM-EN-THEMAS.md`):** één scherm: boven Lola + project, midden het gesprek, onder de activiteitenbalk met gekleurde bolletjes (klik = details), één tekstvak + microfoon. Home, Sessies, Projecten en Instellingen (onderaan). Thema's met hover-voorbeeld, o.a. Lola, Papier en Dennenbos.

**Testen (zie `09-TESTEN-EN-BEWIJS.md`):** de bewijsregel, 13 stressproeven, meetdoelen en een eindchecklist. Geen taak is af zonder bewijs.

## 5. Mappenstructuur

```
hey-lola/
├── pyproject.toml              # Python 3.12 + vaste pakketten (uv)
├── uv.lock
├── .env.example                # namen van sleutels; .env staat in .gitignore
├── start-lola.cmd              # start server + LiteLLM + waakproces
├── config/
│   ├── litellm.yaml            # aliassen lola-fast, lola-long, lola-private + volgorde
│   ├── providers.yaml          # gratis providers, limieten, ladder
│   ├── managers.yaml           # stoelen, CLI-opdrachten, cooldowns, rollen
│   └── policy.yaml             # harde regels, goedkeuringen, kill switch
├── lola/
│   ├── __main__.py             # start alles
│   ├── server.py               # FastAPI: /api/chat, /api/stem, /api/citrep, /api/status, /api/goedkeuring
│   ├── router.py               # kiest: direct | denktank | groot werk
│   ├── pool.py                 # gratis modellen vragen (via LiteLLM), denktank
│   ├── ledger.py               # gebruik, limieten, cooldowns (tabel usage/cooldown)
│   ├── managers.py             # twee stoelen, CLI aanroepen, invaller
│   ├── citrep.py               # scores, ranglijst, jury, achtergrondrondjes
│   ├── policy.py               # regels, goedkeuring, auditlog, KILL_SWITCH
│   ├── memory.py               # gesprekken en feiten
│   ├── voice/stt.py            # lokaal STT + Groq-terugval
│   ├── voice/tts.py            # Piper (en optioneel Pocket TTS)
│   ├── wake.py                 # "Hey Lola" luisteraar
│   ├── activiteit.py           # tijdlijn voor de kleurbolletjes
│   ├── providers.py            # providerlijst uit providers.yaml
│   ├── skills.py               # SKILL.md-lader
│   └── tools/                  # pc, browser, agent, media, workspace
├── web/                        # index.html, app.js, style.css, themes.js
├── themes/                     # themapakketten (Lola, Papier, Dennenbos, …)
├── tools/                      # koppelingen (agenda/Drive, browser)
├── ideeen/                     # voorstellen van AI's
├── docs/bewijs/                # bewijs per taak
├── data/                       # lola.db, memory.md, audit.log, skills/ (niet in git)
└── tests/                      # test per module
```

## 6. Datamodel (`data/lola.db`, SQLite WAL)

| Tabel | Kolommen |
|---|---|
| `messages` | id, sessie, rol (jij/lola), tekst, model, tijd |
| `sessies` | id, titel, project, aangemaakt, laatst |
| `projecten` | id, naam, context (3 regels), tijd |
| `usage` | id, provider, model, taaksoort, tokens_in, tokens_out, gelukt, foutcode, tijd |
| `cooldown` | provider, tot (tijdstip) |
| `tasks` | id, vraag, soort, status, stoel1, stoel2, uitvoerder, antwoord, tijd |
| `stappen` | id, taak_id, wat, wie, tool, status, kleur, begin, duur, details |
| `scores` | id, taak_id, beoordelaar, kandidaat, taaksoort, criterium, score (1-5), tijd |
| `approvals` | id, actie, details, status (wacht/goed/nee), tijd |
| `memory` | id, sleutel, waarde, tijd |
| `manager_calls` | id, stoel, gelukt, foutcode, tijd |

## 7. Scheiding van The Council en Job Hunter

- **Lola is een aparte app.** Eigen map (`apps/hey-lola/`), eigen code, eigen database. (beslist 28-12)
- Geen imports, geen gedeelde bestanden, geen gedeelde database met The Council of Job Hunter. (ontwerp)
- **De repo is de publieke repo van The Council.** De plannen en de app staan onder `apps/hey-lola/`, zodat elke AI die via The Council binnenkomt kan meebouwen. (beslist 28-12)
- **Later** verhuist alles naar de nieuwe repo **De Softwarefabriek** (alle apps samen). Tot dan: gewone werkwijze van de Console. (beslist 28-12)
- Overgenomen **ideeën** (geen code): limietteller met ladder, goedkeuringskaart, ranglijst/scorebord, lokale spraak-naar-tekst op de pc, thema's met hover-voorbeeld.
- De oude console blijft gewoon bestaan. Jij kunt beide gebruiken. Lola start alleen via "Hey Lola", de sneltoets of de snelkoppeling.

## 8. Beslist op 28-12-2026 (zie `BESLISSINGEN.md`)

1. **Citrep**: scorebord waar AI's elkaar scores geven; de twee beste nemen de stoelen over als Claude of Antigravity weg zijn. (beslist)
2. **Telefoon**: hoort erbij, na de computer. (beslist)
3. **Repo**: publiek; plannen en app onder `apps/hey-lola/` in de repo van The Council. (beslist)
4. **Waakwoord**: sneltoets is altijd aanwezig en is de noodoplossing als "Hey Lola" niet lukt. (beslist)
5. **Achtergrondrondjes**: alleen als de pc aan staat, tussen 07:00 en 23:00, en niet tijdens een gesprek. (zoals voorgesteld)
6. **Desktop maatje**: een schattig keeshondje, later (fase 7). Foto's en stijl volgen. (beslist)

**Nog te testen (geen beslissing nodig):** de manager-CLI's met de login van de eigenaar en of dat mag; of "Hey Lola" lokaal lukt; wat de gratis Gemini API met beeld en video kan; of de gratis limieten uit het rapport nog kloppen.

Zie ook `05-IDEEEN.md` en `06-OPDRACHT-VOOR-BOUWER.md`.
