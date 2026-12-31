# JobHunter — afzonderlijke native API-executable (alleen bron en synthetische tests)

Voorgestelde bron voor de veilige native leesproef uit #647 en #461, **niet geïmplementeerd bij Google, niet verbonden aan native #645, geen nieuwe OAuth-grant of trackerwijziging**. De bestaande privé-browser-app v3 blijft ongewijzigd. De Google Cloud-console gaf twee keer 403 in de cloudomgeving; de eigenaar-pc was niet beschikbaar. Geen poging om dat met een ander account of token te omzeilen. Het huidige native pakket blijft losgekoppeld of verwijst expliciet naar de in de systeem-browser geopende eigenaar-only weergave.

## Bouwen / test (geen Google-account nodig)

Vanuit de repo-hoofdmap:

```sh
node --test apps/jobhunter/server/native-executable/native.test.cjs
node apps/jobhunter/server/native-executable/bouw.cjs ../jobhunter-native-api-build
```

Gebruik een **nieuwe lege uitvoermap buiten de repo**. De bouwer levert uitsluitend `Code.gs` en `appsscript.json` zonder privédata. `Code.gs.template` zelf nooit uploaden. De bundel hergebruikt de exact gereviewde bestaande `server/logica.js` lees-/status-/mappersecties (Git blob `63fe31e79ae352c568d1aaa13e7115f0fc904c09`, LF; CRLF checkout genormaliseerd) en houdt ze in een lokale factory **binnen** de ene functie. De bouwer weigert een gewijzigde bron totdat de hash/sectiegrenzen onafhankelijk nagekeken en bewust bijgewerkt zijn. De request-/beslis-/schrijf-/logboek- en idempotentiesecties zijn niet opgenomen. Er is geen globale mapper, helper of `doGet`/`doPost`/token-/property-export. VM-bouwcontrole eist precies één nieuw top-level callable; dat is geen bewijs dat Google's echte API-runtime alleen dit kan bereiken, daarom raw-negatieve tests hieronder.

## Vast RPC-contract voor een latere, apart goedgekeurde adapter

Eén enige entrypoint: **`jhNativeLijst()` zonder argumenten**. Voor een afzonderlijke toekomstige API-executable: [Google scripts.run](https://developers.google.com/apps-script/api/reference/rest/v1/scripts/run) verwacht een versiegebonden deployment-ID, vaste functienaam, lege `parameters` en `devMode:false`. De native #645 kent momenteel de oude browserfunctie-naam; wissel die en valideer schema-version uitsluitend in een aparte gereviewde native koppeling. Geen compatibiliteitsalias of willekeurige function/range/URL uit frontend.

```json
{"function":"jhNativeLijst","parameters":[],"devMode":false}
```

Google's request-envelope en response-envelope worden door Google geleverd, niet door deze code. De scriptresultaat-envelope is (synthetische, lege lijst):

```json
{"schema_version":1,"ok":true,"alleen_lezen":true,"noodstop":false,"score_max":5,"gelezen_op":"2026-12-31T12:00:00.000Z","items":[]}
```

Elke kaart heeft exact `id,titel,bedrijf,gemeente,reistijd_min,loon_van,loon_tot,kanaal,score,deadline,status,brief,link` (bestaande eigenaar-kaartvelden; null indien onbekend). Geen versie-fingerprint, soort, daadwerkelijke checkboxes, notitie, logboekinhoud, properties, account of technisch exception-bericht naar client. De datumserials worden alleen op bestaande gemapte datumvelden genormaliseerd; geen extra parsing of gefabriceerde deadlines. `noodstop` is true bij onleesbare/ongeldige waarde, **altijd alleen lezen** ook indien false. Onverwacht argument: `ONGELDIGE_AANVRAAG` vóór properties/Sheets. Verkeerde of ontbrekende actieve/effectieve identiteit: `GEEN_TOEGANG`; ongeldige config/koppen: `CONFIG`; malformed bron/exception: `LEZEN`; overschrijding: `LIMIET`. Alle fouten exact `{schema_version:1,ok:false,code,alleen_lezen:true}` zonder items of gevoelige details. Native moet Google HTTP/operation errors apart afhandelen en bij elke fout geen oude echte data tonen.

**Begrenzing:** vaste sheetconfig, per gegevensblad maximaal 1500 rijen incl. kop, 128 kolommen, 50.000 UTF-16-eenheden per cel; totaal input maximaal 2 miljoen getelde eenheden en JSON-output maximaal 1 miljoen UTF-16-eenheden. Logboek alleen koprij; noodstop exact één cel. De bestaande Sheets batchGet op twee vaste hele tabbladen blijft behouden zodat ver weg staande rijen niet stil verdwijnen; de checks zijn server-side op de opgehaalde response (geen gegarandeerde Google-netwerkbytecap). Overschrijding geeft een fout, nooit truncatie of gedeeltelijk actuele lijst. Alleen na afzonderlijke geteste schema/pagineringwijziging grotere gegevenssets toelaten. Geen persistente cache of write route.

## Toekomstige echte proef — alleen na afzonderlijk akkoord

Lees eerst [installatie/sync-contract](../../../../docs/apps/INSTALLATIE_EN_SYNC.md) (PR #647 als nog niet gemerged); officiële [API-execute](https://developers.google.com/apps-script/api/how-tos/execute), [manifest](https://developers.google.com/apps-script/manifest/), [MYSELF voor API-execution](https://developers.google.com/apps-script/manifest/web-app-api-executable). 
1. Manager registreert uitsluitend na expliciet akkoord een **apart privé** standaard Google Cloudproject / testscript met Apps Script API en Sheets advanced service, native OAuth clients correct per platform en zonder betaalde setup. Geen aanpassing aan live v3. Scope-set blijft exact `spreadsheets.readonly` + `userinfo.email`, `executionApi.access=MYSELF`, geen `webapp`, geen Drive/Gmail/Sheets-write. Nieuw client/deployment-consent vereist; native token met Sheets.readonly is breed voor alle eigenaarssheets (centrale mapper minimaliseert de app-output, niet de bearer-tokenmacht). Geen service-account of gedeelde sleutel. Test echte owner identity en stop als Google geen actieve én effectieve identiteit teruggeeft.
2. Upload alleen de gebouwde twee bestanden in het afzonderlijke private API-only project na review. Geen andere top-level code of bibliotheek toevoegen; geen experimentele helper in het versiegebonden productieproject. Privé scriptproperties zoals de huidige mapping: `OWNER_EMAIL`, `SPREADSHEET_ID`, `BLAD_GOEDKEUREN`, `BLAD_SOLLICITATIES`, `BLAD_LOGBOEK`, `NOODSTOP_CEL` exact één geldige A1-cel met bladnaam (optioneel quoted), `NOODSTOP_UIT_WAARDE` exact veilige conventie, `KOLOMMEN`, optioneel `SCORE_MAX` 5/10/100, `TIJDZONE`, `STATUS_ANTWOORD`. Gebruik eerst uitsluitend fictieve spreadsheetgegevens; geen werkelijke kolommen, IDs, e-mailadres of links in repo. `AI_NAAM`, `SLEUTEL` en andere properties worden niet gelezen. App krijgt nooit tracker-ID of properties.
3. Maak API executable-versie met toegang **MYSELF**; verifieer manifest/scopes/actieve+effectieve identiteit en vaste versie. `devMode:false` is aanroepercontract; code kan dit Google request-vlaggetje niet zien. Een eigenaar kan als eigenaar mogelijk `true` kiezen, dus ook de opgeslagen code in dit project moet alleen de gereviewde veilige bron zijn en nooit experimentele extra functies. Gebruik apart synthetisch testproject voor aanpassingen. 
4. Echte negatieve API-proeven met synthetische data: verkeerde account/geen consent, verzoek met extra parameter, `doGet`, `doPost`, `logica.leesConfig`, confighelper, tokenhelper, willekeurige functie of pad, `devMode:true`, malformed antwoord en quota/time-out. Verwacht geweigerde toegang/geen data of exact toegestane list-output; geen extra functionele bevoegdheid. Controleer vóór/na dat geen sheet, cel, logboek, properties of mail is gewijzigd. Geen aanname dat underscore alleen de API beveiligt.
5. Native Windows en Android adapter in een afgescheiden PR na expliciet akkoord: vaste schema- en functiecontract, native OS-auth volgens #647, nooit token/credential in WebView of repo. Eerst twee echte toestellen met fictieve bron (pc uit), daarna bij afzonderlijk akkoord echte tracker aansluiten; no plaintext cache, no writes of automatische afwijzing/sollicitatie, geen fallback op directe Sheets zonder aparte toestemming. Publiceer alleen geaggregeerde teststatus, nooit private URLs/data. Als een scope, betaalkaart of accountvoorwaarde afwijkt: stop, browser v3 blijft beschikbaar.

**Bewijsgrens:** Unit-/VM-proef gebruikt alleen verzonnen data en traps voor verborgen writes/token-/networkhelpers. Geen werkelijke Google-deployment, OAuth, echte Sheets, fysieke Windows-/Android- of quota-/account-proef door deze PR. Geen commerciële dienst, account of sleutel aangemaakt. Onafhankelijke review vereist.
