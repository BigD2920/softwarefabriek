# Webshop Projectplanner

Planner voor een webshop-schoolopdracht: dienstregeling met deadlines, afvinklijsten per deelopdracht, vaste regels, notities en Git-afspraken. Eén HTML-bestand, gepubliceerd als privé Claude-artifact.

| Veld | Waarde |
| --- | --- |
| Versie | 1.3.0 (2026-12-08): universeel ⚙-menu (🎨 🔠 ♿ 📦 🔄) |
| Bron | `app/index.html` |
| Oudere versies | in de privérepo |

## Persoonlijke gegevens: nooit in de code
Deze repo is openbaar. Naam, e-mailadres en woonplaats zijn vervangen door algemene tekst. Zet ook geen namen van docenten of medestudenten in de code.

## Testen
```bash
NODE_PATH=$(npm root -g) node apps/webshop-projectplanner/tests/v130.js
NODE_PATH=$(npm root -g) node apps/webshop-projectplanner/tests/v140-volg.js
```

## Volg De Softwarefabriek
In het tandwielmenu staat een extra item **Volg De Softwarefabriek**. Opent de launcher deze app, dan geeft hij in het hash-fragment onschuldige algemene instellingen mee (`#sf-versie=1&sf-thema=...`); de app volgt die tot je in de app zelf iets aanpast. De knop in dat paneel zet het volgen terug. Zonder launcher werkt de app gewoon met haar eigen instellingen. Uitleg en regels: [`launcher/INSTELLINGEN.md`](../../launcher/INSTELLINGEN.md), code: `studio-kit/onderdelen/softwarefabriek-volg/` (in deze app ingeplakt).

## Nooit breken
- `localStorage`-sleutel `webshop-planner-v1`, database-pad `planner/deelopdracht1` en alle id's van vinkjes (`d2-html`, `fb-identity`, …): anders verdwijnen vinkjes en notities op bestaande toestellen.
- `studio-inst:webshop-planner` (eigen instellingen) en `sf-volgt:webshop-planner` (`eigen` of niets = volgen).
- Het studiepakket-formaat, dat StudyBuddy inleest.
- **Alleen Claude publiceert.**
