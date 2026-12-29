# Changelog Webshop Projectplanner

Formaat: Keep a Changelog; versies volgens Semantic Versioning.

## [Unreleased]
### Toegevoegd
- **Volg De Softwarefabriek** (issue #537): extra item in het tandwielmenu. De launcher van De Softwarefabriek geeft bij het openen onschuldige algemene instellingen mee in het hash-fragment; de app past thema, tekstgrootte en minder beweging toe zolang je ze niet in de app zelf aanpast. De knop **Volg De Softwarefabriek** zet dat terug. Zonder launcher verandert er niets.
- Studio-onderdeel `softwarefabriek-volg` 1.0.0 ingeplakt; test `tests/v140-volg.js`. Nog niet gepubliceerd: alleen Claude publiceert een nieuwe versie.
### Niet gewijzigd
- Vinkjes, notities, dienstregeling, deadlines delen en de eigen instellingen.

## [1.3.0] - 2026-12-08
Artifactversie `1796762485-8479`. Herstelpunt = 1.2.0 (`1796761773-0827`).
### Toegevoegd
- Universeel ⚙-menu van de studio (`studio-menu` 1.0.0, D-018): 🎨 **Thema en kleuren** (zoals je toestel, licht, donker; Blauw, Paars, Groen, Oranje, Roze), 🔠 **Tekstgrootte** en ruimere regels, ♿ **Hoog contrast** en **minder beweging**, knop Standaard herstellen.
- Thema en kleuren gelden op al je toestellen; tekstgrootte per toestel.
### Gewijzigd
- De rij icoontjes onder ⚙ is een zwevende balk onder het tandwiel.
### Niet gewijzigd
- 📦 deadlines delen, vinkjes, notities, dienstregeling en synchronisatie.

## [1.2.0] - 2026-12-08
Artifactversie `1796761773-0827` (capability `downloads` erbij: `1796761648-5c81`). Herstelpunt = 1.1.0 (`1796749747-846e`).
### Toegevoegd
- ⚙ → 📦 **Deadlines delen met StudyBuddy**: de 8 haltes van de dienstregeling als studiepakket (bestand opslaan of kopiëren). Studio-onderdeel `studiepakket` 1.0.0 ingeplakt (D-017).
### Niet gewijzigd
- Vinkjes, notities, dienstregeling en synchronisatie.

## [1.1.0] - 2026-12-08
Artifactversie `1796749747-846e`. Herstelpunt = 1.0.0 (`1795708615-3495`).
### Toegevoegd
- ⚙ rechts naast de titel met 🔄 **Versie en updates**: versie, datum, wat is nieuw en de knop **Bijwerken**. Draaide een nieuwere versie al op een ander toestel, dan staat bovenaan "Nieuwe versie beschikbaar" (via db-document `studio/versie`).
- Zoekbeschrijving (`claude:search`) voor de artifactgalerij.
### Niet gewijzigd
- Alle vinkjes, notities, de dienstregeling en de synchronisatie (`planner/deelopdracht1`) blijven zoals ze waren. Je bewaarde gegevens blijven staan.

## [1.0.0] - 2026-11-26
Eerste versie, nog zonder versienummer (artifactversie `1795708615-3495`).
