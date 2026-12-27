# StudyBuddy

Studie-app voor een opleiding programmeren (C# en webtechnologie): lessen met slides, oefeningen met een code-editor, quiz, podcast, planning en proefexamen. Alles zit in één HTML-pagina met hash-routes. De app draait als Claude-artifact.

**De lessen van school staan niet in deze repo.** Hier vind je alle code, met verzonnen voorbeeldinhoud om mee te bouwen en te testen. De echte inhoud blijft privé.

## Mappen
- `bron/index.html`: alle code. `/*INHOUD:NAAM*/` is een plaats voor lesinhoud, `%%SLEUTEL%%` een plaats voor een naam of link.
- `voorbeeld/`: verzonnen inhoud. Eén `.js` per blok (een JavaScript-uitdrukking), `tekst.json` voor namen en links, `bestanden/` voor beeld en geluid.
- `bouw.mjs`: voegt bron en inhoud samen.
- `tests/`: automatische tests.

## Bouwen en bekijken
```
node bouw.mjs                                  # maakt dist/index.html met de voorbeeldinhoud
cd dist && python3 -m http.server 8765         # http://localhost:8765
node bouw.mjs --inhoud <map> --uit <bestand>   # met andere inhoud (Claude doet dit voor de echte app)
```
Opslaan, AI-feedback en het nakijken van de quiz werken alleen binnen Claude (`window.claude`).

## Testen
```
node --test tests/bouw.test.mjs
node tests/smoke.js file://$PWD/dist/index.html    # ook v102, v103, v104, v105, v108, v109 en v111
```
De tests met een browser gebruiken Playwright. `smoke.js` en `v102.js` geven gegevens terug in plaats van OK/FOUT: kijk of `errs` leeg is en `overflow` en `teBreed` 0 zijn.
Bekend: `v109.js` faalt op "1366px: Extra groot". Dat was vóór de splitsing ook zo.

## Regels voor aanpassingen
1. Pas alleen `bron/index.html` aan, nooit `dist/`.
2. Zet geen lestekst, oplossingen, slides of namen in de bron. Heb je nieuwe inhoud nodig, voeg dan een `/*INHOUD:...*/` toe met een verzonnen voorbeeld in `voorbeeld/`, en zeg het in je PR: Claude moet dan de echte inhoud aanvullen.
3. Neem nooit oefeningen, slides of oplossingen van een school over, ook niet als voorbeeld.

## Nooit breken
- `localStorage`-sleutels (`sp-vak`, `sb-podcast`, `sb-exnav`, `sp-gsm`, `sb-wrap`, `sb-slside`, `sp-proef-start`) en het databasepad `data/users/<id>`.
- Bestaande id's van onderdelen, oefeningen en afleveringen: de voortgang hangt eraan.
- De vorm van de inhoudsblokken: de echte inhoud heeft dezelfde vorm als `voorbeeld/`.

De pagina bevat js-beautify (MIT-licentie, Einar Lielmanis, Liam Newman en andere auteurs) om code netjes in te springen.
