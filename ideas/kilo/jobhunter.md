# Kilo Top 50 — JobHunter

Datum: 2026-12-27 · Bekeken: apps/jobhunter + docs/apps/JOBHUNTER_BOUWPLAN.md · Aantal: 10

## 1. Kaartenscherm voor mobiel goedkeuren/afwijzen (issue #446)
- Probleem: op gsm is het huidige pakket-scherm te druk om snel vacatures te beoordelen.
- Oplossing: los scherm in `apps/jobhunter/kaarten/` met kaarten + Goedkeuren/Nee/Later knoppen, ongedaan maken (10s), filter op reistijd/loon/kanaal.
- Nut 5 · Werk 4 · Risico 1

## 2. Google Sheets tracker-adapter koppelen aan UI (gedeeltelijk gedaan)
- Probleem: `sheets.js` adapter bestaat (PR #53) maar `app.js` roept hem nooit aan; geen login-knop.
- Bewijs: `grep sheets app/jobhunter/app/app.js` → 0 hits.
- Oplossing: "Verbind Google Sheet"-knop, token-opslag, sync-functie, noodstop-gate.
- Nut 5 · Werk 4 · Risico 2

## 3. PWA offline-banner + SVG-icon (gedeeltelijk gedaan)
- Probleem: manifest bestaat maar offline-indicator ontbrak, icons ontbraken.
- Oplossing: `offline-banner` met online/offline toggle, `icon.svg` in manifest.
- Nut 4 · Werk 1 · Risico 1

## 4. JobHunter app.js splitsen in modules (828 regels in één bestand)
- Probleem: onderhoudbaarheid slecht, alles in één bestand.
- Bewijs: `apps/jobhunter/app/app.js` = 828 regels.
- Oplossing: splitsen in `view-*.js` modules (viewVandaag, viewPakket, viewSollicitaties, etc.).
- Nut 3 · Werk 4 · Risico 3

## 5. Donker/licht thema-toggle
- Probleem: alleen dark-theme CSS, `:root[data-theme=light]` bestaat maar geen toggle.
- Oplossing: toggle in top-bar, preference in localStorage.
- Nut 2 · Werk 1 · Risico 1

## 6. Weekoverzicht KPI's uitbreiden
- Probleem: `weekKaart()` toont basis-cijfers maar geen grafiek of trend.
- Oplossing: simpele ASCII/SVG trendlijn voor verstuurd/antwoord per week.
- Nut 3 · Werk 3 · Risico 1

## 7. Webformulier-assistent (per-veld goedkeuring)
- Probleem: bestaande `webstap` in viewPakket is handmatig; geen AI-voorinvul + per-veld goedkeuring.
- Oplossing: AI vult velden voor, eigenaar keurt elk veld af, noodstop-gate.
- Nut 4 · Werk 4 · Risico 2

## 8. Push-notificaties voor antwoorden
- Probleem: gebruiker moet handmatig checken op nieuwe antwoorden.
- Oplossing: Service Worker + Web Push (stub al gedaan in PR #53), volledige push vereist backend+VAPID.
- Nut 4 · Werk 4 · Risico 2

## 9. CV auto-upload naar Drive bij goedkeuring
- Probleem: CV wordt handmatig gekozen, geen automatische upload.
- Oplossing: bij goedkeuring automatisch uploaden naar Google Drive, link bewaren.
- Nut 3 · Werk 3 · Risico 2

## 10. Geen echte vacature-/bedrijfsnamen in publieke repo
- Probleem: testdata moet verzonnen zijn (publieke repo).
- Oplossing: alle testdata met fictional placeholders, geen echte namen/bedrijven/mailadressen.
- Nut 4 · Werk 1 · Risico 1
