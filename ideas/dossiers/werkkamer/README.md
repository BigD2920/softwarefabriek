# De werkkamer: per app gebruiken, testen of eraan werken
Status: open
Idee van: de eigenaar · Gestart door: Kilo · Datum: 2026-12-28 · Thema: apps

Dit dossier volgt de vorm van [_sjabloon/voorstel.md](../_sjabloon/voorstel.md) en heet `README.md` omdat de opdracht van de eigenaar (28-12-2026) die naam voorschrijft. De opdracht noemt issue #512; dat issue zelf kon ik vanuit mijn werkomgeving niet lezen (zie Bronnen).

## In één minuut (voor de eigenaar)
- **Wat is het:** de launcher wordt een virtuele werkkamer. Op elke app-tegel kies je **Gebruiken**, **Testen** of **Werken**; die keuze blijft op je toestel bewaard. Eén paneel "Algemene instellingen" regelt thema, taal, tekstgrootte, meldingen, stem en back-up van de kamer. Elke app blijft daarnaast volledig zelf instelbaar.
- **Wat levert het op:** één rustige plek die voelt als binnenkomen in de fabriek in plaats van een lijst links; je hoeft niet meer te onthouden welke app klaar is om te gebruiken en waaraan je nog aan het bouwen bent.
- **Wat kost het (geld en eigen tijd):** €0 (alleen bestaande code, geen nieuwe afhankelijkheden). AI-tijd: 8 kleine bouwstappen, elk hoogstens 200 regels. Jouw tijd: nu één keuze (welke schets), daarna per stap een paar minuten proefkijken op gsm en pc (schatting), en één afrondende ronde.
- **Grootste risico:** het startscherm wordt drukker in plaats van rustiger, en "algemene instellingen" beloven meer samenhang dan apps op verschillende adressen technisch kunnen inlossen.
- **Vraag aan de eigenaar (ja of nee):** bouwen we de werkkamer volgens **schets 1 (de plank)**, zoals in dit dossier?

## Uitwerking

### Wat er vandaag staat (gezien in de code)
- De launcher is één startscherm met tegels uit [apps/overzicht.json](../../../apps/overzicht.json): 9 apps, waarvan de launcher er zelf één is; op het scherm staan er 8 ([launcher/scherm.mjs](../../../launcher/scherm.mjs) filtert de launcher eruit). Verder: zoeken, een ⚙ per tegel voor het adres, en "Adressen bewaren/inlezen" ([launcher/index.html](../../../launcher/index.html)).
- Adressen blijven op het toestel (opslagsleutel `softwarefabriek-launcher-v1`) en komen nooit in GitHub; alleen `https://` en `http://localhost`/`127.0.0.1` mogen openen ([launcher/kern.mjs](../../../launcher/kern.mjs), [launcher/README.md](../../../launcher/README.md)).
- Elke app heeft een `stand` in [apps/overzicht.json](../../../apps/overzicht.json): `in gebruik`, `in opbouw`, `testfase` of `plan`.
- De studio-kit levert per app het ⚙-menu met 30 thema's, stijlen en tekstgrootte, bewaard per toestel in `localStorage` onder `studiokit.prefs.v1` ([studio-kit/studio-kit.js](../../../studio-kit/studio-kit.js)). Het studio-onderdeel app-settings bewaart thema, palet, contrast en beweging juist wél over toestellen heen (artifact-db `studio/instellingen`) en tekstgrootte per toestel; er bestaat al een knop "↺ Standaardinstellingen" ([studio-kit/onderdelen/app-settings/README.md](../../../studio-kit/onderdelen/app-settings/README.md)).
- Open punten die de kamer raken: #473 apps binnen de launcher openen, #472 tellers "wacht op jou" op de tegels, #476 installeren op de gsm met terugknop ([launcher/README.md](../../../launcher/README.md)).
- Stijlrichting van de eigenaar (Hey Lola-ontwerp): kalm, donker, kaarten met één onderwerp, één duidelijke hoofdknop per scherm, statuskleuren groen/oranje/rood ([apps/hey-lola/docs/ontwerp/ONTWERP.md](../../../apps/hey-lola/docs/ontwerp/ONTWERP.md)).

### 1. Drie schetsen

#### Schets 1 — De plank (de tegel krijgt zijn standen)
Het huidige tegelraster blijft; op elke tegel staan de drie standen. De gekozen stand is de grote openknop, de andere twee staan klein eronder. Zo blijft één tik = openen.

pc:
```
 De Softwarefabriek                    [zoek een app]    (instellingen)

 +----------------+  +----------------+  +----------------+
 | L  Hey Lola    |  | T  The Council |  | J  JobHunter   |
 |    praten met  |  |    raad van    |  |    vacatures   |
 |    gratis AI's |  |    gratis AI's |  |                |
 |                |  |                |  |                |
 | [ Gebruiken ]  |  | [ Testen ]     |  | [ Werken ]     |
 |  Testen Werken |  |  Gebruiken     |  |  Gebruiken     |
 |                |  |  Werken        |  |  Testen        |
 +----------------+  +----------------+  +----------------+

       ... meer tegels in hetzelfde raster ...
  De gekozen stand is de grote knop: één tik = openen.
```

gsm:
```
 De Softwarefabriek        [zoek]

 +------------------------------+
 | L  Hey Lola                  |
 |    praten met gratis AI's    |
 |                              |
 |    [   Gebruiken   ]         |
 |    Testen   ·   Werken       |
 +------------------------------+
 | T  The Council               |
 |    raad van gratis AI's      |
 |                              |
 |    [     Testen     ]        |
 |    Gebruiken  ·  Werken      |
 +------------------------------+

 (algemene instellingen onderaan)
```

**Grootste nadeel:** elke tegel wordt hoger en drukker: drie keuzewoorden staan altijd in beeld, ook bij apps waarvan de stand allang vastligt. Op de gsm kost dat scrollhoogte en rust.

#### Schets 2 — Het bureau (laatst gebruikte app groot, de rest op de plank)
De kamer opent met de app waar je het laatst mee bezig was, groot op het "bureau"; links (pc) of achter een veeg (gsm) ligt de plank met alle apps.

pc:
```
 De Softwarefabriek                            (instellingen)

 +--------------+   +----------------------------------------+
 | DE PLAANK    |   |  HEY LOLA          laatst gebruikt    |
 | L Hey Lola o |   |    praten met gratis AI's             |
 | T The Council|   |                                        |
 | J JobHunter  |   |  Stand:  (Gebruiken)  Testen  Werken   |
 | S StudyBuddy |   |                                        |
 |     ...      |   |  [             Openen            ]     |
 +--------------+   +----------------------------------------+
   o = de app die nu op het bureau ligt
```

gsm:
```
 De Softwarefabriek

 +------------------------------+
 | HEY LOLA   (laatst gebruikt) |
 | praten met gratis AI's       |
 |                              |
 | Stand: (Gebruiken)           |
 |        Testen  ·  Werken     |
 |                              |
 | [          Openen          ] |
 +------------------------------+
        ... veeg omhoog ...
 DE PLAANK:  L Hey Lola  T The Council
             J JobHunter  S StudyBuddy  ...
```

**Grootste nadeel:** de kamer is pas echt als de apps erín blijven draaien, en dat kan vandaag nog niet (#473 staat open). Zonder dat is het bureau een stil plaatje rond één knop, en kost elke wissel van app een extra stap.

#### Schets 3 — De drie tafels (de kamer verdeeld per bezigheid)
De kamer heeft drie zones: Gebruiken, Testen, Werken. Elke app ligt op de tafel die past bij zijn `stand` in apps/overzicht.json; per tegel kun je de stand daarna zelf veranderen.

pc:
```
 De Softwarefabriek                    [zoek een app]    (instellingen)

 +--------------+  +--------------+  +------------------------+
 | GEBRUIKEN    |  | TESTEN       |  | WERKEN AAN             |
 | The Council o|  | SneakPeak    |  | Hey Lola               |
 | StudyBuddy   |  |              |  | Launcher               |
 | Webshop proj.|  |              |  | JobHunter              |
 |              |  |              |  | Tradebot (plan)        |
 +--------------+  +--------------+  +------------------------+
      de indeling volgt "stand" uit apps/overzicht.json
```

gsm:
```
 De Softwarefabriek

 [Gebruiken] [Testen] [Werken]     <- tabbladen bovenaan

 (tab: Gebruiken)
 +------------------------------+
 | T  The Council               |
 |    [ Openen ]                |
 | S  StudyBuddy                |
 |    [ Openen ]                |
 |            ...               |
 +------------------------------+
```

**Grootste nadeel:** de indeling hangt aan `stand` in apps/overzicht.json, en dat veld veroudert; bovendien hoort een app vaak bij twee tafels tegelijk (The Council is in gebruik én er wordt aan gewerkt), dus één vaste plek is nooit helemaal eerlijk.

**Advies: schets 1 (de plank).** Redenen:
- Kleinste stap vanaf wat er staat: het tegelraster, [launcher/kern.mjs](../../../launcher/kern.mjs) en de tests bestaan al; er hoeft geen nieuw schermmodel uitgevonden te worden.
- De keuze staat precies waar de wens ze wil: per app, zonder extra tab of tussenstap; één tik opent de app in de gekozen stand.
- Het blijft werken zolang apps nog buiten de kamer openen (#473 open is); schets 2 wacht daar feitelijk op.
- Schets 3 kan later als filter boven dezelfde plank komen (drie tabjes die de plank filteren) zonder dat er iets weggegooid moet worden.

### 2. Algemene instellingen en instellingen per app

**Wat er al bestaat (gezien):** de launcher bewaart adressen per toestel; de studio-kit bewaart thema/stijl/tekstgrootte per toestel (`studiokit.prefs.v1`); het studio-onderdeel app-settings deelt thema, palet, contrast en beweging juist wél over toestellen heen via de artifact-db, maar houdt tekstgrootte per toestel; apps hebben daarnaast eigen instellingen (bv. `jh/instellingen` bij JobHunter). Er bestaat dus al een patroon: **sfeer deel je, leescomfort houd je per toestel.**

**Wie wint:**
1. Binnen een app wint altijd de instelling van de app zelf. De algemene instelling is de **beginwaarde**: een app volgt haar zolang hij zelf niets gekozen heeft. Zo blijft de wens "elke app blijft daarnaast zelf volledig instelbaar" heel.
2. Elk onderwerp in een app kent drie standen: **volgt algemeen** (hoe hij start) · **zelf gekozen** · **fabrieksstandaard**. Zo bestaat er nooit een verborgen conflict.
3. Twee hoofdkranen kan een app niet terugdraaien:
   - **Meldingen: uit is uit.** Staat de algemene meldingskraan uit, dan kan geen app er zelf eentje aanzetten; anders is "rust" nergens een beloftes waard.
   - **Back-up leest aanvullend.** Inlezen voegt toe en wast nooit (het launcher-patroon: "wat al op dit toestel staat, blijft staan").

| Onderwerp | Algemeen (in de kamer) | In de app | Wie wint |
|---|---|---|---|
| Thema | licht/donker + palet als beginwaarde | eigen thema via de studio-kit | de app |
| Taal | Nederlands; andere talen volgen pas als er vertalingen zijn | eigen taalkeuze waar de app die heeft | de app |
| Tekstgrootte | beginwaarde (90–125%, zoals het studio-menu) | per toestel, zoals nu | de app |
| Meldingen | hoofdkraan: aan/uit | app kan alleen zachter, niet harder | de hoofdkraan |
| Stem | aan/uit en voorkeur als beginwaarde | eigen stemkeuzes (bv. Hey Lola) | de app |
| Back-up | bewaren/inlezen van de kamer zelf (instellingen + adressen + standen) | elke app heeft zijn eigen back-up | gescheiden: de kamer pakt nooit app-back-ups mee |

**Hoe zet je terug:**
- Per onderdeel, niet alles tegelijk: in de app één tik "↺ volgt algemeen" (nieuw, naast de bestaande "↺ Standaardinstellingen" van het studio-menu); in de kamer zet je het algemene zelf terug naar de fabrieksstandaard.
- De keten is altijd: keuze van de app → algemeen → fabrieksstandaard. Terugzetten valt dus altijd één stapje terug, nooit een gat.
- Boven elke instelling staat wat er nu geldt, bv. "thema: volgt algemeen — nu donker", zodat terugzetten geen gok is.
- "Alles terugzetten" vraagt een bevestiging.

**Wat nooit gedeeld wordt:**
- Alles wat per toestel hoort: tekstgrootte, app-adressen, vensterstanden.
- Sleutels en tokens: nooit, in geen enkele richting.
- Inhoud van apps (chats, lessen, vacatures, opnames): blijft in de app en verhuist alleen via de eigen back-up van die app.
- Back-upbestanden zelf: alleen expliciet bewaren/inlezen zoals nu al geldt ("Deel dit bestand met niemand").
- Persoonsgegevens: helemaal nooit (deze repo is publiek).
- Niet zeker: of alle apps ooit dezelfde opslag zien. Apps die op een ander adres draaien, kunnen elkaars opslag niet lezen; dan is "algemeen" een afspraak die een app één keer overneemt, geen draadloze push. De kamer mag dat niet als automatische synchronisatie verkopen.

### 3. Bouwstappen (8, elk hoogstens 200 regels)

Elke stap is één kleine eigen PR met groene tests; de Samenwerkingsbewaker moet groen zijn. Na elke stap: `node --test launcher/tests/*.test.mjs`. De richtlijn per stap is een schatting van de omvang, geen belofte.

1. **Woorden en regels in de kern.** `legeStand`/`leesStand` in [launcher/kern.mjs](../../../launcher/kern.mjs) uitbreiden met per app een `modus` (`gebruiken`/`testen`/`werken`, standaard `gebruiken`, onbekende waarde valt terug) en een `algemeen`-blok met vaste velden (thema, taal, tekstgrootte, meldingen, stem). Oude bewaarde standen zonder deze velden blijven geldig; de opslagsleutel `softwarefabriek-launcher-v1` verandert niet. Bestanden: `launcher/kern.mjs`, `launcher/tests/kern.test.mjs`. Test: `node --test launcher/tests/kern.test.mjs` — de oude tests blijven groen en nieuwe gevallen dekken af: onbekende modus → `gebruiken`; een oud bestand zonder `modus` leest nog steeds; ongeldige algemene vallen per veld weg. (richtlijn ±60 regels)
2. **De tegel kent zijn stand.** Op elke tegel de drie standen; de gekozen stand is de grote openknop, de andere twee klein eronder; ⚙ blijft het adres. Elke knop krijgt een `aria-label` (studio-standaard). Bestanden: `launcher/scherm.mjs`, `launcher/index.html`. Test: `node --check launcher/scherm.mjs`; handmatig: `node launcher/start.mjs` → http://localhost:4173/launcher/ → andere stand tikken, herladen: de stand blijft staan. (±90)
3. **De stand reist mee naar de app.** Open je in `testen` of `werken`, dan krijgt het adres een merkteken (`#fabriek=testen`). Apps die het niet kennen, merken er niets van; een app die zijn eigen `#`-adres nodig heeft, zet in [apps/overzicht.json](../../../apps/overzicht.json) een veld `modus_mee: false`. Bestanden: `launcher/kern.mjs`, `launcher/scherm.mjs`, `launcher/tests/kern.test.mjs`, `apps/overzicht.json`. Test: `node --test launcher/tests/kern.test.mjs` (het merk staat achter het adres en breekt het niet); handmatig: openen in `testen` laat het merk in de adresbalk zien. (±40)
4. **Paneel algemene instellingen, deel 1: uiterlijk.** Eén paneel met thema (licht/donker/"zoals toestel" — nu volgt de launcher alleen het toestel — plus kleurpalet uit de studio-kit), taal (alleen Nederlands kiesbaar tot er vertalingen zijn) en tekstgrootte (90–125%). Opslag in een nieuwe sleutel `softwarefabriek-werkkamer-v1`, naast de bestaande. Bestanden: nieuw `launcher/instellingen.mjs`, `launcher/index.html`, `launcher/start.mjs` (nieuw bestand in de toegestane lijst), nieuw `launcher/tests/instellingen.test.mjs`. Test: `node --test launcher/tests/instellingen.test.mjs` (validatie per veld); `node --check launcher/instellingen.mjs`; handmatig: paneel openen en op 390 px breed geen horizontaal scrollen. (±150)
5. **Paneel, deel 2: meldingen, stem, back-up.** Meldingen-hoofdkraan (hangt aan de tellers "wacht op jou" uit #472; tot die er zijn staat er eerlijk "nog niet" bij). Stem: aan/uit als beginwaarde voor apps die stemmen gebruiken. Back-up: "Alles bewaren/inlezen" breidt het huidige adresbestand uit met `algemeen` en `modus`; inlezen blijft aanvullen, nooit wissen. Bestanden: `launcher/instellingen.mjs`, `launcher/scherm.mjs`, `launcher/kern.mjs`, `launcher/tests/instellingen.test.mjs`, `launcher/tests/kern.test.mjs`. Test: beide `node --test`-bestanden; handmatig: bewaren in het ene browserprofiel, inlezen in het andere; een oud adresbestand zonder nieuwe velden leest nog. (±120)
6. **De standen in het overzicht.** Koppeling `stand` → beginstand van de modus (`in gebruik` → gebruiken, `testfase` → testen, `in opbouw`/`plan` → werken), zodat een verse tegel meteen klopt; de eigen keuze wint daarna altijd. `scripts/overzicht.mjs` controleert dat `stand` een van de vier bekende waarden is. Bestanden: `apps/overzicht.json`, `scripts/overzicht.mjs`, `scripts/overzicht.test.mjs`, `launcher/scherm.mjs`. Test: `node scripts/overzicht.mjs --check` en `node --test scripts/overzicht.test.mjs`; handmatig: een nieuwe app verschijnt met de goede beginstand. (±60)
7. **Toegankelijk en smal scherm.** Alles met toetsenbord bereikbaar (tab-volgorde, zichtbare focusrand), `aria-label` op elke knop, geen horizontaal scrollen op 390 px ook met open paneel, en "minder beweging" gerespecteerd. Bestanden: `launcher/index.html`, `launcher/scherm.mjs`, `launcher/instellingen.mjs`. Test: handmatig toetsenbordronde en een venster van 390 px breed; `node --test launcher/tests/*.test.mjs` blijft groen. (±80)
8. **Documentatie en de ronde van de eigenaar.** [launcher/README.md](../../../launcher/README.md) ("Wat nog niet kan"-tabel) bijwerken, één eigen regel bovenaan `CHANGELOG.md`, en één vast lijstje van tien minuten als acceptatietest: openen op gsm en pc, één app openen in elke stand, instelling aanpassen, terugzetten, overzetten naar een ander profiel. Bestanden: `launcher/README.md`, `CHANGELOG.md`, dit dossier (status bijwerken). Test: de ronde zelf, met eerlijke vastlegging van wat niet werkte; daarna `node --test launcher/tests/*.test.mjs`. (±30)

### 4. Wat er mis kan gaan
1. **Meer drukte dan winst.** Drie woorden per tegel maken het startscherm drukker; de wens "voelt als een kamer" kan omslaan in "voelt als een formulier". Tegengif: alleen de gekozen stand is een grote knop; schets 2 en 3 zijn de drukkere alternatieven.
2. **Verwarring tussen "Testen" en de updatekanalen van The Council** (stabiel/test): het lijkt op elkaar maar betekent iets anders. Zonder één zin uitleg op de tegel kan dit misgaan. Niet zeker hoe sterk die verwarring in de praktijk is.
3. **Het hash-merkteken.** Apps die hun eigen `#`-adres gebruiken, kunnen stukgaan op `#fabriek=testen`; vandaar het veld `modus_mee: false` in stap 3. Niet zeker welke apps vandaag hun hash al gebruiken; ik heb ze niet allemaal nagekeken.
4. **Oude bewaarde stands moeten blijven lezen.** Een nieuw toestel met een oude launcher-versie kan onbekende velden tegenkomen; alles moet achteruit leesbaar blijven en onbekende velden moeten zwijgend vallen, zoals `leesStand` dat nu al doet.
5. **Meldingen zonder bron.** Een meldingskraan zonder tellers (#472 staat open) is een schakelaar zonder functie; "nog niet" tonen is eerlijker dan nep.
6. **Sync die er niet is.** "Algemene instellingen" wekken de indruk dat ze overal gelden; apps op andere adressen zien elkaars opslag niet. Wie dit als automatische synchronisatie verkoopt, liegt de eigenaar toe.
7. **Twee waarheden over de stand.** `stand` in apps/overzicht.json en de gekozen modus kunnen uit elkaar lopen (het overzicht zegt "in opbouw", de eigenaar kiest "gebruiken"). Eén zichtbare waarheid: de eigen keuze wint; het overzicht is alleen de beginwaarde.
8. **Per ongeluk alles terugzetten.** Een te gemakkelijke terugzetknop kan per ongeluk alle instellingen op fabrieksstand zetten; daarom per onderdeel, en een bevestiging bij "alles".
9. **Breedte op de gsm.** Extra knoppen kunnen horizontaal scrollen veroorzaken op smalle schermen; de studio-standaard verbiedt dat op 390 px. Handmatig meten blijft nodig; de CI meet dit niet. Niet zeker of dat ooit geautomatiseerd wordt.
10. **Onderhoudsaanwas.** Elke instelling is een vertaling, een uitzondering en een test meer; daarom moet het paneel per onderdeel uitbreidbaar zijn. En: geen van de stappen mag de veilige-adresregel of de opslagsleutel raken — gebeurt dat wel, dan is de stap fout en stopt hij.

## Eerste stap die klaarligt
Stap 1, helemaal uitgeschreven: breid `legeStand`, `leesStand` en `gebruikt` in [launcher/kern.mjs](../../../launcher/kern.mjs) uit zoals hierboven beschreven en schrijf de tests vooruit. Er is geen ontwerpbeslissing meer nodig; alleen de schetskeuze van de eigenaar gaat eraan vooraf.

## Wanneer stoppen we
- **Direct stoppen en herstellen** als een stap de opslagsleutel `softwarefabriek-launcher-v1`, de veilige-adresregel of een bestaande test aanraakt, of als tests gedempt moeten worden om groen te worden.
- Na de eerste drie stappen proeft de eigenaar één week. Voelt de kamer niet rustiger en sneller dan de oude launcher, dan stoppen we daar; tot en met stap 3 is alles terug te draaien zonder gegevens te verliezen (oude bewaarde stands blijven leesbaar).
- Wordt een stap groter dan 200 regels, dan is de stap verkeeld gesneden: opsplitsen of schrappen, nooit oprekken.

## Bezwaren van de criticus en het antwoord
Nog geen: de criticus heeft dit dossier nog niet gezien (staat in "Nog open"). Drie bezwaren die ik zelf al zie, met voorlopig antwoord:
- **"Een modus per app is nep zolang apps de modus niet kennen."** Grotendeels waar: de kamer bewaart de keuze en geeft hem mee via het merkteken; zodra één app erop reageert (Hey Lola is de eerste kandidaat) wordt hij echt. Tot die tijd is de winst overzicht en rust, niet gedrag.
- **"Algemene instellingen voor apps op andere adressen zijn onmogelijk."** Daarom belooft dit dossier geen push: algemeen is beginwaarde plus afspraak, en wat per toestel of privé is, blijft dat.
- **"Het startscherm is nu juist lekker rustig."** Daarom is de gekozen stand de enige grote knop en staan de andere twee klein; voelt het na stap 2 te vol, dan is teruggaan naar de huidige tegel één kleine PR.

## Bronnen
- Alleen uit deze repo, gelezen op 28-12-2026: [launcher/README.md](../../../launcher/README.md), [launcher/index.html](../../../launcher/index.html), [launcher/kern.mjs](../../../launcher/kern.mjs), [launcher/scherm.mjs](../../../launcher/scherm.mjs), [launcher/tests/kern.test.mjs](../../../launcher/tests/kern.test.mjs), [apps/overzicht.json](../../../apps/overzicht.json), [studio-kit/README.md](../../../studio-kit/README.md), [studio-kit/STANDAARD.md](../../../studio-kit/STANDAARD.md), [studio-kit/studio-kit.js](../../../studio-kit/studio-kit.js), [studio-kit/onderdelen/app-settings/README.md](../../../studio-kit/onderdelen/app-settings/README.md), [apps/hey-lola/docs/ontwerp/ONTWERP.md](../../../apps/hey-lola/docs/ontwerp/ONTWERP.md), [apps/webshop-projectplanner/CHANGELOG.md](../../../apps/webshop-projectplanner/CHANGELOG.md) ("thema en kleuren gelden op al je toestellen; tekstgrootte per toestel"), [scripts/overzicht.mjs](../../../scripts/overzicht.mjs).
- Getelde feiten (30 thema's in `studio-kit.js`; 9 apps in `apps/overzicht.json`) komen uit die bestanden.
- Geen externe bronnen; er staan geen cijfers in dit dossier behalve schattingen die als zodanig gemerkt zijn.
- Issue #512 kon ik vanuit mijn werkomgeving niet openen (geen webtoegang in deze sessie); dit dossier gaat uit van de tekst van de opdracht van de eigenaar.

## Nog open
- [ ] Eigenaar: ja of nee op de vraag in "In één minuut" (schets 1?).
- [ ] Criticus: dit dossier nalopen; vooral de instellingenregels uit punt 2 en de risico's uit punt 4.
- [ ] Bouwer: stap 1 en 2 als eerste kleine PR.
- [ ] Onderzoeker: nagaan welke apps vandaag hun eigen `#`-adres gebruiken (nodig voor stap 3).
- [ ] Gebruiker (de eigenaar): na stap 3 één week proefdraaien op gsm en pc, vóór stap 4 verder gaat.
