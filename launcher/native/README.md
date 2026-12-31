# De Softwarefabriek — native Windows/Android-app (preview)

Een afzonderlijke installeerbare Tauri 2-app, met eigen identificatie `com.bigd2920.softwarefabriek`. Geen Council-installatie, PWA, browsersnelkoppeling of Node-server voor de gebruiker. De bestaande weblauncher blijft apart bruikbaar.

## Wat dit pakket doet

- De canonical launcher uit `launcher/index.html`, `kern.mjs`, `scherm.mjs` en publieke app-registry wordt bij build exact lokaal gebundeld. De startweergave en app-lijst zijn niet van internet of een ontwikkelserver afhankelijk.
- Apps openen via een streng gecontroleerde native brug in de standaard doelapp/browser, niet in de bevoorrechte launcher-webview. Alleen HTTPS en HTTP loopback; geen willekeurige file-/custom-protocollen, shellcommando's, creds in URL of externe IPC-permissions. Native navigatie blijft bij de gebundelde UI.
- Bestaande lokale instellingen/voorkeuren blijven hetzelfde schema; native webview-opslag is apart van gewone browseropslag. Native handmatige export vereist een expliciete privébestandskeuze en bevat alleen gewone/testadressen, geen wacht-notities, tellers of geschiedenis; adressen kunnen tóch privélinks bevatten en mogen niet gedeeld worden. Import vult alleen lokale adressen aan. Werkelijke import/export per platform nog testen; dit is geen sync. Privé-app-adressen blijven lokaal en worden nooit in de build opgenomen.
- Galerij: geen tweede design-app. De packager kan de bestaande geïntegreerde galerij meeverpakken zodra de canonical UI die mount, #636/#638/#640 en de geselecteerde catalogus #630 op dezelfde gereviewde hoofdbranch beschikbaar zijn. Hij gebruikt het exacte gepinde assetregister vóór packaging, nooit een brede documentenmap. Onvolledige mount faalt de build. Tot dan is de galerie niet zichtbaar in deze preview; `native-build.json` meldt dit.
- Sync: **nog niet actief**. De UI zegt eerlijk lokaal / nog niet gekoppeld. `web/sync-contract.mjs` is een afzonderlijk getest drie-weg conflict/CAS-contract voor niet-gevoelige voorkeuren, zonder netwerk. Geen private app-adressen, werk-notities, vacatures, tokens, worker-leases of echte approvalgegevens in dat profiel.

## Bouwen / verificatie

Tauri 2.13.1 CLI/core, build helper 2.8.1 en opener 2.7.3 (exacte directe versies; npm- en Cargo-lockfiles vastgelegd; supply-chainreview vóór echte release). Officiële instructies: [Tauri Windows installer](https://v2.tauri.app/distribute/windows-installer/), [Tauri mobile CLI](https://v2.tauri.app/reference/cli/#android), [opener](https://v2.tauri.app/plugin/opener/), [capabilities](https://v2.tauri.app/security/capabilities/).

```sh
cd launcher/native
npm ci
npm test
npm run pack
npm run tauri -- icon icon.svg
cargo test --locked --manifest-path src-tauri/Cargo.toml
npm run tauri -- build
```

Windows vereist Rust, MSVC/WebView2/WiX of NSIS zoals in de bestaande Council-build. Android vereist Java/SDK/NDK en arm64 rusttarget; `npm run tauri -- android init --ci`, daarna `node scripts/android-target.mjs` (preview API36: runner biedt API37 niet, de gepinde Tauri/opener Androidbibliotheken vereisen compileSdk 36), icon en `npm run tauri -- android build --apk true --debug --target aarch64`. De aparte read-only CI bouwt preview MSI/NSIS + debug APK (tijdelijke artifacts, geen publicatie).

## Zelfde Google-account en updates: noodzakelijke aparte stappen

De bestaande privé JobHunter /exec is een owner-only browser-RPC, niet een geverifieerde native sync-API. Deel zijn Google-login of sessietoken nooit met andere apps. Voor echte toestel-sync is eerst een goedgekeurde, aparte private account-gebonden profielroute vereist (native OAuth, server-verificatie account/claims, beperkte writes, geverifieerde CAS/revisies/idempotency, token in native secure storage, accountwissel/revocation en offline conflict/backup). Geen OAuth scope stil uitbreiden en geen sleutels in publieke repo. De gebruiker hoeft geen sleutel te plakken; wel een normale accountkeuze na veilige inrichting. Houd de lokale launcher bruikbaar als auth/backend offline is. Test twee echte toestellen en conflict, geen automatische overwrite of verzonnen sync-status.

Preview-arm64 APK gebruikt tijdelijke debug signing en mag niet als duurzame updater/release worden geïnstalleerd: voor blijvende updates dezelfde beveiligd bewaarde Android signing-identiteit; Windows release met geverifieerde handtekening/updater en rollback. Geen nieuwe betaalde certificaten/diensten of release zonder besluit eigenaar. Preview builds zijn geen getekende release en automatische updates zijn niet actief.

## Acceptatie vóór dagelijks gebruik

- [ ] Werkelijk op Windows installeren, opstarten zonder Node/browser; WebView2, veilig extern openen, offline, app-lijst, settings persist/update/uninstall met behoud data.
- [ ] Werkelijk op Android arm64 installeren; opstarten, terugknop, 360/390px, budget/rotatie, extern openen, lokaal import/export, behoud gegevens na update.
- [ ] Native ACL- en remote navigatie testen, nooit privégegevens/IPC blootstellen.
- [ ] Canonical gallery mount én gepinde assets werkelijk op beide toestellen bekijken; voorkeuren bewaren.
- [ ] Dezelfde geautoriseerde account op pc/gsm, conflict en herstart, offline → online en echte updatehandtekening.

Alleen met bewijs afvinken; deze branch doet geen deploy of provideractie.

**Testmodus-waarschuwing:** twee verschillende adressen bewijzen nog geen gescheiden nepdata. Gebruik Testen alleen met een werkelijk afzonderlijke gecontroleerde testomgeving (#639); geen productiedata of echte acties testen.
