# JobHunter — vier verfijnde klikbare ontwerpen (uitsluitend proef)

Open [index.html](index.html) rechtstreeks in een gewone browser. Geen installatie, server, login, netwerk, API, mail of Google-tracker nodig. De standalone HTML bevat uitsluitend verzonnen vacatures/briefteksten en lokale browserinteracties. Bij geblokkeerde browseropslag blijven keuzes alleen in de sessie. Niets wordt naar een andere AI of de Softwarefabriek gestuurd.

## Vastgelegde ontwerpfeedback (conceptnummers, geen GitHub-issues)

| Gekozen richting | Wat behouden of verbeteren |
| --- | --- |
| #4 Folio + #8 Focus | Warme redactionele kaarten, terracotta, donkere smalle zijrail met iconen. |
| #5 Terminal + #15 Signal | Matte houtskool, oranje als functioneel accent, compact en rustig, geen druk neon. |
| #7 Nordic + #11 Scandinavian + #14 Lola's Studio | Bosgroen/salie, crème en een discrete kleine Keeshond. Geen begroeting “Hallo, ik ben Lola”. |
| #9 Zine + #17 Lola's Lounge | Aubergine/gedempt roze, ingetogen Zine-typografie. Niet twee honden: één kleine Keeshond maximaal, uitzetbaar. |

Alle andere conceptnummers zijn voor deze iteratie afgewezen: #1, #2, #3, #6, #10, #12, #13, #16, en nadrukkelijk #18–20. Er is **nog geen winnend productieontwerp**. Deze proef maakt vier nieuwe combinaties en bouwt niet automatisch de gekozen stijl door in bestaande code.

## Wat je kunt testen

- A Folio Focus, B Signal Terminal, C Nordic Lola, D Lounge Ink; kies elk ontwerp bovenaan en geef het eventueel een hartje. Alle functies blijven identiek bij stijlwissel.
- Desktop smalle donkere iconenrail en rechts een leesbare dossierpreview; gsm compacte ondernavigatie. Keeshond uitsluitend in C/D, één per scherm, uitzetbaar bij Ontwerp.
- Zoek op functie/bedrijf/plaats; minimum bruto maandloon (ondergrens), maximum reistijd, status, matchscore of deadline. Snelle filters ≤30/45 min en vanaf €3.000. Deadlinegroepen rekenen vanaf vaste **proefdatum 3 januari 2027**, geen echte vacaturedata. Onbekend loon/OV wordt niet geschat. Score is de opgegeven voorbeeldscore /5, geen berekend percentage.
- Kies maximaal twee vacatures en vergelijk alleen echt bekende voorbeeldwaarden. Lees dossier, conceptbrief, status, bronnen/ontbrekende gegevens en tijdlijn; geen echte mailactie.
- Subtiel **× Afwijzen** opent direct redenkeuzes Te ver, Loon te laag, Niet interessant of Andere reden en een eigen optionele toelichting. Pas na bewuste bevestiging wordt de **lokale demo-status** afgewezen. De aparte historielijst houdt de vacature en reden zichtbaar; ongedaan maken herstelt de oorspronkelijke demo-status en schrijft een lokale tijdlijnvermelding. Niets wordt verwijderd, ook de afwijzing is geen echte trackeractie.
- Bij Ontwerp: rating en vrije feedback per thema; favorieten, mascottevoorkeur en lokale historie blijven in deze browser (als opslag is toegestaan). Geen synchronisatiebelofte. De feedback kan gewist worden per thema.

## Testen

```sh
node --test apps/jobhunter/ontwerpen/prototype.test.cjs
# Optioneel met een al aanwezige Playwright-installatie/Chromium:
node apps/jobhunter/ontwerpen/browser.check.cjs
# Of geef de reeds geïnstalleerde browser op:
CHROMIUM_PATH=/usr/bin/chromium node apps/jobhunter/ontwerpen/browser.check.cjs
```

Unit-/DOM-proeven testen filters, sortering, lokale afwijzing en herstel, vergelijking, themakeuze, markup/privacy en kleurcontrast van de kernteksten/statusbadges (minimaal 4,5:1). De browsercheck test 360, 390 en 1440 px, viewport/overloop, bedieningen, dialoog, lokale historie, voorkeuren en geen externe netwerkverbindingen. Een echte browserstart in de oorspronkelijke read-only uitvoeromgeving kon geen tijdelijke bestanden maken; de browsercheck is apart uit te voeren. Geen claim dat een echte Android-gsm of Windows-pc is getest.

## Productie-integratie: alleen na keuze en afzonderlijke goedkeuring

Dit is een geïsoleerd, zelfstandig experiment naast de bestaande JobHunter; geen bestaand UI-, Apps Script-, tracker- of launcherbestand is gewijzigd. Zet het niet als productie-app/startadres. De uitwerking hoort later bij de [Ontwerpbibliotheek-planstuurlijst #629](https://github.com/BigD2920/softwarefabriek/issues/629): gekozen kandidaat en exacte versie, feedback, toegankelijke toetsbare screenshots, manager/AI-taakkaart, andere AI-review en één afzonderlijke implementatie-PR. De kopieerbare proef kan later als synthetisch ontwerp in de bibliotheek, niet als vervanging van de echte app.

De echte eigenaar-only JobHunter blijft read-only. Een toekomstige live afwijzing is een **nieuwe afzonderlijke veiligheidsopdracht**, na expliciet akkoord en beveiligingsreview. Ontwerpcontract:

1. Eén bewuste review/afwijzingsactie op een bestaande unieke rij (ID + eindwerkgever + soort), optionele reden. Vrije tekst wordt lokaal begrensd en veilig behandeld; inhoud/container mag nooit als instructie of formule werken.
2. Gebruik de bestaande eigenaar-checkbox **NEE** als gezaghebbend afwijzingssignaal, uitsluitend via de apart goedgekeurde veilige eigenaarworkflow. De AI raadt geen toestemming en zet geen vinkjes. Nooit een rij verwijderen, geen nieuwe schrijfrechten in deze demo, geen toegang tot Gmail.
3. Bewaar reden en historie volgens een vooraf goedgekeurd schema in bestaande private gegevensvoorziening (bijv. Logboek): unieke decision-id, vacature-id, reason-code `distance/salary/interest/other`, optionele reason-text, tijd, vorige en nieuwe status, actor/eigenaar, resultaat. Gebruik een goedgekeurde bestaande logroute; voeg niet stil een kolom, tweede waarheid, persoonsgegeven of openbare repo-log toe.
4. Voor actualisatie: verifieer identiteit, noodstop, exact kolomschema, bestaande rij en versie; gebruik atomaire claim/LockService, idempotente decision-id en schrijf alleen die ene toegestane cel na expliciete eigenaarbevestiging. Log en lees terug. Bij onzekere uitkomst of andere gelijktijdige actie: blokkeer, niet opnieuw uitvoeren.
5. Echt ongedaan maken kan alleen via een afzonderlijke bewuste eigenaaractie zolang de rij nog exact de eerdere afwijzingsversie heeft en geen nieuwe status/actie op hetzelfde dossier gebeurde. Nooit een andere beslissing of mail terugdraaien. Afgewezen vacatures krijgen apart overzicht en reden/historie in dezelfde bron.
6. Pas na onafhankelijke code-, beveiligings- en echte-deviceproef, en afzonderlijk gebruikersakkoord, live rechten/verbinding overwegen. Tot die tijd uitsluitend lezen; geen automatische verzending, goedkeuring, afwijzing of deploy.

Alleen openbare code en verzonnen data; persoonlijke feedback en echte concept-/vacaturedata horen nooit in een publieke issue of commit.
