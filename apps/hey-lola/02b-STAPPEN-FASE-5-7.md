# Hey Lola — alle bouwstappen (vervolg: fase 5, 6 en 7)

> **Let op (28-12-2026):** de app is gebouwd in Node en TypeScript, in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola). De Python-techniek hieronder is achterhaald; bouw geen tweede versie. Stand en vrije taken: [README.md](README.md).

Dit is het tweede deel van `02-STAPPEN.md`. De afspraken en de volgorde staan daar.

## FASE 5 — Vermogens, tools en geheugen

### T5.1 — Regels, goedkeuring en noodstop
- **Doel:** harde regels buiten het taalmodel om.
- **Bestanden:** `lola/policy.py`, `lola/server.py`, `web/app.js`, `tests/test_policy.py`.
- **Stappen:** lees `config/policy.yaml`. Elke tool-aanroep gaat eerst door `policy.mag(actie, details)`. Riskante acties (mail versturen, sollicitatie versturen, betalen, publiceren, verwijderen, instellingen wijzigen, repo-mergen) → `approvals`-rij + kaart in het scherm met knoppen Goed/Nee; wachten op klik. `data/KILL_SWITCH` aanwezig of knop Noodstop → alles weigert en processen stoppen. Auditlog `data/audit.log` (zonder sleutels).
- **Klaar als:** tests: mail versturen zonder goedkeuring → geweigerd; met goedkeuring → toegestaan (mock); KILL_SWITCH → alles geweigerd. Live: kaart verschijnt en wacht.
- **Maat:** M.

### T5.2 — Geheugen
- **Doel:** Lola onthoudt wat jij zegt.
- **Hangt af van:** T0.3.
- **Bestanden:** `lola/memory.py`, `tests/test_memory.py`.
- **Stappen:** "Onthoud dat …" → `memory`-tabel + `data/memory.md` (leesbaar). Bij start van een gesprek: de laatste en belangrijkste feiten (max ~10 regels) meesturen. Instellingen: lijst bekijken en verwijderen.
- **Klaar als:** test: onthouden → volgende sessie terugvinden; verwijderen werkt. Live: "Onthoud dat ik op dinsdag les heb" → volgende keer vraagt Lola ernaar.
- **Maat:** M.

### T5.3 — Agenda en Drive (alleen lezen eerst)
- **Doel:** "Lola, wat staat er vandaag in mijn agenda?"
- **Hangt af van:** T5.1.
- **Bestanden:** `tools/workspace.py`, tests met mocks.
- **Stappen:** gebruik de officiële Google Workspace MCP-servers of de lokale Google-tools (gdrive/gdocs/gsheets/gcalendar) met de login van de eigenaar. Eerst alleen lezen: agenda, Drive-zoeken, Sheets-lezen. Schrijven pas na goedkeuring (T5.1). Gmail overslaan zolang het niet gekoppeld is.
- **Klaar als:** live: agenda van vandaag in spraak + tekst. Test: schrijfactie zonder goedkeuring → geweigerd.
- **Maat:** M/L. **Onzeker:** opzet van de koppeling.

### T5.4 — Browser die invult, jij klikt op Verzenden
- **Doel:** formulieren voorbereiden in jouw eigen browser, nooit zelf versturen.
- **Hangt af van:** T5.1.
- **Bestanden:** `tools/browser.py`.
- **Stappen:** Playwright MCP met de extensie in de browser van de eigenaar. Mag: openen, lezen, velden invullen. Mag niet: op Verzenden/Verwijderen/Betalen klikken (policy blokkeert; de knop is voor de gebruiker).
- **Klaar als:** live testformulier ingevuld, niet verstuurd. Test: poging tot klikken op Verzenden → geblokkeerd + melding.
- **Maat:** M/L.

### T5.6 — Computerbesturing (de pc overnemen)
- **Doel:** Lola opent programma's, typt, klikt en leest het scherm — zichtbaar en veilig.
- **Hangt af van:** T5.1.
- **Bestanden:** `lola/tools/pc.py`, `tests/test_pc.py`, richtlijnen in `07-VERMOGENS-EN-TOOLS.md` §2.
- **Stappen:** muis/toetsen (`pyautogui`), scherm lezen (korte momentopname), vensters (`pywinauto`). Elke actie: eerst `policy.mag()`; gevaarlijke acties wachten op goedkeuringskaart. Cursor zichtbaar, nooit verborgen. Harde stop: Noodstop-knop, `Esc` 3×, `Ctrl+Alt+Q`, `data/KILL_SWITCH`. Nooit wachtwoorden typen. Schermafbeeldingen niet bewaren; enkel tekst naar een AI. Werkmap `data/werk/`.
- **Klaar als:** tests met mocks: gevaarlijke actie zonder goedkeuring → geweigerd; noodstop → gestopt. Live: "Open Kladblok en typ: Hallo Lola" lukt; `Ctrl+Alt+Q` stopt binnen 0,5 s; getypte tekst buiten werkmap vraagt eerst.
- **Maat:** M/L. **Risico:** hoog — eerst de harde stop testen, dan pas de rest.

### T5.7 — Code laten maken door andere AI's (agents) + skills en plugins
- **Doel:** Lola zet AI's aan het werk in een projectmap; jij ziet de wijziging en de test.
- **Hangt af van:** T3.2, T5.1.
- **Bestanden:** `lola/tools/agent.py`, `lola/skills.py`, `data/skills/`, `tests/test_agent.py`, `tests/test_skills.py`.
- **Stappen:** (a) Agent: kies projectmap, maak branch `lola/<taak>`, roep `claude`/`agy`/worker aan met een korte opdracht, draai de tests, toon het verschil (bestanden + testuitvoer), wacht op de klik van de eigenaar om te mergen. (b) Skills: laad mappen `data/skills/<naam>/SKILL.md` (naam, wanneer gebruiken, stappen), aan/uit per skill; een skill met gevaarlijke rechten toont die vóór toevoegen en krijgt altijd de goedkeuringskaart. (c) Skills share: toevoegen uit een map of GitHub-lijst na jouw klik. (d) "Maak hier een skill van" schrijft een `SKILL.md`.
- **Klaar als:** tests: skill laden/uitzetten; skill die mail wil → goedkeuring vereist; agent zonder goedkeuring → geen merge. Live: kleine taak in een testproject → branch + test + verschil zichtbaar, niet gemerged.
- **Maat:** M/L.

### T5.8 — Gemini Pro benutten: rapporten, afbeeldingen, video
- **Doel:** media-taken als aparte soort in de wachtrij, met resultaat in de chat.
- **Hangt af van:** T1.6, T5.1.
- **Bestanden:** `lola/tools/media.py`, `web/app.js`, `tests/test_media.py`, `data/media/`.
- **Stappen:** taaksoort `media` met keuze rapport / afbeelding / video. Route A: gratis Gemini API als die het kan (controleer). Route B: opdracht klaarzetten en openen in Gemini met de eigen login van de eigenaar; starten enkel met toestemming per taaktype. Voortgang in de activiteitenbalk. Klaar → resultaat in de chat (afbeelding of filmpje met afspeelknop) en in `data/media/` (map in `.gitignore`). Mislukt → nette melding + voorstel voor andere AI. Alles in de ledger.
- **Klaar als:** test met mocks: media-taak → klaar → pad en voorvertoning. Live: één afbeelding laten maken en in de chat zien. Video en rapport: minstens de opdracht kunnen klaarzetten; of het lukt hangt af van de limieten (**onzeker**).
- **Maat:** M/L.

### T5.9 — Wizard "AI toevoegen" + beheer van AI's, skills en plugins
- **Doel:** elke AI in de wereld toevoegen zonder code.
- **Hangt af van:** T1.6, T5.7.
- **Bestanden:** `lola/server.py` (`POST /api/providers/test`, toevoegen), `web/app.js`, `tests/test_wizard.py`.
- **Stappen:** Instellingen → AI's → "+ AI toevoegen": naam, soort (api/cli/browser/media), basis_url, sleutel (gaat naar `.env`, nooit in de database of het scherm), modellen, limieten (of leeg), proef_tot. Test-knop: één kleine vraag, toont tijd en antwoord. Daarna aan/uit. Lijst toont per AI: status, limiet vandaag, cooldown-tijd, aantal oordelen op de Citrep. Zelfde scherm voor skills en plugins (aan/uit, verwijderen met bevestiging).
- **Klaar als:** tests met mocks: toevoegen, testen (goed/fout), uitzetten. Live: één gratis AI toevoegen en er een vraag aan stellen; sleutel staat niet in de database.
- **Maat:** M.

### T5.10 — Uitsmeerplan (nooit zonder AI vallen)
- **Doel:** geen enkele AI krijgt te veel; valt er één weg, dan merk je het niet.
- **Hangt af van:** T3.2, T3.9, T1.3.
- **Bestanden:** `lola/ledger.py`, `config/providers.yaml`, `lola/antwoord.py`, `tests/test_uitsmeren.py`, richtlijnen in `07-VERMOGENS-EN-TOOLS.md` §9.
- **Stappen:** max 70% van de limiet per uur per provider; `reset_tijd` per provider tonen; bijna leeg → lichte modus (korter antwoord, geen denktank); wachtrij voor vragen als alles op is; 1× per dag een proefronde (sleutels nog geldig?); volgorde van de ladder laat zich leiden door de Citrep (zwakke AI zakt).
- **Klaar als:** tests: 70%-grens; bijna leeg → lichte modus; alles op → vraag in wachtrij + nette melding met reset-tijd; proefronde markeert een foute sleutel. Live: daglimiet tijdelijk op 5 → soepele overschakeling.
- **Maat:** M.

### T5.5 — Ochtendroutine (optioneel)
- **Doel:** één zin: "Goedemorgen Lola" → agenda + open taken + kort overzicht.
- **Hangt af van:** T5.3.
- **Klaar als:** live: antwoord in spraak binnen 15 s.
- **Maat:** S.

---

## FASE 6 — Proeven en afwerking (na alle fases)

Zie `09-TESTEN-EN-BEWIJS.md`.

### T6.1 — Testpakket compleet en groen
- **Doel:** elke module heeft tests; één commando draait alles.
- **Bestanden:** `tests/`, `scripts/test-all.sh` (of `.cmd`), `docs/bewijs/`.
- **Stappen:** controleer per taak of er een test is en of er bewijs in `docs/bewijs/` staat. Vul gaten. `uv run pytest` groen; de end-to-end Playwright-test draait mee.
- **Klaar als:** `uv run pytest` groen; elk taaknummer T0.1–T5.10 heeft een bewijsbestand.
- **Maat:** M.

### T6.2 — Stress- en duurproeven
- **Doel:** bewijzen dat Lola niet valt bij pech.
- **Bestanden:** `scripts/stress.py`, `docs/bewijs/<datum>-stress.md`.
- **Stappen:** voer de 13 proeven uit `09-TESTEN-EN-BEWIJS.md` §3 uit (of een deel als iets niet kan op deze pc; schrijf dan waarom). Meet de getallen uit de tabel. Noteer echte uitvoer.
- **Klaar als:** alle 13 proeven hebben een uitkomst (geslaagd of duidelijk gefaald met reden); de meettabel is ingevuld.
- **Maat:** L.

### T6.3 — Eindcontrole en afwerking
- **Doel:** de checklist uit `09-TESTEN-EN-BEWIJS.md` §4 afvinken.
- **Bestanden:** `docs/bewijs/<datum>-eindcontrole.md`.
- **Stappen:** loop de lijst af. Een andere AI of de eigenaar doet de tweede controle: 5 dingen zelf proberen, "GOED" of "AANPASSEN + wat". Openstaande punten worden taken. `README.md` met installatie in 5 stappen en 1 schermafbeelding.
- **Klaar als:** de checklist is afgevinkt met bewijs; er staat een korte installatiegids klaar voor de eigenaar.
- **Maat:** M.
- **Stopmoment voor de eigenaar:** echte proef: "Hey Lola", één groot werk, één thema, één goedkeuring, één pc-actie.

---

## FASE 7 — Later (niet in versie 1)

### T7.1 — Desktop maatje: keeshondje
- **Doel:** een schattig klein keeshondje op het scherm dat meeleeft met wat Lola doet (denkt, praat, wacht op goedkeuring, klaar).
- **Hangt af van:** T2.8.
- **Bestanden:** `web/pet.js`, `web/pet.css`, `tests/test_pet.js`, tekening/sprite in `web/pet/`.
- **Stappen:** klein, altijd op dezelfde plek (versleepbaar), nooit in de weg. Standen: rust, denkt, praat, wacht op jouw klik, blij, slaapt. Klik erop = statusbalk open. Aan/uit in Instellingen. **Stijl/foto's volgen later van de eigenaar**; tot dan een eenvoudige getekende versie.
- **Klaar als:** test: elke stand kiest de juiste tekening; aan/uit werkt. Live: keeshondje verandert mee met een vraag. Beweging uit bij "minder beweging".
- **Maat:** S/M. **Beslist 28-12.**

- Eigen venster-app (Tauri) in plaats van browser.
- Pipecat of LiveKit voor echt gelijktijdig gesprek en natuurlijker onderbreken.
- Echte gsm-app.
- Mail versturen (eerst voorstellen, dan goedkeuren).
- Spraakopdrachten zoals "Lola, doe alsof je stil bent tot 9 uur".
- Zie `05-IDEEEN.md`.
