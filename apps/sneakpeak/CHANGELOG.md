# Changelog SneakPeak (vroeger LesRecorder)

Formaat: [Keep a Changelog](https://keepachangelog.com/nl/1.1.0/), versies volgens [Semantic Versioning](https://semver.org/lang/nl/).

## [1.5.0] - 2026-12-08
Artifactversie `1796761774-ba7d`. Herstelpunt = 1.4.1 (`1796677254-d539`).
### Gewijzigd
- **Nieuwe naam: SneakPeak** (D-013). Zichtbaar in paneel, studio, gsm-pagina en serverventster. Bewust ongewijzigd zodat je bestaande installatie blijft werken: installatiemap `LesRecorder`, firewallregel en certificaatnaam.
### Toegevoegd
- Lessen delen met StudyBuddy (D-017): knop **📦 Naar StudyBuddy** bij een les en **📦 Alle** boven de lijst; downloadt een studiepakket. Server: `GET /api/studiepakket[?les=id]` (achter het sessietoken). `lib/studiepakket.js` komt uit `SHARED_LIBRARY`.
### Tests
- 25/25 (2 nieuw: studiepakket en gelijkheid met SHARED_LIBRARY). Bijwerken op de laptop: paneel → **Bijwerken**.

## [1.4.1] - 2026-12-07
Hulp bij het koppelen van de gsm (de eigenaar kreeg de gsm-camera niet gekoppeld).

### Gewijzigd
- Gsm-pagina: in plaats van een technische foutmelding (`alert`) verschijnt een rood hulpvak met de oorzaak in gewone taal en wat je moet doen. Herkend: browser blokkeert de camera (eigen certificaat), toestemming geweigerd (stappen voor Android en iPhone apart), camera bezet, geen geschikte camera, laptop onbereikbaar na 3 pogingen (wifi, schoolnetwerk, hotspot, internetkoppeling), sleutel ongeldig.
- Studio toont een melding als de gsm een probleem doorgeeft.
- Firewallregel voor poort 8443 blijft op alle netwerkprofielen.

## [1.4.0] - 2026-12-07
Beveiligingsupdate na de audit van 2026-12-07. Gepubliceerd als artifact-versie `1796677018-5db9` (vorige versie `1796672508-af36` blijft in de versiegeschiedenis). Eén versienummer voor paneel en server (was paneel 1.3.0, server 1.0.0).

### Beveiliging
- **LR-01 (HOOG)**: studio-WebSocket vraagt nu een sessietoken en een `Origin` van de studio zelf; `rol=gsm` wordt op de studiopoort geweigerd. Gsm-WebSocket controleert ook `Origin` (zelfde site of eigen tunnel) en aanvaardt alleen `rol=gsm`.
- **LR-02 (GEMIDDELD)**: studio-API en `/media` vragen een sessietoken (cookie of `X-LR-Token`), `Host`-allowlist tegen DNS-rebinding, `Origin`- en `Sec-Fetch-Site`-controle tegen cross-site verzoeken. `/gsm/tunnel` op de studiopoort is nu ook beschermd.
- **LR-03 (GEMIDDELD)**: knop **🔑 Nieuwe gsm-sleutel** en endpoint `POST /api/gsm/nieuwe-sleutel`; oude QR-codes en cookies werken daarna niet meer. Sleutelvergelijking zonder tijdlek.
- **LR-04 (GEMIDDELD, deels)**: de firewallknop maakt geen regel meer die `node.exe` op alle poorten opent en verwijdert de oude regel. Regel voor poort 8443 blijft op alle profielen.
- **LR-05 (GEMIDDELD, deels)**: API-sleutel kan uit de omgevingsvariabele `ANTHROPIC_API_KEY` komen (gaat voor op `config.json`). `config.json` en `.studio-token` worden met beperkte rechten (0600) geschreven waar het OS dat ondersteunt.
- **LR-06 (LAAG, deels)**: limiet van 120 foto-uploads per 10 minuten via de gsm.
- **LR-07 (LAAG)**: `package-lock.json` meegeleverd (npm audit: 0 kwetsbaarheden op 2026-12-07); installer en START.bat draaien `npm install` zonder `--no-audit`.
- Kleine XSS-hardening: camera- en micronamen van de browser worden ge-escapet.

### Toegevoegd
- `lib/beveiliging.js`, `test/` (23 automatische tests), `npm test`.

### Gewijzigd voor de gebruiker
- Na een herstart van de server herlaadt de studio zichzelf één keer.
- Het paneel moet bijgewerkt worden (knop **Bijwerken**) zodat het het nieuwe sessietoken meestuurt; een paneel v1.3.0 met server v1.4.0 toont geen lessen of QR-codes.

## [1.3.0] paneel / [1.0.0] server
Versie zoals geïmporteerd uit het artifact (versie `1796672508-af36`). Zie commit "LesRecorder: originele broncode importeren".
