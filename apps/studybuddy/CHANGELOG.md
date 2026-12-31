# Changelog StudyBuddy

Formaat: Keep a Changelog; versies volgens Semantic Versioning.

## [Nog niet uitgebracht]
### Toegevoegd (#544 deel A: StudyBuddy los van Claude)
- **Tussenlaag `window.StudyBuddyHost`** in `bron/index.html`: gebruikt binnen Claude ongewijzigd `window.claude` (`db`, `user`, `sample`, `downloads`), en valt daarbuiten automatisch terug op lokale opslag (`data/users/lokaal/...`), gewone browserdownloads en een vervangbare AI-functie (`StudyBuddyHost.zetAI`).
- **Zonder AI doorwerken:** `✅ Nakijken` toont zonder gekoppelde AI de modeloplossing met zelf-nakijkknoppen; de quiz en gsm-modus werken offline met lokale controle van meerkeuze- en korte antwoorden en zelfcontrole voor open vragen; problemen melden (`🐞`) bewaart ook lokaal.
- **Volledige uitvoer en invoer + instelbaar app-adres** in `⚙ → 📥` en op `#bronnen`: exporteert en herstelt `progress`, bewaarde oefencode/examens/meldingen, `podcast`, voorkeuren en `studiepakket`, toont eerst voorbeeldaantallen en weigert beschadigde bestanden zonder iets te overschrijven. Vaste `claude.ai`-links zijn vervangen door een instelling (`sb-app-url`) met als standaard het eigen adres van de app.
- **Lokaal starten en testen:** `start.mjs` serveert de gebouwde voorbeeldversie op `http://localhost:8765`; nieuwe tests `tests/los.test.mjs` (`node --test`, zonder externe pakketten) en `tests/v112.js` (Playwright in Chromium) testen zowel zonder `window.claude` als met een nagemaakte `window.claude`.

### Gewijzigd
- **Code en lesinhoud gesplitst.** De code staat in `bron/index.html`; lessen, oefeningen, oplossingen en namen komen uit een inhoudsmap. `bouw.mjs` maakt er één pagina van. Met de privé-inhoud is het resultaat byte voor byte gelijk aan de app van vóór de splitsing.
- Tests `v108.js` en `v109.js` lezen de versie uit de pagina. `v107.js` is weg: `v109.js` deed dezelfde controles.
### Toegevoegd
- **Voortgang exporteren en importeren** (Bronnen → Jouw gegevens): een reservekopie als JSON-bestand en terugzetten op een ander toestel. Importeren voegt samen met de bestaande voortgang (bestaande resultaten blijven dus staan) en herlaadt daarna de app.
- Getest in een headless browser: de kaart rendert met beide knoppen op #bronnen.

- **Luistermodus "Lees voor"** in de topbar: leest de huidige les of pagina voor met de stem van je toestel (spraaksynthese). Werkt volledig offline en zonder Claude - handig voor je examen als de podcastvideo's niet beschikbaar zijn.
- De knop wisselt tussen *Lees voor* en *Stop voorlezen*, stopt automatisch bij het wisselen van pagina en kiest een Nederlandse stem als die er is.
- Op de gsm tonen *Melden* en *Lees voor* alleen hun icoon, zodat de bovenbalk op het scherm past.

### Opgelost
- **3 px overloop op een smal scherm (360 px).** De ⚙-knop in de kop stak op heel smalle schermen 3 px buiten het scherm rechts. Onder 440 px is de knop nu iets kleiner en de marge kleiner. Geverifieerd in een headless browser op 360, 390, 820 en 1366 px breed: geen overloop en geen scriptfouten op alle routes, ook zonder Claude.

### Getest
- De knop verschijnt en de pagina rendert zonder fouten in een headless browser.
- **Niet getest:** het echt horen van de stemmen op een gsm (dat vraagt een echte gebruiker).

## [1.0.11] - 2026-12-10
Artifactversie `1796882219-ca19`, gebouwd bovenop de live 1.0.10 (`1796794761-0d74`, herstelpunt).
### Opgelost (gemeld: "blijven afspelen als er een timer is ingesteld en het scherm vergrendeld is")
- **Wegklik-pauze met timer uit:** de instelling "⏸ Pauzeren als ik wegklik" kon ook afgaan als het scherm op slot ging (de app verliest eerst de focus). Met een timer, afspeellijst of luistermodus pauzeert StudyBuddy nu nooit meer bij wegklikken. Zonder timer: gaat het scherm binnen 5 s na zo'n pauze op slot, dan speelt het meteen verder.
- **Timer stopt op tijd, ook met het scherm op slot:** de timer werd alleen elke seconde via `setInterval` gecontroleerd, en dat kan op de achtergrond vertragen. Het afspelen zelf controleert de timer nu ook. Is de tijd om op het einde van een hoofdstuk, dan start er geen volgend meer.
### Toegevoegd
- **Melding als iets anders het geluid stopt:** pauzeert de gsm of de app het geluid terwijl het scherm uit is (niet de timer, niet een knop op het vergrendelscherm of oortje), dan meldt StudyBuddy dat als je terugkomt, met het uur.
- **Logboek** (laatste 30 gebeurtenissen: scherm uit/aan, pauze en door wie, einde hoofdstuk, start mislukt, timer om) in de eigen podcast-opslag (`podcast.diag`). Zo kan het volgende probleem op het echte toestel nagekeken worden.
- **In de Claude-app op Android** (herkend aan de WebView, `; wv)` in de user agent): bij de timer een tip en de knop "🌐 Open StudyBuddy in Chrome" (opent Chrome of kopieert de link).
### Getest
- tests/v111.js (nieuw): 18 controles OK. smoke, v103 en v105 zonder fouten.
- Niet getest op een echt toestel. Of de Claude-app op Android geluid met het scherm op slot toelaat, is niet bekend; de Chrome-knop is daarvoor de uitweg.

## [1.0.10] - 2026-12-09
Artifactversie `1796794761-0d74`, gebouwd bovenop de live 1.0.9 (`1796762889-759a`, herstelpunt). 1.0.7 tot 1.0.9 kwamen uit andere threads (zie PR #3 en #4).
### Opgelost
- **Code in slides niet volledig zichtbaar** (gemeld op gsm, C# H6 "Index: tellen vanaf 0"): het codeblok werd platgedrukt tot een halve regel en de titel viel deels onder de balk.
  - Oorzaak: een codeblok met `overflow-x: hidden` is een scroll-vak; in het raster van de slide mocht het daardoor tot bijna 0 krimpen. Omdat de inhoud zo verborgen werd, zag "passend maken" geen te lange slide en bleef de zoom op 100%.
  - Oplossing: in slides krimpt geen enkel blok meer onder zijn inhoud, en de slide wordt zo hoog als de inhoud (minstens schermhoog). Is ze te lang, dan verkleint de hele slide.
- Kleinste zoom 45% naar 40%: één slide (HTML 4 #4) was op een liggende gsm anders 23 px te lang.
### Getest
- tests/v104.js: 0 van 628 slides scrollen op gsm, gsm-liggend, tablet en desktop, met en zonder ◧. Laagste zoom: gsm 59%, liggend 41%, tablet 84%, desktop 62%.
- smoke, v103 en v105 zonder fouten. Niet getest op een echt toestel.

## [1.0.9] - 2026-12-08
Artifactversie `1796762889-759a`. Herstelpunt = 1.0.8 (`1796761771-0ebb`).
### Toegevoegd
- Universeel ⚙-menu van de studio (`studio-menu` 1.0.0, D-018): 🎨 **Thema en kleuren** (zoals je toestel, licht, donker; 5 kleurensets: Paars en groen, Blauw en turkoois, Rood en oranje, Roze en paars, Grijs), 🔠 **Tekstgrootte** (Klein tot Extra groot) en ruimere regels, ♿ **Hoog contrast** en **minder beweging**, knop Standaard herstellen.
- Thema, kleuren, contrast en beweging gelden op al je toestellen (artifact-db `studio/instellingen`); tekstgrootte per toestel.
### Gewijzigd
- De rij icoontjes onder ⚙ opent nu altijd als een zwevende balk onder het tandwiel, zodat de kop op gsm niet breder wordt. Bij Groot of Extra groot verdwijnt op smalle schermen (≤ 440 px) het woord naast het logo.
### Niet gewijzigd
- 📥 lessen en deadlines en 🔄 versie en updates werken zoals in 1.0.8.

## [1.0.8] - 2026-12-08
Artifactversie `1796761771-0ebb`. Herstelpunt = 1.0.7 (`1796751430-3f46`).
### Toegevoegd
- ⚙ → 📥 **Lessen en deadlines uit je andere apps** (studio-onderdeel `studiepakket` 1.0.0, D-017): studiepakket kiezen of plakken; toont komende deadlines (met aantal dagen) en opgenomen lessen uit SneakPeak (samenvatting, markeringen, notities). Privé bewaard in `data/users/<id>/lists/studiepakket`, verwijderen met bevestiging.
### Niet gewijzigd
- Alle functies van 1.0.7; rooktest identiek aan 1.0.7 (45 routes).

## [1.0.7] - 2026-12-08
Artifactversie `1796751430-3f46`. Herstelpunten: de versie uit het andere project = `1796748180-8c61`; studio-1.0.6 = `1796693581-d843`.
### Achtergrond
Om ongeveer 17.43 uur (Brussel) werd StudyBuddy gepubliceerd vanuit een ander project ("Graduaat programmeren"), op een oudere basis (de 1.0.1-lijn, met in de pagina zelf het nummer 1.0.3). Daardoor waren de studio-fixes 1.0.2 tot 1.0.6 weg. De eigenaar koos "samenvoegen" (D-014).
### Samengevoegd
- **Behouden uit de versie van vandaag:** 🧒 tekens uitgelegd (bij codevoorbeelden en slides), Program.cs als tweede bestand in de C#-editor (ook in de zip-export), extra C#-foutmeldingen (CS1525, CS0029, CS0219, lege opdracht na een voorwaarde), pauze wanneer je een opmerking aan Claude geeft (instelbaar), nieuwe podcastaudio en nieuwe codefilm-audio.
- **Teruggezet uit studio 1.0.2-1.0.6:** leesbare code zonder zijwaarts scrollen, tandwiel met ⏱ timer, 🎵 achtergrondgeluid en 🎧 oortjes, vergrendelscherm ⏮ ⏯ ⏭, slaaptimer die doorspeelt, volgende hoofdstukken vooraf laden, slides die op het scherm passen en ◧ naast elkaar, timer tot 4 uur, meldingen 2 keer per dag.
- Eén conflict opgelost: de lijst bewaarde podcastinstellingen bevat nu zowel `earBack` (oortjes) als `blurPause` (pauze bij opmerking).
### Toegevoegd
- **⚙ rechts in de kop met 🔄 Versie en updates** (studio-onderdeel `update-check` 1.0.0): versie, datum, wat is nieuw, knop Bijwerken, en een melding bovenaan als een nieuwere versie al op een ander toestel draaide of als er online een oudere versie staat dan eerder.
### Opgelost
- Slides met 🧒 tekens uitgelegd scrolden op gsm nog een beetje (2 van 628): na het verkleinen schoof de opmaak nog. Na elke keer passend maken kijkt de app het nu nog eens na en verkleint ze alleen nog verder als het nodig is. Ook als je "tekens uitgelegd" open- of dichtklapt, past de slide zich opnieuw aan.
### Bekend, niet opgelost
- De nieuwe podcastaudio is niet door mij beluisterd: of het Frans (IB-018) weg is, weet ik niet.
- Teksten over de podcastbeoordeling zeggen nog "wekelijkse controle" (IB-017).

## [1.0.6] - 2026-12-08
Artifactversie `1796693581-d843`. Herstelpunt = 1.0.5 (`1796692220-b965`).
### Opgelost (poging)
- **Volgend hoofdstuk startte niet met het scherm op slot** (gemeld op Android, ook na 1.0.5).
  - De volgende hoofdstukken worden nu al geladen terwijl het scherm nog aan is. Met de slaaptimer is dat genoeg voor de hele tijd, maximaal 6 hoofdstukken, en daarna schuift het mee.
  - Bij het wisselen schakelt de app over naar een speler die al klaarstaat, in plaats van een nieuw bestand te laden.
  - Of dit Android overtuigt, is nog niet bevestigd.
### Gewijzigd
- Timer tot 4 uur: 10, 15, 20, 30, 45 min, 1 uur, 90 min, 2, 3 en 4 uur. De resterende tijd staat er als "3 u 59 min".
### Bekend, niet opgelost
- In de podcast klinkt soms Frans. Dat zit in de opgenomen audio zelf, niet in de app. Het oplossen vraagt nieuwe audio (zie IB-018).

## [1.0.5] - 2026-12-08
Artifactversie `1796692220-b965`. Herstelpunt = 1.0.4 (`1796690435-c85f`).
### Opgelost
- **Slaaptimer** stopte na het hoofdstuk in plaats van na de gekozen tijd. Met de timer aan:
  - speelt het nu altijd door naar het volgende hoofdstuk, ook met "Automatisch volgende" uit en na het laatste hoofdstuk van een vak;
  - blijft het achtergrondgeluid tussen twee hoofdstukken doorlopen;
  - probeert de app een minuut lang opnieuw te starten als de gsm het volgende hoofdstuk niet meteen laat spelen.
### Toegevoegd
- **Oortjes:** in het tandwiel een derde icoontje 🎧. Standaard staat aan: "2 tikjes = terug". De eerste keer start hetzelfde hoofdstuk opnieuw, een tweede keer binnen 15 s gaat naar het vorige hoofdstuk. 1 tikje = pauze (dat deed het al).
  - Technisch: oortjes sturen 2 tikjes meestal als "volgende" (Media Session `nexttrack`); met 🎧 aan gaat die actie dus terug, ook ⏭ op het vergrendelscherm.
### Gewijzigd
- ⏮ (overal): een tweede druk binnen 15 s na het opnieuw starten gaat naar het vorige hoofdstuk (was: alleen binnen de eerste 3 s).

## [1.0.4] - 2026-12-08
Artifactversie `1796690435-c85f`. Herstelpunt = 1.0.3 (`1796686334-6324`).
### Toegevoegd
- Knop ◧ in de bovenbalk van de slides: "naast elkaar". De tekst en code staan links groot, het voorbeeld, Let op/Tip en de grap rechts klein. Je keuze wordt onthouden (`sb-slside`). Op een liggende gsm staat het altijd naast elkaar.
### Gewijzigd
- Elke slide past op het scherm zonder scrollen. Is een slide te lang, dan verkleint ze (CSS `zoom`) tot ze past, maar nooit kleiner dan 45 %. Ze past zich opnieuw aan na het tonen van een antwoord, bij fullscreen en bij het draaien van het scherm.
- Op lage schermen (liggende gsm) zijn de boven- en onderbalk van de slides compacter.

## [1.0.3] - 2026-12-07
Artifactversie `1796686334-6324`. Herstelpunt = 1.0.2 (`1796678552-aad8`).
### Gewijzigd
- Vergrendelscherm en meldingen (Media Session): precies ⏮ vorig hoofdstuk, ⏯ pauze en ⏭ volgend hoofdstuk. De ±15 s-knoppen zijn daar weg, zodat Android ⏮/⏭ toont.
- ⏮ zet eerst het huidige hoofdstuk opnieuw op (als je al meer dan 3 s ver bent); pas een tweede tik binnen 3 s gaat naar het vorige hoofdstuk. Geldt op het vergrendelscherm, in de mini-speler, in luistermodus en in slides-modus. De knop "⏮ Vorige: <titel>" op de podcastpagina springt nog altijd meteen naar dat genoemde hoofdstuk.
### Opgelost
- "Afspelen" op het vergrendelscherm kon de podcast pauzeren als die al speelde.

## [1.0.2] - 2026-12-07
Artifactversie `1796678552-aad8`. Herstelpunt = 1.0.1 (`1796676755-48f5`).
### Gewijzigd
- Code in slides, codefilm en oefeningen breekt lange regels af in plaats van zijwaarts te scrollen, op elk scherm; op gsm en tablet iets kleinere codeletter. Doorlopende regels blijven rechts van het regelnummer.
- Slides worden nooit breder dan het scherm (op gsm liep een slide met een breed codevoorbeeld rechts van het scherm weg, ook al in 1.0.1).
- De ⏱-knop in luistermodus, slides-modus en codefilm is nu een ⚙-tandwiel: tik erop voor ⏱ timer en 🎵 achtergrondgeluid (lo-fi, gitaar, dark, nacht, regen, piano + volume). Het achtergrondgeluid stond tot nu alleen op de podcastpagina.
- Meldknop: "Claude kijkt het elke ochtend en avond na" (was: wekelijks).

## [1.0.1] - 2026-12-07
Artifactversie `1796676755-48f5`.
### Toegevoegd
- Versienummer zichtbaar onderaan de pagina Bronnen ("StudyBuddy versie 1.0.1") en als `<meta name="app-version">`.
### Opgelost
- `<html>` had geen taal; nu `lang="nl-BE"` (schermlezers en uitspraak, WCAG 3.1.1).

## [1.0.0] - 2026-12-07 (basislijn)
Artifactversie `1796673923-4494`, de laatste versie vóór de studio. Interne bouwnummers in de code lopen tot "v53". Geen wijzigingen; dit is het eerste studio-herstelpunt.
