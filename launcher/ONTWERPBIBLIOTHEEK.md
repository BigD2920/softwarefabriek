# Ontwerpbibliotheek van De Softwarefabriek

**Status:** voorstel voor uitvoering, 31-12-2026. **Opdracht van de eigenaar:** één mooie, doorlopend aangevulde templatebibliotheek in de overkoepelende launcher. Visueel sterke AI's mogen zelfstandig ontwerpen maken; aan het einde van de maand bladert de eigenaar door de resultaten, kiest voorkeuren en vraagt verfijningen. Een voorkeur is nooit toestemming om de echte app te wijzigen.

## 1. Eén bestaand systeem, geen tweede launcher

- **De Softwarefabriek → Ontwerpen** is een nieuw onderdeel van de bestaande [werkkamer](WERKKAMER.md). Per app is het ook bereikbaar onder **Eraan werken**. **Gebruiken** blijft de productie-app openen; **Testen** blijft een afgezonderde testversie openen.
- App-identiteiten komen uit [apps/overzicht.json](../apps/overzicht.json). Gedeelde componenten en thema's komen uit [studio-kit/onderdelen](../studio-kit/onderdelen/README.md), niet uit een tweede themasysteem.
- Hergebruik bestaande uitgewerkte stijlen en beelden uit [Hey Lola: ontwerp](../apps/hey-lola/docs/ontwerp/ONTWERP.md). De keeshond Lola is een **optionele** herkenbare mascotte; geen mascotte in ieder scherm verplicht.
- Deze bibliotheek bewaart en vergelijkt ideeën en proefversies, niet de echte gebruikersdata of de productieversie van een app. De bestaande regel dat de eigenaar akkoord geeft vóór implementatie/publicatie blijft gelden.

**Bestaande taken blijven bestaan:** [#469](https://github.com/BigD2920/softwarefabriek/issues/469) launcherbouwplan, [#472](https://github.com/BigD2920/softwarefabriek/issues/472) Gebruiken/Testen/Eraan werken, [#537](https://github.com/BigD2920/softwarefabriek/issues/537) instellingen, [#538](https://github.com/BigD2920/softwarefabriek/issues/538) thema's, [#539](https://github.com/BigD2920/softwarefabriek/issues/539) werkkamerschetsen, [#540](https://github.com/BigD2920/softwarefabriek/issues/540) gescheiden testversies, [#548](https://github.com/BigD2920/softwarefabriek/issues/548) workflow-skins; [#470](https://github.com/BigD2920/softwarefabriek/issues/470) is het oudere schetswerk. Geen van die ontwerpen opnieuw laten produceren: bestaande of goedgekeurde kandidaatbestanden kunnen worden geïmporteerd. De nieuwe taken hieronder zijn alleen de bibliotheek, kwaliteitscontrole, designrouter en maandreview. Beeldopdrachten uit [de denktank](../werkwijze/2-denktank.md) kunnen in dezelfde wachtrij terechtkomen.

## 2. Wat de eigenaar op gsm en desktop ziet

| Scherm | Bedieningen |
| --- | --- |
| Galerij | Per app, filter op thema, scherm, type (schets / klikbare proefversie / basis), versie en status; nieuw deze maand, favorieten en eerder bekeken. |
| Templatekaart | Naam, app, AI/herkomst, datum, vaste preview van gsm én desktop, twee regels over wat nieuw is, kostenstatus en teststatus. Geen beoordeelde kwaliteit voorspiegelen. |
| Vergelijken | Baseline van de bestaande app naast één of twee kandidaten; gelijke voorbeeldgegevens, schermbreedte en taak. Op gsm swipen of vorige/volgende, op desktop naast elkaar. Een foto is duidelijk een schets, geen werkende UI. |
| Detail | Alle schermen en toestanden, gebruikte tokens, wat mag wijzigen, bronversie, toegankelijkheid, versiegeschiedenis; knop **Test met nepgegevens** indien een geteste klikbare variant bestaat. |
| Voorkeuren | Hartje/favoriet, 1–5 score (helderheid, stijl, gemak), korte opmerking, reden afwijzing optioneel, stijlkenmerken globaal of per app. Een globale voorkeur wint niet van de gekozen app-instelling. Te allen tijde aanpassen en terugzetten. |
| Verfijnen | Kies precies een kandidaatversie, beschrijf wijziging, markeer gedeelten die moeten blijven. Volgende versie naast vorige; de vorige blijft bewaard. |
| Maandreview | Eén compacte lijst met nieuw, favorieten, de beste nog niet beoordeelde voorstellen, verbeteringen sinds vorige maand en bewijzen van werkende tests. Beslissingen: **bewaren**, **meer zoals dit**, **verfijnen**, **afwijzen**, **goedkeuren voor bouw**. |

Favoriet, rating en feedback zijn persoonlijk en niet publiek. Opslag via de bestaande gescheiden app-opslag uit #474 en instellingen uit #537; export/import van alleen ontwerpvoorkeuren zonder privésleutels. De galerij blijft bruikbaar als alle AI's offline zijn. Een kandidaat die niet ontvangen is, telt niet mee.

## 3. Welke AI doet welk ontwerp, zonder onverwachte kosten?

Breid de bestaande [taakverdeling](../werkwijze/taakverdeling.md) en [agentenlijst](../werkwijze/agenten.md) uit met een **ontwerpcapaciteit**; bouw geen los tweede agentenregister. De eigenaar hoeft geen nieuwe accounts of API-sleutels aan te maken. De hieronder genoemde rollen zijn kandidaten, geen garantie dat hun huidige quota of automatische toegang beschikbaar zijn.

| Kandidatenroute | Geschikt voor | Voorwaarden / terugval |
| --- | --- | --- |
| Google AI Studio Build / Gemini | Statische of interactieve UI-proeven, meerdere schermen en varianten | [Build](https://ai.google.dev/gemini-api/docs/aistudio-build-mode) ondersteunt preview en codegeneratie. Bekijk uitsluitend een opgeschoonde, losstaande proef; nooit koppelen aan live GitHub/project, Firebase, Drive, Gmail of Cloud Run; betaalde uitrol is niet nodig. |
| Gemini-app | Stijl, iconen, mock-ups, beeldvarianten en visuele kritiek | [Beeldfunctie](https://support.google.com/gemini/answer/14286560), [gebruikslimieten](https://support.google.com/gemini/answer/16275805): controleer werkelijk beschikbare accountmodus en resterende limiet. |
| ChatGPT (beelden / Codex voor veilige prototypecode) | Alternatieve stijl, layout, beeld en kritische UI-check | [Beeldfunctie](https://help.openai.com/en/articles/11084440-images-in-chatgpt), [Free-limieten](https://help.openai.com/en/articles/9275245-chatgpt-free-tier-faq). Hou rekening met eventueel gedeelde gebruikslimieten; nooit een verlopen proefperiode vernieuwen. |
| Microsoft Copilot/Designer | Alternatieve beeldtaal, illustraties, iconenschetsen | [Copilot beeldfunctie](https://support.microsoft.com/en-us/microsoft-copilot/using-image-generation-in-microsoft-copilot). Alleen indien al toegankelijk en werkelijk kosteloos; visueel alternatief, geen productiecode. |
| Bestaande andere visuele AI's | Extra stijlen/critici als toegang en kwaliteit bewezen zijn | Eenmalige identieke proef; vermeld gereedschap en rechten. Geen betaalde plugin of nieuwe installatie als automatische terugval. |
| Deterministische lokale renderer (HTML/CSS/SVG, bestaande tokens) | Baseline, vergelijkbare previews, testen en budgetloze terugval | Werkt zonder generatieve AI. Geen zware lokale AI verplicht; gebruik bestaande lichte tools. |

**Voor de eerste ronde:** identieke fictieve JobHunter-beelden en prompts bij minimaal twee beschikbare routes. Beoordeel leesbaarheid, behoud van functies, originaliteit, bruikbaarheid op mobiel, benodigde tijd, werkelijk verbruik en reproduceerbaarheid. Visuele criticus komt uit een andere modelfamilie; nooit eigen output als onafhankelijk oordeel verkopen.

**Capaciteitsregister / minimale machineleesbare velden (uitbreiding van bestaande registry):**

```json
{
  "agentId": "voorbeeld-visual",
  "capabilities": ["ui-mockup", "ui-critique", "static-html"],
  "mode": "manual-only",
  "model": null,
  "available": "unknown",
  "verifiedAt": null,
  "quota": {"unit": null, "remaining": null, "limit": null, "resetAt": null},
  "billing": {"incrementalCostMaxEur": null, "verifiedAt": null},
  "source": "official-provider-docs",
  "lastProbe": null
}
```

- `mode` is `manual-only` of `verified-automation`; status `available`, `limited`, `unavailable`, `unknown`. Automatisch starten kan uitsluitend bij geverifieerde toegang, passende geautomatiseerde route en aangetoonde nul extra kosten voor de **volgende** taak; quota bekend of provider garandeert hard-kosteloze uitvoering die op limiet stopt. Anders blokkeer of maak een handmatige prompt klaar. Geen accounts, sleutels, wachtwoorden, resetcodes of abonnementsgegevens in openbaar register/log.
- Gratis appgebruik, gratis API en betaald API-project zijn verschillende potten. [Gemini API-prijzen](https://ai.google.dev/gemini-api/docs/pricing) en [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) zijn model/projectafhankelijk. Gratis API-modellen zijn beperkt en invoer kan voor productverbetering gebruikt worden; ook daarom uitsluitend synthetische gegevens. Geen vaste quota uit documentatie hardcoderen als accountfeit.
- **Budget:** €0 extra per taak én kalendermaand. Geen betaalde modelvariant, cloudhosting, AI-credits, automatische verlenging of betaalmethode toevoegen. Geen browsertrucs om limieten te omzeilen. Bij onbekende kosten, 429/limiet, gewijzigde abonnementstatus of fout: stop die route; neem andere geverifieerde gratis route of wacht tot reset. Na twee technische pogingen overdragen; niet blijven porren.
- Alleen bestaande toegestane automatische adapters mogen zelf draaien. Handmatig werk blijft zichtbaar als `wacht op uitvoerder`; de eigenaar krijgt alleen een actie te zien wanneer echt nodig. Geen manager of schaarse code-AI structureel verspillen aan afbeeldingen.

Bronnen hierboven gecontroleerd op 31-12-2026. Er zijn geen provideroproepen, abonnementen, uploads of tests met echte accountquota uitgevoerd bij het schrijven van dit plan.

## 4. Van bestaande app naar kandidaat: automatische, afgezonderde workflow

1. **Inventariseren:** lees `apps/overzicht.json` en bestaande openbare app-README; selecteer openbare bronversie/commit, primaire schermen en gebruikersreizen. Een live screenshot met echte gegevens is geen bron. Maak de baseline met vaste synthetische fixtures in de bestaande testmodus #540, of markeer `geen veilige baseline`.
2. **Ontwerpbrief:** app-id, broncommit, relevante UI-onderdelen en ongewijzigde functies/veiligheidsregels, 360 en 390 px mobiel, 1280/1440 px desktop, stijlroutes en de niet-gevoelige voorkeuren van de eigenaar. Geef AI's alleen het benodigde openbare/synthetische pakket. Geen private app-code, geen mails, sollicitaties, CV, namen, werk- of schoolmateriaal, sleutels, URL's of werkelijke accountgegevens. Geen automatische sync van desktop/screenshot/Drive.
3. **Taak verdelen:** hergebruik bestaande werkbon/ploeg-router en claimregels. Sleutel voor ontdubbelen = app-id + broncommit + ontwerpbrief-hash + stijl + ouderversie. Eén uitvoerder per werkbon; bij uitval overdracht, herstart dezelfde werkbon. Voorstel: max. 2 nieuwe kandidaatsets/app/week en 12 sets totaal/kalendermaand, instelbaar; de pilot gebruikt alleen JobHunter. Geen periodiek genereren totdat de fabriek de taakroute en nul-kostentest bewezen heeft.
4. **Genereren:** maximaal één ontwerpvariant per werkbon in een eigen werkmap/branch; geen write access op app-productiecode, bestaande database, releases, API-sleutels, deploycommando's, updatefunctie of live diensten. Afbeeldingen én tokens waar mogelijk; een klikbare proef gebruikt alleen dezelfde fictieve JSON-gegevens. Geen onbeheerde AI die een bestaande repo automatisch overschrijft. Beeld alleen uit eigen/rechtmatig herbruikbare assets, geen kopie van een ander merk/interface.
5. **Controleren:** scan prompts, namen, inhoud, beeldtekst (OCR), bestandsmetadata en links op privédata/secrets vóór openbare opslag. Externe of onbetrouwbare proefbestanden zijn ontrusted: standaard statische preview, geen netwerk/scripts/formulieren. Klikbare preview alleen na sandboxtest (#473): gescheiden origin/storage, strikt CSP zonder netwerk, geen echte API-/mail-/Google-aanroepen, geen toegang tot launcher, host of andere apps. Geen echte data in debuglogs. Fouten blokkeren de kandidaat; geen stil herstel dat vereiste functies weglaat.
6. **Bewaren:** pas na kwaliteitsgate naar de galerij. Elke variant heeft afleidbare herkomst, koststatus, tests, mobiel en desktop; mislukt/afgebroken werk wordt gemeld als zodanig, niet gepresenteerd als afgerond.
7. **Beoordelen en verfijnen:** eigenaar-voorkeur/feedback per app schrijft alleen persoonlijke ontwerpkeuzes. Nieuw revisieverzoek verwijst naar de vorige versie; andere visual AI mag kritiseren/verbeteren. Favoriet ≠ toestemming voor bouw.
8. **Goedkeuren voor bouw:** alleen de eigenaar kiest kandidaat-id, exacte versie, doel-app en afgebakende scope. Maak één implementatiewerkbon met baseline, tokens, screenshots, bestaande contracten en regressietests. Een code-AI op eigen branch implementeert UI met bestaande componenten; visuele generator doet dit niet rechtstreeks. Onafhankelijke review + groen + expliciete merge-/publicatierechten. Bij afwijzing blijft productie onaangeraakt. Geen automatische deployment, ook niet bij hoge ratings.

Staten werkbon: `wacht` → `ontwerpen` → `controle` → `beschikbaar` (of `geblokkeerd`). Staten kandidaatversie: `nieuw` → `te-beoordelen` → `verfijning-gevraagd/afgewezen` of `goedgekeurd-voor-bouw` → `implementatie-PR` → `geïmplementeerd` pas met bewezen merge/publicatie. Favorieten en scores zijn aparte voorkeuren, geen productie- of PR-status. De Sitrep laat zien wie werkte, wat echt is ontvangen, quota indien bekend en blockers; verzin niets.

## 5. Templateformaat en tokens

Voorgestelde opslag: alleen aantoonbaar synthetische, openbare ontwerpassets in `docs/design/templates/<app-id>/<kandidaat-id>/v<versie>/`; centrale index in datzelfde deel. Persoonlijke voorkeuren, feedback en eventueel private ontwerpen in bestaande afgeschermde launcheropslag (#474), nooit in GitHub of als publieke link. Geen persoonsgegevens in bestandsnaam of metadata. Een private variant heeft dezelfde interne metadata, maar geen publiek pad. Verwijder geen oude versie bij verfijnen; hernoem geen bestaande app-id of opslagsleutel.

**Manifestvoorbeeld (fictief, nog geen echte kandidaat):**
```json
{
  "schemaVersion": 1,
  "appId": "jobhunter",
  "candidateId": "jh-cards-demo-a",
  "version": 1,
  "parentVersion": null,
  "baseCommit": null,
  "promptHash": null,
  "fixtureHash": null,
  "generatorId": "voorbeeld",
  "model": null,
  "createdAt": null,
  "kind": "static-mockup",
  "assets": {"mobile": null, "desktop": null, "tokens": null},
  "review": {"privacy": "pending", "accessibility": "pending", "functional": "pending", "independent": "pending"},
  "provenance": {"licence": "unknown", "origin": "synthetic-example"},
  "cost": {"maxEur": 0, "actualEur": null},
  "status": "new"
}
```

Voor een echte kandidaat zijn broncommit, hash van ontwerpbrief en fixtures, assetpaden + contenthash, tijd, maker/model (of handmatig), assetrechten en testbewijs verplicht; onbekende waarden zijn `null`, geen nepmeting. Ouder-/versie-id is onveranderlijk. Previewtypen: `static-mockup`, `interactive-demo`, `baseline`. Geen statische HTML als werkende app verkopen.

**Tokens:** één semantische laag boven het bestaande Studio-kit-thema, met versie en fallback. Bijvoorbeeld `color.surface/background/text/muted/accent/success/warning/error`, `type.family/size/weight`, `space.scale`, `radius.card`, `shadow.panel`, `motion.reduced`, `layout.variant`. Tokens worden eerst op proefcomponenten toegepast. Statuskleur heeft ook een tekstlabel/icoon, noodstop blijft herkenbaar. App-id, API-contract, acties, opslag, privacygrenzen en bestaande instellingen worden niet door tokens gewijzigd. Bij keuze voor een nieuw layouttype moet implementatie als aparte UI-PR nagekeken worden. Geen nieuw wereldwijd themasysteem naast #538.

## 6. Maandritme: kijken, beoordelen, verbeteren

- Voorstel: op de laatste kalenderdag van elke maand om 18.00 uur in Europe/Brussels één overzicht in De Softwarefabriek → Ontwerpen; pas na de pilot bewezen en het schema door de fabriek ondersteund. Als die dag de launcher/offline worker niet draaide, maak het overzicht één keer bij volgende start. Unieke periodieke sleutel `design-review:YYYY-MM` voorkomt dubbele berichten of kandidaten.
- Toon per app: nieuwe geteste kandidaten, favorieten en nog te beoordelen, eerdere voorkeuren, vergelijkingen met vorige maand, voorgestelde verfijningen, afgeronde implementatie-PR's met echte status, mislukt/uitgesteld werk en bewezen extra kost (onbekend als niet gemeten). Geen automatische aankoop, geen blinde merge of release.
- Laat de eigenaar snel 2–3 beste varianten per app bekijken, verder bladeren of uitstellen. Afwijzing/uitstel blijft bewaard, favoriete richting stuurt toekomstige briefs, niet automatisch de live app. Gebruik geen persoonlijke opmerkingen in prompts naar andere diensten zonder dat ze daarvoor veilig zijn gemaakt.
- Nieuwe maand begint met dezelfde bestaande kandidaten; geen werk weggooien omdat de kalender wisselt. Alle voorgelegde versies blijven terugvindbaar met versie, datum en testbewijs.

## 7. Uitvoering in kleine stappen

Splits telkens één stap in één AI-task, met claim, test en onafhankelijke nakijker. Dit plan op zichzelf activeert nog geen generator en geeft geen productie- of betalingsrechten.

| Fase | Werk | Klaar als |
| --- | --- | --- |
| D0: veilige basis/pilot | Inventaris van bestaande ontwerpbestanden en JobHunter-demo; twee kandidaat-provider-proeven op identieke synthetische taak, nul-kostentoets. | Bestaande ontwerpen geïmporteerd zonder dubbel werk; per beschikbare route bewijs, quota onbekend expliciet. Geen productie- of privédata gebruikt. |
| D1: catalogus | JSON-validatie, unieke kandidaat/versie en index; afgeschermde opslag; vaste desktop- en mobielpreview. | Kan twee verschillende varianten importeren/valideren; ongeldige assetpaden, duplicaten, ontbrekende broninfo en privéverwijzingen geblokkeerd; eerdere versies blijven. |
| D2: launcher-galerij | Ontwerpen-tab en per-app link; filter/zoeken, vergelijken, favoriet, rating, feedback, geschiedenis. | 360/390 en 1280/1440 breed, toetsenbord en schermlezer; app open nog steeds één klik; opslag na herstart zonder data uit andere app; favoriet/refine wijzigt productie niet. |
| D3: wachtrij en kwaliteitsgate | Ontwerpbrief uit bestaande app, router, beschikbare AI's, idempotentie, nul-euro stop, mockup en geïsoleerde proef. | Met twee nep-adapters: limiet/invalroute en herstart getest, geen dubbele werkbon, geen echte data/API, geen kosten; automatische route pas na echte gratis proef. |
| D4: maandreview | Tijdzone, periode, voortgang/evidence, voorkeuren en verfijningen. | Februari/maandgrens/DST/offline ingehaald/één overzicht tests slagen. Geen dubbele maandrun; de maandpagina meldt ook eerlijk als er niets nieuws is. Geen losse melding zonder relevante kandidaten of status. |
| D5: gecontroleerde implementatie | Expliciete goedkeuring van één versie → bestaande taakkaart/PR-flow. | Geen approve uit rating; rejected/stale versie wordt geweigerd. Test PR behoudt alle appfuncties en veiligheid. Onafhankelijke review, geen automatische merge/deploy. |
| D6: uitbreiden | Na eigenaar-goedkeuring JobHunter-pilot: één bestaande app per keer. | Geen verstoring launcher of productie; herbruikbare tokens/testfixtures. Nieuwe privé-app alleen met synthetische schema's, eigenaar-akkoord en zonder uploads van privécode. |

## 8. Eerste pilot: JobHunter, niet opnieuw bouwen

- Baseline is de bestaande kaartinterface in [JobHunter](../apps/jobhunter/README.md), in het bijzonder `apps/jobhunter/kaarten/` en de standalone eigenaar-only proef. Voor ontwerpen uitsluitend verzonnen vacatures/loon/reistijden/score/status, nooit de echte tracker of Google-login. De huidige privé read-only app blijft ongewijzigd.
- Focus: beste vacatures eerst, heldere lijst en detail, filter en zoek, mobiele éénhandbediening, score/status/afstand/loon, geschiedenis als aparte lijst, fout/lege lijst/noodstop ook in test. Varianten behouden alle bestaande functies en leesstatus; geen ontwerp bevat actieve echte goedkeur-/verzendknoppen.
- Neem de reeds gevraagde ontwerpvoorbeelden eerst over als ze bestaan en de privacy-/licentiecontrole slagen; maak daarna een kleine selectie van minimaal twee duidelijk verschillende, vergelijkbare templates. Het gaat hier om de **bibliotheek en workflow**, niet om nu een nieuwe gehele app te bouwen.
- Eerste proeftaak: één dezelfde fictieve gebruikersreis door de baseline en kandidaat: selecteer filters, lees vacature en details, zie niet-te-beoordelen historie, terug naar lijst. Vergelijk met dezelfde dataset, geen live backend. Een apart toekomstig goedgekeurd UI-PR mag pas na functionaliteitsreview aan de productieversie komen.

## 9. Kwaliteitsgate vóór een kandidaat of implementatie-PR

- **Privacy & beveiliging (hard):** synthetische fixtures, geen persoonsgegevens/privé-links/secrets in assets, metadata, prompt of screenshots; sandbox kan niet naar netwerk, productie, andere app, launcher-opslag, betaal- of verstuuractie. Verboden URL en script tests. Fout is geen kandidaat.
- **Toegankelijkheid (hard):** [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), tekstcontrast minimaal 4,5:1 (uitzondering groot 3:1), interactieve elementen in onze UI minimaal 44×44 CSS-px, focus zichtbaar, betekenis nooit alleen kleur, tekst 200% zoom, schermlezerlabels, minder beweging. Controleer licht/donker waar ondersteund. Voor een beeldschets gelden leesbaarheid/contrast als voorlopige beoordeling; toetsenbord/schermlezer alleen in klikbare UI getest.
- **Visueel (hard voor werkende demo, anders als voorlopige mockup):** vaste viewport 360/390/1280/1440, gelijke browser/OS/font/fixture, lange tekst en lege/fout-/noodstoptoestand. Geen horizontale scroll of afgesneden inhoud. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) met vast capturescenario; diff met baseline, inhoudelijke review van bedoelde veranderingen. Geen snapshot bijwerken alleen om groen te zien.
- **Functie (hard vóór bouwen/publiceren):** bestaande app-tests en primaire gebruikersreizen slagen, identieke kernacties/statussen, geen wijziging aan data-opslag, beveiliging, netwerk of noodstop. Geen regressie aan live app; terugzetten van ontwerpversie mogelijk zonder gegevensverlies. Een tweede AI beoordeelt onafhankelijk. Testbewijzen bij PR; echte gsm/desktop indien beschikbaar, anders eerlijk "niet getest".
- **Kosten (hard):** €0 extra bevestigd vóór en na provideractie; onbekend is niet groen. Een gratis schets blijft ook bruikbaar zonder verdere AI-oproep.

**Eindacceptatie:** de eigenaar opent De Softwarefabriek op gsm/desktop, bladert door per-app ontwerpversies, zet favorieten en feedback, ziet een reproduceerbaar maandoverzicht, kan één exacte versie voor een implementatie-PR kiezen en kan terugkeren naar vorige voorkeur. Er is aantoonbaar geen automatische wijziging aan de live app, geen uitlek van gegevens en geen onverwachte kosten.
