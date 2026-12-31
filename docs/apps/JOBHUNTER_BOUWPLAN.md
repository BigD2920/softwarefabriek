# Bouwplan JobHunter: de hele werkstroom in één programma

**Voor:** elke AI die aan JobHunter bouwt. **Opdracht van de eigenaar:** 23-12-2026. **Historische status (27-12-2026):** stap 0, 1 en 2 waren klaar. **Actueel (31-12-2026):** [#461](https://github.com/BigD2920/softwarefabriek/issues/461) is de stuurtaak, §9 bevat de productaudit, het vervolgplan en de actuele alleen-lezen grens. De oude artifactstappen blijven hieronder als historische context.
**Taak nemen:** volg [#461](https://github.com/BigD2920/softwarefabriek/issues/461) en de bestaande deeltaken. Open geen dubbel bouwplan.

## 1. Doel

Vandaag loopt solliciteren via twee systemen die niets van elkaar weten: de app JobHunter en een aparte tracker (een spreadsheet). De eigenaar wil alles in JobHunter doen:

1. vacature vinden
2. voorstel nalezen en goedkeuren
3. versturen, of een webformulier vlot invullen
4. antwoord en opvolging bijhouden
5. zien hoe het deze week gaat

**Klaar betekent:** de eigenaar hoeft de spreadsheet niet meer te openen, en geen enkele sollicitatie of vacature is verloren gegaan.

## 2. Waar je werkt

| Wat | Waar |
|---|---|
| Dit plan en de taak | Deze repo (openbaar) |
| De code van JobHunter | Deze repo, map [`apps/jobhunter`](../../apps/jobhunter/README.md) (sinds 27-12-2026) |
| Kolommen, statussen, criteria en andere privégegevens | Privé-repo, reactie "Privébijlage" onder issue #29 |

- **Heb je voor een stap de privébijlage nodig en geen toegang?** Schrijf: `ACTIE VOOR JOU: geef <AI> toegang tot ai-software-studio`. Raad niet wat erin staat; pak intussen een stap die zonder kan.
- Maak je branch en PR **in deze repo**, één stap per PR. Lees eerst de README van de app.
- Persoonlijke gegevens staan alleen in de eigen opslag van de gebruiker (`jh/profiel`), nooit in de code.
- Zet **niets** uit de privé-repo hier: geen namen, bedrijven, vacatures, bedragen, plaatsen, mailadressen of links naar bestanden van de eigenaar. Dat geldt ook voor reacties op issues.
- The Council en JobHunter blijven aparte apps. Bouw geen koppeling tussen de twee.

## 3. Vaste regels

1. **De app verstuurt zelf geen mail.** Goedkeuren maakt een concept in de mailbox; de eigenaar drukt op Verzenden. Zie keuze A in §8.
2. **Alleen een tik van de eigenaar keurt goed.** Geen AI, scan of automatische stap zet een goedkeuring.
3. **Noodstop.** Staat de noodstop in de tracker op iets anders dan exact de waarde "uit", of is hij onleesbaar? Dan zijn alle knoppen die schrijven of concepten maken uitgeschakeld.
4. **Nooit verwijderen.** Geen rijen, vacatures, mails of bestanden. Alleen een status wijzigen.
5. **Bestaande gegevens blijven werken.** Hernoem geen databasepaden en maak geen nieuw artifact voor de app. Versienummers gaan nooit omlaag.
6. **Geplande scans blijven uit** tot de eigenaar vraagt ze aan te zetten.
7. **Alles is gratis.** Geen betaalde dienst, geen account of sleutel die de eigenaar moet maken.
8. **Tests gebruiken verzonnen gegevens.**
9. **Een AI merget nooit zelf** en schrijft altijd op wat niet getest is.

## 4. Ontwerp

- **De tracker is de enige lijst van sollicitaties.** De eigen database van JobHunter blijft bestaan als lijst van *gevonden vacatures*. Een vacature gaat pas naar de tracker als de eigenaar daarop tikt.
- **Geen kopie.** Rijen uit de tracker blijven in het geheugen van de app en worden niet in de database gezet. Zo kunnen er geen twee waarheden ontstaan.
- **Leeslaag apart.** Een nieuw bestand `tracker.js` bevat alleen pure functies: rijen omzetten, status bepalen, dubbels zoeken en controles vóór het schrijven. Het raakt het scherm en het netwerk niet aan, zodat je het met Node kan testen.
- **Verversen** bij het openen, bij een tik op de knop en na elke schrijfactie. Niet op een timer.
- **Kan de tracker niet gelezen worden?** Dan werkt JobHunter verder zoals nu en toont het één duidelijke melding.

### Status bepalen

Gebruik deze volgorde. De eerste die past, wint.

1. Een eindstatus in de lijst met sollicitaties (afgewezen, afgehaakt, aangenomen en dergelijke).
2. De tekst in de kolom "verstuurd op" (datum, zelf in te vullen, niet verstuurd, vervallen, concept klaar, bezig).
3. De gewone status.
4. Onbekende tekst: toon de rij onder **Aandacht**, met de letterlijke tekst. Gok nooit.

### Veilig schrijven

Een eerdere fout: rijen werden overschreven omdat een AI het rijnummer uit het ID berekende. Daarom bij **elke** schrijfactie:

1. Controleer de kolomkoppen. Wijken ze af, dan wordt de app alleen-lezen en staat er een melding.
2. Lees de noodstop opnieuw.
3. Zoek de rij op ID **en** bedrijf **en** soort. Eén ID kan meerdere rijen hebben (sollicitatie, opvolgmail, antwoord). Vind je geen of meer dan één rij, stop dan.
4. Lees de rij opnieuw, vlak voor je schrijft. Is ze intussen veranderd, stop dan en toon de nieuwe stand.
5. Schrijf losse cellen, nooit een hele rij of een heel blad.
6. Lees terug en vergelijk.
7. Schrijf één regel in het logboek van de tracker, ook als het mislukt.

Let ook op:

- Rijen komen terug als tekst, en lege cellen achteraan ontbreken.
- "Toevoegen onderaan" komt verkeerd uit, omdat lege rijen al selectievakjes bevatten. Zoek zelf de eerste rij zonder ID en zonder bedrijf.
- Een nieuw ID is het hoogste ID uit beide lijsten plus 1.
- Tekst die begint met `=`, `+`, `-` of `@` kan als formule gelezen worden. Maak die onschadelijk.
- Een andere AI kan met dezelfde rij bezig zijn. Respecteer de markering "bezig" en zet er zelf ook een voor je een concept maakt.

## 5. Stappen

Neem ze op volgorde, één stap per PR. Zet eerst `bezig: <naam>, stap <nr>` onder de taak. Een stap is pas af als de vorige gemerged is, tenzij er iets anders staat.

### Stap 0: JobHunter 0.4.0 op `main` (eigenaar)
Klaar op 24-12-2026.

### Stap 1: zelfde criteria overal (klaar)
1. Neem de criteria uit de privébijlage.
2. Pas ze aan in het profiel, de filters, de teksten in de app, de instructies en de scanprompts. Zoek ook naar de oude waarde in tekst.
3. Bouw `index.html` opnieuw.

**Klaar als:** de twee grensgevallen uit de privébijlage een test hebben (één blijft zichtbaar, één niet), en de oude waarde nergens meer staat.

### Stap 2: leeslaag `tracker.js` (klaar)
1. Schrijf de functies uit §4: rijen omzetten, status bepalen, dubbels zoeken, controles vóór het schrijven.
2. Voeg het bestand toe aan het bouwscript.
3. Een dubbel is: zelfde vacaturenummer of link, of zelfde bedrijf met een sterk gelijkende functietitel.

**Klaar als:** er Node-tests zijn voor korte rijen, lege cellen, elke statusvariant, onbekende tekst, afwijkende koppen, twee rijen met hetzelfde ID, een veranderde rij, formuletekst, en een noodstop die aan, leeg of onleesbaar is.

### Stap 3: één lijst in de app, alleen lezen (versie 0.5.0)
1. Toon tracker-items en gevonden vacatures in de bestaande schermen, met een duidelijk label waar iets vandaan komt.
2. Toon bij een gevonden vacature "staat al in de tracker" als het een dubbel is.
3. Laat het weekoverzicht sollicitaties uit de tracker meetellen, elk maar één keer.
4. Er is nog **geen** knop die in de tracker schrijft.

**Klaar als:** alles werkt met nagebootste trackergegevens, ook bij een leesfout, en op 360, 390 en 1440 px breed.

### Stap 4: lezen echt aanzetten (alleen Claude)
Alleen Claude kan de app bijwerken en rechten geven, via het account van de eigenaar.
1. Geef de app alleen het **leesrecht** op spreadsheets.
2. Werk het bestaande artifact bij en noteer de vorige versie als terugweg.
3. Doe een echte leestest en vergelijk de aantallen met de tracker.

**Onzeker:** het is nog niet getest of een artifact spreadsheets rechtstreeks kan lezen. Lukt het niet, probeer dan het bestand te lezen via de Drive-koppeling die de app al heeft. Lukt ook dat niet, stop dan en meld het. Begin niet aan stap 5.

### Stap 5: goedkeuren en bijwerken vanuit de app (versie 0.6.0)
1. Bouw de knoppen **Goedkeuren**, **Afwijzen**, **Verstuurd** en **Antwoord gekregen**, met de regels uit §4 "Veilig schrijven".
2. Goedkeuren van een sollicitatie: markering "bezig", concept in de mailbox met precies de tekst uit de tracker en het juiste cv, daarna "concept klaar". Zo maakt een andere AI geen tweede concept.
3. Goedkeuren van een opvolgmail of antwoord zet alleen de goedkeuring. De app maakt daar geen concept van.
4. Mislukt het concept? Toon de fout, zet de markering "bezig" terug en laat de rij wachten.
5. Een dubbele tik mag nooit twee concepten geven.
6. Ongedaan maken blijft werken, zolang er niets verstuurd is.

**Klaar als:** er een test is voor elke knop, een dubbele tik, een mislukt concept, een veranderde rij, de noodstop en het terugdraaien.

### Stap 6: hulp bij webformulieren
De app kan niets invullen of uploaden op een andere website. Ze kan het wel kort maken.
1. Toon één vacature tegelijk, hoogste score eerst.
2. Knoppen: open formulier, kopieer per veld, download cv, **Gedaan**, **Overslaan**.
3. Persoonlijke velden vult de eigenaar één keer in de app in. Ze staan alleen in de privédatabase van de app, nooit in de code of een repo.

**Klaar als:** het met één hand werkt op 390 px breed, en "Gedaan" de rij in de tracker bijwerkt.

### Stap 7: nieuwe vacature en opvolging
1. Knop **Naar tracker** bij een gevonden vacature. Controleer eerst op dubbels en zet nooit zelf een goedkeuring.
2. Toon wanneer opvolgen aan de beurt is en wanneer iets geldt als "geen antwoord". De termijnen staan in de privébijlage.
3. Toon een waarschuwing bij het dagmaximum en bij een uitgesloten bedrijf.

**Klaar als:** de knop twee keer indrukken één rij geeft, en de termijnen getest zijn rond middernacht en over een maandgrens.

### Stap 8: schrijven echt aanzetten (alleen Claude)
1. Pas na afzonderlijke expliciete goedkeuring van de eigenaar: geef de app het schrijfrecht op spreadsheets, en geen recht om mail te versturen. De huidige proef heeft uitsluitend leesrechten en identiteit.
2. Pas de spelregels van de tracker aan, zodat andere AI's weten dat een goedkeuring uit JobHunter van de eigenaar komt.
3. Doe samen met de eigenaar één echte proef: goedkeuren, concept nakijken, logboek nakijken.
4. Bewaar vooraf een kopie van de tracker en de vorige versie van de app.

**Klaar als:** de proef gelukt is en de eigenaar bevestigt dat hij de spreadsheet niet meer nodig heeft.

## 6. Controle bij elke stap

- [ ] De bestaande tests en de nieuwe tests slagen. Zet het commando en het resultaat in de PR.
- [ ] De app opent met de bestaande gegevens. Aantallen vacatures vooraf en achteraf zijn gelijk.
- [ ] Niets valt buiten beeld op 360 px, en er staan geen fouten in de console.
- [ ] De instructies van de app en de changelog zijn bijgewerkt.
- [ ] De PR zegt wat niet met echte gegevens getest is.
- [ ] Bovenaan de PR staat `ACTIE VOOR JOU: ...`.

Raakt je quota op? Push, en schrijf onder de taak: branch, laatste commit, wat af is en wat de volgende stap is.

## 7. Niet bouwen

- Een tweede lijst of nieuwe database voor sollicitaties.
- Automatisch invullen of versturen op websites van anderen.
- Sites uitlezen die dat verbieden.
- Geplande taken of pushmeldingen.

## 8. Keuzes voor de eigenaar

Je hoeft hier niet op te wachten: bouw de standaard.

| | Keuze | Standaard | Wanneer opnieuw vragen |
|---|---|---|---|
| A | Verstuurt een tik op "Goedkeuren" de mail meteen, of maakt hij een concept? | Concept. Echt versturen kan niet ongedaan gemaakt worden, en de koppeling is nog nooit echt getest. | Na een geslaagde proef in stap 8 |
| B | Gaan oude gevonden vacatures naar de tracker? | Nee, alleen na een tik per vacature. | Alleen als de eigenaar erom vraagt |
| C | Gaan de geplande scans weer aan? | Nee. | Na stap 8 |

## 9. Productaudit en vervolgplan — 31-12-2026

**Actuele stuurtaak is [#461](https://github.com/BigD2920/softwarefabriek/issues/461)**. De oude Claude-artifactstappen hierboven zijn historische context; ze zijn geen opdracht om nog een app op te zetten of oude toegangsrechten te herstellen. JobHunter is een zelfstandige app binnen Mijn apps van de Softwarefabriek ([#465](https://github.com/BigD2920/softwarefabriek/issues/465)). Het nieuwe privé-scherm is een proef op het bestaande Google Apps Script-traject en blijft alleen-lezen. Dit productplan verandert geen rechten, tracker, scaninstellingen of implementatie.

### 9.1 Wat er echt is en wat ontbreekt

Momentopname van `main` op 31-12-2026. **Code** = gelezen, niet hier opnieuw uitgevoerd; **demo** = met verzonnen bron gebouwd; **privé-proef** = echte privé-implementatie v1 als eigenaar gecontroleerd, niet bewezen op alle toestellen; **open** = nog werk. Geen productieclaim op basis van een demo.

| Onderdeel | Stand | Bewijs / risico |
| --- | --- | --- |
| Privégegevens en toegang | Privé-proef | [#625](https://github.com/BigD2920/softwarefabriek/pull/625), [#626](https://github.com/BigD2920/softwarefabriek/pull/626), [eigenaar-README](../../apps/jobhunter/server/eigenaar/README.md): alleen eigenaar, identiteit + Sheets lezen, geen mail, geen sleutel op gsm. Eigenaar-bron geeft bij fout geen oude of fictieve items terug; beslissen is technisch geweigerd. Geen echte data in lokale browseropslag. Echte privé-implementatie v1 met eigenaar-only toegang gecontroleerd: eerst één fictieve testkaart; gesimuleerde afwijkende eigenaar gaf Geen toegang; daarna originele tracker via ingelogde eigenaar gelezen. ID's, vinkjes, noodstop en logboek vóór/na ongewijzigd. Geen daadwerkelijke andere-account-/anonieme test of fysieke gsm-test. |
| Vacatures en detail | Code + privé-proef | [#550](https://github.com/BigD2920/softwarefabriek/issues/550) afgesloten: beste eerst, filters, score, afstand, loon, deadline, brief en link. [kaarten](../../apps/jobhunter/kaarten/kaarten.js), [logica](../../apps/jobhunter/kaarten/logica.js). Historische rijen staan apart. Professionele indeling en volledig toegankelijk gebruik nog niet vastgesteld. |
| Score-uitleg en bronbewijs | Gedeeltelijk | Score en vacaturelink aanwezig; [eigenaar-RPC](../../apps/jobhunter/server/eigenaar/Code.gs) laat notities, geschiedenis, versie en soort bewust weg. Een score alleen is geen onderbouwing. [#551](https://github.com/BigD2920/softwarefabriek/issues/551) open voor betrouwbare reistijd/loon uit tekst. |
| Desktopvergelijking en triage | Demo | [#464](https://github.com/BigD2920/softwarefabriek/issues/464) afgesloten; [desktop](../../apps/jobhunter/mobiel/desktop/README.md) heeft lijst/detail, zoek- en filterfuncties, shortcuts, notities en weekoverzicht met nep-bron. Geen geïntegreerde shortlist/vergelijking met echte gegevens bewezen. |
| Snel afwijzen, reden, terughalen | Gedeeltelijk, geen live schrijven | Kaartdemo heeft Nee en een 10s-wachtrij per vacature; desktopdemo commit vorige actie vroeg bij een tweede beslissing. Redenchips, eigen tekst, consistente historie en herstel na synchronisatie ontbreken. Privé-proef kan niet beslissen. |
| Synchronisatie, offline, conflicts | Demo versus privé-proef | [#462](https://github.com/BigD2920/softwarefabriek/issues/462) en [#463](https://github.com/BigD2920/softwarefabriek/issues/463) hebben serverlogica en [sync-bron](../../apps/jobhunter/mobiel/sync/README.md) met idempotentie, versieconflict en cache/wachtrij. De eigenaar-RPC gebruikt deze schrijfroutes niet; demo-opslag mag niet zomaar echte persoonlijke data opslaan. |
| Eerste start, launcher, updates | Open | [#465](https://github.com/BigD2920/softwarefabriek/issues/465), [#479](https://github.com/BigD2920/softwarefabriek/issues/479), [#573](https://github.com/BigD2920/softwarefabriek/pull/573): oudere onboarding vraagt URL/sleutel; herzien naar eigenaar-identiteit zonder sleutel voor deze proef. Desktop/Android-launcher en auto-update op echte apparaten nog te verifiëren. |
| Formulieren, opvolging en handmatig toevoegen | Open | [#480](https://github.com/BigD2920/softwarefabriek/issues/480), [#481](https://github.com/BigD2920/softwarefabriek/issues/481), [#482](https://github.com/BigD2920/softwarefabriek/issues/482), [#483](https://github.com/BigD2920/softwarefabriek/issues/483). Oude artifact heeft deels andere workflow; geen bewijs van volledige nieuwe keten. |
| Vacatures zoeken en monitoren | Gedeeltelijk buiten de app | Bestaande AI-trackerworkflow blijft bron; geen bewezen geïntegreerde scanbediening, brongezondheid of automatische achtergrondzoekdienst in dit nieuwe scherm. Geplande scans blijven uit conform §3; geen nieuwe activering zonder eigenaar. |

### 9.2 Productdoel: één werkbank voor alle stappen

Geen spreadsheet in het zicht, geen nieuwe database. Menu met **Vandaag**, **Vacatures**, **Bewaard**, **Mijn traject**, **Geschiedenis** en **Instellingen** (werklabels; verfijnen met de eigenaar). Vandaag toont beste matches, urgente deadlines, zelf nog te doen en opvolging. Desktop heeft lijst + detail/vergelijking, mobiel snelle kaartacties met hetzelfde datamodel. Toon locatie, type werk, reistijd, loon met eenheid (bruto/netto, uur/maand uitsluitend indien bekend), score met schaal, bron, publicatie-/controledatum en deadline voordat een beslissing nodig is. Ontbrekend = onbekend, geen verzonnen waarde. Een vacature zonder deadline is niet automatisch verlopen. Onder detail: waarom passend, welke eisen ontbreken, welke eisen onzeker zijn, bewijs per criterium met bronlink en controledatum; duidelijk onderscheid tussen bronfeit, AI-inschatting en eigen voorkeur.

**Ontdekking:** bestaande scanworkflow voor relevante vacaturesites, bedrijfswebsites en interimkantoren, inclusief spontane kansen als aparte soort. Respecteer toegestane toegang, dedupliceer op genormaliseerde link/vacaturenummer en bedrijf + gelijkende titel (mogelijke dubbels eerst tonen, nooit automatisch records samenvoegen). Scheid nieuwe, eerder bekeken, verlopen en dubbels. Filter op score, afstand, salaris/eenheid, type/uren, locatie, bron, deadline, status en onbekende waarden; duidelijke reset en sortering. Bewaar/filter voorkeuren privé; shortlist voor 2–3 vacatures naast elkaar (mobiel stapelbaar). Bewerken van echte statussen of opslag van een shortlist die moet synchroniseren valt onder de schrijfgate hieronder. Geen automatische uitsluiting op basis van één afwijzing; bied de eigenaar later een expliciete voorkeurssuggestie aan.

**Snel afwijzen (primaire nieuw gevraagde functie):**
- Subtiel kruisje of Nee per vacaturekaart met toegankelijk label, voldoende groot tikgebied, niet naast Goedkeuren zonder veilige afstand. Tik opent inline compacte rij: **Te ver**, **Loon te laag**, **Niet interessant**, **Anders**. Optionele eigen toelichting; bij Anders een leeg invoerveld met duidelijke knop **Afwijzen**. Sluiten/Escape verandert niets; reden mag worden overgeslagen. Geen automatische actie bij alleen openen.
- Een tik op een vaste reden selecteert die reden, zonder de status te wijzigen. Een afzonderlijke, duidelijke tik op **Afwijzen** bevestigt de keuze; daarna kaart uit actieve lijst, melding met vacaturenaam en 10 seconden **Ongedaan maken**. Elke kaart eigen timer; volgende beslissing verkort geen vorige termijn. Zolang een actie alleen lokaal in de verzendwachtrij staat: annuleren, niet opnieuw schrijven. Bij conflict, offline of noodstop zichtbaar onderscheid tussen concept, in wachtrij, opgeslagen, geweigerd en herstel nodig. Niet doen alsof een beslissing is opgeslagen.
- Na een toekomstige veilige koppeling: code en eventuele toelichting, besluitdatum, eigenaar en vorige/nieuwe status uitsluitend in de bestaande trackerstructuur/logboek (eerst schema- en privacymapping goedkeuren). Geschiedenis apart doorzoekbaar op reden; herstel is een nieuwe, expliciete actie met versiecontrole en logboek, nooit een rij wissen of history overschrijven. Geen herstel van een reeds verstuurde brief of externe actie. In de huidige privé-app blijven alle schrijfacties afwezig; in ontwerp-demo alleen fictieve data en duidelijk demo-label.

**Traject:** overzicht van te beoordelen → later/bewaard → goedgekeurd/concept klaar → zelf te doen → door eigenaar verstuurd → wacht op antwoord → gesprek/aanbod/eindstatus volgens canonieke statusregels. In detail een volledige chronologische tijdlijn met bron en actor, geen zelfverzonnen statussen in de tracker. Laat vóór goedkeuring het originele vacaturebewijs, geselecteerde brief en juiste CV zien. Een toekomstige goedkeuring kan uitsluitend volgens de bestaande afspraken een concept voorbereiden; nooit mail of aanvraag verzenden. Een expliciete aparte handeling van de eigenaar in de mailbox of op de website is vereist. Formulieren: open veilige bronlink, kopieer ieder veld, open juiste CV, terug naar dezelfde vacature, Gedaan pas na expliciete bevestiging. Volgende opvolgdatum, aantal dagen zonder antwoord, deadline, zelf gekozen lokale herinnering (standaard uit; geen gevoelige meldingen op vergrendelscherm), weekoverzicht zonder dubbeltelling.

### 9.3 Uitvoering in kleine veilige releases

| Fase | Leverbaar resultaat; sluit aan bij | Acceptatie / grens |
| --- | --- | --- |
| P0, nu | Klikbare ontwerpen, gekozen beeldbibliotheek als referentie ([#628](https://github.com/BigD2920/softwarefabriek/pull/628), [#630](https://github.com/BigD2920/softwarefabriek/pull/630), [#631](https://github.com/BigD2920/softwarefabriek/pull/631)); gekozen A–D-thema’s verder uitgewerkt in draft [#633](https://github.com/BigD2920/softwarefabriek/pull/633), niet uitgerold; beter lezen, onbekenden, mobiele en brede navigatie, leesfouten (#550, #551). | Demo werkt zonder privébron. In de echte app alleen lezen met identiteit; geen nepitems bij leesfout. Ontwerpkeuze eerst, geen productie-uitrol door deze PR. |
| P1 | Read-only productwerkbank en integratie (#465, #479/#573), filters, vergelijking, bewijs per criterium en deadlinezichtbaarheid. | Geen sleutel op gsm voor eigenaar-proef; geen impliciete uitbreiding van RPC-velden of OAuth; beoordeel minimaal nodige datavelden afzonderlijk. Controleer privébron, gescheiden demo en beide apparaten. |
| P2 | Snel afwijzen, eigen tekst, bewaarstatus, history/undo, synchronisatie (#461, #462/#463, #466). | **Alleen bouwen/testen met nep-bron totdat de eigenaar afzonderlijk akkoord geeft voor schema, schrijfrechten en gecontroleerde proef.** Zie §4. Dubbele tik, 2 toestellen, sluiting binnen wachttijd, ongeldige reden, XSS/formuletekst, noodstop, verouderde versie en verloren netwerkantwoord getest; elke beslissing is precies één loggebeurtenis. |
| P3 | Formulieren, concept review/manual send, handmatig toevoegen, antwoord en opvolging (#480–#483). | Geen automatische inzending; privé-CV/brief nooit in openbare logs. Test datumgrenzen, twee identieke links, mislukte concepten, herhaling, noodgevallen. Echte schrijfproef pas onder P2-gate, nooit automatisch mail versturen. |
| P4 | Zoekwerkflow, instellingen/voorkeuren, bronmonitoring (aansluiten op bestaande AI-werkflow), privé voortgang en gratis duurzame werking. | Toon laatste succesvolle en mislukte scan, tijdstip/bron/aantallen van nieuwe + dubbele items, quota/fouten en een veilige pauze/hervatstatus. Nooit fout als succes; bestaande geplande scans blijven uit totdat eigenaar ze expliciet goedkeurt. Geen verborgen taken, extra betaalde diensten, nieuwe installaties of externe uploads van privédata. Herhaalbare demo met synthetische bron, daarna afzonderlijk gecontroleerde activering. |

### 9.4 Kwaliteitslat (beoordeling door andere uitvoerder, #466)

- 360/390/768/1024/1440/1920 px, 200+ synthetische vacatures, lange titels, zoom 200%, toetsenbord en schermlezer: geen horizontaal schuiven, duidelijke focus, contrast, status buiten kleur alleen, fout/undo toegankelijk aangekondigd, tikgebied 44 px, minder beweging optioneel. Test terugknop na formulieren, expliciete lege staat, laden en fout met herstel.
- Echte privé-route: test eigenaar/ander account/anoniem, offline, time-out, verlopen sessie en geen data in console, analytics, URL, browserpersistentie of openbare screenshots. Geen blijvende cache tenzij later expliciet goedgekeurde beveiligde opslag met sessie-/accountisolatie, wissen en herauthenticatie. In huidige proef is offline bewust zonder data; toon dat duidelijk. Mock-offline queue alleen in demo totdat echte veilige opslag en schrijfgate bewezen zijn.
- Voor enig schrijven opnieuw §4, tracker als enige waarheid, geen nieuwe tabellen/kolommen of scope zonder afzonderlijke toestemming. Controleer versie/id+soort+bedrijf, LockService, noodstop exact veilige waarde, idempotentie, teruglezen, auditregel; geen optimistische succesmelding. Maak rollbackplan met eigenaar; geen automatisch toepassen, mergen of deployen.
- Prestatie en beschikbaarheid: snelle eerste bruikbare lijst met laadtoestand, gecontroleerde refresh zichtbaar 60s, geen parallelle refreshstorm, beperkte retries met backoff, herkenbare verouderd-/offline-melding. Voor achtergrondzoeken uitsluitend bestaande toegestane infrastructuur indien later geactiveerd, met quota- en foutlog, geen nieuwe kosten. Test update en rollback via de bestaande launcher zonder updater te wijzigen.
- Definition of done: PR met tests, browser/desktop/mobiele bewijzen met verzonnen data, vermelding van echte toesteltest of expliciet niet gedaan, privacy/safety review door andere AI, eigenaar kan een week zonder spreadsheet werken nadat alle toegestane functies bewezen zijn. Productkwaliteit telt niet als voltooid omdat enkel het scherm mooi is.

**Validatie van deze audit:** broncode, README's en actuele issues/PR's gelezen; 17 open PR-padlijsten gecontroleerd op overlap. De private versie 1 is eerder werkelijk geïmplementeerd als eigenaar-only read-only Apps Script-webapp; de eigenaar-ingelogde leesproef en gesimuleerde accountmismatch zijn gecontroleerd, zonder trackerwijziging. Deze documentatie-PR voert geen runtime-tests of nieuwe privéproef uit. Daadwerkelijke andere-account/anonieme toegangstest, fysieke gsm en volledige end-to-end schrijftest zijn niet bewezen. De roadmap geeft geen toestemming om rechten, tracker, database, scanplanning of deploy te wijzigen.

## 9.5 Overdracht aan managers en Sitrep — 31-12-2026

**Momentopname, geen tweede werkregister:** actuele PR's, reviews en checks zijn leidend; update de [Sitrep](../sitrep/README.md) volgens de bestaande afspraken zodra de overlappende #608 is afgewerkt. `docs/sitrep/data.json` is de bron, daarna `node scripts/sitrep.mjs build` en `check`; schrijf de gegenereerde bestanden nooit met de hand. Voor werkregistratie gebruik `scripts/ai-work.mjs` en [AI-werkafspraken](../AI_WERKAFSPRAKEN.md). Dit overdrachtspunt staat bij het bestaande JobHunter-plan omdat #573 het werkregister, #558 het einde van het activiteitenlog en #564/#572/#577/#558 de gedeelde handoff wijzigen. Werk die bestanden niet gelijktijdig bij; er is geen extra tracker, changelog of tweede ontwerpworkflow nodig.

| Werk | Stand en bewijs op dit checkpoint | Volgende stap |
| --- | --- | --- |
| [#628](https://github.com/BigD2920/softwarefabriek/pull/628) / [#629](https://github.com/BigD2920/softwarefabriek/issues/629) | Draft plan, head `99755c7`, guard + scripttests groen. #629 is de open stuurtaak met D0–D6. | Plan reviewen; D1 catalogus/Studio-kit verder uitwerken, afstemmen met launcher-taken #565/#572/#564/#514. Geen automatische generatie of maandrun activeren zonder gereviewde uitvoering. |
| [#630](https://github.com/BigD2920/softwarefabriek/pull/630) | Draft beeldbibliotheek, head `f32c188`, guard groen; 9 originele uitsneden pixel-identiek en 4 gekozen A–D-bronborden byte-identiek met herkomstmetadata; 13/13 validaties. | Onafhankelijke review, daarna toegestane merge; per-app catalogus blijft centrale referentie. |
| [#631](https://github.com/BigD2920/softwarefabriek/pull/631) | Draft klikbare fictieve demo, head `250fe21`, guard groen, 7/7 Node-tests. | Keuze A–D benut in #633; behoud deze demo als veilige oefenplek voor afwijzen, bevestigen, undo en vergelijking. Echte browserproef van zelfstandige demo niet aangetoond. |
| [#632](https://github.com/BigD2920/softwarefabriek/pull/632) | Draft productaudit in dit document; onafhankelijke review van voorgaande head `ba1e77d` goed, guard groen. Deze overdracht is een nieuwe docs-revisie; controleer de actuele head en review opnieuw. | Managers volgen de gefaseerde roadmap, geen schrijf-/scanautorisatie hierin. |
| [#633](https://github.com/BigD2920/softwarefabriek/pull/633) | Klaar voor review/merge door bevoegde manager, **niet gemerged**; head `81c4ab8`. Onafhankelijke review goed, beide Samenwerkingsbewakers groen; 53/53 tests onafhankelijk lokaal opnieuw geslaagd op exacte bronbestanden. Zie onafhankelijke verificatie in PR-beschrijving. | Na toegestane merge op actuele main: aparte versionele HTML-uitrol op bestaande privé-implementatie, dezelfde identiteit/leesrechten; controleer de versie en test opnieuw. Terugrol naar v1 mogelijk. |
| [#634](https://github.com/BigD2920/softwarefabriek/pull/634) | Draft lokale launcher-serverhardening, head `22a514d`, 18/18 launcher-tests door bouwer; onafhankelijke bronreview geen blokkerende punten, beide CI groen. | Bevoegde manager beoordeelt; geen browser/Windows/Android-runtime bewezen. Afstemmen met #564/#572 voor bredere launcher. |
| [#635](https://github.com/BigD2920/softwarefabriek/pull/635) | Draft centrale managerwerkwijze, head `f4d5ff9`, beide CI groen, directe parent #628. | Eerst #628 en #630 reviewen/integreren; daarna deze PR retargeten/tegen actuele main controleren, geen automatische merge. |

**Werkelijke privé-preview (#633, apart van productie v1):** uitsluitend gebundelde HTML in de bestaande eigenaar-only ontwikkelpreview vervangen, exact gebouwd en teruggelezen. Servercode, logica en manifest byte-identiek met v1. A/Folio, B/Signal, C/Nordic, D/Lounge wisselen; C blijft na herladen, teruggezet naar A. Reistijdfilter tot 20 minuten gaf 2 kaarten; reset herstelde 38 actieve kaarten. Historie (40) en maildetail openen/sluiten werkten. Dit zijn uitsluitend geaggregeerde testresultaten: geen vacaturegegevens, namen, account of privé-URL opgenomen. Geen sollicitatiegegevens geschreven, geen nieuwe OAuth-scope. De versiegebonden productie-uitrol blijft v1 totdat #633 is gemerged en de afzonderlijke gecontroleerde versie-uitrol heeft plaatsgevonden. Fysieke gsm, 360/390px echte browser-bounding-boxes, echte andere-account-/anonieme test en opslagverlies in echte browser zijn niet bewezen.

**Eerstvolgende overdracht:** bewaak #633 merge en gecontroleerde versie-uitrol; laat vervolgens een andere AI de mobiele toegankelijkheid en externe accountweigering controleren zonder rechten te verruimen. #632 en #628/#630/#635 zijn plannen/referenties, niet automatisch actief. #461 en #629 blijven stuurissues; D1 is nog niet klaar. Geen nieuwe sollicitatie-acties, schemata, schrijfrechten, automatische inzendingen, betaalde modellen, automatische scans of openbare gegevens. De bestaande Sitrep toont live PR-status; na vrijgave van de overlappende PR's deze momentopname kort in de canonieke Sitrep-bronnen verwerken en genereren, niet opnieuw als los beleid opslaan.

**Aanvulling D1:** [#636](https://github.com/BigD2920/softwarefabriek/pull/636) draft `4fb343615d3a96482fa14995ceab2abfcda11ec1`: pure catalogus/lokale voorkeurenkern; 14/14 D1, 30/30 launcher, tijdelijke combinatie met #634 32/32 door bouwer. #630 metadata 13/13 geaccepteerd; nog geen zichtbare of gekoppelde galerij. [#637](https://github.com/BigD2920/softwarefabriek/pull/637) `f077267bbdb0f4ba2589703823f1bc8c359fdd38`: CI-glob voor alle launcher-tests, onafhankelijk nagekeken en beide checks groen, exacte joblog 209/209 scripts; #634/#636 nieuwe tests pas werkelijk op hun geïntegreerde heads in CI. Beide PR's nog open; geen merge of productieclaim. Zie ook [#639](https://github.com/BigD2920/softwarefabriek/pull/639) voor afzonderlijk draft testmoduscontract en reconciliatie van #564/#572/#565/#514.
