# Deep Research-prompt: gratis stem-werkplek met AI-managers

Datum: 27-12-2026. Plak alles tussen de lijnen in Gemini Deep Research.

---

Je bent een technisch onderzoeksassistent. Maak een diepgaand, bronnenonderzoek naar het beste **gratis** ontwerp voor een persoonlijke AI-werkplek op een **Windows-pc met 8 GB RAM**. Vandaag is 27 december 2026. Gebruik alleen bronnen van de laatste 3 maanden als het over prijzen, limieten of functies gaat. Zet bij elke bewering de datum waarop je de bron bekeek.

## Mijn situatie
- Ik woon in België en werk in het Nederlands. Mijn spraak is Nederlands.
- Ik heb een betaald abonnement op Google AI Pro (Gemini) en gebruik daarnaast Claude en de Antigravity-app/CLI als "managers" voor code en review.
- Mijn tegoed bij Gemini, Antigravity, Claude, Grok en ChatGPT is vaak op. ChatGPT werkt bij mij niet tot 18 januari. Ik wil daarom een ontwerp waarbij ik **nooit zonder AI val**.
- Alles moet gratis blijven, behalve de 2 managers (Claude en Antigravity).
- Mijn pc heeft 8 GB RAM en een grafische kaart. Lokaal draaien van grote modellen wil ik vermijden.
- Ik werk aan een publieke GitHub-repo (the-council) met regels: eigen branch, nooit zelf mergen, niets versturen of betalen zonder mijn goedkeuring, geen persoonsgegevens in de repo.

## Het ontwerp dat ik nu heb (beoordeel het)
1. **Voice & UI:** een lokale web-app of desktop-app. Microfoon -> spraak-naar-tekst (Groq Whisper) -> denktank -> tekst-naar-spraak (Edge TTS of Kokoro). Praten in het Nederlands, live zien wat de AI's doen.
2. **Router:** beslist in minder dan 1 seconde of een taak simpel is (naar gratis workers) of complex/riskant (naar een manager).
3. **Managers:** Claude voor kwaliteit, architectuur en review. Antigravity voor ops, parallelle taken en browsen.
4. **Gratis denktank:** OpenRouter free-modellen, Groq, Cerebras, Google AI Studio en lokaal Ollama als laatste redmiddel, met automatische failover.
5. **Gedeelde tools en geheugen:** MCP-servers voor Google Drive/Sheets/Gmail, Playwright of Steel voor formulieren, GitHub, en een lokale SQLite-database voor gesprekken, taken en kosten.
6. **Codewoord:** ik zeg "Hey <codewoord>" en de app start zelf en begint meteen een stemgesprek, zonder toetsenbord.

## Onderzoek dit, punt per punt
1. **Spraak-naar-tekst gratis:** Wat zijn de actuele gratis limieten van Groq Whisper (en alternatieven zoals Deepgram, AssemblyAI, ElevenLabs Scribe of een lokaal Whisper-model) voor Nederlands? Wat is realistisch voor 1 gebruiker die enkele uren per dag praat?
2. **Tekst-naar-spraak gratis in het Nederlands:** Edge TTS, Kokoro, Piper of een andere optie. Wat klinkt goed, is gratis en werkt op Windows?
3. **Spraak-bibliotheek:** Is Pipecat de beste keuze voor deze opzet, of zijn er eenvoudigere alternatieven (bv. LiveKit Agents, Vocode, of een simpele browser-oplossing)? Wat is de minste installatiewerk op Windows?
4. **Gratis modellen met failover:** Geef per aanbieder de gratis limieten van december 2026: Groq, Cerebras, OpenRouter (free), Google AI Studio (Gemini API gratis laag), Mistral, GitHub Models. Welke zijn het meest geschikt voor Nederlands, code, samenvatten en redeneren? Hoe stel je failover in met LiteLLM of OpenRouter? Mag je gratis tegoed gebruiken voor een persoonlijke assistent die andermans Gmail en Drive leest (privacyvoorwaarden, o.a. EU/ETA-regels)?
5. **Router:** Welke methode is het beste om in minder dan 1 seconde te beslissen "simpel of manager nodig": een klein gratis model, regels, of een combinatie? Geef concrete voorbeelden.
6. **Tegoedbewaking:** Hoe kun je als externe app het tegoed van Claude en Antigravity zien of inschatten? Kan dat met een abonnement, of alleen met de API (betaald per gebruik)? Welke gratis alternatieven zijn er om een limiet te voorspellen en op tijd over te schakelen?
7. **Codewoord op Windows:** Welke gratis, lokale opties bestaan er voor wake-word-detectie (bv. openWakeWord, Porcupine, Snowboy)? Kan dat op 8 GB RAM? Hoe start je daarna automatisch een app en een gesprek?
8. **MCP-tools:** Welke MCP-servers bestaan er in december 2026 voor Google Drive/Sheets/Gmail, GitHub en browsen (Playwright/Steel)? Welke zijn gratis, welke zijn betrouwbaar, en welke risico's kleven eraan (tokens, rechten, per ongeluk versturen)?
9. **Veiligheid en regels:** Hoe bouw je in dat niets verstuurd, betaald of gepubliceerd wordt zonder een klik van mij? Beste praktijken voor een publieke repo zonder persoonsgegevens of sleutels.
10. **Eenvoud:** Wat kan ik het beste als eerste bouwen, zodat ik binnen 1 avond of 1 weekend iets werkends heb? Wat kan wachten?

## Wat ik van je rapport verwacht
- Een korte samenvatting met je **eindadvies** (max 10 regels).
- Een tabel met alle gratis opties: wat, limiet, taal (NL ja/nee), moeite om in te stellen, bron + datum.
- Een concreet voorstel voor de 4 fases (worker-pool met failover; stem-voorkant; managers koppelen; MCP-tools) met per fase: wat je bouwt, welke tools, hoeveel tijd, en wat het risico is.
- Een lijst met **onzekerheden en tegenstrijdige bronnen**.
- Zeg duidelijk wanneer je iets niet zeker weet. Gok niet en vul niets aan.
- Geen code schrijven; alleen advies en bronnen.

---
