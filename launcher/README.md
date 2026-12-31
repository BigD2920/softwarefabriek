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
| Apps binnen de launcher openen, veilig afgeschermd | #473 |
| Gegevens bewaren zonder Claude | #474 |
| Tellers op de tegels, "wacht op jou" | #472 |
| Installeren op de gsm, terugknop | #476 |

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
