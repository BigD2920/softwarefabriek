# JobHunter

Persoonlijke sollicitatie-app: vacatures vinden, beoordelen, brief laten schrijven, goedkeuren, opvolgen. Eén HTML-bestand, gepubliceerd als privé Claude-artifact.

| Veld | Waarde |
| --- | --- |
| Versie | 0.4.0 staat live; de code hier is verder (zie "Nog niet gepubliceerd") |
| Bouwplan en stappen | [`docs/apps/JOBHUNTER_BOUWPLAN.md`](../../docs/apps/JOBHUNTER_BOUWPLAN.md), taak [#371](https://github.com/BigD2920/the-council/issues/371) |
| Bron | `app/`: pas `app.js`, `app.css`, `app.html`, `tracker.js` of `sheets.js` aan, nooit `index.html` |

## Persoonlijke gegevens: nooit in de code
Deze repo is openbaar. Het zoekprofiel (woonplaats, diploma, loon, reistijden, CV-map) staat in de eigen opslag van de gebruiker, document `jh/profiel`. De gebruiker vult het in via ⚙ → 🔎 Zoekprofiel. Zonder profiel weigert de app te scannen of te schrijven, met een duidelijke melding.

- Vorm van het document: [`voorbeeld/profiel.json`](app/voorbeeld/profiel.json) (verzonnen).
- Gebruik in code, tests, voorbeelden, screenshots en PR's alleen verzonnen namen, plaatsen en bedrijven.
- De scanopdrachten en het echte profiel staan in de privérepo. Heb je die nodig, vraag het in issue #371.

## Bouwen en testen
```bash
cd apps/jobhunter/app
python3 build.py                       # maakt index.html (gebruikt studio-kit/onderdelen/studio-menu)
node --test tests/tracker.test.js      # leeslaag en criteria
NODE_PATH=$(npm root -g) node tests/test.js   # hele app in Chromium met nagebootste Gmail, Drive en Claude
```

## Nooit breken
- Database-paden `jobs/`, `bedrijven/`, `jh/meta`, `jh/instellingen`, `jh/profiel`, `meldingen/` en bestaande velden houden hun naam en betekenis.
- De app verstuurt nooit zelf een e-mail: goedkeuren maakt een concept in Gmail.
- **Alleen Claude publiceert.** Vóór de volgende publicatie moet `jh/profiel` gevuld zijn, anders kan de gebruiker niet scannen.

## Nog niet gepubliceerd
- Zoekprofiel uit de code naar `jh/profiel`, met invulscherm.
- `sheets.js` en `sw.js` eindigden op twee verdwaalde regels (`EOF`, `echo done`); een nieuwe build startte daardoor niet. Hersteld.
