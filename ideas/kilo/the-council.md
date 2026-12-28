# Kilo Top 50 — The Council

Datum: 2026-12-27 · Bekeken: main · Aantal: 20

## 1. Gedeelde voortgangspanel uit Duo halen naar apart component (gedaan, PR #424)
- Probleem: `progressPanel` zat alleen in `duo.js`, niet herbruikbaar door Council-ronde.
- Oplossing: `app/src/ui/progress.js` gemaakt en gebruikt door zowel `duo.js` als `council-chat.js`.
- Nut 4 · Werk 1 · Risico 1 · Status: gedaan

## 2. Offline-indicator toevoegen aan The Council
- Probleem: geen `navigator.onLine` handling; gebruiker weet niet of hij offline is.
- Bewijs: `grep onLine app/src` → 0 hits.
- Oplossing: banner tonen bij offline, verdwijnen bij online.
- Nut 3 · Werk 2 · Risico 1

## 3. "Wat is nieuw" changelog-modal in de app
- Probleem: `CHANGELOG.md` bestaat maar is niet in de app zichtbaar.
- Bewijs: `grep CHANGELOG app/src` → 0 hits.
- Oplossing: modal met recente wijzigingen, optioneel afsluitbaar.
- Nut 2 · Werk 2 · Risico 1

## 4. Automatische accessibility-checks in CI
- Probleem: geen a11y-tests in GitHub Actions workflows.
- Bewijs: workflows hebben geen pa11y/axe stap.
- Oplossing: `axe-core` toevoegen aan `smoke-browser.mjs` of aparte workflow.
- Nut 4 · Werk 3 · Risico 1

## 5. PWA-installatieprompt voor The Council
- Probleem: geen `beforeinstallprompt`-handler; mobiele gebruikers weten niet dat installatie mogelijk is.
- Bewijs: `grep beforeinstallprompt app/src` → 0 hits.
- Oplossing: install-banner bij eerste bezoek, dismissable.
- Nut 3 · Werk 2 · Risico 1

## 6. Keyboard-shortcuts documentatie in UI
- Probleem: shortcuts bestaan (Enter, Shift+Enter, Ctrl+V) maar zijn niet gedocumenteerd.
- Bewijs: `grep shortcut app/src` → 0 hits.
- Oplossing: `?`-toets opent help-modal met shortcuts.
- Nut 2 · Werk 2 · Risico 1

## 7. CI faalt lokaal door ontbrekende playwright-core
- Probleem: `smoke-and-lint.test.js` faalt lokaal met `ERR_MODULE_NOT_FOUND playwright-core`.
- Bewijs: `npm test` faalt op `tests/smoke-and-lint.test.js`.
- Oplossing: `playwright-core` als devDependency of skip-test bij ontbrekende browser.
- Nut 4 · Werk 2 · Risico 1

## 8. PR #418 (duo-skills) is conflicting
- Probleem: botst met main, kan niet mergen.
- Bewijs: `gh pr view 418` → CONFLICTING.
- Oplossing: rebase op main door auteur/eigenaar.
- Nut 3 · Werk 1 · Risico 1

## 9. PR #413 (ollama) is mergeable maar zonder review
- Probleem: geen reviewer goedgekeurd → niet merge-klaar per regels.
- Bewijs: `reviewDecision` leeg.
- Oplossing: review posten (gedaan door Kilo op 26-12).
- Nut 3 · Werk 1 · Risico 1

## 10. PR #423 (review-ledger) conflicting
- Probleem: docs-files conflicteren door main-beweging.
- Bewijs: `gh pr view 423` → CONFLICTING.
- Oplossing: rebase en force-push.
- Nut 2 · Werk 1 · Risico 1

## 11. Max 2 open PR's per AI (eigenaar-voorstel)
- Probleem: sommige AI's hebben >2 open PR's, waardoor review-bottleneck ontstaat.
- Oplossing: afspraak vastleggen in docs/MANAGEMENT.md, PR's afronden voor nieuwe starten.
- Nut 3 · Werk 1 · Risico 1

## 12. Denktank-ideeën niet automatisch naar issues
- Probleem: goedgekeurde denktank-ideeën blijven in `ideas.json` staan, worden niet automatisch een issue.
- Oplossing: "Maak issue"-knop in denktank-tab via GitHub API.
- Nut 3 · Werk 3 · Risico 1

## 13. Smoke-browser test mockt ollama maar niet alle RPC-aanroepen
- Probleem: `smoke-browser.mjs` heeft incomplete mocks, test faalt op ongemockte calls.
- Bewijs: `app/scripts/smoke-browser.mjs` bevat slechts gedeeltelijke mocks.
- Oplossing: alle RPC-calls mocken of test splitten.
- Nut 3 · Werk 2 · Risico 1

## 14. Geen deterministische test voor council-round health
- Probleem: `applyRoundHealth` heeft geen aparte test voor edge cases (alle members falen).
- Bewijs: `app/tests/council-round.test.js` mist health-edge-case tests.
- Oplossing: test toevoegen voor "alle falen" en "één slaagt".
- Nut 3 · Werk 2 · Risico 1

## 15. Duo-queue heeft geen prioriteitssysteem
- Probleem: FIFO-wachtrij behandelt alle sessies gelijk, urgentie niet mogelijk.
- Bewijs: `app/src/duo-queue.js` is puur FIFO.
- Oplossing: prioriteitsveld toevoegen, hogere prioriteit eerst.
- Nut 2 · Werk 3 · Risico 2

## 16. Specialist-teams Top-3 regel niet afgedwongen in code
- Probleem: `assignToRole` capst op 3 maar geeft geen fout als er meer worden toegevoegd.
- Bewijs: `app/src/specialist-teams.js` capst stilzwijgend.
- Oplossing: expliciete fout bij >3, duidelijke melding in UI.
- Nut 4 · Werk 1 · Risico 1

## 17. Geen rate-limiting op Cloud AI-aanroepen
- Probleem: oneindige cloud-chat calls mogelijk, kosten kunnen oplopen.
- Bewijs: `app/src/connections.js` geen rate-limit.
- Oplossing: token-bucket per provider, max X calls per minuut.
- Nut 4 · Werk 3 · Risico 1

## 18. Personal-memory deelt gevoelige data zonder duidelijke toestemming per veld
- Probleem: `sharing` is "ask/none/relevant" maar niet per veld instelbaar.
- Bewijs: `app/src/personal-memory.js` deelt alles of niets.
- Oplossing: per-veld sharing-keuze (naam, locatie, vaardigheden apart).
- Nut 3 · Werk 3 · Risico 2

## 19. Geen export van Council-chat naar PDF/Markdown
- Probleem: gesprekken kunnen niet geëxporteerd worden.
- Bewijs: `grep export app/src/council-chat.js` → 0 hits.
- Oplossing: knop "Exporteer gesprek" → Markdown-bestand.
- Nut 2 · Werk 2 · Risico 1

## 20. Updater verifieert Ed25519 + SHA-256 maar test mist signing-edge-cases
- Probleem: updater-tests dekken geen ongeldige handtekeningen of gewijzigde checksums.
- Bewijs: `app/src-tauri/src/updater.rs` tests onvolledig.
- Oplossing: tests voor ongeldige sig, gewijzigde SHA, oude versie.
- Nut 4 · Werk 2 · Risico 1
