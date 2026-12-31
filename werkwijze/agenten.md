# Agenten van De Softwarefabriek: wie doet wat

Voorstel van Perplexity (manager), 30-12-2026. Bron: inventaris van de laptop (`ploegen.md`) en `ao agent ls` in Orchestrator. **Rollen zijn voorstellen**, geen bewezen sterktes: geen enkele agent heeft hier al een proeftaak gedraaid.

## Hoe het samenhangt
- **De Softwarefabriek is het geheel.** De repo `softwarefabriek` bevat de regels, plannen en het werk van The Council (dezelfde repo, alleen hernoemd). Hey Lola heeft een eigen code-repo, `HeyLola`.
- **Orchestrator-project "Softwarefabriek"** bevat sinds 30-12-2026 beide repo's (`softwarefabriek` en `HeyLola`). Elke agent die je daar start, kan dus aan beide werken.
- **Managers** (actuele bezetting in [5-managers.md](5-managers.md)) verdelen het werk via issues en PR's. **Uitvoerders** hieronder doen het werk. De eigenaar start de agents.

## A. Beschikbaar: aangemeld volgens Orchestrator (laptop)
| Agent | Voorgestelde rol | Inzet |
|---|---|---|
| Codex | Bouwer: code, tests | Middelgrote codetaken |
| Agy (Antigravity) | Bouwer, meerdere taken, browser | Grotere taken met tests |
| Kiro | Bouwer met plan en specificatie | Nieuwe functies van nul |
| Kilo Code | Bouwer, kleine taken (limiet gedeeld over alle Kilo-modellen) | Snelle fixes |
| Qwen Code | Bouwer, nakijker (andere familie) | Review van code van Claude/OpenAI |
| Goose | Bouwer, scripts en automatisatie | Werk in de ploegmap |
| Crush | Bouwer, kleine taken | Lichte taken |
| Continue | Nakijker, uitleg | Review, documentatie |
| Kimi | Nakijker (andere familie), lange documenten | Plannen nalezen |
| OpenHands | Bouwer die zelf test en draait | Taken met duidelijke "klaar als" |
| Pi | Denktank, kritiek | Ideeën en kritiek |
| Autohand | Bouwer | Te testen met een proeftaak |

## B. Geïnstalleerd, aanmelding niet nagekeken
Claude Code (manager-reserve, zuinig), Gemini CLI (zoeken, beeld, review), Aider (kleine gerichte diffs), MiMo Code, Tau.

## C. Geïnstalleerd, aanmelding onbekend of nodig
Amp, Auggie, Cline, GitHub Copilot, Cursor, DeepSeek, Droid, Kimchi, MiniMax Code, OMP, Open Interpreter, OpenCode (`opencode-v2` in de scorebord, limiet gedeeld), Mistral Vibe. Command Code: moet aanmelden.
Eerst nagaan of ze gratis werken; pas daarna een rol geven.

## D. Buiten Orchestrator
| Agent | Waar | Rol |
|---|---|---|
| Freebuff | losse app op de laptop, werkt via GitHub | Invaller en uitvoerder (`buffy`) |
| Ollama + `qwen3.5:9b` | lokaal, laptop | Alleen uitzondering (laptop wordt warm, huis-pc lukt niet); niet inplannen. Zie [taakverdeling.md](taakverdeling.md) |
| ChatGPT/Codex-app, Claude-app, Copilot-app, Gemini-app | laptop | Gesprekken met de eigenaar |
| Google AI Studio, Gemini via school | online | Beeld en ontwerp (abonnement niet nagekeken) |
| Perplexity | cloud, gekoppelde laptop | Manager; in Orchestrator niet geïnstalleerd |

## Nog te koppelen (niet doen zonder akkoord)
- Freebuff en Perplexity binnen Orchestrator (staan op "needs install").
- Huis-pc en gsm: nog te inventariseren (`ploegen.md`).

## Aanbevelingen
1. **Proefronde zonder kosten:** de eigenaar start bij elke agent uit A één klein, gratis taakje; een manager zet de uitkomst hier (werkt / werkt niet / limiet).
2. **Nakijken over families heen:** werk van Claude laten nakijken door Qwen of Kimi, en omgekeerd.
3. **Limieten spreiden:** Kilo- en OpenCode-modellen delen elk één limiet; tel ze als één agent.
4. **Oude Orchestrator-projecten:** "The Council" en "Hey Lola" staan er nog apart. Ze blijven tot de eigenaar beslist ze te verwijderen; nieuw werk start in "Softwarefabriek".
