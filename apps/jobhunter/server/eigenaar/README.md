# JobHunter: privé alleen-lezen via Google Apps Script

Dit is de bestaande JobHunter-kaartinterface, opnieuw verpakt als **alleen-lezen** web-app voor de eigenaar (proef voor #461/J7). Geen tweede sollicitatielijst: de bron is dezelfde spreadsheet. Geen e-mail, beslissingen, formulierinzending, lokale opslag van echte gegevens of sleutel op gsm. Zolang de echte bron niet werkt, toont dit scherm geen fictieve vacatures.

## 1. Bouw lokaal (geen Google-account nodig)

Vereist Node.js. Eerst de wijziging voor de bestaande noodstopconventie (#625) samen met deze wijziging ophalen. Uit de hoofdmap van de repository:

```sh
node --test apps/jobhunter/server/eigenaar/eigenaar.test.cjs
node apps/jobhunter/server/eigenaar/bouw.cjs ../jobhunter-eigenaar-build
```

Gebruik een nieuwe, nog niet bestaande map, buiten de repo. Er komen vier bestanden: `Code.gs`, `Logica.gs`, `JobHunter.html` en `appsscript.json`. Deze bundel bevat alleen de openbare code, nooit trackerdata. De gewone kaartinterface in `apps/jobhunter/kaarten/` wordt automatisch hergebruikt.

## 2. Eigenaar: maak een privé proefproject

Doe dit zelf met het Google-account dat de tracker bezit. Een AI mag helpen met instructies, maar er komen geen privésleutels of privélinks in openbare issues.

1. Open [Apps Script](https://script.google.com/home), maak **een nieuw privé project** voor deze proef; verander niets in een bestaand script.
2. Kopieer de vier gebouwde bestanden in het project. Open Projectinstellingen en vink *appsscript.json-manifestbestand in editor weergeven* aan om de manifesttekst te plakken. Voeg **nooit** het oorspronkelijke `server/Code.gs` met POST/decisies toe. Dit read-only project heeft alleen twee RPC-toegankelijke functies, `doGet` en `jhLijstVoorEigenaar`.
3. De manifest activeert de geavanceerde Google Sheets-service, de read-only Sheets-rechten en identificatie via je Google-account. Controleer onder Services of Sheets aanwezig is; voeg de geavanceerde Sheets-service toe als die niet verschijnt. Gebruik de standaard Cloudprojectconfiguratie; als een gekoppeld eigen Cloudproject de API nog vereist, laat de eigenaar die pas zelf activeren. Vraag **geen** schrijfrechten, Gmail- of Drive-rechten.
4. Onder Projectinstellingen > Scripteigenschappen vul je de eigen waarden in:

| Eigenschap | Wat invullen (voorbeelden zijn verzonnen) |
| --- | --- |
| `OWNER_EMAIL` | E-mailadres van je eigen Google-account. Alleen dit account mag de lijst opvragen. |
| `SPREADSHEET_ID` | ID uit de URL van de bestaande tracker (of in eerste instantie een privé testkopie). |
| `NOODSTOP_CEL` | Cel met de noodstop, inclusief bladnaam, bijv. `Stop!B1`. |
| `NOODSTOP_UIT_WAARDE` | Exact de al gebruikte veilige waarde: `uit` of `NEE` (standaard: `uit`). De proef is altijd alleen-lezen. |
| `BLAD_GOEDKEUREN`, `BLAD_SOLLICITATIES`, `BLAD_LOGBOEK` | De exacte drie bladnamen uit je tracker. |
| `KOLOMMEN` | De exacte koppen uit je eigen eerste rijen volgens het schema in [INSTALLEREN.md](../INSTALLEREN.md#3-scripteigenschappen-instellen). Alleen koppen, geen rijinhoud. De bron leest de gebruikte rijen in de twee sollicitatiebladen en alleen de koprij van het logboek; zo werkt ook een smaller blad. |
| `SCORE_MAX` | Optioneel: 5 (standaard), 10 of 100, overeenkomstig de eigen fit-scores. |
| `TIJDZONE` | Optioneel: Europe/Brussels. |

Geen eigenschap `SLEUTEL` nodig voor deze proef; geen sleutel of tracker-ID op gsm. Als een kop niet klopt, blijft alles alleen-lezen en toont de app een fout.

Voorbeeld van de minimaal nodige kolomconfiguratie (verzonnen koppen):
```json
{"goedkeuren":{"goedkeuring":"Ja","afwijzing":"Nee","id":"Nr","bedrijf":"Bedrijf","soort":"Soort","verstuurd_op":"Verstuurd","functie":"Rol","link":"Link","brief":"Brief","score":"Score","gemeente":"Gemeente","reistijd_min":"Minuten","loon_van":"Loon min","loon_tot":"Loon max","kanaal":"Kanaal"},"sollicitaties":{"id":"Nr","bedrijf":"Bedrijf","status":"Status"},"logboek":{"tijdstip":"Tijd","wie":"Wie","actie":"Actie","details":"Details","resultaat":"Resultaat"}}
```
Laat optionele velden weg als zo'n kop niet bestaat. Vul bij echt gebruik de eigen koppen in, niet het voorbeeld.

## 3. Proef, zonder publieke implementatie

1. Kies **Implementeren > Implementaties testen > Web-app**. Deze test-URL eindigt op `/dev` en is alleen toegankelijk voor bewerkers van dit project. Deel het project niet. Controleer de Google-rechten en verleen uitsluitend toestemming voor je identiteit en Sheets lezen. Zie [Google: web-apps](https://developers.google.com/apps-script/guides/web).
2. Open als eigenaar, eerst met een testkopie: je moet "Privé · Alleen lezen" en echte testkaarten zien; beslisknoppen zijn verborgen. Scores tonen hun schaal (bv. 4/5), verlopen/afgehandelde rijen staan apart onder *Niet te beoordelen* met hun status en tellen niet mee bij de actieve kaarten. Verander de testkopie en ververs. Geen sleutel plakken.
3. Probeer dezelfde URL anoniem en vanuit een ander Google-account: toegang moet worden geweigerd; bij onbekend account sluit de aanvullende accountcontrole ook af. Als Google de eigenaar niet kan identificeren, **niet** de controle versoepelen. Herstel de inlog of manifestinstelling.
4. Verifieer in de originele tracker zelf dat de rijtelling, vinkjes en logboek niet zijn veranderd. Koppel pas na de privéproef de oorspronkelijke tracker door alleen de scripteigenschap aan te passen. Laat de noodstop ongemoeid.
5. Na review en expliciet akkoord: maak alleen een **eigenaar-only** implementatie, uitvoeren als de gebruiker die opent (`USER_ACCESSING`), toegang *Alleen ik* (`MYSELF`). **Niet** Iedereen met de link, Iedereen of Iedereen anoniem. Controleer opnieuw als anoniem/ander account. Deze repo levert en publiceert geen URL of implementatie. [Manifestinstellingen van Google](https://developers.google.com/apps-script/manifest/web-app-api-executable).

## 4. In de Softwarefabriek

- #465: gebruik de bestaande private adresinstelling van de JobHunter-tegel; plak de eigenaar-only URL lokaal (niet in de repo). Open extern in de browser, waar Google de gewone accountaanmelding verzorgt. De URL mag niet in een publieke issue of log; niet in een export met anderen delen.
- #573: de eerste-startuitleg kan deze proef als *Privé, alleen lezen* tonen, in plaats van een sleutel te vragen. De configuratie en machtigingen blijven in Google. Tot er een geverifieerde koppeling is, blijft voorbeeldmodus duidelijk onderscheiden.
- De mobiele en desktopkaarten blijven dezelfde bestaande UI. De werkelijke schrijfkoppeling blijft een afzonderlijke toekomstige taak (#466/J7), na review, beveiligingsproef en expliciete toestemming. Er is hier geen POST- of beslis-RPC, en het clientadaptertje weigert besluiten lokaal. Deze variant bewaart geen trackergegevens of sleutels op het toestel en kan offline geen echte vacatures tonen.

De lijst-RPC gebruikt [google.script.run](https://developers.google.com/apps-script/guides/html/communication) en de geavanceerde Sheets-service met alleen-lezen scope. Geen externe scriptbestanden in de bundel. Het logboek wordt alleen per koprij gelezen en niet naar de browser teruggegeven. Sheets levert onbewerkte celwaarden: de gemapte datumvelden worden omgezet van Google-seriële datums naar kalenderdata/tijd (onmogelijke of pre-2000 datums in dit sollicitatiesysteem tonen Datum onbekend), terwijl loon, score, reistijd en vinkjes hun eigen type houden; de lijst bevat alleen de velden nodig voor de kaarten. De tests gebruiken uitsluitend fictieve gegevens (inclusief DOM-simulatie met de bestaande kaartcode). Een echte Chromiumproef kon in een alleen-lezen uitvoeromgeving niet starten; een werkelijke Google-uitrol of echte gsm is niet getest.


## 5. Themapakket in de privé-app

Open **Instellingen** (tandwiel in de donkere Focus-navigatie; onderaan op gsm). Kies uit A Folio Focus (warm papier, terracotta), B Signal Terminal (mat antraciet, oranje), C Nordic Lola (crème, bosgroen/salie) en D Lounge Ink (aubergine, roze redactionele typografie). De miniatuur toont de kleuren; elke keuze past onmiddellijk de bestaande echte kaarten en het maildetail aan. C en D tonen een discreet lokaal vectoricoon, geen begroeting. Standaard A. Geen externe illustraties of lettertypes.

Alleen de vaste thema-ID wordt bewaard onder `jobhunter.eigenaar.thema.v1` in de browser, indien het ingesloten Apps Script-frame opslag toestaat. Geen sync tussen apparaten, geen trackerdata in browseropslag, geen extra OAuth-scopes, geen netwerkverkeer bij themakeuze. Bij geblokkeerde/op ongeldige opslag gekozen thema alleen in de sessie, met de standaard als fallback. De vier navigatieknoppen openen bestaande vacatures, filters, historie en thema-instellingen. Historie blijft ook bereikbaar als die leeg is.

Na goedkeuring van de code: bouw opnieuw met hetzelfde bouwcommando uit §1. Voor een bestaande eigenaar-only installatie hoeft **alleen** de inhoud van `JobHunter.html` in de bestaande installatie te worden vervangen door de nieuw gebouwde versie. Laat Code.gs, Logica.gs, het manifest, de scripteigenschappen en toegangsinstellingen ongemoeid. Test de versie vóór opnieuw uitrollen, behoud de bestaande privé-link, test ook toegang als ander account, en controleer dat mailknoppen alleen lezen. Bij problemen herstel de vorige opgebouwde HTML; geen database/schema-migratie. Afwijzen/goedkeuren verstuurt of wijzigt niets in deze app; de klikbare ontwerpsandbox is een afzonderlijke demonstratie, geen live workflow.

Test: `node --test apps/jobhunter/server/eigenaar/eigenaar.test.cjs` omvat ook vier thema’s, opslagweigering/ongeldige waarde, focusnavigatie en AA-contrast van tekst-, status-, actie- en accentkleuren. Test voor een release aanvullend echte desktop (1280/1440 px), 360/390px gsm, toetsenbord en 200% zoom, en de eigen Google-installatie: nieuwe CSS/JS mogen nooit worden aangemerkt als echt getest op een toestel als die tests niet hebben plaatsgevonden.


## 6. Zoeken, sorteren en vergelijken (eigenaar-only)

Boven de bestaande kaarten: zoekfunctie op functie, bedrijf en gemeente (hoofdletter-/accentongevoelig), vier sorteeropties en een altijd zichtbare reset voor zoekterm, bestaande filters en sortering. De bestaande filters blijven werken. Lege resultaten tonen een expliciete melding. Sortering gebruikt uitsluitend getypeerde, bekende scores binnen de ingestelde schaal, niet-negatieve numerieke reistijd, bekende numerieke **loonondergrens** (niet een geschat loon of een afgeleide uit alleen het maximum), of strikte genormaliseerde kalenderdeadline (YYYY-MM-DD, eventueel HH:MM[:SS]) of exact één eenduidig gelabelde eindsuffix `· deadline YYYY-MM-DD` met een lege/expliciete kanaalaanduiding of een beschrijving beginnend met FORMULIER: of MAIL:, zoals de tracker daadwerkelijk levert. Ongeldige/onbekende, conflicterende of meerdere data/labels blijven onbekend en staan onderaan; geen willekeurige datumextractie, startdatum, doorlopende/permanente termijn, locale gok of tijdzoneconversie. Het vergelijkpaneel toont alleen de expliciete kalenderwaarde, niet de vrije tekst van de deadline. De oorspronkelijke status/kaartweergave en historiek blijven behouden.

Met **Vergelijk** op twee kaarten kan de eigenaar hun bekende trackerwaarden naast elkaar zien: bedrijf, gemeente, score, reistijd, loon, deadline, status. Geen private link, brieftekst, notitie of beslissing in die vergelijking. De beperkte bestaande owner-projectie heeft ID, bedrijf en titel maar geen soort of versienummer; ononderscheidbare dubbels worden geweigerd voor vergelijking. Selectie is alleen in sessiegeheugen; bij nieuwe lijstdata worden de actuele records opgehaald uit die lijst (geen extra RPC), onbeschikbare/afgehandelde/ambigue keuzes verwijderd; na een fout die de lijst wist zijn keuzes ook weg. Wis vergelijking verwijdert alleen de tijdelijke selectie; niets wordt in de tracker geschreven. Filteren verandert niet welke twee unieke actuele vacatures bewust gekozen zijn. Bij herladen is vergelijking leeg; browseropslag blijft uitsluitend de thema-ID. De afwijzings-/goedkeuringsflow uit de synthetische demo is **niet** live gemaakt; geen nieuwe schrijfmachtigingen, verzendactie of Google-deployment.

Maildetail gebruikt nu de volle beschikbare paneelbreedte tot 1280px, ook bij korte tekst. Testen: `node --test apps/jobhunter/server/eigenaar/eigenaar.test.cjs` omvat het volledige echte gebundelde scherm via DOM-simulatie (uitsluitend fictieve records), strikt sorteren, vergelijking met dubbel-/foutafhandeling, focus, bestaande filters, reset, geen aanvullende RPC. De optionele `thema.browser.cjs` bevat tevens 360/390/1280px widget-, detailbreedte- en vergelijkproeven; echte Chromium-/Google-/Android-proef is voor deze wijziging nog niet geverifieerd. Na afzonderlijke review en expliciete toestemming kan alleen JobHunter.html opnieuw worden opgebouwd en vervangen; geen verandering aan serverbestanden, manifest, privéconfiguratie of bestaande URL. Rollback: vorige privé HTML-bundel.
