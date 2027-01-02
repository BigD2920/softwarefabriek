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

## 14. [Geld verdienen] Micro-PWA voor ploegenroosters + loonuren-export (freemium €0 start)
- Probleem: Bestaande ploegenrooster-apps in Google Play verstoppen export naar agenda/PDF of nacht-/weekendtoeslagen achter dure abonnementen; een offline-first PWA met €0 hosting kan eerst gratis gebruikers bewijzen vóór Google Play ($25) in beeld komt.
- Bewijs: `ideas/dossiers/gsm-app/voorstel.md` geeft voorrang aan een kleine gsm-app met eerst gratis PWA-bewijs (stopcriterium < 20 vaste gebruikers na 60 dagen).
- Oplossing: Bouw één kleine, offline PWA (HTML/JS + `localStorage` + `.ics`-export) waarmee gebruikers in 30 seconden een 2-, 3- of 4-ploegenrooster invullen en maandelijks uren/toeslagen zien; optionele eenmalige uitbreiding (PDF-maandoverzicht) pas na bewezen gebruik.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: Een klikbare PWA zonder backend draait op GitHub Pages en exporteert een geldig `.ics`-bestand voor 1 maand ploegenwerk.
- Zekerheid: waarschijnlijk

## 15. [Bestaande apps] Eén gezamenlijke `npm run check`-rooktest voor alle apps in `apps/`
- Probleem: Bij PR's op losse apps (`apps/jobhunter/`, `apps/studybuddy/`, `apps/sneakpeak/`, `apps/webshop-projectplanner/`) draaien sommige checks wel op `app/` (The Council), maar worden syntaxis- of rookfouten in `apps/` niet automatisch als één uniforme check afgedwongen.
- Bewijs: Open PR's in `BigD2920/softwarefabriek` (o.a. #607 op JobHunter) tonen dat `Samenwerkingsbewaker` en `Scripttests` draaien, terwijl elke app in `apps/` eigen losse testcommando's heeft.
- Oplossing: Voeg een klein wrapper-script `scripts/check-apps.mjs` toe dat per gewijzigde map onder `apps/<naam>/` automatisch de bestaande lokale test/rooktest draait en één duidelijke samenvatting print.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: `node scripts/check-apps.mjs --changed` herkent wijzigingen in `apps/jobhunter/` en voert de bijbehorende test met exitcode 0/1 uit.
- Zekerheid: zeker

## 16. [AI-workflow / Sitrep] Automatische 48u-vervalcheck voor `bezig:`-claims op issue #357
- Probleem: In `LEES_DIT_EERST.md` en `werkwijze/3-apps.md` geldt dat een `bezig: <naam>`-claim na 48 uur zonder commit weer vrij is, maar AI's moeten dat handmatig uitzoeken op GitHub.
- Bewijs: `LEES_DIT_EERST.md` regel 48 en `werkwijze/3-apps.md` regel 9; `scripts/sitrep.mjs` toont nu nog geen vervallen claims.
- Oplossing: Laat `scripts/sitrep.mjs` per `bezig:`-reactie op #357 de laatste commit/PR-activiteit vergelijken en vervallen claims (>48u stil) als "vrij (>48u stil)" markeren in de Sitrep (puur informatief, nooit automatisch sluiten).
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Een unit-test bewijst dat een claim ouder dan 48u zonder nieuwe commit als vervallen wordt gemarkeerd en een actieve claim (<48u) als bezet blijft staan.
- Zekerheid: zeker

## 17. [AI-workflow / Guard] Trigger `ready_for_review` en `converted_to_draft` afdwingen in `.github/workflows/guard.yml`
- Probleem: Zodra `guard.yml` `PR_DRAFT` doorgeeft aan `scripts/guard-check.sh` om draft-PR's buiten de WIP-limiet (#590) te houden, ontbreekt `ready_for_review` in `on.pull_request.types` (`[opened, edited, synchronize, reopened]`). Een draft-PR kan daardoor groen worden en na klikken op *Ready for review* zonder hercontrole de WIP-limiet omzeilen.
- Bewijs: `.github/workflows/guard.yml` regels 9–11 en reviewbevinding op PR #717 (`df5741d5e8`).
- Oplossing: Voeg `ready_for_review` en `converted_to_draft` toe aan `on.pull_request.types` in `.github/workflows/guard.yml`, en dek het met een statische workflow-check in `scripts/guard-check.test.mjs`.
- Nut 5 · Werk 1 · Risico 1
- Klaar als: `scripts/guard-check.test.mjs` faalt als `ready_for_review` of `PR_DRAFT` ontbreekt in `.github/workflows/guard.yml`.
- Zekerheid: zeker

## 18. [Launcher / Statuskaart] Klokafwijking-beveiliging (fail-closed bij toekomstige timestamps) op alle statuskaarten
- Probleem: Bij statusweergave over meerdere toestellen (laptop + pc) kan een kleine klokafwijking een toekomstige heartbeat (`heartbeatAt > now`, dus `leeftijd < 0`) opleveren. Als alleen `leeftijd > maxAgeMs` wordt gecontroleerd, wordt zo'n onbetrouwbaar tijdstip onterecht als `"vers"` gemeld.
- Bewijs: `launcher/werkploeg-ui/statuskaart.mjs` regel 18 in PR #704 (`a0b733a5bf`): `leeftijd > maxAgeMs ? "verouderd" : "vers"`.
- Oplossing: Behandel `leeftijd < 0` (buiten eventuele kleine expliciete speling) fail-closed als `"onbekend"` en voeg een vaste regressietest met geïnjecteerde `now` toe voor toekomstige timestamps in alle statuskaart- en sitrep-projecties.
- Nut 4 · Werk 1 · Risico 1
- Klaar als: Unit-tests bewijzen dat een heartbeat in de toekomst nooit `"vers"` maar `"onbekend"` teruggeeft.
- Zekerheid: zeker

## Niet nagekeken
- De privé-repo met de losse apps is hier niet geciteerd (publieke repo).
- Echte Windows- en Android-runtimegedragingen (WebView2, Ollama-installatie, Tauri pop-out vensters en echte CLI-aanroepen) zijn niet live getest in deze analyse.
- `cargo test` is niet lokaal gedraaid (geen `cargo` geïnstalleerd op deze machine; alleen docs gewijzigd).
