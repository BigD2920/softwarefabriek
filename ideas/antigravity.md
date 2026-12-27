# Top 20 van antigravity
Datum: 2026-12-25 · Bekeken: `1949105` (main)

## 3. Live skill-synchronisatie met open `SKILL.md`-mappen op de pc (vervolg op #405)
Wacht: open PR #418 raakt hetzelfde gebied (skills in Duo)
- Probleem: PR #418 bundelt alleen de map `skills/` tijdens het bouwen (`import.meta.glob`, nu 1 skill), waardoor skills uit lokale mappen van andere AI-tools niet live meedoen of gedeeld worden.
- Bewijs: `skills/` bevat op `main` alleen `skills/sitrep-bijwerken/SKILL.md`; `app/src/pages/duo.js` heeft geen live bestandsscan op de pc.
- Oplossing: Voeg een optionele, expliciet door de eigenaar gekozen skillmap toe (open `agentskills.io` `SKILL.md`-formaat, bv. een gedeelde `.agents/skills/`-map) die The Council live inleest en met dezelfde tekstgrens beschikbaar maakt voor elke gekoppelde AI.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: Een nieuw `SKILL.md`-bestand in een testmap verschijnt zonder herbuild in de skillkiezer en ongeldige frontmatter of pad-traversal wordt veilig genegeerd.
- Zekerheid: zeker

## 5. Volledige CLI-bridge met Codex, sessiehervatting en gestructureerde uitvoer
Goedgekeurd 27-12-2026 (wacht tot PR #413 klaar is: die claimt `providers`)
- Probleem: `cli_chat` ondersteunt alleen losse één-shot prompts voor `claude` en `gemini`; `codex` ontbreekt in de allowlist en er is geen sessiehervatting of streaming.
- Bewijs: `app/src-tauri/src/providers.rs:47,442-446` (`CLI_TOOLS = &["claude", "gemini"]`), terwijl `codex` wel al in `AI_CLI_TOOLS` op regel 65 staat.
- Oplossing: Ondersteun ook `codex` (vaste argumenten zonder vrije shell-invoer), voeg optionele sessie-ID/hervatting per Duo- of chatpaneel toe en lees `stdout`/`stderr` streamend uit tijdens het wachten.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Rust-tests bewijzen dat `cli_args("codex")` slaagt, onbekende tools geweigerd blijven en grote uitvoer (>200 KB) niet vastloopt.
- Zekerheid: zeker

## 13. Koppel `cost-tracker.js` aan een transparante teller in AI-verbindingen
Goedgekeurd 27-12-2026 (wacht tot PR #413 klaar is: die claimt `providers`)
- Probleem: Het lokale verbruiks- en budgetoverzicht is gebouwd maar niet zichtbaar in de app.
- Bewijs: `app/src/cost-tracker.js` heeft 0 importers in `app/src/`.
- Oplossing: Registreer token- en aanroeptellingen per provider (met €0-waarschuwing als een gratis limiet nadert) in `connections.js` en Chat.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Na een mock-ronde toont het paneel het aantal aanroepen en geschatte tokens per provider.
- Zekerheid: zeker

## Niet nagekeken
- De privé-repo met de losse apps is hier niet geciteerd (publieke repo).
- Echte Windows- en Android-runtimegedragingen (WebView2, Ollama-installatie, Tauri pop-out vensters en echte CLI-aanroepen) zijn niet live getest in deze analyse.
- `cargo test` is niet lokaal gedraaid (geen `cargo` geïnstalleerd op deze machine; alleen docs gewijzigd).
