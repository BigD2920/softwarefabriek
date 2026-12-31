# Taakverdeling: welk werk naar welke AI

Voorstel van Perplexity (manager), 30-12-2026. Bouwt voort op [agenten.md](agenten.md) en [ploegen.md](ploegen.md). Eigenaar beslist; managers passen dit aan na elke proefronde.

## 1. Anti-burnout eerst
De managers (wie nu op de stoel zit, ook een invaller, staat in [5-managers.md](5-managers.md)) zijn het duurste en schaarste deel van de fabriek. Daarom:
1. **Een manager voert alleen zelf uit** als het (a) belangrijk en onomkeerbaar is, (b) korter is dan het uitschrijven, of (c) een nakijkbeurt is.
2. **Al het andere wordt een taakkaart** (issue met label `ai-task`, zie §3) voor een uitvoerder.
3. **Een manager leest kort:** samenvattingen en diffs, geen volledige logs. Lange lijsten via een script.
4. **Limiet in zicht** (onder 25% alleen verdelen en nakijken, onder 10% overdragen en stoppen): geen nieuw werk, overdracht in de repo, de andere manager of de beste beschikbare uitvoerder neemt over.
5. **Claude is volgens de eigenaar nog ongeveer 4 dagen weg (schatting).** Niets wacht op Claude; samenwerking met Claude pas als hij echt meedoet in een PR of issue.

**Lokale AI is een mogelijkheid, geen standaardcapaciteit** (eigenaar, 30-12-2026). Plan nooit werk dat op Ollama moet draaien.

## 2. Routering per soort werk
"Bewezen" betekent: getest in deze fabriek. Dat is voor **geen enkele** rij nog zo. De kolom "Waarom" geeft openbare benchmarks (december 2026), die zeggen iets over het model, niet over het abonnement of de instellingen van de eigenaar.

| Soort werk | Eerste keuze | Reserve | Waarom (bron, nog niet getest hier) |
|---|---|---|---|
| Moeilijke code, meerdere bestanden | Claude Code, Codex | Copilot CLI, Agy (Antigravity) | Terminal-Bench 4.1 (dec 2026): Copilot, Claude Code, Codex en Antigravity CLI aan de top |
| Gewone codetaak met duidelijke "klaar als" | Kiro, Agy, Kilo Code | OpenHands, Goose, Qwen Code | Spreiden over aparte limieten |
| Kleine fix, tekst, config | Kilo Code, Crush, Aider | Copilot CLI | Goedkoop, kort |
| Nakijken | Een AI van een **andere familie** dan de bouwer (bv. Qwen of Kimi na Claude/OpenAI) | Continue | Regel uit `skills/manager/SKILL.md` |
| Beelden, ontwerpen, mock-ups | Gemini (app of Google AI Studio) en ChatGPT | Copilot-app | Zie §2a |
| Dia's, grafieken, documenten met beeld | Gemini | ChatGPT | Nano Banana 3 leidt hier volgens BenchLeader |
| Zoeken en uitzoeken | Perplexity, Gemini | ChatGPT | |
| Denktank, kritiek | Pi, Kimi, gratis modellen | ChatGPT | Goedkoop, andere blik |
| Privézaken die niet online mogen | Ollama (lokaal), alleen als uitzondering | eigenaar zelf | Laptop wordt er erg warm van; huis-pc lukt waarschijnlijk niet |

### 2a. Is Gemini goed voor grafisch werk?
Uitgezocht in plaats van aangenomen (bronnen 30-12-2026):
- Google's beeldmodel **Nano Banana 3** (8-12-2026) staat in de top 10 van de grote ranglijsten, maar **niet bovenaan**: OpenAI's GPT Image 2.5/2.6 leidt ([LMArena via Benchmark Almanac](https://www.benchmarkalmanac.com/benchmarks/lmarena-text-to-image/), [BenchLeader](https://www.benchleader.com/leaderboards/image-generation)).
- Gemini wint wel bij **dia's, grafieken en documenten** en bij **mensen en anatomie** ([BenchLeader](https://www.benchleader.com/leaderboards/image-generation)).
- Nano Banana 3 is volgens [The AI Rankings](https://theairankings.com/best-ai-image-generator/) **gratis in de Gemini-app**; GPT Image 2.6 zit ook in gratis ChatGPT.
- **Conclusie:** Gemini is een goede, gratis keuze voor grafisch werk, vooral voor dia's, schema's en ontwerpen. Voor de mooiste losse beelden eerst ook ChatGPT proberen.

### 2b. Wat Orchestrator echt weet (laptop, 30-12-2026)
- `ao agent default` toont maar 3 vaste modellen: agy = claude-opus-5-5-high, claude-code = claude-opus-5-6, codex = gpt-6-luna. Dat is **instelling**, niet getest.
- `ao agent ls` toont alleen of een agent ingelogd lijkt, geen modellen. **Werkelijk getest: nog geen enkele.** Zie §4.

### 2c. Abonnementen van de eigenaar (31-12-2026, door hem gemeld)
| Dienst | Kosten | Gebruik |
|---|---|---|
| Claude, Perplexity | betaald | Managers: plannen, verdelen, nakijken. Zuinig |
| ChatGPT (gratis maand, einddatum nog na te vragen) | gratis tot het einde; opzeggen vóór verlenging | **Nu maximaal benutten:** Codex (ook online op de repo) voor code en nakijken, en de belangrijkste beelden. Beelden en Codex delen één limiet per 5 uur en per week ([OpenAI](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits)) |
| Google AI Pro | gratis | Gemini: veel beelden, bewerkingen, dia's en documenten. Antigravity (code) en Google Flow (video, beeld) met hogere limieten ([Google](https://support.google.com/googleone/answer/14534406?hl=en-GB)). Flow en Antigravity hebben eigen limieten. Einddatum nog na te vragen |

Jules stopt op 31-12-2026: niet meer gebruiken.

### 2d. Zo benut je de abonnementen (vaste routine)
| Werk | Wie | Hoe |
|---|---|---|
| Elke PR nakijken | Codex (ChatGPT) | Automatische review in de Codex-instellingen, of reactie `@codex review` ([uitleg](https://learn.chatgpt.com/docs/third-party/github)). Werkt pas nadat de eigenaar de repo koppelt; nog niet getest. Een manager controleert de opmerkingen |
| Code bouwen zonder laptop | Codex online | Eén `ai-task`-issue per keer, als PR |
| Beelden die in een app of de repo horen (iconen, schetsen, mascotte) | Antigravity op de laptop | Nano Banana 3 zet het bestand in het project, met een persoonlijk account ([Google](https://antigravity.google/blog/nano-banana-3/)) |
| Losse beelden met de hoogste kwaliteit | ChatGPT | Zolang de gratis maand loopt |

**Visueel werk in een app (ook iconen, mock-ups en animaties)?** Gebruik de [ontwerpbibliotheek van De Softwarefabriek](../launcher/ONTWERPBIBLIOTHEEK.md), in het bijzonder §3a voor de werkelijke skill, beschikbaarheid, quota, nul-extra-kostengate en onafhankelijke beoordeling. De actuele geverifieerde route en dit taakbewijs uit §3a gaan altijd vóór de algemene modelaanbevelingen in de tabellen hierboven; kies nooit alleen op merknaam. Inventariseer vóór iedere nieuwe ontwerpronde de gekozen referenties en hun versies via `docs/design/templates/<app-id>/index.json` zodra zo'n catalogus aanwezig is; bouw voort op die referenties in plaats van ze opnieuw te genereren. Een voorkeur is geen toestemming om de echte app te wijzigen. Het maandritme en de opname van nieuwe versies volgen de bibliotheek, niet een tweede managerregister.

## 3. Een taak goed opdelen (taakkaart)
Elke taak voor een uitvoerder bevat:
- **Soort werk** (een rij uit §2) en **voorgestelde AI** + reserve.
- **Doel** in één zin, **wat er al is**, **welke bestanden mogen**, **wat verboden is**.
- **Klaar als:** meetbaar (test groen, scherm toont X).
- **Maat:** hoogstens ongeveer 400 regels of 1 uur; groter = splitsen.
- **Afhankelijk van:** welke taak eerst klaar moet.
Na twee mislukte pogingen: taak splitsen of herschrijven, niet nog eens uitdelen.

## 4. Proefronde (eerst te doen)
Elke AI uit groep A van `agenten.md` krijgt één kleine, gratis taak van dezelfde soort. Uitkomst in een tabel: werkt / werkt niet / limiet / tijd. Pas dan wordt "eerste keuze" in §2 **bewezen**. De eigenaar start de AI's; geen betaalde stappen.

## 5. Doelarchitectuur: dit draait straks in Hey Lola
| Onderdeel | Nu (werkt) | Straks in Hey Lola (te bouwen) | Stap in BOUWPLAN |
|---|---|---|---|
| Taak aanmaken | Manager schrijft een issue | Eigenaar zegt het tegen Lola; Lola maakt de taakkaart | 4, 5 |
| Taak toewijzen | Manager kiest met §2 | Lola kiest met deze tabel en de scores | 5, 8 |
| AI starten | Eigenaar start hem (of Orchestrator) | Lola start hem via Orchestrator, na bevestiging | 1, 5 |
| Wie is bezig of op? | Sitrep en `porren.cjs` | Meekijkscherm in Lola | 7 |
| Nakijken | Andere AI via PR | Lola wijst automatisch een andere familie aan | 5 |
| Goedkeuren | Eigenaar of manager op GitHub | Met de stem, nadat Lola voorlas wat en naar wie | 4 |
| Gsm | Niet beschikbaar | Gsm-app | 10 |
Niets in de rechterkolom werkt al. Zet dit document niet om in code zonder een eigen taak per stap.
