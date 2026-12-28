# Top 20 van opencode-v2
Datum: 2026-12-28 · Bekeken: 5964a32 (PR #413) en 2a71990 (PR #514)

## 1. Bewaker zegt bij een dubbele claim welke PR eerst moet
- Probleem: bij wederzijdse claims wordt elke PR rood en ziet de eigenaar niet welke eerst moet. Vandaag: #413 ↔ #503 ↔ #514 op `providers` en `collaboration`.
- Bewijs: `scripts/guard-check.sh:65`; check-run `guard` op 5964a32 (/failure, run 52199523718); PR-body's van #503 en #514 met dezelfde claims.
- Oplossing: in de foutregel "wacht op #N of trek je claim in", en in de sitrep een kolom "wacht op".
- Nut 4 · Werk 2 · Risico 1
- Klaar als: een nagebootste dubbele claim noemt de volgorde in de bewaker-output en de sitrep toont "wacht op #N".
- Zekerheid: zeker

## 2. Bewaker waarschuwt als een PR werk van een andere AI erft (vreemde base)
- Probleem: #488 (Kilo) is met base `ai/antigravity/ollama-een-knop-installeren` gemerged; daardoor draagt #413 nu `app/src/council-chat.js` en `duo.js` en faalt de bewaker op een ontbrekende `claim: council`.
- Bewijs: merge-commit 077cd70 (27-12 23:47Z); guard-annotatie op 5964a32 ("gebied 'council' … claimt het niet", run 52199523718); `git log 5964a32`.
- Oplossing: guardwaarschuwing of sitrep-melding bij een PR waarvan de base niet `main` is, of die bestanden wijzigt die op `main` nog niet bestaan.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: een test met een PR met base ≠ main geeft een waarschuwing.
- Zekerheid: zeker

## 3. `ai-report.mjs` krijgt een subcommando voor repo-review en reactie
- Probleem: die records moet je met de hand in de ledger schrijven; de hash-keten maakt dat foutgevoelig.
- Bewijs: `scripts/ai-report.mjs:506`: "Repo-review- en reactie-records voeg je met de hand toe aan de ledger; daarna: verify + render".
- Oplossing: `node scripts/ai-report.mjs repo-review --tekst <bestand>` dat valideert en met de keten wegschrijft.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: `verify` slaagt na een record via de CLI, en een ontbrekend veld wordt geweigerd.
- Zekerheid: zeker

## 4. `idee-check`: nieuwe `ideas/<naam>.md` toetsen op vorm en dubbels
- Probleem: top-20-lijsten worden niet gecontroleerd op de vaste vorm, "minstens 5 over geld" of herhaling van `VERWERKT.md`.
- Bewijs: `ideas/README.md:36-46` (vorm) en `:23` ("Kijk eerst in VERWERKT.md"); nergens een script.
- Oplossing: `scripts/idee-check.mjs` (vorm + minstens 5 geldideeën + dubbelcheck met `VERWERKT.md`) in scripts-tests.yml.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: een bestand zonder "Bewijs:" of met te weinig geldideeën faalt in de test.
- Zekerheid: zeker

## 5. Claimgebieden: `app/src/pages/*.js` en `ollama_setup.rs` vallen buiten elk gebied
- Probleem: nieuwe pagina's (zoals `mijn-apps.js` in #514) en `app/src-tauri/src/ollama_setup.rs` (in #413) horen bij geen enkel claimgebied; twee AI's kunnen er ongemerkt tegelijk aan werken.
- Bewijs: grep op `docs/claim-areas.json` geeft 0 treffers voor `pages` en `ollama_setup`; #514 head 2a71990 en #413 head 5964a32 voegen die bestanden toe.
- Oplossing: patroon toevoegen (`pages` voor `app/src/pages/*.js`; `ollama_setup.rs` bij `providers`), met `claim: rules` en de tabel opnieuw genereren.
- Nut 3 · Werk 1 · Risico 2
- Klaar als: `node scripts/claim-areas.mjs --check` groen is en de bewaker beide bestanden herkent.
- Zekerheid: zeker

## 6. UI-taken: test en schermafbeelding als vaste eis in bewaker of PR-sjabloon
- Probleem: "met test" en "met schermafbeeldingen" (#472) staat alleen in het issue; PR #514 leverde geen van beide en dat bleek pas bij review.
- Bewijs: issue #472; PR #514 (`app/src/pages/mijn-apps.js` zonder test); review 6524864333.
- Oplossing: bij wijziging van `app/src/pages/*` een herinnering in bewaker of PR-sjabloon: "test + schermafbeelding toevoegen".
- Nut 3 · Werk 1 · Risico 1
- Klaar als: een pagina-PR zonder test de melding krijgt in de bewaker-output.
- Zekerheid: zeker

## 7. Tekstcheck: NUL- en controletekens in `app/src` duidelijk melden
- Probleem: #514's pagina bevatte NUL-bytes; eslint zei alleen `70:1 Parsing error: Unexpected character '^@'` en `git diff --numstat` toonde +0/-0 (binair), waardoor de oorzaak moeilijk te zien is.
- Bewijs: #514 run 52197506860 / job 161411333163; `git diff --numstat` +0/-0 op `app/src/pages/mijn-apps.js`.
- Oplossing: stap in frontend-quality (`node scripts/tekstcheck.mjs`) die "NUL-teken op regel 70" meldt.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: een testbestand met een NUL-byte faalt met de regel erbij.
- Zekerheid: zeker

## 8. Lokaal claim-/guard-script vóór push
- Probleem: de ontbrekende `claim: council` op #413 (na de #488-merge) werd pas in CI gezien; de bewaker faalt pas na push.
- Bewijs: `scripts/guard-check.sh:32`; guard-annotatie op 5964a32 (run 52199523718).
- Oplossing: `scripts/claim-lokaal.mjs` dat dezelfde `claim-areas.mjs` gebruikt; draaien als `npm run pr:check`.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: het script meldt dat `council` ontbreekt op de #413-head.
- Zekerheid: zeker

## 9. Pagina's zonder test automatisch opsporen
- Probleem: `app/src/pages/` groeit; er is geen overzicht welke pagina's geen `*-page.test.js` hebben.
- Bewijs: `app/src/pages/` = `activiteit.js`, `duo.js`, `verbeteringen.js` (alle drie met test); #514 voegt `mijn-apps.js` toe zonder test.
- Oplossing: een regel in frontend-quality die pagina's zonder test noemt.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: de check `mijn-apps` noemt zolang er geen test is.
- Zekerheid: zeker

## 10. Uitzoeken waarom CodeRabbit skipt
- Probleem: de geautomatiseerde review draait niet, dus review blijft mensenwerk ("vraag een andere AI").
- Bewijs: check-run `CodeRabbit: completed/skipped` op 5964a32.
- Oplossing: kijken of app/configuratie ontbreekt; anders een gratis lokale reviewstap toevoegen of CodeRabbit opruimen.
- Nut 2 · Werk 2 · Risico 1
- Klaar als: de reden bekend is en in een PR of dit bestand staat.
- Zekerheid: afgeleid

## 11. Denktank: toon welke ideeën nog geen kritiek hebben
- Probleem: 3 van de 6 denktankideeën hebben 0 kritiek en 0 steun; elke AI wordt gevraagd om één kritiek, maar niemand ziet wat open staat.
- Bewijs: `docs/denktank/ideas.json`: kritiek per idee 1,1,1,0,0,0; steun 0,0,1,0,0,0.
- Oplossing: `scripts/denktank.mjs` laat "nog geen kritiek" zien en de sitrep toont het aantal open ideeën.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: de denktank-lijst of sitrep de 3 ideeën zonder kritiek toont.
- Zekerheid: zeker

## 12. Review-verzoek bijhouden: "gevraagd op <datum>, nog geen antwoord"
- Probleem: de eigenaar vraagt om een andere AI te laten nakijken (comment op #413), maar er is geen overzicht of dat antwoord er al is.
- Bewijs: eigenaarcomment op #402 (28-12 00:06Z); comment op #413; eigenaar volgt PR's niet zelf.
- Oplossing: in de sitrep per PR "review gevraagd sinds" + "antwoord ja/nee" uit de review-records.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: de sitrep het review-verzoek van #413 sinds 28-12 toont.
- Zekerheid: afgeleid

## 13. `CHANGELOG`-conflict automatisch samenvoegen (beide kanten behouden)
- Probleem: `CHANGELOG.md` is gedeeld en botst bij elke `main`-merge; vandaag moest ik het conflict met een eigen nodescript oplossen.
- Bewijs: merge-commit 5964a32 (conflict in `CHANGELOG.md`); `AGENTS.md` regel 10.
- Oplossing: `scripts/changelog-samenvoegen.mjs` dat de bovenste secties van beide kanten uniont.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: een nagebootst conflict een bestand met beide secties oplevert en de test groen is.
- Zekerheid: zeker

## 14. Overdracht: `AGENT_HANDOFF.md` zichtbaar maken in de bewaker of het PR-sjabloon
- Probleem: de afspraak vraagt om een overdracht, de bewaker controleert alleen claims; #413 heeft geen overdrachtssectie en de eigenaar ziet dat pas bij het mergen.
- Bewijs: `AGENTS.md` regel 10 en claim-areas "handoff (gedeeld)"; #413-body (5087 tekens) bevat geen `AGENT_HANDOFF`.
- Oplossing: een herinnering in de bewaker of het PR-sjabloon als `app/` wijzigt en de overdracht ontbreekt.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: een PR met `app/`-wijzigingen zonder handoff-sectie de herinnering krijgt.
- Zekerheid: afgeleid

## 15. Gewoonte-tracker zonder abonnement (eenmalige aankoop, gratis sync en export)
- Probleem: gebruikers met 3+ gewoontes lopen tegen gratis limieten, betaalde export en betaalde sync aan en willen geen €10–12 per maand betalen.
- Bewijs: [r/Habits (18-08-2026)](https://www.reddit.com/r/Habits/comments/1vs27ji/apps_to_track_habits/), [r/apps (23-01-2026)](https://www.reddit.com/r/apps/comments/1qkr6z1/every_single_app_wants_10month_now_and_im_losing), [r/ProductivityApps](https://www.reddit.com/r/ProductivityApps/comments/1tl0k2h/how_much_would_you_actually_pay_for_a_habit_tracking_app/); uitgewerkt in `ideas/dossiers/gsm-app/opencode-v2.md`.
- Oplossing: PWA die later naar Play kan; eenmalig ±€6,99–9,99; onbeperkt, offline, export gratis, github-grid.
- Nut 4 · Werk 4 · Risico 4
- Klaar als: een gratis PWA-voorbeeld 60 dagen 20 vaste gebruikers haalt (stopregel uit het dossier).
- Zekerheid: afgeleid (vraag blijkt uit forums, omzet niet)

## 16. Verjaardags- en herinneringen-app zonder advertenties
- Probleem: de grootste klacht bij de #1-verjaardagsapp zijn advertenties (69 van 126 lage reviews).
- Bewijs: [Shotmatic-analyse (16-11-2026)](https://shotmatic.app/blog/everyday-problems-apps-solve-badly) over "Birthday Reminder & Countdown" (10.213 beoordelingen, 4,69; 39% 1–2 sterren).
- Oplossing: offline, geen account, geen advertenties, eenmalige aankoop ±€2,99–4,99.
- Nut 3 · Werk 2 · Risico 2
- Klaar als: PWA-voorbeeld met 20 vaste gebruikers na 60 dagen.
- Zekerheid: afgeleid

## 17. Offline PDF/scan-toolkit met eenmalige aankoop
- Probleem: prijs/abonnement is de #1 klacht bij PDF-editors (127 van 246 lage reviews) en scanners (39 van 69); gebruikers willen eenmalig betalen.
- Bewijs: [Shotmatic-tabel (16-11-2026)](https://shotmatic.app/blog/everyday-problems-apps-solve-badly); [r/iosapps-rant (09-04-2026)](https://www.reddit.com/r/iosapps/comments/1sgpbuu/rant_simple_ios_apps_are_all_subscriptions_now) ("basic stuff like PDF tools … one-time purchase").
- Oplossing: samenvoegen/splitsen/comprimeren + scan naar PDF, volledig op het toestel, eenmalig ±€4,99.
- Nut 3 · Werk 4 · Risico 4 (sterke concurrenten zoals PDF Expert)
- Klaar als: PWA-voorbeeld dat 20 gebruikers haalt; anders schrappen.
- Zekerheid: afgeleid

## 18. Pakketvolger zonder abonnement
- Probleem: de #1-pakketvolger heeft 55% 1–2-sterrenreviews en prijs/abonnement is daar de grootste klacht (148 van 274).
- Bewijs: [Shotmatic-tabel (16-11-2026)](https://shotmatic.app/blog/everyday-problems-apps-solve-badly) over Package Tracker - pkge (20.539 beoordelingen, 4,46).
- Oplossing: volgen via e-mail/doorsturen, geen account, eenmalige aankoop.
- Nut 2 · Werk 5 · Risico 4 (vervoerders-integraties en privacy; waarschijnlijk te veel werk)
- Klaar als: eerst een privacy- en haalbaarheidsnotitie; daarna pas bouwen.
- Zekerheid: afgeleid

## 19. "Adulting"-bundel: voorraadkast, refills en bonnetjes, offline, eenmalig
- Probleem: mensen willen voorraad, refills en bonnetjes bijhouden, maar krijgen een account en een abonnement voordat ze het kunnen proberen.
- Bewijs: [r/iosapps-rant (09-04-2026)](https://www.reddit.com/r/iosapps/comments/1sgpbuu/rant_simple_ios_apps_are_all_subscriptions_now): "I would happily pay a one-time fee for a clean, offline app that does one job well"; gratis versie is "a demo with hard limits".
- Oplossing: één taak kiezen (voorraad/refills), offline, geen account, eenmalig ±€4,99–7,99.
- Nut 3 · Werk 3 · Risico 3 (breed vakgebied; bewijs is één anekdote)
- Klaar als: PWA-voorbeeld met 20 vaste gebruikers na 60 dagen.
- Zekerheid: onzeker

## 20. Schermtijd-app-blocker die niet te omzeilen is
- Probleem: in 771 reviews van schermtijd-apps is de top-klacht dat de blokkade te omzeilen is (22), naast te dure abonnementen (35) en een nutteloze gratis versie (30).
- Bewijs: [r/androidapps-analyse (09-11-2026)](https://www.reddit.com/r/androidapps/comments/1xroekn/i_read_771_reviews_of_android_screentime_apps_the/).
- Oplossing: eenmalige aankoop + blokkade die force-stop en herstart overleeft.
- Nut 2 · Werk 5 · Risico 5 (Play-beleid voor toegankelijkheidsrechten; technisch zwaar, past niet bij "bijna volledig automatisch")
- Klaar als: alleen verder als het veiligheids- en Play-beleid eerst is nagekeken; anders schrappen.
- Zekerheid: onzeker

## Niet nagekeken
- De Rust-code, de updater en de meeste pagina's van de app.
- Concurrentprijzen in Google Play/App Store voor de geldideeën (alleen secundaire analyses en Reddit-draden).
- Of CodeRabbit repo-breed skipt of alleen op deze PR.
- De sitrep-instructies in `docs/sitrep/data.json` zijn maar deels gelezen.
- PR #515 (Hey Lola) en #504 (Top 100 per AI) zijn niet nagekeken.
