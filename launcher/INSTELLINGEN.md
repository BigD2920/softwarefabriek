# Algemene instellingen en hoe een app ze krijgt

Hoort bij issue #537 (De Softwarefabriek 2). De launcher staat in de map `launcher/`, de apps in `apps/`. Ze hebben een ander adres en delen dus geen opslag. Daarom krijgt een app de algemene instellingen mee bij het openen.

## Wat de launcher instelt

De knop **Instellingen** in de launcher opent het scherm met zeven onderdelen:

| Instelling | Waarden | Standaard | Wat de launcher ermee doet |
| --- | --- | --- | --- |
| `thema` | `systeem`, `licht`, `donker` | `systeem` | Zet `data-theme` op de launcher zelf (licht/donker), `systeem` volgt het toestel. |
| `taal` | `nl`, `en` | `nl` | Alleen bewaren en aan apps meegeven. De launchertekst blijft Nederlands. |
| `tekstgrootte` | `90`, `100`, `112`, `125` | `100` | Schaalt de launchertekst (`html.alg-tekst-112` enzovoort). |
| `minderBeweging` | aan/uit | uit | Zet `minder-beweging` op de launcher (geen overgangen of animaties). |
| `meldingen` | aan/uit | aan | Alleen bewaren en aan apps meegeven. |
| `stem` | aan/uit | uit | Alleen bewaren en aan apps meegeven. |
| back-up | knop **Instellingen bewaren** en **Instellingen inlezen** | - | Bewaart of leest alleen de algemene instellingen als json-bestand. |

De algemene instellingen staan in de bestaande opslagsleutel `softwarefabriek-launcher-v1` onder `algemeen`. Een oude stand van het toestel zonder dat veld werkt gewoon en krijgt de standaardwaarden.

**Nooit mee:** sleutels, wachtwoorden, tokens en noodstoppen horen hier niet in en gaan nooit naar een app. De launcher bewaart ze niet en geeft ze niet door.

## Zo krijgt een app ze: het hash-fragment

Opent de launcher een app, dan zet hij de onschuldige waarden in het **hash-fragment** achter het adres:

```
https://voorbeeld.test/app/#sf-versie=1&sf-thema=donker&sf-taal=nl&sf-tekst=112&sf-beweging=1&sf-meldingen=1&sf-stem=0
```

| Sleutel | Betekenis | Geldige waarden |
| --- | --- | --- |
| `sf-versie` | Formaatversie van de brug | alleen `1` |
| `sf-thema` | Thema | `systeem`, `licht`, `donker` |
| `sf-taal` | Taal | `nl`, `en` |
| `sf-tekst` | Tekstgrootte in procent | `90`, `100`, `112`, `125` |
| `sf-beweging` | Minder beweging | `1` of `0` |
| `sf-meldingen` | Meldingen | `1` of `0` |
| `sf-stem` | Stem | `1` of `0` |

Waarom het fragment en geen queryreeks: een fragment gaat nooit naar de server, staat niet in serverlogs en blijft in de app. De launcher voegt het alleen toe als het adres nog **geen** eigen `#...` heeft; anders blijft het adres onveranderd (de app kan dat fragment voor haar eigen routes gebruiken). Voor die apps komt de brug van #473.

### Regels voor de app

1. **Alles wat niet klopt, verandert niets.** Geen `sf-versie=1`, onbekende sleutels, een verkeerde waarde of een half fragment: dat veld valt weg. Lege of kapotte invoer geeft geen wijziging.
2. **De app werkt volledig zonder de launcher.** Zonder fragment (of zonder `sf-versie=1`) gedraagt de app zich precies zoals altijd, met al haar eigen instellingen.
3. **Niet-gekozen sleutels in het fragment negeren.** Leest de launcher later iets nieuws, dan laat een oude app dat rustig vallen.
4. **Alle eigen instellingen van de app blijven bestaan.** De algemene waarden zijn alleen een beginwaarde.

### Voorrang (voorstel, nog geen besluit van de eigenaar)

- Een app **volgt** De Softwarefabriek zolang je in die app zelf niets aanpast: bij openen zet de app de algemene waarde (thema, tekstgrootte, minder beweging) als die afwijkt.
- Pas je in de app zelf iets aan, dan **wint de app** vanaf dat moment. Bij een nieuw bezoek via de launcher houdt de app haar eigen keuze.
- De knop **Volg De Softwarefabriek** in het instellingenmenu van de app zet dat terug en past de algemene waarden opnieuw toe.
- Is de app zonder launcher geopend, dan is er geen algemene waarde en verandert er niets; de knop meldt dan dat je de app via De Softwarefabriek moet openen.

De proefapp bewaart de eigen keuze onder `sf-volgt:<sleutel>` (`eigen` of niets = volgen).

## Klaar om te gebruiken: `studio-kit/onderdelen/softwarefabriek-volg`

Een app hoeft het fragment niet zelf te lezen. Het onderdeel [`studio-kit/onderdelen/softwarefabriek-volg/`](../studio-kit/onderdelen/softwarefabriek-volg/README.md) leest en controleert het fragment, koppelt het aan `StudioSettings` (`thema` -> `thema`, `tekstgrootte` -> `grootte`, `minderBeweging` -> `beweging`) en levert een paneel met de knop **Volg De Softwarefabriek**.

## Proefapp: Webshop Projectplanner

`apps/webshop-projectplanner/app/index.html` gebruikt het onderdeel als bewijs:

- Ingeplakt als eigen scriptblok (de app is een bestand) en gekoppeld in de laatste `studio-menu`-opbouw.
- Extra item in het tandwielmenu: **Volg De Softwarefabriek** (paneel met status, ontvangen waarden en de knop).
- Zonder launcher ongewijzigd: vinkjes, notities, dienstregeling en de eigen instellingen werken zoals vroeger.
- De app kent alleen `thema`, `tekstgrootte` en `minder beweging`. `taal`, `meldingen` en `stem` gaan wel mee in het fragment en worden netjes overgeslagen.

## Later: de brug van #473

#473 maakt een afgeschermd kader met berichten (`opslag`, `teller`, `thema`, `terug`, `net`). Zodra die brug er is, kunnen dezelfde onschuldige waarden ook via een bericht gaan, met dezelfde veldnamen en dezelfde controle. Het hash-fragment blijft dan de terugval voor apps die gewoon in een nieuw tabblad openen. Sleutels, wachtwoorden en noodstoppen gaan ook via de brug nooit mee.

## Testen

```bash
node --test launcher/tests/kern.test.mjs                          # launcher: algemene instellingen, brugadres, back-up
node studio-kit/onderdelen/softwarefabriek-volg/test.js          # onderdeel: lezen, toepassen, voorrang (pure Node)
node apps/webshop-projectplanner/tests/v140-volg.js              # proefapp in browsertest (Playwright vereist)
```

## Nog open

- De andere apps (StudyBuddy, JobHunter, SneakPeak) zijn nog niet aangesloten. JobHunter gebruikt het hash-fragment al voor zijn eigen weergaven; die wacht op de brug van #473.
- `taal`, `meldingen` en `stem` worden bewaard en doorgegeven, maar nog door geen enkele app gebruikt.
- De voorrang hierboven is een voorstel; de eigenaar beslist er nog over.
