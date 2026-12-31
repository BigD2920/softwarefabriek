# Launcher van De Softwarefabriek

Eén startscherm voor alle apps, op gsm en pc. Losse webapp, zonder framework en zonder The Council.

**Waar dit naartoe gaat: [de werkkamer](WERKKAMER.md).** Lees dat voor je iets bouwt.

## Openen
```
node launcher/start.mjs      # http://localhost:4173
```

## Hoe het werkt
- De tegels komen uit `apps/overzicht.json`. Pas je dat aan, dan verandert de launcher mee.
- Apps met een vast adres openen meteen. Voor de andere vult de eigenaar één keer het adres in (⚙ op de tegel). Dat adres blijft op zijn toestel en komt nooit in GitHub.
- "Overzetten" maakt één bestand met die adressen, om ze op een ander toestel in te lezen.

## Nooit breken
- Opslagsleutel `softwarefabriek-launcher-v1`.
- Geen privé-adressen, namen of sleutels in deze map.
- Alleen `https://`, `http://localhost` en `http://127.0.0.1` mogen openen.

## Wat nog niet kan
| Onderdeel | Taak |
| --- | --- |
| Gegevens bewaren zonder Claude | #474 |
| Tellers op de tegels, "wacht op jou" | #472 |
| Installeren op de gsm, terugknop | #476 |

## Afgeschermd kader (#473)
Elke app opent in een `iframe` met alleen `sandbox="allow-scripts"`: geen toegang tot de launcher, andere apps of Tauri. De app praat via berichten met de launcher (`launcher/brug.mjs`, testbaar in `launcher/tests/brug.test.mjs`).

| Punt uit #473 | Wat er is | Getest / nagebootst |
|---|---|---|
| 1. Afgeschermd kader | `launcher/kader.mjs` opent de app in een sandboxed iframe; `scherm.mjs` toont het kader met een terugknop | Nagebootst in `launcher/tests/kader.test.mjs`; **niet** in de Windows-app of Android-APK gedraaid |
| 2. Berichten controleren | Afzender (`event.source === iframe.contentWindow`), vorm, actie en grootte (max. 64 KB) | Getest in `brug.test.mjs`, ook zonder `Buffer` (zoals in een browser) |
| 3. Functies | `opslag` (alleen `sf-app:<appId>:<sleutel>`), `teller`, `thema`, `terug`, `net` | Getest met een kwaadaardige testapp |
| 4. `net` alleen https uit `app.json` | `isToegestaneNetUrl`: alleen https-adressen uit `app.netwerk`, geen wachtwoorden, max. 512 KB antwoord | Getest |
| 5. Vastloper en terug | Het kader is een apart iframe; de terugknop en de Android-terugknop sluiten het altijd | Nagebootst; echte vastloper niet geprobeerd |
| 6. `studio-brug.js` en nepversie | `launcher/studio-brug.js` voor apps, `studio-brug-nep.js` om los te testen | Getest |

Nog niet gedaan: de echte apps (JobHunter, StudyBuddy, ...) laden `studio-brug.js` nog niet; en testen op een echt Windows- en Android-toestel.

## Gsm-gevoel (#476)
De launcher is een installeerbare PWA (`manifest.webmanifest`, `sw.mjs`, PNG-iconen). De gsm-laag zit in `gsm.mjs` en `gsm-kern.mjs` en raakt de bestaande schermlogica niet.

| Punt uit #476 | Wat er is | Getest / nagebootst |
|---|---|---|
| 1. Terugknop | `popstate` sluit eerst een open venster, dan terug naar Mijn apps, dan pas sluiten; knop "← Mijn apps" | Nagebootst in eenheidstests; **niet** op een echt Android-toestel |
| 2. Snelkoppeling per app | Manifest-`shortcuts` (`./?app=<id>`) openen de app meteen zodra het adres op het toestel staat | Manifest en doelkeuze getest; verschijnen op het beginscherm pas na installeren, Android toont er een beperkt aantal |
| 3. Delen naar JobHunter | `share_target` (GET, `url`/`text`/`title`) leidt een gedeelde openbare https-link door naar JobHunter als `?vacaturelink=…`, en alleen naar JobHunter | Linkvalidatie, doelkeuze en openen met browser-stubs getest; **JobHunter leest `vacaturelink` nog niet** (aparte taak), en delen is niet op een echt toestel geprobeerd |
| 4. Scherm onthouden | Zoekterm, scroll, terugknop en open venster in `sessionStorage`, herstel bij `pageshow` en zichtbaarheid | Rondtrip, herstelbeslissing en afwijzing van vreemde inhoud getest; telefoontje is nagebootst, niet echt uitgevoerd |
| 5. Toetsenbord | `visualViewport`, `interactive-widget=resizes-content` en `env(safe-area-inset-bottom)` houden invoervelden in beeld | Berekening getest; echt toetsenbord op gsm nog niet geprobeerd |
| 6. Binnen 2 seconden | Geen framework of externe scripts, service worker network-first die de cache bij geslaagde fetches vernieuwt, startshell < 100 KB | Grootte, bereikbaarheid via `start.mjs` en cachegedrag met browser-stubs getest; **starttijd op een gewone gsm niet gemeten** |

## Testen
`node --test launcher/tests/*.test.mjs`
