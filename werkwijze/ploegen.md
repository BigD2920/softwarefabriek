# Ploegen: welke AI werkt op welk toestel

Voorstel van Perplexity (manager), op vraag van de eigenaar, 30-12-2026. Een manager kijkt hier eerst voor hij een taak uitdeelt. De eigenaar start de AI's zelf; dit overzicht geeft een manager geen directe toegang tot een toestel.

Regels voor dit document:
- Vul alleen in wat de eigenaar bevestigd heeft, of wat met bron in de repo staat.
- Onbekend = **te inventariseren**. Nooit gokken.
- Bron per toestel: een screenshot of gekopieerde lijst van de eigenaar (bijvoorbeeld uit Orchestrator). De lijst in `scripts/ploeg/porren.cjs` dient alleen om te vergelijken, niet als bewijs van wat geïnstalleerd is.
- Een wijziging gaat via een kleine PR met alleen documentatie.

Kolommen: **AI**, **Starten** (hoe de eigenaar haar opstart), **Sterk in**, **Limiet** (eigen of gedeeld, bv. alle modellen van Kilo delen er één), **Nagekeken** (datum en bron).

## Laptopploeg

Geïnventariseerd door Perplexity op 30-12-2026 via de gekoppelde laptop: alleen gelezen (programmalijst, PATH, lopende processen), niets gestart of gewijzigd. "Geïnstalleerd" betekent niet dat een AI aangemeld is of nog limiet heeft.

| AI | Soort | Starten | Sterk in | Limiet | Nagekeken |
|---|---|---|---|---|---|
| Orchestrator (Orchestrator.inc 0.16.3) | app | `%LOCALAPPDATA%\Programs\agent-orchestrator\resources\daemon\ao.exe` | AI's starten en elkaar berichten laten sturen | n.v.t. | 30-12-2026, draaide; welke AI's erin zitten: te inventariseren |
| Antigravity 2.43.1 (`agy`) | app + terminal | te inventariseren | zie 5-managers.md | te inventariseren | 30-12-2026, geïnstalleerd |
| Claude (app) en Claude Code (`claude`) | app + terminal | te inventariseren | zie 5-managers.md | te inventariseren | 30-12-2026, geïnstalleerd |
| ChatGPT/Codex (app, Store-pakket OpenAI.Codex) en `codex` | app + terminal | te inventariseren | te inventariseren | te inventariseren | 30-12-2026, geïnstalleerd |
| Copilot (app, en `copilot` via VS Code) | app + terminal | te inventariseren | te inventariseren | te inventariseren | 30-12-2026, geïnstalleerd |
| Freebuff 0.0.213 | app | eigenaar opent het programma | te inventariseren | te inventariseren | 30-12-2026, geïnstalleerd |
| Gemini (app en `gemini`) | app + terminal | te inventariseren | te inventariseren | te inventariseren | 30-12-2026, geïnstalleerd |
| Kilo 1.0.3 (`kilo`, `kilocode`) | app + terminal | te inventariseren | te inventariseren | gedeeld over alle Kilo-modellen | 30-12-2026, geïnstalleerd |
| Kiro CLI 3.14 (`kiro-cli`) | terminal | te inventariseren | te inventariseren | te inventariseren | 30-12-2026, draaide |
| OpenCode (`opencode`) | terminal | te inventariseren | te inventariseren | gedeeld over alle OpenCode-modellen | 30-12-2026, draaide |
| Cline, Aider, Qwen Code, Crush, Goose, Auggie, Command Code, Continue (`cn`), DeepSeek (`dsh`), MiMo, Pi | terminal | te inventariseren | te inventariseren | te inventariseren | 30-12-2026, op PATH |
| Ollama 0.40.26 (lokaal), model `qwen3.5:9b` | lokaal | te inventariseren | gratis, lokaal | geen online limiet | 30-12-2026, programma draaide, server antwoordde niet |

Snelkoppelingen: map `Mijn AI-apps` op het bureaublad van de laptop (30-12-2026 aangevuld met Aider, Qwen Code, Goose en Copilot CLI). Elke terminal-snelkoppeling start een PowerShell-venster met die AI; alle opdrachten bestaan op de laptop.

### In Orchestrator (laptop)

Orchestrator = **Orchestrator.inc 0.16.3** ([aoagents/agent-orchestrator](https://github.com/OrchestratorInc/agent-orchestrator)), een programma dat parallelle sessies van coding-agents opstart en bewaakt. Bron: `ao agent ls` op 30-12-2026 (alleen gelezen, niets gestart). "Authorized" is wat Orchestrator zelf meldt; **niemand heeft een taak gedraaid**, dus aantoonbaar bruikbaar is nog geen enkele.

| Status volgens Orchestrator | AI's |
|---|---|
| Geïnstalleerd, aangemeld (authorized) | Agy (Antigravity), Autohand, Codex, Continue, Crush, Goose, Kilo Code, Kimi, Kiro, OpenHands, Pi, Qwen Code |
| Geïnstalleerd, ingesteld maar niet nagekeken | Aider, Claude Code, Gemini CLI, MiMo Code, Tau |
| Geïnstalleerd, aanmelding onbekend | Amp, Auggie, Cline, GitHub Copilot, Cursor, DeepSeek, Droid, Kimchi, MiniMax Code, OMP, Open Interpreter, OpenCode, Mistral Vibe |
| Geïnstalleerd, moet nog aanmelden | Command Code |
| Niet geïnstalleerd voor Orchestrator | Freebuff (wel als losse app), Perplexity, en andere uit de catalogus |

Te inventariseren: welke AI's echt een taak afwerken (proefopdracht zonder kosten, door de eigenaar gestart).

## Huis-pc-ploeg

| AI | Starten | Sterk in | Limiet | Nagekeken |
|---|---|---|---|---|
| Orchestrator | `C:\Program Files\agent-orchestrator\resources\daemon\ao.exe` | AI's starten en elkaar berichten laten sturen | n.v.t. | Pad volgens `skills/manager/STARTEN.md`; welke AI's erin zitten: te inventariseren |
| Overige AI's | te inventariseren | te inventariseren | te inventariseren | te inventariseren |

## Gsm-ploeg

| AI | Starten | Sterk in | Limiet | Nagekeken |
|---|---|---|---|---|
| AI's op de gsm | te inventariseren | te inventariseren | te inventariseren | te inventariseren |

De gsm-app van Hey Lola is nog niet gebouwd; aansturing via de gsm is dus nog niet beschikbaar.

## Nog te doen
1. Eigenaar stuurt per toestel een screenshot of lijst (laptop, huis-pc, gsm).
2. Een manager vult de tabellen in en zet de datum bij **Nagekeken**.
3. Online diensten die op elk toestel werken (bv. Google AI Studio) zet je bij het toestel waar de eigenaar ze gebruikt.
