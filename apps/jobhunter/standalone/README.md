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

## Vervolg: native autorisatiebron (nog niet geprovisioneerd)

De geteste #645 preview blijft apart beschikbaar. Dit vervolg implementeert de echte **platform-aanmeldgrens**, maar bevat geen OAuth-clientregistratie, privétracker-ID, eigenaar of token. Zonder geldige privéconfig blijft de app fail-closed en toont Instellingen dat de koppeling ontbreekt. Er wordt niet automatisch een Google Cloud project, API executable, OAuth scope, testgebruiker, account of app-publicatie ingericht.

Na afzonderlijke toestemming/registratie en private API-executable review verwacht de app een door de beheerder veilig geplaatste `native-oauth.json` in Tauri's OS-eigen app-configuratiemap (Windows gebruikersprofiel, Android app-private opslag; geen gedeelde Downloads, geen bronrepo, geen browser-paste). De historische JSON-sleutel `script_id` betekent de **API Executable deployment-ID** uit Deploy > Manage deployments (niet de editor/project-ID). Dit zijn uitsluitend **fictieve contractvoorbeelden**; nooit als werkende configuratie installeren:

Windows:
```json
{"schema_version":1,"platform":"windows","owner_email":"owner@example.invalid","script_id":"synthetic_script_identifier_abc","desktop_client_id":"synthetic-client.apps.googleusercontent.com","desktop_client_secret":"SYNTHETIC_CLIENT_ONLY"}
```

Android:
```json
{"schema_version":1,"platform":"android","owner_email":"owner@example.invalid","script_id":"synthetic_script_identifier_abc"}
```

Geen desktopsecret of desktopclient op Android; Google Android OAuth-client moet apart aan exact package `com.bigd2920.jobhunter` en definitieve app-signercertificaat zijn gekoppeld. De daadwerkelijke Android-private configuratieprovisioning is een afzonderlijke beheerdershandeling; gebruiker hoeft geen sleutel in te voeren in de app.

- Windows gebruikt de officiële OAuth2-library, cryptografische PKCE/state, kortdurende 127.0.0.1 callback op dynamische loopbackpoort en systeembrowser (hard-coded Google OAuth-endpoints). Callback accepteert alleen exact pad, GET, één state en één code, begrensde input/tijd. Geen inlog-WebView.
- Android gebruikt Google Play Services AuthorizationClient, contextuele voorgrondactiviteit en native consent resolution. Resultaat gaat uitsluitend Kotlin→Rust, geen JS-commando of token. Geen server-auth-code, Android-loopback, refresh-token of extra provider. Android toegang blijft uitsluitend in geheugensessie, maximaal 5 minuten app-side beleidsgrens omdat tokenexpiry hier niet door SDK-grant wordt gerapporteerd; daarna expliciet opnieuw aanmelden indien vereist. Geen achtergrondconsent.
- Beide controleren exacte twee reeds goedgekeurde URI-scopes (`https://www.googleapis.com/auth/userinfo.email` en `https://www.googleapis.com/auth/spreadsheets.readonly`, geen openid, profiel- of schrijfscope/extra grants) en geverifieerde primaire eigenaarsemail via vaste OAuth2 v2 Google userinfo HTTPS-route (`verified_email=true`; geen OIDC-sub-aanname) voordat een tracker-read is toegestaan. Onbekende scope/expiry, ander account, ontbrekende configuratie of fout: geen items. Windows kan uitsluitend met expliciete optie een geldig refresh-token in Windows Credential Manager onthouden; config-binding en herverificatie bij refresh; ontbrekende expliciete scopes in refreshresponse fail-closed (opnieuw aanmelden). Een nieuw appproces hervat nooit automatisch een opgeslagen token: alleen een expliciete klik op Hervat opgeslagen machtiging; daarna alleen expiry-refresh binnen die bewust geauthenticeerde sessie. Nieuwe aanmelding wist het oude credential eerst; configwijziging, geweigerde eigenaar/scope of verlopen/geweigerde machtiging trekt huidige autorisatie in. Lokaal afmelden wist sessie/OS-credential, niet de Google-account als zodanig; fout bij lokaal wissen wordt zichtbaar en blokkeert hervatten in de sessie, nooit een automatische retry na restart.
- Native Rust API-call uitsluitend naar `https://script.googleapis.com/v1/scripts/<private-id>:run`, vaste functie `jhNativeLijst`, zero args, devMode false, schema_version 1, eigenaar-only response met noodstop boolean, score_max, gelezen_op, beperkte items. Geen andere methodes, redirects, trackerwrites, impliciete direct-Sheets fallback of uitgaande engine. Apps Script API-executable bron/registratie is afzonderlijk werk (geen wijziging aan bestaande live webapp).
- Native web-UI krijgt via beperkte eigen commands uitsluitend status/lege fout/lezen-kaarten; nooit email, client-ID, script-ID, tokens of geavanceerde servicecredentials. Geen externe vacaturelinkopening zolang record-id→geverifieerde private linkallowlist niet afzonderlijk gereviewd is; detail toont lokaal duidelijke melding. Demo herlaadt afzonderlijke lifecycle en gebruikt geen Google-aanmelding, auth is daar uitgeschakeld. Echte gebruikerstests met OAuth/provider/account/registratie blijven nodig; een gecompileerde flow is geen gesynchroniseerde productieapp.

Vervolg-layout: modusbadge in compacte header, demo-CTA alleen bij ontkoppeld, geen losse filterknop; bestaande optionele geavanceerde filters alleen in Instellingen, groter Vacatures-kop, eerste kaart boven fold gemeten in Chromiumfixture, veilige detail-linkmelding, focusfallback. Synthetische screenshots uitsluitend CI-artefacten, geen werkelijke tracker. Native lock: oorspronkelijk exacte #645 Cargo.lock uit geverifieerde build overgenomen; nieuwe auth-dependencies vereisen opnieuw gegenereerde, vastgelegde lock vóór een nieuwe reproduceerbare build. Geen productie-release, private config of extra toestemming door deze PR.


## Mailcontrole en afwijzen (preview)

De werkbank sorteert/zoekt direct en toont geen aparte filterknop; geavanceerde reistijd/loon/kanaalfilters staan indien gewenst in Instellingen. Het dossier opent direct de beschikbare concepttekst als gewone tekst, met zichtbare onderwerp-, ontvanger- en bijlagenvelden. De actuele echte read-only projectie heeft **alleen brieftekst**, geen bewezen enveloppe, bijlagen of mail-draft-ID/revisie. Onbekend blijft onbekend; geen mailinhoud, geadresseerde of bijlage aanvullen of live mail lezen. De UI kan privé-trackerbrieftekst daadwerkelijk weergeven zodra de bestaande native read aanvaard is, maar nooit een echte goedkeuring, afwijzing of verzending.

Alleen de expliciet fictieve demo kan via drie onderscheidbare acties oefenen: (1) volledige mail bekijken en gelezen bevestigen, (2) precies dit voorstel goedkeuren, (3) afzonderlijk bevestigen dat de **simulatie** afgerond mag worden. Geen echte mail, opslag, trackerstatus of netwerkactie bij enige stap. Wissel van dossier, heropening, verversing of inhoud/revisiewijziging maakt het eerdere oefenbesluit ongeldig. Afwijzen op een demokaart biedt redenchips en optionele toelichting (Anders vereist tekst), afzonderlijk bevestigen en tot tien seconden lokaal ongedaan maken. Geen demostatus naar echte lijst of permanente opslag. Het label 'DEMO afgewezen' blijft zichtbaar op de kaart in dezelfde sessie, niet als echte historie.

Productief vervolg is afzonderlijke eigenaarstoestemming en een gereviewde server-/mailbron nodig: AI mag reguliere zoek-, beoordelings- en conceptvoorbereiding automatisch doen binnen bestaande rechten, maar de exacte daadwerkelijke uitgaande mail (ontvanger, onderwerp, body, bijlage-ID en versie/hash op server), expliciete leesbevestiging, voorstelgoedkeuring, aparte definitieve verzendbevestiging, actuele eigenaar/noodstop/revisie/recipient-check, idempotency en geverifieerde aflevering zijn harde vereisten. Geen verborgen automatisch versturen, nieuwe Gmail/Sheets-writes, e-mailprovider of machtiging in deze PR. De server moet de volledige chain afdwingen, client-only stappen zijn geen autorisatie. Bij gewijzigde mail, onzekere uitkomst, ontbrekende bijlage, verlopen bewijs, duplicaat of niet-matchende identiteit: stop; nooit automatische resend. Productieafwijzing heeft apart toegestane write/receipt, per-kaart 10s undo en logbewijs nodig. Deze UI bewijst geen productie-/OAuth- of daadwerkelijke sollicitatieflow.

## Betrouwbare leesstatus

Verbindingsbadge volgt alleen de door de gedeelde leesbron geaccepteerde uitkomst. Tijdens verversen is de vorige zichtbare lijst nog de eerdere leesstand, niet een vers geverifieerde verbinding; bij fout of time-out worden de kaarten gewist. Een nakomend IPC-antwoord na de begrensde leestijd wijzigt de badge niet. De browserbron houdt 15 seconden; native krijgt 55 seconden (maximaal 20s tokenrefresh + 15s identiteitscontrole + 15s trackerread, met marge). De bovengrens is niet onbeperkt. Een ingetrokken of verlopen Windows-refresh-token (Google `invalid_grant`) leidt tot opnieuw aanmelden en de bestaande lokale verwijderroute; een mislukte verwijdering blijft zichtbaar. Een External/Testing-refresh-token met Sheets-scope verloopt na zeven dagen; test herauthenticatie expliciet, geen duurzame login claimen. Zie [Google API](https://developers.google.com/apps-script/api/reference/rest/v1/scripts/run#path-parameters) en [OAuth-tokenverval](https://developers.google.com/identity/protocols/oauth2#expiration). Succes vereist een exacte UTC-leestijd en wordt in plaatselijke tijd getoond in Instellingen. Configuratie, aanmelden, geen toegang, bezig en time-out zijn onderscheiden. Geen nieuwe machtigingen, cache of writes; echte Google- en fysieke toestelproef blijft noodzakelijk.
