# De Softwarefabriek — native Windows/Android-app (preview)

Een afzonderlijke installeerbare Tauri 2-app, met eigen identificatie `com.bigd2920.softwarefabriek`. Geen Council-installatie, PWA, browsersnelkoppeling of Node-server voor de gebruiker. De bestaande weblauncher blijft apart bruikbaar.

## Wat dit pakket doet

- De canonical launcher uit `launcher/index.html`, `kern.mjs`, `scherm.mjs` en publieke app-registry wordt bij build exact lokaal gebundeld. De startweergave en app-lijst zijn niet van internet of een ontwikkelserver afhankelijk.
- Apps openen via een streng gecontroleerde native brug in de standaard doelapp/browser, niet in de bevoorrechte launcher-webview. Alleen HTTPS en HTTP loopback; geen willekeurige file-/custom-protocollen, shellcommando's, creds in URL of externe IPC-permissions. Native navigatie blijft bij de gebundelde UI.
- Bestaande lokale instellingen/voorkeuren blijven hetzelfde schema; native webview-opslag is apart van gewone browseropslag. Native handmatige export vereist een expliciete privébestandskeuze en bevat alleen gewone/testadressen, geen wacht-notities, tellers of geschiedenis; adressen kunnen tóch privélinks bevatten en mogen niet gedeeld worden. Import vult alleen lokale adressen aan. Werkelijke import/export per platform nog testen; dit is geen sync. Privé-app-adressen blijven lokaal en worden nooit in de build opgenomen.
- Galerij: één canonieke component, native Stijlbibliotheek hergebruikt de gereviewde geselecteerde en kandidaatcorpus/adapter. Het pakket gebruikt het exacte gepinde assetregister vóór bundelen, nooit een brede documentenmap. Onvolledige modulegroep of corpus faalt gesloten; `native-build.json` meldt de daadwerkelijk beschikbare onderdelen.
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

Windows vereist Rust, MSVC/WebView2/WiX of NSIS zoals in de bestaande Council-build. Android vereist Java/SDK/NDK en arm64 rusttarget; `npm run tauri -- android init --ci`, daarna `node scripts/android-target.mjs` (preview API36: runner biedt API37 niet, de gepinde Tauri/opener Androidbibliotheken vereisen compileSdk 36), icon en `npm run tauri -- android build --apk --debug --target aarch64`. De aparte read-only CI bouwt preview MSI/NSIS + debug APK (tijdelijke artifacts, geen publicatie).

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


## Werkploeg / Porstok: handmatig openen (native)

De native Softwarefabriek toont een samenhangende Studio, Werkploeg / Porstok, Ideeën, Stijlbibliotheek en Instellingen. De navigatie **Werkploeg / Porstok** toont standaard Ploeg & Sitrep: twee gedocumenteerde managerzetels in pak, historische peer-scores, reviews en de gevalideerde openbare toestelobservaties. De afzonderlijke knop **Porstok / Live werk** opent alleen handmatig het reeds onafhankelijk beoordeelde dashboard uit #651 met drie skins en uitvoerders gegroepeerd per toestel, nooit automatisch. Wisselen van tab keert naar Studio of ander onderdeel, vernietigt de dashboardinstantie en wist tijdelijke selectie; geen tweede taakregister of UI-mount, geen weblauncher/index/schermwijziging. De app start **niet** automatisch Hey Lola, een AI/Orchestrator, scheduler, agent of achtergrondtaak. Een lokale verouderingsklok loopt uitsluitend zolang het dashboard openstaat, zonder netwerk of provideroproep.

In deze versie wordt in native entry **geen** echte bronadapter meegegeven. De aanvang en handmatige Ververs tonen daarom “Geen gekoppelde bron; status onbekend”, twee niet-bevestigde managerstoelen, geen verzonnen medewerker of taak en een vergrendelde uitvoerknop. De bestaande #653 `maakWerkploegBeeld`-projectie (schema 1, local-observed) past bij #651; toekomstige geautoriseerde hostadapter levert alleen dat geschoonde beeld via handmatige leesactie, geen ruwe registry, prompts, device-ID/routeproofs of credentials. Testfixtures worden niet verpakt of ooit als live getoond. Stale/ongeldige/ontbrekende snapshots blokkeren.

- Open takenlijst opent uitsluitend de bestaande openbare #357 met de al goedgekeurde native open_external-brug en een expliciete klik. Als in de toekomst een werkelijk geverifieerd en vers beeld beschikbaar is, mag de eigenaar in Porstok exact toestel/project/worker/taak kiezen; de native wrapper maakt dan een **lokale handmatige werkbon** (geen dispatch) voor een passende vrije worker en open taak. De tekst voert niets uit, geeft geen claim- of merge-rechten en verzint geen issuenummer uit een opaque taak-ID. Open taakregister gebruikt een vaste publieke repo-/takenlijstlink. Kopieer is optioneel via de normale user-gesture clipboard; anders tekst handmatig selecteren. Geen machinealias/pool/lease-proof in het te kopiëren voorstel.
- De echte Porstok-uitvoering blijft geblokkeerd totdat een geauthenticeerde host met echte device/worker-toegang, bestaande taakclaim-CAS, exact scope/route/goedkeuring, echte quota/zero-extra-cost, duurzame registerfence, sent receipt en onafhankelijk start/heartbeat bewijs afzonderlijk geïmplementeerd én getest zijn. Niet de oude globale refs/por/vraag of automatisch wake/send gebruiken. Zie [werkploegcontract](../werkploeg/README.md) en [toestelcontract](../../docs/WORKFORCE_DEVICE_CONTRACT.md). Onbekend/offline/locked/limiet = geen start. Native app mag alleen bij handmatig openen status lezen; geen geplande Porstok-rondes of autostart. Werkelijke pairing/hostinstallatie/apparaten/Android besturing blijven apart.
- Pakket bundelt precies de lokale #651 dashboard JS/CSS en de native wrapper JS/CSS; geen demo HTML/fixture, core private register of hele repomap. CSP en Rust ACL ongewijzigd, geen nieuwe IPC, geen externe scripts. Unit tests testen package allowlist en de echte core→UI projectie met synthetische gegevens, lifecycle van de afzonderlijke mount, onbekende/stale status, geselecteerde werkbon en click-only navigatie; dit is geen echte machine/AI/providertest of fysieke Windows/Android-installatie.


## Native Studio-werkplek (visuele preview)

De primaire native app is een eigen premium werkplek, geen browser-/consolepagina. Desktop toont vaste linkernavigatie; mobiel een compacte, aanraakbare navigatie. Studio haalt uitsluitend gebundelde `apps/overzicht.json` op. Statuslabels en totale aantallen volgen die openbare repo-bron; “in gebruik” is **geen** bevestigde lokale installatie. Alleen een bestaande veilig opgeslagen koppeling of een expliciet in de appregistry bekende HTTPS-startlink wordt via de bestaande route op de klik geopend. Geen standaard localhost-opening, geen nieuwe adresvelden in de primaire UI en geen automatische app/Hey Lola-start. Voor onbekende koppelingen is de primaire actie uit; het werkdossier kan zelfstandig worden geopend als het publiek is.

Het oorspronkelijke canonical launcher-scherm blijft exact intact, inclusief veilige privé-adresback-up en instellingen. In de native Studio is het uitsluitend zichtbaar na expliciet openen van **Instellingen → Archief & geavanceerd**. Niets aan logdata is verwijderd, gekopieerd of verplaatst. De openbare Sitrep-bron is als naslag gekoppeld; privéconsolelogs blijven op hun bestaande plaats. Geen tweede app of parallelle werkstroomregisters.

Stijlbibliotheek en Ideeën worden uitsluitend uit de gereviewde canonieke modules en statische gebundelde bronnen gemonteerd. Het pakket valideert de door het canonieke assetregister toegelaten secties en actuele aantallen dynamisch (geen dubbel hardgecodeerde native aantallen); exacte routes, SHA256, PNG, lengte en MIME blijven verplicht. De launcher-ID correspondeert expliciet met het openbare softwarefabriek-corpus; private apps worden niet toegevoegd, plus de versie 1 openbare Denktank-snapshot en de begrensde openbare SITREP-momentopname. Elke tab heeft één mount; bij verlaten wordt deze vernietigd. Lokale voorkeuren/concepten zijn geen officiële keuzes, taakstart of publieke mutatie. Tijdelijke ontwerpvoorkeuren vervallen bij het verlaten van de Stijlbibliotheek tenzij de gebruiker bewust kiest voor lokale toestelopslag; niets synchroniseert. De native assetbridge verwerkt uitsluitend de gepinde routes met bekende byte-aantallen; ontbrekende lengte/charset op het door Tauri gebundelde protocol worden uitsluitend met die metadata ingevuld, werkelijk ontvangen bytes blijven begrensd en canoniek SHA/PNG-gevalideerd. Onvolledige registers falen gesloten, geen fictieve vervanging.

Het CI-browserbewijs gebruikt alleen het lokale gepakte pakket, publieke repo-snapshot en een teststub voor de bestaande native open-link command. Windows Chromium toont 1440/390 px, Studio met echte publieke appbron en expliciet gelabelde Folio-ontwerpreferentie, twee gedocumenteerde managerstoelen met onbekende live status, historische Sitrep, handmatige Porstok, dynamisch geverifieerde ontwerpbeelden, canonieke ideeën en archief, geen externe verzoeken. Screenshots zijn alleen preview-artefacten; geen fysieke native runtime-installatie, echte device-auth, synchronisatie, dispatch of productierelease. De package workflow weigert visueel bewijs als een van beide gereviewde modules niet aanwezig is.

**Portfoliodossier en historische SITREP.** Studio is de primaire weergave (eigenaarskeuze: premium app-overzicht plus compacte werkstatus). Per app opent een lokaal dossier met werkelijke registry-metadata, concrete openbare documentatie/taakbron of expliciet privé/onbekend, koppeling alleen indien bekend, een geverifieerde gekozen Folio-ontwerpreferentie (niet de draaiende app), een gefilterde JobHunter-ontwerpcollectie en het ideeënregister. Canonieke ideeën hebben nog geen geïdentificeerde app-tags; lokaal getagde ideeën kunnen in de Denktank worden gefilterd, historische tags worden niet ingevuld. Werkploeg toont gescheiden van live/unknown workerstatus de read-only bron `docs/sitrep/sitrep.json` via het onafhankelijke Sitrep-adaptercomponent: score-/review-/bijdragebewijzen en voorgestelde rolclusters, historische feiten verouderd en nooit bewijs van live werk. Pakket bevat deze begrensde openbare snapshot en de exacte adapter, geen ruwe private logs of providerrechten. Sitrep wordt alleen bij handmatig openen van Werkploeg gemonteerd, vernietigd bij verlaten. Werkelijke toestel-/quota-/dispatchkoppeling blijft apart.

Optioneel wordt uitsluitend de gereviewde, openbare geschoonde `werkwijze/toestel-inventaris.json` uit #663 gebundeld en door de Sitrep-adapter gevalideerd. Die toont laatste waarneming per toestel (commando geïnstalleerd of sessie geregistreerd), nooit actieve AI/werk, actuele quota of live dispatch. Ontbrekend of verouderd blijft gemeld, geen automatische ontdekking/hostbesturing.
