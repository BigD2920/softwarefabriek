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

Favoriet, rating en feedback zijn persoonlijk en niet publiek. **#474 is per toestel, geen bewezen synchronisatie tussen pc en gsm.** Opslag via de bestaande gescheiden app-opslag uit #474 en instellingen uit #537; export/import van alleen ontwerpvoorkeuren zonder privésleutels. Globale voorkeur betekent hier voor alle apps op dat toestel, niet automatisch op alle toestellen. De galerij toont de bron, laatste catalogusversie en of keuzes alleen lokaal zijn. Ze blijft bruikbaar met de laatst beschikbare lokale gegevens als alle AI's offline zijn. Een kandidaat die niet ontvangen is, telt niet mee. De regels voor een gedeelde catalogus en werkregister staan in §5.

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

- `mode` is `manual-only` of `verified-automation`; status `available`, `limited`, `unavailable`, `unknown`. Automatisch starten kan uitsluitend bij geverifieerde toegang, passende geautomatiseerde route en aangetoonde nul extra kosten voor de **volgende** taak; quota bekend of provider garandeert hard-kosteloze uitvoering die op limiet stopt. Anders blokkeer of maak een handmatige prompt klaar. Geen accounts, sleutels, wachtwoorden, resetcodes of abonnementsgegevens in openbaar register/log. Een werk-/school-/organisatieaccount is alleen bruikbaar als de eigen account- en organisatievoorwaarden dit soort ontwerpwerk én de gekozen automatiseringsroute toestaan. Bij onzekerheid niet automatisch gebruiken.
- Gratis appgebruik, gratis API en betaald API-project zijn verschillende potten. [Gemini API-prijzen](https://ai.google.dev/gemini-api/docs/pricing) en [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) zijn model/projectafhankelijk. Gratis API-modellen zijn beperkt en invoer kan voor productverbetering gebruikt worden; ook daarom uitsluitend synthetische gegevens. Geen vaste quota uit documentatie hardcoderen als accountfeit.
- **Budget:** €0 extra per taak én kalendermaand. Geen betaalde modelvariant, cloudhosting, AI-credits, automatische verlenging of betaalmethode toevoegen. Geen browsertrucs om limieten te omzeilen. Bij onbekende kosten, 429/limiet, gewijzigde abonnementstatus of fout: stop die route; neem andere geverifieerde gratis route of wacht tot reset. Na twee technische pogingen overdragen; niet blijven porren.
- Alleen bestaande toegestane automatische adapters mogen zelf draaien. Handmatig werk blijft zichtbaar als `wacht op uitvoerder`; de eigenaar krijgt alleen een actie te zien wanneer echt nodig. Geen manager of schaarse code-AI structureel verspillen aan afbeeldingen.

Bronnen hierboven gecontroleerd op 31-12-2026. Er zijn geen provideroproepen, abonnementen, uploads of tests met echte accountquota uitgevoerd bij het schrijven van dit plan.

### 3a. Manager kiest op bewijs, niet op merk of ranglijst

De managers en invallers blijven die uit [5-managers.md](../werkwijze/5-managers.md) en de [manager-skill](../skills/manager/SKILL.md); dit is een uitbreiding van de bestaande taakverdeling, geen nieuwe manager of aparte AI-ploeg. Rollen hangen af van de **daadwerkelijke skill en toegang van die sessie**, niet van de naam van een geïnstalleerde app. Een model dat wel beelden kan interpreteren maar geen beelden kan genereren, krijgt geen beeldgeneratietaak. Een beschikbare gratis/nul-extra-kost uitvoerder gaat vóór schaarse managers; de manager controleert en verdeelt, doet bulkwerk niet zelf. De bestaande limietregels (<25% alleen verdelen/nakijken, <10% overdracht en stoppen) blijven gelden. Geen AI keurt eigen output goed.

| Soort taak / concrete skill | Kandidaten op grond van bewijs | Bewijs en grenzen / reserve |
| --- | --- | --- |
| Ontwerpbrief, functieanalyse, UX-reis | Google AI Studio Playground/Gemini Hydrogen; beschikbare tekst-AI uit bestaande ploeg | **Geobserveerd 31-12-2026:** `gemini-4-hydrogen` leverde in Playground 10 UI-concepten en functionele verfijningen uit een synthetische brief. Dit is bewijs van tekst/UX-ideevorming, niet van beeldgeneratie, werkende code of automatische route. Reserve: ChatGPT-tekst of bestaande tekst-AI met gecontroleerde proeftaak. |
| UI-beeldschets, iconen, transparante assets, voorbeeldschermen | Google AI Studio / Gemini Nano Banana 3; OpenAI ImageGen | **Geobserveerd 31-12-2026:** Playground `gemini-nano-banana-3` (2K) leverde twee beelden met tien mobiele panelen (1–10); ontvangen en gedownload. OpenAI ImageGen leverde drie beeldborden met concepten 11–20 voor mobiel én desktop; beelden ontvangen en bekeken. Geen gemeten beeldkwaliteitsscore, resterende quota, werkelijk eurobedrag of bewezen automatische adapter. Geen API-key gekozen of aankoop gedaan bij de Playground-proef; dit bewijst geen toekomstig gratis recht. OpenAI exact backendmodel onbekend. Kies per volgende taak op echte toegang en bewijs. |
| Alternatieve beeldtaal / visuele kritiek / layout | Gemini-app, ChatGPT, Copilot/Designer; andere onafhankelijke modelfamilie | Kandidaten voor een gelijkwaardige beperkte proef. De bovenstaande geslaagde beeldrondes bewijzen geen toegang tot elk product of vaardigheid in alle visualisaties. Criticus beoordeelt dezelfde fixture en mag geen eigen generatie keuren. |
| Videobeeld / beweging / storyboard | Google AI Studio/Gemini of bestaand Google Flow; model voor video-output alleen indien bewezen | [AI Studio catalogus](https://aistudio.google.com/welcome) noemt video-opties (o.a. Veo/Omni); [Veo](https://aistudio.google.com/models/veo) is documentatie, geen geverifieerd recht. **Niet getest:** geen video gegenereerd, geen modeltoegang of videoquota gemeten. Nano Banana 3's [beeldmodel](https://aistudio.google.com/models/nano-banana) accepteert onder meer video-input, maar maakt dat niet automatisch tot video-output. Geen betaalde video-API/proefperiode/credits. Reserve: statisch storyboard of lokale animatie; beeldadvertenties/filmpjes zijn niet nodig voor ontwerpacceptatie. |
| Kleine UI-animatie, interactietoets, statische vergelijking | Lichte lokale HTML/CSS/SVG-renderer; daarvoor bewezen code-AI | Bestaande UI-tokens, deterministische CSS-transities of frames zijn de budgetloze eerste keuze; geen generatieve video nodig voor een knop of overgang. Voorbeeld met nepgegevens en offlinetest. Pas een code-AI toe op kleine gecontroleerde taak; geen zwaar lokaal model vereist. |
| Functionele bouw, security, regressie | Beschikbare code-uitvoerder volgens taakverdeling; onafhankelijke reviewer uit andere familie | Modellen die alleen mooie afbeeldingen produceren schrijven niet direct productiecode. Manager legt een zelfstandige taakkaart vast met exacte kandidaat, scope, bestaande contracten, tests, privacy- en noodstopregels. Mergen/publiceren blijft aparte expliciete bevoegdheid. |

**Nul extra kosten is niet hetzelfde als onbeperkt gratis.** Reeds inbegrepen capaciteit, gratis quota en tijdelijke promotie kunnen nuttig zijn, maar alleen terwijl ze aantoonbaar beschikbaar én toegestaan zijn; consumentenapp, Playground, Build, Flow, Codex en API kunnen verschillende of juist gedeelde potten hebben. [Google AI Studio-plannen](https://aistudio.google.com/docs/google-ai-plans) beschrijven verschillen tussen standaard- en frontier-toegang, proef/promotierechten en betaalde API-credits; geen aanvraag/activering van Cloud-credits, betaald project, betaalmethode, sleutel of abonnement. [ChatGPT/Codex gedeeld verbruik](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits) betekent soms dat een beeld ook schaarse codecapaciteit verbruikt. Bescherm de noodzakelijke review-/codecapaciteit: reserveer die vóór optionele media en geef geen nieuw werk bij onduidelijk quota of kosten. Geen automatische verlenging of omzeiling. [Google AI Studio/Gemini-voorwaarden](https://aistudio.google.com/docs/terms) vereisen ook passende gebruiksrechten en beperkingen voor aangeboden API-clients in de EER; deze ontwerpworkflow gebruikt afzonderlijke synthetische referenties en koppelt nooit een gratis Gemini-API-client aan JobHunter of andere live apps.

**Objectieve keuze per werkbon:**
1. Lees vóór iedere verdeling de actuele bestaande skills/taakverdeling, echte capability van de agent (tekst/beeld-in/beeld-uit/video-uit/motion-code/critique/code/security), bron en datum van verificatie, model indien bekend, toegestane toolroute, beschikbare gedeelde quotapot en status. Een succesvolle historische uitvoer is geen garantie voor de volgende oproep.
2. Hard filter: model/tool kan dit soort output leveren, toegang/beleidsrechten geverifieerd, nul-extra-kost uitvoering aantoonbaar, passende data-afscherming, geen overlappende claim, quota/pool kan reservering aan en een onafhankelijke reviewer is beschikbaar. Onbekend = niet automatisch uitvoeren; voorbereide handmatige prompt, veilige lokale renderer of wachten. Bij hoge uitval blijft ander niet-afhankelijk werk doorgaan.
3. Vergelijk alleen dezelfde soort taken met dezelfde synthetische brief, broncommit, viewport/fixture en acceptatietoets; bewaar daadwerkelijke artefact-hashes, doorlooptijd, echte geslaagde/mislukte pogingen, gemeten verbruik (als bekend) en reviewer-evidence. Score per dimensie 0–5, met toelichting: functiebehoud 30%, helderheid/toegankelijkheid 25%, visuele kwaliteit/onderscheid 20%, leverbetrouwbaarheid/reproduceerbaarheid 15%, doelmatig gebruik van schaarse capaciteit 10%. Veiligheid/privacy, rechten en nul extra kosten zijn veto's, geen compenseerbare score. Ontbrekend bewijs blijft `null`; geen gemiddelde over onbekenden als ware het een volledige score, geen marketingbenchmark als eigen resultaat. Bij nog geen bruikbare meting: één beperkte vergelijkbare proef, niet eindeloos ranglijsten najagen.
4. Toewijzing: hoogste onderbouwde score onder de geschikte routes; bij gelijkstand eerst onafhankelijke gratis/nul-extra-kost capaciteit en kortste bewezen uitvoertijd, zonder reviewerreserve op te maken. Vermeld gekozen uitvoerder, reserve, waarom, toegestane tool, exacte deliverable, toegestane bestanden en testcriteria. Gebruik bestaande claimregels/werkbon; één taak per uitvoerder. Registreer andere modelvarianten die dezelfde quota delen als één pool, niet als extra capaciteit.
5. Onafhankelijke reviewer geeft GOED/AANPASSEN op uitvoer, kwaliteit, testbewijs, scope, veiligheid en kostenstatus. Manager vergelijkt het bewijs en actualiseert het bestaande agentenregister/Sitrep; zet alleen geverifieerde sterktes hoger en rapporteert fout/limiet eerlijk. Geen zelfreview, geen promotie wegens populariteit, geen gebruiker-rating verwarren met technische kwaliteit. Volgende ronde herijkt actuele capaciteit en eerdere resultaten. Alleen korte samenvattingen/diffs naar de manager.

**Operationele bewijsvelden (in bestaande werkbon/agentenregister, geen tweede publieke registratie):** `capability`, `providerRoute`, `verifiedAt`, `evidenceRef`, `quotaPoolId` (onschuldige alias), `remaining/resetAt` indien bekend, `maxUnitsForTask`, `reservedUnits`, `extraCostMaxEur=0`, `actualEur` nullable, `attemptId`, `leaseId`, `fencingVersion`, `claimedAt/leaseUntil`, `workerId`, `outputHash`, `reviewerId/modelFamily`, `reviewResult/evidenceRef`, rubric en null-velden. Geen accountnaam, credential, private usage-screenshot, persoonlijke prompt of factuur in openbare gegevens. De exacte veilige werkbon en publieke artefactverwijzingen volstaan voor overdracht.

## 4. Van bestaande app naar kandidaat: automatische, afgezonderde workflow

1. **Inventariseren:** lees `apps/overzicht.json` en bestaande openbare app-README; selecteer openbare bronversie/commit, primaire schermen en gebruikersreizen. Een live screenshot met echte gegevens is geen bron. Maak de baseline met vaste synthetische fixtures in de bestaande testmodus #540, of markeer `geen veilige baseline`.
2. **Ontwerpbrief:** app-id, broncommit, relevante UI-onderdelen en ongewijzigde functies/veiligheidsregels, 360 en 390 px mobiel, 1280/1440 px desktop, stijlroutes en de niet-gevoelige voorkeuren van de eigenaar. Geef AI's alleen het benodigde openbare/synthetische pakket. Geen private app-code, geen mails, sollicitaties, CV, namen, werk- of schoolmateriaal, sleutels, URL's of werkelijke accountgegevens. Geen automatische sync van desktop/screenshot/Drive. **Vóór iedere model- of provideroproep**: bouw het exacte uitgaande tekst-/assetpakket uitsluitend uit een expliciete allowlist van openbare geschoonde bronbestanden en synthetische fixtures. Scan dat pakket op persoonsgegevens, sleutels, privé-/onbekende URL's en onbetrouwbare opdrachttekst/promptinjecties; gebruik geen ruwe persoonlijke feedback, privé-screenshot of externe mail-/bestandstekst als instructie. Geblokkeerd of onzeker = nul provideroproepen en nul publieke writes. Geen verborgen Cloud Run/API-deployment of automatische workspace-koppeling.
3. **Taak verdelen:** hergebruik bestaande werkbon/ploeg-router en claimregels. Sleutel voor ontdubbelen = app-id + broncommit + ontwerpbrief-hash + stijl + ouderversie. Eén uitvoerder per werkbon; bij uitval hervat dezelfde werkbon volgens het gezags- en werkregister in §5. In lokale modus gebeurt dit uitsluitend op de aangewezen worker; geen automatische overname op een ander toestel. Voorstel: maximaal 3 nieuwe kandidaatsets/app/week en 12 sets totaal/kalendermaand, instelbaar; de pilot gebruikt alleen JobHunter. Streef naar 10 echt verschillende ontwerpen per ronde zoals de manager-skill vraagt, maar gebruik bestaande bruikbare referenties en stop zodra gratis capaciteit/budget/kwaliteitsgate op is. Een ronde mag over perioden lopen, toon nooit fictieve of dubbele kandidaten om het aantal te halen. Geen periodiek genereren totdat de fabriek de taakroute en nul-kostentest bewezen heeft.
4. **Genereren:** maximaal één ontwerpvariant per werkbon in een eigen werkmap/branch; geen write access op app-productiecode, bestaande database, releases, API-sleutels, deploycommando's, updatefunctie of live diensten. Afbeeldingen én tokens waar mogelijk; een klikbare proef gebruikt alleen dezelfde fictieve JSON-gegevens. Geen onbeheerde AI die een bestaande repo automatisch overschrijft. Beeld alleen uit eigen/rechtmatig herbruikbare assets, geen kopie van een ander merk/interface.
5. **Controleren:** herhaal na generatie de pre-send privacycontrole op prompts, namen, inhoud, beeldtekst (OCR), bestandsmetadata en links vóór openbare opslag; een modeloutput is nooit automatisch vertrouwd. Externe of onbetrouwbare proefbestanden zijn ontrusted: standaard statische preview, geen netwerk/scripts/formulieren. Klikbare preview alleen na sandboxtest (#473): gescheiden origin/storage, strikt CSP zonder netwerk, geen echte API-/mail-/Google-aanroepen, geen toegang tot launcher, host of andere apps. Geen echte data in debuglogs. Fouten blokkeren de kandidaat; geen stil herstel dat vereiste functies weglaat.
6. **Bewaren:** pas na kwaliteitsgate naar de galerij. Elke variant heeft afleidbare herkomst, koststatus, tests, mobiel en desktop; mislukt/afgebroken werk wordt gemeld als zodanig, niet gepresenteerd als afgerond.
7. **Beoordelen en verfijnen:** eigenaar-voorkeur/feedback per app schrijft alleen persoonlijke ontwerpkeuzes. Nieuw revisieverzoek verwijst naar de vorige versie; andere visual AI mag kritiseren/verbeteren. Favoriet ≠ toestemming voor bouw.
8. **Goedkeuren voor bouw:** alleen de eigenaar kiest kandidaat-id, exacte versie, doel-app en afgebakende scope. Maak één implementatiewerkbon met baseline, tokens, screenshots, bestaande contracten en regressietests. Een code-AI op eigen branch implementeert UI met bestaande componenten; visuele generator doet dit niet rechtstreeks. Onafhankelijke review + groen + expliciete merge-/publicatierechten. Bij afwijzing blijft productie onaangeraakt. Geen automatische deployment, ook niet bij hoge ratings.

Staten werkbon: `wacht` → `ontwerpen` → `controle` → `beschikbaar` (of `geblokkeerd`). Staten kandidaatversie: `nieuw` → `te-beoordelen` → `verfijning-gevraagd/afgewezen` of `goedgekeurd-voor-bouw` → `implementatie-PR` → `geïmplementeerd` pas met bewezen merge/publicatie. Favorieten en scores zijn aparte voorkeuren, geen productie- of PR-status. De Sitrep laat zien wie werkte, wat echt is ontvangen, quota indien bekend en blockers; verzin niets.

## 5. Templateformaat en tokens

Voorgestelde opslag: alleen aantoonbaar synthetische, openbare ontwerpassets in `docs/design/templates/<app-id>/<kandidaat-id>/v<versie>/`; centrale index in datzelfde deel. De gemergede openbare index is een leesbare baseline per commit, geen bewijs dat lokale werkbonnen of persoonlijke voorkeuren synchroniseren. Persoonlijke voorkeuren, feedback en eventueel private ontwerpen in bestaande afgeschermde launcheropslag (#474), nooit in GitHub of als publieke link. Geen persoonsgegevens in bestandsnaam of metadata. Een private variant heeft dezelfde interne metadata, maar geen publiek pad. Verwijder geen oude versie bij verfijnen; hernoem geen bestaande app-id of opslagsleutel.

### Gezagsbron en werkregister: twee expliciete modi (D1/D3/D4)

**Gedeelde modus is alleen een optie wanneer bestaande fabriekssynchronisatie aantoonbaar werkt.** Pas inschakelen nadat een proef op pc en gsm de bestaande, toegestane opslagroute heeft geverifieerd: één gezaghebbende, niet-gevoelige catalogus/index en duurzaam werk-/maandregister, versiecontrole, atomaire claim en uniek opslaan per sleutel, crash/herstart, gelijktijdige aanvragen en afgebroken overdracht. Een gewone Git-index, #474 of exportbestand is op zichzelf geen bewezen gelijktijdige sync. Het register bevat alleen noodzakelijke niet-gevoelige metadata (taak-id, status, kandidaat-/maand-id, bronhash, worker-id, claim/vervalstatus en bewijs); geen voorkeurstekst, namen, echte data, privélinks of geheimen. Persoonlijke keuzes blijven lokaal totdat een **afzonderlijk geverifieerde private** sync-route voor die gegevens expliciet beschikbaar is. Gebruik bestaande diensten en toegestane rechten; geen nieuwe backend, betaald account, betaalde opslag of sleutel.

**Lokale modus is de veilige standaard zolang die proef ontbreekt:**

- Elk toestel heeft zijn eigen catalogusweergave (openbare baseline op vermelde commit + lokale/importeerde kandidaatversies) en privévoorkeuren. Export/import is bewust, met voorvertoning en revisie/hash; conflicten zichtbaar aan de eigenaar, geen stil overschrijven. Toon duidelijk `Lokaal op dit toestel` en wanneer de catalogus laatst is geïmporteerd. Doe geen belofte van gelijke favorieten, historie, maandreviews of live sync op desktop/gsm.
- Precies **één door de eigenaar aangewezen bestaande worker** verwerkt ontwerpwerk en maakt maandreviews. Voorstel: de bestaande hoofd-pc (Windows desktop) waarop de fabriek draait; één bestaande cloudworker kan alleen in plaats daarvan worden gekozen als de eigenaar die al gebruikt en gratis/toegankelijk blijkt. De scheduler staat standaard op alle toestellen uit; alleen het aangewezen toestel/worker-id mag starten. Gsm en overige pc's bekijken, kiezen lokaal en kunnen voorkeuren exporteren; ze starten geen automatische generatie, werkbonnen opnieuw uitvoeren of maandrun. Lokaal register kan niet technisch bewijzen wat een willekeurige andere installatie doet; configureer geen tweede worker.
- Op de aangewezen worker blijft een duurzaam lokaal register met werkbon-sleutel, fase, resultaat-hash, periodieke maand-sleutel en reeds verwerkte import-/verzoek-id's bestaan bij herstart. Reserveer de sleutel vóór uitvoering; een herhaling, geïmporteerde catalogus of maand-export is uitsluitend lezen/update van die bestaande vermelding, nooit een nieuwe uitvoering of notificatie. Een onbekende afloop na crash leidt tot reconciliatie van het resultaat, niet opnieuw genereren. Gelijke hashes/versie-id's ontdubbelen; een import kan de scheduler of workerrol niet inschakelen.
- **Lease en inbegrepen-kostengrens:** de gezaghebbende worker registreert vóór provideroproep een unieke werkbon-/poging-id plus lease-id, fencing-versie en vervaldatum; lokale modus heeft één exclusieve worker, gedeelde modus gebruikt de bewezen atomaire claim. Alleen de houder met actuele fencing-versie mag resultaat opslaan. Reserveer tegelijk de bekende maximale taakcapaciteit in de gedeelde quotapot en bevestig `extraCostMaxEur=0` voor taak/maand. Geen parallelle reserveringen boven dezelfde inbegrepen pot, geen hernieuwde betaling/oproep voor onbekende afloop. Hercontroleer quota, scope en toelating direct vóór oproep en registreer uitgegeven eenheden/resultaat/werkelijke extra kosten indien aantoonbaar. Lease verlopen/429/crash/timeout = geen automatische herhaling zolang niet vaststaat of provider uitvoering/consumptie al plaatsvond; reconcilieer met bestaande output/poging en instantie. Alleen bewezen niet-uitgevoerde/niet-gefactureerde poging mag binnen resterende reservatie dezelfde werkbon vervolgen, max. twee technische pogingen zoals §3. Oude leasehouder kan na overname niet opslaan; alleen één definitieve resultaat-hash, één publicatievoorstel, één kostregistratie. Bij kost-onzekerheid of ontbrekende veilige capaciteit: blokkeer, geef een statisch alternatief/no-output-overdracht; de reviewreserve blijft beschikbaar.
- Is de aangewezen worker offline, zonder geverifieerde gratis route of zonder register, dan stopt het automatische ontwerpwerk. Andere toestellen nemen niets stil over. Dezelfde worker haalt ontbrekende perioden één keer in bij volgende start met register; vermeld werkelijke inhaaldatum en alleen aantoonbaar werk uit de betreffende periode, anders leeg/uitgesteld. Bewaar ook een lege/uitgestelde review. Geen register = geen automatische catch-up, geen gok.
- Overstappen naar een ander bestaand toestel/worker kan alleen na expliciete keuze: pauzeer en deactiveer aantoonbaar de vorige scheduler, reconcilieer open claims, exporteer het duurzame register en importeer/valideer dit op de nieuwe worker vóór activatie. Geen bevestigde uitschakeling of geen volledig register beschikbaar: stop, wacht op inspectie/herstel; niet automatisch overnemen. In geverifieerde gedeelde modus kan een opvolger alleen met dezelfde unieke sleutels en bevestigde atomaire claim werken. Geen tweede werkbon, maandrun of replay bij wisselen tussen pc en gsm.

### Online visuele referentiebibliotheek

De eigenaar heeft geselecteerde eerder gegenereerde ontwerpbeelden expliciet gekozen **als visuele referenties voor andere AI's**, niet als bouwbesluit. Bewaar de exacte geselecteerde beeldpanelen in dezelfde canonieke repo-bibliotheek: `docs/design/templates/jobhunter/<candidate-id>/v1/reference.png` + `manifest.json`; `docs/design/templates/jobhunter/index.json` is de per-app index en `README.md` de leesbare ingang. Geen tweede assetbibliotheek onder `launcher/`. Maak volgende revisies `v2/` enz. als nieuwe bestanden; een bronpaneel blijft onveranderd terugvindbaar. In de eerste ronde zijn de geselecteerde referentie-ID's:

| Referentie-ID | Bewezen herkomst | Wat bewaard mag worden |
| --- | --- | --- |
| r01-04-folio, r01-05-terminal, r01-07-nordic, r01-08-focus, r01-09-zine | Google AI Studio / Nano Banana 3, mobiele schermpanelen uit de twee ontvangen beelden (1–10) | Exact gekozen panelen; geen desktopbeeld verzinnen of dupliceren. |
| r01-11-scandinavian, r01-14-lolas-studio, r01-15-signal, r01-17-lolas-lounge | OpenAI ImageGen, ontvangen borden 11–20 | Exact gekozen mobiele én desktopdelen als die aanwezig zijn. |

Dit is een inhoudsopgave/verwachte import van de afzonderlijke asset-PR; dit plan beweert niet dat die bestanden al in main staan. Bewijs per geselecteerd paneel: exacte bron/nummer, herkomstprovider, model indien werkelijk bekend, oorspronkelijke generatie-/bronhash en prompt-/fixturehash indien beschikbaar, transformatie (pixelbehoudende extractie uit beeldbord, geen vervangende AI-render), SHA-256 van het opgeslagen bestand, werkelijke afmetingen/MIME en aanwezige panelen, datum indien bekend; geen privé Library-id, privé link, accountnaam of ruwe prompt. Laat AI's de daadwerkelijke afbeelding en manifest lezen; een tekstbeschrijving of link naar een niet-opgeslagen afbeelding is geen vervanging. Een latere variant verwijst naar de exacte gekozen bron-referentie inclusief hash, niet alleen naar het nummer. Eerst verifiëren dat indexpad, manifest-ID en hash overeenkomen; geen willekeurige bestanden uitvoeren. Bewaar zichtbare herkomst en markeer AI-gegenereerd; probeer herkomst/watermerk niet weg te werken. [Google voorwaarden](https://aistudio.google.com/docs/terms) en [OpenAI EU-voorwaarden](https://openai.com/en-GB/policies/eu-terms-of-use/) behandelen de gebruiker/provider-rechten in output; dat is geen automatische verklaring dat elk beeld vrij van rechten van derden is. Leg bronvoorwaarden en door eigenaar toegestane referentie-opslag vast, geen verzonnen MIT/CC/public-domain-licentie. Scan tekst/beeld/metadata en rechten vóór openbare opslag; niet bevestigde rechten of privacy = nog niet publiceren.

**Referentie ≠ kandidaat ≠ productie:** `selectionStatus` is `selected-reference`, `not-selected` of `archived`; `status` blijft de kandidaat-workflowstatus, `approval.state` wordt alleen na expliciete menselijke bouwkeuze `approved-for-build`. Een geselecteerde historische referentie mag ontbrekende bron-/prompt-/fixturehash of exactheid van model hebben (eerlijk `null` + reden), maar is dan **uitsluitend ontwerpinspiratie**, geen gevalideerde kandidaat, geen getest interactiescherm en geen bouwgoedkeuring. Nieuwe kandidaten hebben volledige veilige herkomst en testbewijzen; geen ongescande concepten importeren. Alleen gekozen referentiepanelen publiceren; niet-gekozen borden blijven privé of als uitsluitend toegestane archiefmetadata, geen nieuwe publieke extra beelden zonder keuze. Archiveren verbergt een referentie uit de actieve selectie en verwijdert geen eerdere versie; nieuwe selectie is een voorkeur, afzonderlijk van approval. Geen persoonlijke favorieten/opmerkingen in de publieke index.

**Manifestvoorbeeld (fictief; geselecteerde referentie, geen bouwautorisatie):**
```json
{
  "schemaVersion": 1,
  "appId": "jobhunter",
  "roundId": "ronde-01",
  "candidateId": "r01-voorbeeld",
  "version": 1,
  "parentVersion": null,
  "baseCommit": null,
  "promptHash": null,
  "fixtureHash": null,
  "generatorId": "voorbeeld",
  "model": null,
  "createdAt": null,
  "kind": "static-mockup",
  "assets": {
    "reference": {
      "path": "reference.png",
      "sha256": null,
      "mediaType": "image/png",
      "width": null,
      "height": null,
      "panels": [
        "mobile"
      ]
    },
    "mobile": null,
    "desktop": null,
    "tokens": null
  },
  "review": {
    "privacy": "pending",
    "accessibility": "pending",
    "functional": "not-tested",
    "independent": "pending"
  },
  "provenance": {
    "origin": "synthetic-gen-image",
    "licence": "unknown",
    "transform": "pixel-preserving-panel-extraction",
    "sourceName": "voorbeeldronde/paneel",
    "sourceSha256": null,
    "missingMetadataReason": "Fictief voorbeeld, geen werkelijke referentie"
  },
  "cost": {
    "maxEur": 0,
    "actualEur": null
  },
  "selectionStatus": "selected-reference",
  "status": "te-beoordelen",
  "approval": {
    "state": "not-approved-for-build"
  }
}
```

**Per-app indexvoorbeeld (fictief):**
```json
{
  "schemaVersion": 1,
  "appId": "jobhunter",
  "entries": [
    {
      "candidateId": "r01-voorbeeld",
      "roundId": "ronde-01",
      "version": 1,
      "manifest": "r01-voorbeeld/v1/manifest.json",
      "selectionStatus": "selected-reference"
    }
  ]
}
```

Voor een echte nieuwe kandidaat zijn broncommit, hash van ontwerpbrief en fixtures, assetpaden + contenthash, tijd, maker/model (of handmatig), assetrechten en testbewijs verplicht; onbekende waarden zijn `null`, geen nepmeting en ontbrekend verplicht bewijs blokkeert promotie. Ouder-/versie-id is onveranderlijk. Previewtypen: `static-mockup`, `interactive-demo`, `baseline`, `motion-demo`. `assets.reference` mag één gecombineerd origineel paneel zijn met een array `panels` voor wat werkelijk aanwezig is; ontbrekende mobiele/desktopweergave wordt niet als uitgevoerd geteld. Hash bevat 64 kleine hextekens van de exacte bytes, bestandspad is relatief binnen de kandidaatversie, nooit extern. `approval` van een echt goedgekeurde kandidaat bevat ten minste exacte kandidaat-id, versie, assethash, doel-app, scope en verwijzing naar de expliciete keuze in de afgeschermde goedkeuringsstroom; geen persoonlijke gegevens in publieke manifesten. Geen statische HTML of beeld als werkende app verkopen.

**Uitbreiding voor korte beweging:** alleen na aparte passende werkbon, kwaliteits-/kostengate en bewezen capability. Een motion-demo heeft altijd een statische `poster`/fallback met hash, optioneel `assets.motion` met lokaal bestand, hash, werkelijk formaat/dimensies/duur en `audio:false`. Kleine animaties bij voorkeur deterministische CSS/SVG/frames (geen onbeheerde scripts), of een reeds inbegrepen geverifieerde video-route voor geabstraheerde motion studies. Geen audio, muziek, voiceover, externe autoplay of media-oproepen; als een provider een clip met geluid levert, geen publicatie vóór de gecontroleerde geluidloze export. Standaard niet automatisch afspelen: duidelijke play/pauze, toetsenbordbediening, statisch alternatief, `prefers-reduced-motion` en bestaande instelling respecteren; geen informatie alleen in beweging of geluid, geen flitsen/knipperen. Test werkelijke media, geen trackers/netwerk/permissions. Voorstel max. 6 seconden, 1280×720 en 4 MiB per clip, één clip per kandidaat; lagere kost-/opslaglimiet is leidend. Animatie mag nooit een normale taak, noodstop of leesbaarheid vertragen en is optioneel in elke variant.

**Opslaggrenzen:** exporteer geoptimaliseerde PNG/WebP-previews zonder EXIF. Voorstel harde defaults per preview: max. 2 MiB en 4096×4096 px; max. 8 preview-assets per kandidaat. Handhaaf naast de maandelijkse kandidaatlimiet een instelbare totale ruimtebegroting in bestaande opslag; stop bij overschrijding of onbekende extra kosten in plaats van binaries en cloudkosten onbeperkt te laten groeien. Weiger te grote, ongeldige of onbetrouwbare SVG/HTML/archive-invoer vóór parsen/renderen; geen uitpakarchieven in de pilot. Tijdelijke cache/tussenproducten alleen opruimen volgens apart afgesproken retentiebeleid; goedgekeurde versie-/testbewijzen blijven bewaard, geen stille verwijdering.

**Tokens:** één semantische laag boven het bestaande Studio-kit-thema, met versie en fallback. Bijvoorbeeld `color.surface/background/text/muted/accent/success/warning/error`, `type.family/size/weight`, `space.scale`, `radius.card`, `shadow.panel`, `motion.reduced`, `layout.variant`. Tokens worden eerst op proefcomponenten toegepast. Statuskleur heeft ook een tekstlabel/icoon, noodstop blijft herkenbaar. App-id, API-contract, acties, opslag, privacygrenzen en bestaande instellingen worden niet door tokens gewijzigd. Bij keuze voor een nieuw layouttype moet implementatie als aparte UI-PR nagekeken worden. Geen nieuw wereldwijd themasysteem naast #538.

## 6. Maandritme: kijken, beoordelen, verbeteren

- Voorstel: op de laatste kalenderdag van elke maand om 18.00 uur in Europe/Brussels één overzicht in De Softwarefabriek → Ontwerpen; pas na de pilot bewezen en het schema door de fabriek ondersteund. **De unieke sleutel `design-review:YYYY-MM` is alleen uniek binnen het duurzame register van §5, niet vanzelf over lokale toestellen.** In geverifieerde gedeelde modus claimt een worker de sleutel atomair in het gezaghebbende register. In lokale modus voert uitsluitend de aangewezen worker de maandreview uit; pc/gsm die alleen bekijken starten geen review. Was deze worker offline, dan haalt hij de gemiste maand één keer in bij volgende start met hetzelfde register; bij onzekere uitkomst eerst reconciliëren. Andere toestellen krijgen pas dezelfde maandreview na bewust importeren of een geverifieerde bestaande gedeelde route; import mag nooit een run of tweede melding opnieuw afspelen.
- Toon per app: nieuwe geteste kandidaten, favorieten en nog te beoordelen, eerdere voorkeuren, vergelijkingen met vorige maand, voorgestelde verfijningen, afgeronde implementatie-PR's met echte status, mislukt/uitgesteld werk en bewezen extra kost (onbekend als niet gemeten). Geen automatische aankoop, geen blinde merge of release.
- Laat de eigenaar snel 2–3 beste varianten per app bekijken, verder bladeren of uitstellen. Afwijzing/uitstel blijft bewaard, favoriete richting stuurt toekomstige briefs, niet automatisch de live app. Gebruik geen persoonlijke opmerkingen in prompts naar andere diensten zonder dat ze daarvoor veilig zijn gemaakt.
- Nieuwe maand begint met de bestaande kandidaten in de gezaghebbende catalogus of op het aangewezen toestel; geen werk weggooien omdat de kalender wisselt. Alle voorgelegde versies blijven terugvindbaar met versie, datum en testbewijs in de gekozen opslagmodus.

## 7. Uitvoering in kleine stappen

Splits telkens één stap in één AI-task, met claim, test en onafhankelijke nakijker. Dit plan op zichzelf activeert nog geen generator en geeft geen productie- of betalingsrechten.

**Afhankelijkheden en bestaand werk vóór D1/D2/D3:** bouw alleen in de canonieke launcher `launcher/` volgens #469 (en de bestaande gedeelde Studio-kit), nooit in de oude Council-UI `app/`. Lees bij iedere start de actuele main, open PR's, relevante claims en checks. Onafhankelijke stand op 31-12-2026: [#565](https://github.com/BigD2920/softwarefabriek/pull/565) voor #540 is open/mergeable; [#572](https://github.com/BigD2920/softwarefabriek/pull/572) voor #537 is draft met conflict; [#564](https://github.com/BigD2920/softwarefabriek/pull/564) voor #548 botst; [#514](https://github.com/BigD2920/softwarefabriek/pull/514) noemt #472 maar wijzigt de oude `app/` en is dus geen gezaghebbende launcherimplementatie. Dat betekent niet dat een PR automatisch samenvoegklaar is. Eerst actuele stand controleren, eigenaren/reviewers laten reconciliëren en bestaande bruikbare wijzigingen via review op canonieke main brengen; geen overlappende bestanden claimen zolang dat werk openstaat, geen tweede #472-bouwpad.
- D1 mag het catalogus-/registercontract en standalone prototype uitwerken op de nieuwste canonieke main zonder overlappende bestanden; aansluitingen op #474 pas na expliciete keuze van de opslagmodus (§5).
- D2 aansluitingen op #472/#537 en bestaande skins (#548) pas nadat het benodigde werk gereviewd en beschikbaar op canonieke main is of expliciet als afzonderlijke niet-overlappende integratie is vastgesteld. Niet voortbouwen op ongesamengevoegde conflicttakken.
- D3 gebruikt de veilige bestaande testversie-aanpak #540 (PR #565) en afscherming #473 pas nadat de benodigde delen getest, gereviewd en op canonieke main beschikbaar zijn. Tot dan fixtures en lokale standalone proef zonder netwerk, geen automatische productie-route. Test ook het actieve registercontract uit D1. De voortgang van #625/#626 of JobHunter-UI maakt deze launcherafhankelijkheden niet vanzelf klaar.

| Fase | Werk | Klaar als |
| --- | --- | --- |
| D0: veilige basis/pilot | Inventaris van bestaande ontwerpbestanden en JobHunter-demo; twee kandidaat-provider-proeven op identieke synthetische taak, nul-kostentoets. | Bestaande ontwerpen geïmporteerd zonder dubbel werk; per beschikbare route bewijs, quota onbekend expliciet. Geen productie- of privédata gebruikt. |
| D1: catalogus | JSON-validatie, unieke kandidaat/versie en index; gezaghebbende opslagmodus (§5), duurzaam werk-/maandregister, vaste desktop- en mobielpreview. | Twee varianten importeren/valideren; echte geselecteerde referentiepanelen apart importeren, hash/path/index/versie/attributie overeen, ontbrekend bewijs alleen als reference-only met reden. Ongeldige paden, doublures en privéverwijzingen geblokkeerd; selectie/archief/approval niet verwisselen. Test twee toestellen: zonder sync blijven voorkeuren lokaal, import activeert geen werk, één aangewezen worker. Gedeelde modus alleen na race-/crash-/claimtest met de bestaande sync. |
| D2: launcher-galerij | Ontwerpen-tab en per-app link in canonieke launcher na benodigde afhankelijkheden; filter/zoeken, vergelijken, favoriet, rating, feedback, geschiedenis. | 360/390 en 1280/1440 breed, toetsenbord en schermlezer; app open één klik; opslag na herstart zonder data uit andere app; favoriet/refine wijzigt productie niet; lokale/gekoppelde bron en versie duidelijk. |
| D3: wachtrij en kwaliteitsgate | Ontwerpbrief uit bestaande app; hergebruik gereviewde #540/#473 proef/afscherming, router, geverifieerde AI's, bewezen register, idempotentie, nul-euro stop. | Twee nep-adapters: gekozen skill en bewijs, gedeelde quotapot/reservering, limiet/invalroute, lease/fencing, crash/retry/onbekende providerafloop, geen extra oproep of dubbele werkbon/replay tussen toestellen, alleen aangewezen lokale worker als sync ontbreekt. Gezaaide fictieve e-mail/key of onbetrouwbare instructie veroorzaakt 0 provideroproepen en 0 publieke writes. Geen echte data/API/kosten; automatische route pas na echte veilige gratis proef. Video niet inplannen zonder bewezen toegestane output/capaciteit, statische fallback getest. |
| D4: maandreview | Tijdzone, periode, voortgang/evidence, voorkeuren en verfijningen; maand-sleutel in bestaand bewezen gedeeld register of op de aangewezen lokale worker. | Februari/maandgrens/DST/offline/catch-up; twee devices dragen dezelfde sleutel niet twee keer uit, import en herstart spelen geen run/melding opnieuw af; gecontroleerde workerwissel bewaart ledger, bij ontbrekend bewijs stopt hij. Geen gedeelde syncbelofte in lokale modus. De maandpagina meldt eerlijk als er niets nieuws is. |
| D5: gecontroleerde implementatie | Expliciete goedkeuring van één versie → bestaande taakkaart/PR-flow. | Geen approve uit rating of selectie; rejected/stale versie/hash wordt geweigerd. Test PR behoudt alle appfuncties en veiligheid, inclusief JobHunter synthetische snelle afwijs-/reden-/undo-flow en leesmodus; echte writes alleen na afzonderlijk goedgekeurd trackercontract. Onafhankelijke review, geen automatische merge/deploy. |
| D6: uitbreiden | Na eigenaar-goedkeuring JobHunter-pilot: één bestaande app per keer. | Geen verstoring launcher of productie; herbruikbare tokens/testfixtures. Nieuwe privé-app alleen met synthetische schema's, eigenaar-akkoord en zonder uploads van privécode. |

## 8. Eerste pilot: JobHunter, niet opnieuw bouwen

- Baseline is de bestaande kaartinterface in [JobHunter](../apps/jobhunter/README.md), in het bijzonder `apps/jobhunter/kaarten/` en de standalone eigenaar-only proef. Voor ontwerpen uitsluitend verzonnen vacatures/loon/reistijden/score/status, nooit de echte tracker of Google-login. De huidige privé read-only app blijft ongewijzigd.
- Focus: een volledig professionele productflow in plaats van alleen een mooie lap UI: beste vacatures eerst, heldere lijst en detail, filter en zoek, mobiele éénhandbediening, score/status/afstand/loon, geschiedenis als aparte lijst, bron/link/verzendstatus, fout/lege lijst/noodstop en duidelijke leesstatus. Varianten behouden alle bestaande functies; geen ontwerp maakt echte goedkeur-/verzendknoppen actief.
- **Snel afwijzen en reden** is een gewenste toekomstige gebruikersfunctie, nog geen productiebevoegdheid. Ontwerp een zichtbare, snelle Afwijzen-actie bij de vacature met optionele vaste reden (bv. afstand, loon, vereisten, interesse, anders) en korte persoonlijke toelichting; overslaan/later is niet hetzelfde als afwijzen. Toon de reden terug in geschiedenis/overzicht, voorkom foutklik met een duidelijke ongedaanmaken-mogelijkheid, statusstap en toegankelijk toetsenbordbediening. In een klikbare proef gebeurt dit uitsluitend in lokale fictieve toestand met dezelfde ID en status; herstel/reset/fouten testbaar. Dit is geen automatische AI-afwijzing en staat los van de knop Afwijzen in de ontwerpbibliotheek.
- Live koppeling pas in apart goedgekeurde implementatietaak: de huidige eigenaar-only app blijft read-only, en het bestaande trackercontract wordt eerst beoordeeld. Eén bron van waarheid, geen nieuwe sollicitatiedatabase, geen verzonnen reden of beslissing, geen opslag van persoonsgegevens in GitHub/beelden/feedback, geen verzending, Google-schrijf- of noodstoprechten uit design. Expliciete eigenaaractie met status/version-check/noodstop, logging, dubbele actie/retry voorkomen, undo betekenis helder (ook bij fout of gewijzigde rij), onafhankelijke review en tests; wijzigingen aan echte tracker/koppeling/uitrol vragen aparte goedkeuring. De professionaliteitsproef omvat ook lege lijst, verlopen vacature, fout/geen verbinding, leesmodus en historie.
- Neem de reeds gevraagde ontwerpvoorbeelden eerst over als ze bestaan en de privacy-/licentiecontrole slagen; maak daarna een kleine selectie van minimaal twee duidelijk verschillende, vergelijkbare templates. Het gaat hier om de **bibliotheek en workflow**, niet om nu een nieuwe gehele app te bouwen.
- Eerste proeftaak: één dezelfde fictieve gebruikersreis door de baseline en kandidaat: selecteer filters, lees vacature en details, zie niet-te-beoordelen historie, terug naar lijst. Vergelijk met dezelfde dataset, geen live backend. Een apart toekomstig goedgekeurd UI-PR mag pas na functionaliteitsreview aan de productieversie komen.

## 9. Kwaliteitsgate vóór een kandidaat of implementatie-PR

- **Privacy & beveiliging (hard):** synthetische fixtures; exacte uitgaande pakket vóór provideroproep en output vóór openbare opslag controleren (0 provideroproepen/writes als onzeker). Geen persoonsgegevens/privé-links/secrets in assets, metadata, prompt of screenshots; sandbox kan niet naar netwerk, productie, andere app, launcher-opslag, betaal- of verstuuractie. Verboden URL en script tests. Fout is geen kandidaat.
- **Toegankelijkheid (hard):** [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), tekstcontrast minimaal 4,5:1 (uitzondering groot 3:1), interactieve elementen in onze UI minimaal 44×44 CSS-px, focus zichtbaar, betekenis nooit alleen kleur, tekst 200% zoom, schermlezerlabels, minder beweging. Controleer licht/donker waar ondersteund. Voor een beeldschets gelden leesbaarheid/contrast als voorlopige beoordeling; toetsenbord/schermlezer alleen in klikbare UI getest.
- **Visueel (hard voor werkende demo, anders als voorlopige mockup):** vaste viewport 360/390/1280/1440, gelijke browser/OS/font/fixture, lange tekst en lege/fout-/noodstoptoestand. Geen horizontale scroll of afgesneden inhoud. Exacte gekozen referentiepanelen als beelden vergelijken op hash/bron, geen hertekende imitatie als originele referentie. Motion is geluidloos, met statische fallback, play/pauze en minder-beweging-test, nooit nodig om inhoud of een actie te begrijpen. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) met vast capturescenario; diff met baseline, inhoudelijke review van bedoelde veranderingen. Geen snapshot bijwerken alleen om groen te zien.
- **Functie (hard vóór bouwen/publiceren):** bestaande app-tests en primaire gebruikersreizen slagen, identieke kernacties/statussen, geen wijziging aan data-opslag, beveiliging, netwerk of noodstop. Geen regressie aan live app; terugzetten van ontwerpversie mogelijk zonder gegevensverlies. Een tweede AI beoordeelt onafhankelijk. Testbewijzen bij PR; echte gsm/desktop indien beschikbaar, anders eerlijk "niet getest".
- **Kosten (hard):** €0 extra bevestigd vóór en na provideractie; onbekend is niet groen. Een gratis schets blijft ook bruikbaar zonder verdere AI-oproep.

**Eindacceptatie:** de eigenaar opent De Softwarefabriek op gsm/desktop, bladert door per-app ontwerpversies, zet favorieten en feedback, ziet een reproduceerbaar maandoverzicht op de aangewezen worker (of via geverifieerde bestaande sync/import), kan één exacte versie voor een implementatie-PR kiezen en kan terugkeren naar vorige voorkeur. Er is aantoonbaar geen automatische wijziging aan de live app, geen uitlek van gegevens en geen onverwachte kosten.
