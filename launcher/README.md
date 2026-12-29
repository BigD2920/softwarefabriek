# Launcher van De Softwarefabriek

Eén startscherm voor alle apps, op gsm en pc. Losse webapp, zonder framework en zonder The Council.

**Waar dit naartoe gaat: [de werkkamer](WERKKAMER.md).** Lees dat voor je iets bouwt.

## Openen
```
node launcher/start.mjs      # http://localhost:4173
```

## Hoe het werkt
- De tegels komen uit `apps/overzicht.json`. Pas je dat aan, dan verandert de launcher mee.
- De hoofdstijl (`Lola`) en de 10 thema's van het themabord zijn bovenaan met één klik te kiezen en geven meteen een live voorbeeld bij aanwijzen of toetsenbordfocus. De namen en kleuren zijn gelijk aan Hey Lola (`src/themes/themes.ts`), met schermafbeeldingen per thema in `launcher/schermafbeeldingen/`.
- Apps met een vast adres openen meteen. Voor de andere vult de eigenaar één keer het adres in (⚙ op de tegel). Dat adres blijft op zijn toestel en komt nooit in GitHub.
- "Overzetten" maakt één bestand met die adressen, om ze op een ander toestel in te lezen.

## Nooit breken
- Opslagsleutels `softwarefabriek-launcher-v1` en `softwarefabriek-thema-v1`.
- Geen privé-adressen, namen of sleutels in deze map.
- Alleen `https://`, `http://localhost` en `http://127.0.0.1` mogen openen.

## Wat nog niet kan
| Onderdeel | Taak |
| --- | --- |
| Apps binnen de launcher openen, veilig afgeschermd | #473 |
| Gegevens bewaren zonder Claude | #474 |
| Tellers op de tegels, "wacht op jou" | #472 |
| Installeren op de gsm, terugknop | #476 |

## Testen
`node --test launcher/tests/*.test.mjs`
