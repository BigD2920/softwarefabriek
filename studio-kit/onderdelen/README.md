# Gedeelde onderdelen voor alle apps

Overgezet op 23-12-2026 uit de privé-app-repo, zonder geschiedenis en zonder persoonsgegevens. **Dit is nu de bron**: pas een onderdeel hier aan. De app-repo haalt elke dag de nieuwste versie op.

| Onderdeel | Wat het doet | Test |
| --- | --- | --- |
| `update-check/` | Versie, "wat is nieuw" en Bijwerken, met waarschuwing als er een oudere versie online staat. Bruikbaar als `extra` in de Studio-kit. | `node test.js` |
| `studiepakket/` | Lessen en deadlines delen tussen apps via één bestand. | `node test.js` |
| `gear-menu/` | Klein ⚙-menu zonder thema's. Nodig voor `update-check`; nieuwe apps gebruiken de Studio-kit. | `node test.js` |
| `app-settings/` | Panelen voor thema, kleuren, tekstgrootte en toegankelijkheid. | via `studio-menu` |
| `studio-menu/` | Bundel van `gear-menu`, `app-settings` en `update-check`; JobHunter bouwt hiermee. Na een wijziging: `python3 build.py`. | `node test.js` |
| `softwarefabriek-volg/` | Laat een app de algemene instellingen van De Softwarefabriek volgen via het hash-fragment, met de knop "Volg De Softwarefabriek". Zie `launcher/INSTELLINGEN.md`. | `node test.js` |

De tests vragen Playwright (`NODE_PATH=$(npm root -g)` als dat globaal staat) en draaien niet in CI.
