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
```

## Nooit breken
- `localStorage`-sleutel `webshop-planner-v1`, database-pad `planner/deelopdracht1` en alle id's van vinkjes (`d2-html`, `fb-identity`, …): anders verdwijnen vinkjes en notities op bestaande toestellen.
- Het studiepakket-formaat, dat StudyBuddy inleest.
- **Alleen Claude publiceert.**
