# JobHunter — standalone native preview

Afzonderlijke Windows- en Android-app-identiteit in bestaande JobHunter-map. Gebouwde lokale UI, geen webadres-wrapper of externe WebView-login. Hergebruikt de actuele eigenaar-kaarten, vier thema's en zoek-/vergelijklogica. Deze preview werkt standaard **ontkoppeld**. Gebruik uitsluitend de expliciet gemarkeerde, fictieve demonstratie totdat aparte native OAuth-registraties en een private Apps Script API-executable veilig zijn geprovisioneerd en getest. Geen echte data, geen credentials, geen extra Google-rechten, geen trackerwrites. Bestaande private webapp blijft ongewijzigd.

Doel van dit PR: echte native buildartefacten, lokale native levenscyclus, veilige read-only IPC en vier onderscheidende layouts. Zie de afzonderlijke native OAuth/distributie-audit voor de nog noodzakelijke machtigingen en tests. Geen automatische productie-installatie, release of merge.

## Bouwen / eigen installatie

```bash
cd apps/jobhunter/standalone
npm ci
npm test
npm run build
npm run tauri -- icon ../app/icon.svg
# Windows (met Rust stable en WebView2):
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri -- build
# Android (JDK17, SDK36, NDK28.2.13676358, Rust aarch64-linux-android):
npm run tauri -- android init --ci
npm run tauri -- icon ../app/icon.svg
# Zie CI: verifieer gegenereerde compile/targetSdk en gebruik beschikbare SDK36.
npm run tauri -- android build --apk true --debug --target aarch64
```

De PR-workflow **JobHunter standalone preview (Windows + Android)** voert het lokale broncontract, owner-tests, Rust-grenstests en op Windows een echte lokale Chromium-proef met uitsluitend fictieve data uit. Installeerbare Windows NSIS (.exe)/MSI en Android ARM64 debug-APK zijn uitsluitend PR-artefacten met korte bewaartijd. Geen store/ondertekende stabiele release, auto-update of publiek downloadkanaal. Windows vereist juiste WebView2/MSVC prerequisites; Android debug-APK vraagt handmatige installatie op ARM64 en heeft géén stabiele productiesleutel/updategarantie. Pinning van npm CLI/Playwright komt uit het bestaande repo-lockbestand; Cargo.lock dient na succesvolle native build uit het buildartefact te worden vastgelegd en opnieuw gecontroleerd voor reproduceerbare release.

Optionele lokale browserproef: na `npm ci`, zet `CHROMIUM_PATH` naar een echt geïnstalleerde Chromium/Chrome en voer `node test/native.browser.cjs` uit. Dit checkt de **lokale webview-inhoud**, niet installatie, Windows runtime, Android hardwareback, echte OAuth of synchronisatie. Handmatige native acceptatie: start de geïnstalleerde app, bevestig eigen taakbalk/app-identity zonder browserchrome; controleer vier thema's en mobiel 360/390 + desktop 1440, master/detail, toegankelijke tab Gegevens/Conceptbrief, favorieten/vergelijking max twee, Android systeemterug sluit dossier/keert terug naar Vacatures, geen echte data in demo, afsluiten/hervatten. Geen echte logboekdata in deze beperkte ownerprojectie; historie blijft afgehandelde statussen, nooit fictieve gebeurtenistijdlijn.

## Veiligheidsgrens

De native app laadt uitsluitend drie lokaal gebouwde bronnen uit dezelfde actuele owner-bundel. Onverwachte bestanden, symlinks/hardlinks in output weigeren de build in plaats van ze te wissen. Geen externe Google-login in WebView; native navigatie alleen naar eigen app-origin. Preview heeft één read-only IPC `lees_vacatures`, standaard fail-closed CONFIG/lege lijst. Geen willekeurige opener, shell, files, directe Sheets fallback, beslissing, mail of website-proxy. Theme-ID is de enige blijvende browservoorkeur; favorieten, vergelijking en demo alleen huidige lifecycle/sessie. Demo-modus wordt expliciet gekozen, herlaadt de lokale app en is zichtbaar fictief. Een echte synchronisatietoestand is niet geclaimd: ook een geslaagde read betekent alleen tracker gelezen, geen cross-device ledger of sync van voorkeuren.

De native Rust-grens bevat voorbereid, nog niet aangesloten, vast `scripts.run`-request naar Google met uitsluitend `jhLijstVoorEigenaar`, geen parameters, devMode false, zonder redirects, met tijd-/byte-/recordlimieten en minimale read-only projectie. Token en script-ID mogen uitsluitend van een nog te bouwen en gereviewde native authorisatieprovider komen, nooit van de WebView. Een afzonderlijke private API-executable clone, gezamenlijk standaard Cloud-project, registratie van desktop/Android OAuth-clients (Android definitieve package/signing identifier), expliciete eigenaarstoestemming en dezelfde read-only/identity scope zijn blockers. Geen automatische nieuwe account/rechten of publieke privélink. Zie #647 native sync/security plan: Windows systeem-browser PKCE+state loopback; Android Google ondersteunde authorisatie, geen embedded browser / Android loopback. Native bearer met Sheets.readonly is breed, ook al is de mapper beperkt; geen verborgen uitbreiding. Zonder toegang/consent blijft deze app ontkoppeld; de bestaande eigenaar-only webapp blijft ongewijzigd en bruikbaar.
