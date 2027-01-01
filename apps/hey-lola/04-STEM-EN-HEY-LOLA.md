# Hey Lola — stem en "Hey Lola"

Datum: 28-12-2026. Bron: Gemini-rapport (27-12-2026), eerdere plannen, en `docs/VOICE_ARCHITECTURE_DECISION.md` van The Council (alleen als idee).
Labels: **volgens rapport** = niet zelf nagekeken. **onzeker** = niet getest. **onbekend** = weet ik niet.

## 1. De stempelus (eenvoudig en stevig)

```
microfoon (browser) → opname (WAV/WebM) → POST /api/stem/stt
   → lokaal faster-whisper (small, int8, CPU, taal nl)   [terugval: Groq Whisper]
   → tekst → router → antwoord
   → Piper nl_BE-nathalie-medium → audio → browser speelt af
```

Waarom geen Pipecat in versie 1: Pipecat is krachtig, maar vraagt meer installatie en een eigen transportlaag. **Volgens rapport** is Pipecat de keuze voor maximale controle, maar voor één gebruiker is een simpele opname-lus sneller klaar en makkelijker te testen. Pipecat of LiveKit kan later (fase 7).

**Eigenschappen:**
- Audio wordt **nooit** bewaard. Na de omzetting weg.
- Microfoon staat **uit** tot "Hey Lola", de knop Praten, of een sneltoets.
- Eén lokaal taalmodel tegelijk (8 GB RAM). `faster-whisper small` int8 gebruikt ± 1 GB RAM. **Volgens rapport**.
- Lokaal eerst, omdat het gratis en privé is en geen daglimiet heeft.
- Groq Whisper als terugval bij lange opnames (> 30 s) of als lokaal faalt. **Volgens rapport** gratis: 10 verzoeken/min, 100 per dag, 30 min/uur, 2 u/dag (sinds 14-12-2026), en korte clips tellen als minstens 10 s. **Controleer bij bouwen.**
- Voorleesstem: Piper `nl_BE-nathalie-medium` (Vlaams) of `nl_NL-alex-medium`. **Volgens rapport** gratis, licht en stabiel. Onzeker hoe natuurlijk het klinkt; test het.
- Kyutai Pocket TTS v4 (NL) is een optie later: natuurlijker, maar enkel via Python-server. **Volgens rapport**.

**Doelen (meten, niet aannemen):**
- Stilte tot antwoord: < 3 s voor een korte vraag (zonder modeltijd van grote taken).
- Eerste audio: < 2 s na de tekst van het antwoord.
- Onderbreken: stopt audio binnen 0,3 s.

## 2. Het codewoord "Hey Lola"

**Wat de eigenaar wil:** "Hey Lola" zeggen → het programma start op → scherm open → meteen stemgesprek. Geen toets.

**Stand van zaken:** er bestaat geen kant-en-klaar gratis waakwoord voor "Hey Lola". **Onbekend of het op deze pc betrouwbaar lukt.** Daarom testen we in deze orde (T4.1):

### (a) Vosk klein Nederlands model met een woordlijst — eerste keuze
- Klein, draait op CPU, ondersteunt een beperkte woordlijst (grammar), zodat het alleen op "hey lola" en "lola" reageert.
- Model: `vosk-model-small-nl-0.22` (± 40 MB). **Volgens mij, niet nagekeken.**
- Test: 20× zeggen op 1–3 m; tellen hoe vaak het werkt en hoeveel valse treffers per uur.

### (b) openWakeWord met eigen model — tweede keuze
- openWakeWord is gratis en licht. "Hey Lola" moet je zelf trainen (met gegenereerde stemmen). **Onzeker hoe makkelijk dat in 2026 is.**
- Test hetzelfde als (a).

### (c) Porcupine met eigen trefwoord — derde keuze
- Gratis persoonlijke sleutel, eigen trefwoord. **Controleer de voorwaarden.**

### Noodoplossing: sneltoets of knop
- Wereldwijde sneltoets (bv. Ctrl+Alt+L) of een knop op het bureaublad die hetzelfde doet: scherm open + gesprek start.
- Dit is geen mislukking. Zeg het duidelijk aan de eigenaar en laat het werken. Het waakwoord kan later altijd nog.

**Regels voor het waakproces:**
- Alleen het waakproces luistert. De gespreksmicrofoon staat uit tot de treffer.
- Niets opslaan, niets versturen. Audio blijft op de pc.
- Weinig verbruik: streefwaarde < 5% CPU en < 500 MB RAM. Meet het.

## 3. Opstarten

1. Windows Taakplanner start `start-lola.cmd` verborgen bij aanmelden (T4.3).
2. `start-lola.cmd` start: LiteLLM-proxy (4000), de Lola-server (8787) en het waakproces.
3. Bij "Hey Lola": scherm openen (browser in app-venster, of Edge `--app=http://127.0.0.1:8787`), pagina zegt "Ja, ik luister." via stem, gesprekslus start.
4. 60 s stilte → terug naar waakstand.
5. Alles uitzetten: knop in de app of `data/KILL_SWITCH`.

## 4. Wat Lola zegt (vaste stemteksten, kort)

| Moment | Tekst |
|---|---|
| Na "Hey Lola" | "Ja, ik luister." |
| Aan het denken (lang) | "Even denken." |
| Alle AI's op | "Alle gratis AI's zijn even op. Ik probeer het om {tijd} opnieuw." |
| Manager op, invaller doet het | "Claude is even op. {naam} neemt over." |
| Iets riskants | "Dit moet jij eerst goedkeuren. Kijk op het scherm." |
| Klaar | kort antwoord, daarna stilte |
| Stoppen | "Tot straks." |

## 5. Scherm (indeling, simpel)

- **Boven:** "Hey Lola" + statusbalk.
- **Midden:** gesprek (tekstballonnen), onderaan tekstvak en knop **Praten** (groot).
- **Knoppen:** Stop (breekt stem af), Noodstop (klein, rood).
- **Tabs:** Gesprek · Ranglijst · Managers · Instellingen.
- **Instellingen:** spreeksnelheid, stem, stilte-pauze, achtergrondrondjes aan/uit, grens manager-aanroepen, autostart aan/uit, geheugen bekijken/verwijderen.

## 6. Risico's

| Risico | Kans | Wat we doen |
|---|---|---|
| "Hey Lola" lukt niet betrouwbaar | middel | noodoplossing sneltoets; later opnieuw proberen |
| Lokaal STT traag op deze pc | middel | meten; dan `base`-model of Groq-terugval |
| `agy` of `claude` CLI werkt niet headless | middel | invaller doet het werk; meld het aan de eigenaar |
| Gratis limieten kloppen niet meer | hoog | limieten in `providers.yaml`; bij 429 direct cooldown; controleer maandelijks |
| 8 GB RAM te krap met STT + TTS tegelijk | laag/middel | STT-model en TTS-stem niet tegelijk laden als het te veel is; meet |
| Verwarring met The Council | laag | nieuwe app, eigen map, geen gedeelde bestanden |
