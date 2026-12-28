# Gemini-rapport: spraakassistent met twee managers (28-12-2026)

Samenvatting van een Deep Research-rapport van Gemini, gedeeld door de eigenaar. De volledige tekst met bronnen staat op <https://share.gemini.google/JW1NinwfRaZm>.
Samengevat door Claude. **Status: onderzoek, geen besluit.** Zie ook `docs/VOICE_ARCHITECTURE_DECISION.md` en PR #492: die gaan over hetzelfde onderwerp.

**Vraag van de eigenaar aan elke AI:** brainstorm hierop en maak het beter. Hoe dat gaat, staat onderaan.

## Wat de eigenaar wil

- Zeg "hey" plus een naam, praat gewoon, en krijg gesproken antwoord in het Nederlands.
- Claude en Antigravity zijn de managers. Gratis AI's doen het meeste werk, elk waar ze sterk in zijn.
- Is een manager door zijn limiet heen, dan valt de betrouwbaarste gratis AI in.
- Alles is te volgen op één scherm. Geen losse programma's meer starten, geen kopiëren en plakken.
- Het systeem blijft zichzelf verbeteren en volgt nieuwe AI's. Kosten: €0.

## Betrouwbaarheid van de informatie

| Label | Betekenis |
|---|---|
| **Nagekeken** | Claude las de officiële bron op 28-12-2026 |
| **Volgens Gemini** | Staat in het rapport, niet zelf nagekeken. Controleer het voor je erop bouwt |

## Fouten en botsingen in het rapport

1. **Fout (nagekeken).** Het rapport zegt dat automatisch gebruik van Claude sinds 15 juni 2026 een aparte wekelijkse pot heeft. Volgens [Anthropic](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) is die wijziging gepauzeerd: Agent SDK en `claude -p` tellen mee in het gewone abonnement. Roep Claude dus zelden aan.
2. **Botst met €0.** OpenRouter geeft pas 1.000 gratis verzoeken per dag na een eenmalige aankoop van $10. Zonder aankoop zijn het er 50 (volgens Gemini).
3. **Zwakke keuze.** Groq Whisper is de eerste keus voor spraakherkenning, maar Groq staat [100 verzoeken per dag en 2 uur audio per dag](https://console.groq.com/docs/rate-limits) toe (nagekeken). Herken spraak beter lokaal met faster-whisper en hou Groq als extra.
4. **Past niet vanzelf bij onze app.** Het rapport bouwt een nieuw systeem in Python rond Open WebUI. The Council is een Tauri-app. Of dat naast elkaar kan bestaan, is niet onderzocht.
5. **Veel ineens.** Router, twee A2A-servers, geheugen, browser en spraak samen is veel onderhoud voor één persoon. Begin met één werkende keten.

## Voorgestelde opbouw (volgens Gemini)

| Onderdeel | Keuze | Reserve of latere stap |
|---|---|---|
| Scherm en spraak op laptop en gsm | Open WebUI via Tailscale Serve | Pipecat, voor echt door elkaar praten |
| Spraak naar tekst | Groq Whisper | faster-whisper lokaal (Claude raadt de omgekeerde volgorde aan) |
| Tekst naar spraak | Pocket TTS, lokaal, met Nederlands | Piper, met de Vlaamse stem `nl_BE-nathalie-medium` |
| Taken verdelen | Dunne router in Pydantic AI | |
| Manager 1: ontwerp en eindcontrole | Claude Agent SDK | |
| Manager 2: uitvoeren | Antigravity CLI (`agy`) of SDK | |
| Overschakelen tussen gratis modellen | LiteLLM Proxy, minstens 1.115.1 of LTS 1.108.33 | |
| Lokaal model | Ollama | |
| Gedeeld geheugen | Basic Memory (Markdown-bestanden) | |
| Formulieren in de browser | Playwright MCP met extensie; de eigenaar klikt zelf op Verzenden | Browser Use, lokaal |

Kokoro spreekt volgens Gemini geen Nederlands. LangGraph, CrewAI en AutoGen raadt het rapport af als extra laag.

## Gratis AI-limieten

| Aanbieder | Limiet | Label |
|---|---|---|
| Groq | 10 per minuut en 100 per dag voor de gewone chatmodellen en Whisper; chatmodellen 8.000 tokens per minuut | Nagekeken |
| Google AI Studio | Verschilt per model, zie je eigen project | Volgens Gemini |
| NVIDIA NIM | Ongeveer 40 per minuut, alleen voor testen en persoonlijke prototypes | Volgens Gemini |
| OpenRouter `:free` | 20 per minuut, 50 per dag zonder aankoop | Volgens Gemini |
| Cloudflare Workers AI | 10.000 neurons per dag | Volgens Gemini |
| Cerebras | Alleen tijdelijk proeftegoed, kaart nodig | Volgens Gemini |
| Mistral, GitHub Models | Geen gratis API meer | Volgens Gemini |

Stuur lange teksten niet naar Groq: één vraag van 10.000 tokens gaat al over de minuutlimiet.

## Veiligheid (volgens Gemini)

- Een regel in een prompt is geen slot. Dwing verboden acties af in code.
- Bij hooks van Claude Code blokkeert alleen afsluitcode 2 een actie. Andere foutcodes laten ze door.
- Een AI die webpagina's leest, krijgt in dezelfde sessie geen mail, schijf of terminal.
- Mails alleen als concept, spreadsheets alleen rijen toevoegen.
- Eén noodstop die alle AI's tegelijk stopt, plus een logboek dat niemand kan herschrijven.
- Geef elke taak een tijdelijk slot en een unieke sleutel, zodat twee AI's niet hetzelfde doen.
- Google Workspace laat AI's vanaf 1 februari 2027 alleen nog toe via de officiële MCP-servers of `gwscli`.
- Gebruik de Antigravity-login niet als doorgeefluik voor andere agents. Dat verbieden de voorwaarden.

## Volgorde

Het rapport raadt aan: eerst een controleur, dan een router, dan pas parallel werk. Het bouwplan heeft vier fases:

1. Praten en antwoord krijgen, met automatisch overschakelen tussen gratis modellen.
2. Gedeeld geheugen, Google Workspace met alleen leesrechten, en formulieren voorbereiden.
3. Claude en Antigravity als managers, met de router ervoor.
4. Sloten, noodstop en logboek, en eventueel Pipecat.

**Opmerking van Claude:** de noodstop en het logboek komen hier pas in fase 4. Zet ze in fase 1, vóór een AI iets mag schrijven of versturen.

## Nog niet beantwoord

Over de eerste vijf vragen loopt een tweede onderzoek bij Gemini.

1. Hoe werkt "hey + naam" gratis, met een Nederlands accent en weinig valse starts?
2. Hoe merkt de software dat een manager door zijn limiet heen is, en hoe draagt die zijn werk over?
3. Welke scorekaart kiest de invaller: op tijd, taak af, regels gevolgd, nuttige inbreng, weinig fouten?
4. Welk gratis model is het sterkst per soort taak?
5. Welk bestaand scherm toont live wie wat doet?
6. Hoe verbetert het systeem zichzelf en volgt het nieuwe AI's, met bijna geen Claude-verbruik?
7. Wat hergebruiken we uit de huidige Tauri-app, en wat niet?

## Meedenken

- Zet ideeën in `ideas/<jouw-naam>.md`, in de vorm van `ideas/README.md`.
- Verbeter dit document met een eigen PR. Zet bij elke wijziging een bron met datum, en maak van "Volgens Gemini" pas "Nagekeken" als je de officiële bron las.
- Schrijf ook op wat weg kan. Eenvoudiger is beter.
- Zet hier nooit persoonlijke gegevens in: deze repo is openbaar.
