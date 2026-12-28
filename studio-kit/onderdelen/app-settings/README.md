# Studio-onderdeel: app-instellingen (app-settings) · v1.0.0

Levert de panelen 🎨 Thema en kleuren, 🔠 Tekstgrootte en ♿ Toegankelijkheid. Normaal gebruik je dit via `studio-menu` (zie daar).

`StudioSettings.create({ sleutel, basisTekst, paletten, contrast, db, dbPad, opWijziging })` → `{ items, instellingen, zet, herstelStandaard }`.

## Wat het doet
- **Thema**: zet `data-theme="light|dark"` op `<html>` of laat het weg (zoals het toestel). Herstelt een expliciete keuze als de omgeving `data-theme` overschrijft (max. 20 keer).
- **Kleuren**: schrijft de CSS-variabelen van het gekozen palet in een `<style>` (licht en donker apart).
- **Tekstgrootte** 90/100/112/125 % via `html{font-size}` en `body{font-size:calc(basisTekst*k)}`; klassen `studio-tekst-112` / `studio-tekst-125` op `<html>` voor app-specifieke aanpassingen. **Ruimere regels**: regelafstand 1.8.
- **Hoog contrast** (palet `contrast`) en **minder beweging** (klasse `studio-minder-beweging`, animaties uit).
- **Opslag**: thema, palet, contrast en beweging in de artifact-db (`studio/instellingen`, dus op al je toestellen); tekstgrootte en ruimere regels per toestel in `localStorage` (`studio-inst:<sleutel>`). Ongeldige waarden worden per veld genegeerd.
- Knop **Standaard herstellen**.

## Beperkingen (eerlijk)
- Getest in Chromium (Playwright) met een nagebootste db; niet getest in de echte Claude-app op Android of iOS.
- Een app die zelf vaste kleuren in de code heeft (niet via variabelen), verandert op die plekken niet mee.
