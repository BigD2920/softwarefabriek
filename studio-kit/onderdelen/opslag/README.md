# Studio-onderdeel: opslag zonder Claude (opslag) · v1.0.0

Taak #474 (Launcher L5). Bewaart gegevens per app en per toestel, zonder Claude en zonder internet. Uitvoer en invoer gaan via één bestand, met eerst een voorbeeld en nooit stil overschrijven. AI-functies lopen via de verbindingen van The Council; zonder verbinding werkt de rest gewoon door.

Bestanden: `opslag.js` (het onderdeel), `test.js` (Node-tests, `node test.js`), `README.md`.

## Wat er met `claude.` gebeurt (tabel)

Gezocht met `git grep -n "claude\." apps` en `git grep -n "window.claude" apps` op 31-12-2026. De kaartenschermen van JobHunter (`apps/jobhunter/mobiel/`, `apps/jobhunter/kaarten/`) gebruiken al `mobiel/sync/bron.js` en staan er niet in.

| App | Plaats | Wat het doet | Ervoor in de plaats | Wat valt weg |
| --- | --- | --- | --- | --- |
| StudyBuddy | `apps/studybuddy/bron/index.html:5408` | `window.claude.use('sample', 'db', 'user', 'downloads')`: AI-feedback, opslag, gebruiker, downloaden | opslag: `window.studioOpslag.db` en `user` (dit onderdeel); AI: `studioOpslag.ai.vraag(...)` via The Council-verbindingen; downloaden: gewone browserdownload | `sample` (AI-feedback) vervalt als er geen AI-verbinding is; de gebruiker is lokaal (`user.id()` geeft `'lokaal'`) in plaats van een Claude-account |
| StudyBuddy | `bron/index.html:1577-1582`, `:5400`, `:5409-5410` | Keuze tussen Claude en lokale opslag | `StudioOpslag.maakOpslag({ app: 'studybuddy' })`; `db` en `user` hebben dezelfde vorm: `doc(pad).get()/set()/delete()/onSnapshot()`, `collection(c).doc(id).get()`, `user.id()` | Claude als vast uitgangspunt; de bestaande lokale `sb-db:` opslag blijft werken tot de eigenaar overstapt |
| StudyBuddy | `bron/index.html:1524`, `:1082-1225`, `:5425-5437` | Documenten onder `data/users/<uid>/progress`, `podcast`, `feedback`, `data/users/<uid>/code/...` | Zelfde paden en vormen in `studio-opslag:studybuddy:<pad>` | Geen: paden en vormen zijn niet hernoemd |
| StudyBuddy | `bron/index.html:1116-1118`, `:1259-1261` | `StudioPakket.opslag` gebruikt `db` + `user` | Werkt ongewijzigd met `StudioOpslag.db` en `user` | Geen |
| JobHunter (oude scherm) | `apps/jobhunter/app/app.js:815`, `:840-843`; `app/index.html:2129`, `:2154-2157` | `db`, `mcp`, `sample`, `downloads` | Nieuwe schermen gebruiken `apps/jobhunter/mobiel/sync/bron.js`; opslag voor instellingen via dit onderdeel | `mcp` (connectors) en `sample` vallen weg; het oude scherm is vervangen werk |
| JobHunter (oude scherm) | `app.js:54-55`, `:194`, `:402`, `:830`; `index.html:1368-1369`, `:1508`, `:1716`, `:2144` | Foutteksten over `claude.ai`, `downloads`-opslag, icoon op de desktop | Gewone NL-fouttekst zonder `claude.ai`; download via browser | Verwijzingen naar `claude.ai` en `desktop`-dock |
| SneakPeak | `apps/sneakpeak/index.html:409` | `window.claude.use('desktop')` (venster/knoppenbalk) | Geen; de app werkt in een gewone browser | Alleen het bureaublad-icoon/de dock |
| SneakPeak | `apps/sneakpeak/app/public/bibliotheek.js:215` | Tekst "plak in Claude (claude.ai)" | Tekst wordt "plak het antwoord hier" | Verwijzing naar `claude.ai` |
| Webshop Projectplanner | `apps/webshop-projectplanner/app/index.html:1212`, `:2094-2098` | `db` (en `downloads`) voor projecten | `StudioOpslag` (`window.studioOpslag.db`) | `downloads`-opslag van Claude; gewone browserdownload ervoor in de plaats |
| Studio-kit onderdelen | `onderdelen/app-settings`, `onderdelen/update-check` | `db: window.claude && window.claude.use ? window.claude.use('db') : null` | `db: StudioOpslag.create({ app: '...' }).db` | Geen: `doc(pad)` en `onSnapshot` werken hetzelfde |

Deze tabel is de stand van de code. De apps zelf omzetten gebeurt in #544 (StudyBuddy eerst) en de eigen taken van JobHunter, SneakPeak en Webshop Projectplanner.

## Gebruik

```html
<script src="../studio-kit/onderdelen/opslag/opslag.js"></script>
<script>
  const op = StudioOpslag.create({ app: 'studybuddy' });
  window.studioOpslag = op;          // { db, user, ai, items, ... } voor de app

  // Zelfde vorm als de artifact-db van Claude:
  const ref = op.db.collection('data/users/lokaal').doc('progress');
  await ref.set({ done: {}, streak: 3 });
  const snap = await ref.get();      // { exists, data() }
  const stop = ref.onSnapshot((s) => { /* wijziging, ook uit een ander tabblad */ });

  // AI via The Council (of zonder: duidelijke melding, rest werkt):
  const antwoord = await op.ai.vraag('Leg dit kort uit: ...');
  if (!antwoord.ok) toonMelding(antwoord.melding);

  // ⚙-menu: paneel "Gegevens: uitvoer en invoer"
  const menu = StudioGearMenu.create({ items: op.items });
</script>
```

Zonder `opslag`-optie gebruikt het onderdeel `localStorage` van dit toestel. Kan dat niet (privé-modus, vol), dan valt het terug op geheugen: de app werkt, maar onthoudt niets (`onthoudt` is dan `false` en het paneel zegt dat).

## Opslag: zelfde sleutels en vormen

- Per app: sleutel `studio-opslag:<app>:<documentpad>`. Twee apps kunnen elkaars gegevens niet lezen of overschrijven.
- Per toestel: `localStorage`. Niets gaat naar internet.
- Documentpaden en waardevormen blijven precies zoals ze nu in de apps staan, bijvoorbeeld `data/users/lokaal/progress` en `studio/instellingen`. Er is niets hernoemd.
- `db.doc(pad)`, `db.collection(c).doc(id)` met `get()`, `set()`, `delete()`, `onSnapshot()`. `user.id()` geeft `'lokaal'`.
- Paden zijn streng: geen lege delen, geen `..`, geen dubbele schuine streep.
- Bij een volle of geblokkeerde opslag geeft `set` een duidelijke fout (`OPSLAG_VOL`); de app kan verder werken.

## Uitvoer en invoer (één bestand)

- Uitvoer: `softwarefabriek-<app>-gegevens.json`, vorm `{ soort: 'softwarefabriek-opslag', versie: 1, app, gemaakt_op, documenten: { [pad]: waarde } }`. Alle gegevens van die app in één bestand.
- Invoer: het paneel toont eerst een **voorbeeld**: aantal gegevens, hoeveel nieuw en hoeveel er al op dit toestel staan. Er is dan nog niets veranderd.
- Daarna pas **Invoeren**. Staan er al gegevens die ook in het bestand staan, dan moet de eigenaar eerst **Bestaande gegevens overschrijven** aanvinken; zonder dat weigert het onderdeel en blijft alles zoals het was.
- Een kapot of half bestand (geen geldige JSON, verkeerde soort of versie, ongeldig pad, leeg) wordt in zijn geheel geweigerd zonder iets te wijzigen.
- Een bestand van een andere app wordt geweigerd.
- Mislukt het schrijven halverwege (volle opslag), dan draait het onderdeel terug tot de stand van voor het invoeren.
- Invoeren vult alleen aan of vervangt wat in het bestand staat; andere gegevens op dit toestel blijven staan.

## AI-functies

`StudioOpslag.maakAi({ verbinding })` of `op.ai` (bij `create`). `verbinding` is de functie die The Council levert (`vraag(prompt, opties)`), of `window.studio.ai.vraag` wanneer de launcher-brug (#473) die geeft. Zonder verbinding geeft `vraag` `{ ok: false, melding: 'Er is geen AI-verbinding. Koppel er een in The Council. De rest van de app werkt gewoon.' }` en werkt de rest van de app door. Een fout in de verbinding geeft ook een duidelijke melding en gooit niet.

## Testen

```
node studio-kit/onderdelen/opslag/test.js
```

## Eerlijk: wat is getest en wat niet

- Getest in Node (`node test.js`): opslag per app en per toestel, dezelfde paden en vormen, `onSnapshot`, uitvoer en invoer geven exact dezelfde gegevens, kapot of half bestand geweigerd zonder wijziging, nooit stil overschrijven, bestand van andere app geweigerd, werken zonder internet/Claude, AI zonder en met verbinding, terugdraaien bij volle opslag, strenge paden.
- **Niet getest:** het ⚙-paneel in een echte browser (geen browser op de testmachine); de opslag op een echte gsm; de koppeling met de nog niet gebouwde launcher-brug (#473); het inbouwen in StudyBuddy, JobHunter, SneakPeak en Webshop Projectplanner (aparte taken). `localStorage` is per browser meestal ongeveer 5 MB; heel grote apps horen hier niet in.
