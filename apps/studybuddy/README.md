# StudyBuddy

Studie-app voor een opleiding programmeren (C# en webtechnologie): lessen met slides, oefeningen met een code-editor, quiz, podcast, planning en proefexamen. Alles zit in één HTML-pagina met hash-routes. De app draait zelfstandig in elke moderne browser én blijft ongewijzigd werken binnen Claude.

## Snel aan de slag (bouwen, starten en testen)
```bash
node bouw.mjs    # 1. Bouwen: maakt dist/index.html met de voorbeeldinhoud
node start.mjs   # 2. Starten: toont de app op http://localhost:8765
node --test      # 3. Testen: bouw, server en los/Claude-werking zonder extra pakketten
```
Met andere (privé) inhoud bouwen:
```bash
node bouw.mjs --inhoud <map> --uit <bestand>
```

**De lessen van school staan niet in deze repo.** Hier vind je alle code, met verzonnen voorbeeldinhoud om mee te bouwen en te testen. De echte inhoud blijft privé.

## Mappen
- `bron/index.html`: alle code, inclusief de tussenlaag `window.StudyBuddyHost`. `/*INHOUD:NAAM*/` is een plaats voor lesinhoud, `%%SLEUTEL%%` een plaats voor een naam of link.
- `voorbeeld/`: verzonnen inhoud. Eén `.js` per blok (een JavaScript-uitdrukking), `tekst.json` voor namen en links, `bestanden/` voor beeld en geluid.
- `bouw.mjs`: voegt bron en inhoud samen tot `dist/index.html`.
- `start.mjs`: kleine lokale server voor `http://localhost:8765` (bouwt `dist/index.html` eerst als die nog ontbreekt).
- `tests/`: automatische tests (`bouw.test.mjs`, `los.test.mjs` en de Playwright-browsertests).

## Los van Claude (`window.StudyBuddyHost`)
Binnen Claude gebruikt `StudyBuddyHost` nog altijd `window.claude` (`db`, `user`, `sample`, `downloads`). Erbuiten werkt alles zonder Claude:
- **Opslag:** bewaart voortgang, oefencode, examens, podcast en meldingen lokaal onder dezelfde structuur (`data/users/lokaal/...` in `localStorage`, met haakje `window.studioOpslag` voor gedeelde opslag).
- **Uitvoer en invoer:** via `⚙ → 📥` en op `#bronnen` kun je al je gegevens als één JSON-bestand uitvoeren en na een voorbeeldoverzicht weer invoeren (samenvoegen of exact overnemen). Bestaande voortgangsbestanden blijven ook werken.
- **AI-feedback en quiz:** vervangbare AI-laag (`window.StudyBuddyHost.zetAI(fn)`). Zonder gekoppelde AI toont `✅ Nakijken` de modeloplossing om zelf na te kijken, werken meerkeuze- en korte quizvragen lokaal (ook in de gsm-modus) en tonen open vragen zelfcontrole.
- **Downloads en app-adres:** gewone browserdownloads buiten Claude; het adres voor "Open in browser" staat standaard op het eigen adres van de app en is aanpasbaar via `⚙ → 📥`.
- **Vanuit Mijn apps openen:** start met `node start.mjs` (of serveer `apps/studybuddy/dist` op `http://localhost:8765`) en vul dat adres één keer in op de StudyBuddy-tegel in de launcher (`⚙` op de tegel). Daarna opent de tegel de app rechtstreeks. `klaar` in `app.json` blijft `false` tot dit ook op een echt toestel is uitgeprobeerd.

## Uitgebreide browsertests (Playwright)
```bash
node --test
node tests/v112.js                                 # los + nagemaakte window.claude in Chromium
node tests/smoke.js file://$PWD/dist/index.html    # ook v102, v103, v104, v105, v108, v109 en v111
```
De tests met een browser gebruiken Playwright. `smoke.js` en `v102.js` geven gegevens terug in plaats van OK/FOUT: kijk of `errs` leeg is en `overflow` en `teBreed` 0 zijn.
Bekend: `v109.js` faalt op "1366px: Extra groot". Dat was vóór de splitsing ook zo.

## Regels voor aanpassingen
1. Pas alleen `bron/index.html` aan, nooit `dist/`.
2. Zet geen lestekst, oplossingen, slides of namen in de bron. Heb je nieuwe inhoud nodig, voeg dan een `/*INHOUD:...*/` toe met een verzonnen voorbeeld in `voorbeeld/`, en zeg het in je PR: de echte inhoud wordt lokaal ingebouwd.
3. Neem nooit oefeningen, slides of oplossingen van een school over, ook niet als voorbeeld.

## Nooit breken
- `localStorage`-sleutels (`sp-vak`, `sb-podcast`, `sb-exnav`, `sp-gsm`, `sb-wrap`, `sb-slside`, `sp-proef-start`) en het databasepad `data/users/<id>`.
- Bestaande id's van onderdelen, oefeningen en afleveringen: de voortgang hangt eraan.
- De vorm van de inhoudsblokken: de echte inhoud heeft dezelfde vorm als `voorbeeld/`.

De pagina bevat js-beautify (MIT-licentie, Einar Lielmanis, Liam Newman en andere auteurs) om code netjes in te springen.
