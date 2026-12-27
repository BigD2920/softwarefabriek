# Testresultaten SneakPeak (vroeger LesRecorder)

## v1.5.0 (SneakPeak) — 2026-12-08
- `npm test` **25/25** (nieuw: studiepakket voor één les en alle lessen, 404 bij onbekende les, 400 bij padtruc, geweigerd zonder token; `lib/studiepakket.js` gelijk aan SHARED_LIBRARY).
- Browser (Playwright, echte server, Linux): logo en titel "SneakPeak"; 📦 Alle en 📦 Naar StudyBuddy downloaden een geldig studiepakket; geen scriptfouten.
- Keten (`/tmp`-script, niet in de repo): echte SneakPeak-server → knop 📦 Alle → bestand → StudyBuddy 📥: 1 les; planner 📦 → bestand → StudyBuddy: 8 deadlines, 2 komende zichtbaar; geen fouten. **5/5**.
- **Niet getest:** op Windows en op je laptop. Na **Bijwerken** in het paneel kan je het daar proberen.

## v1.4.1 — 2026-12-07
Chromium (Playwright) met nagebootste Pixel 7 en iPhone 13, nepcamera, echte server met eigen certificaat. Niet op een echte gsm.

| Test | Resultaat |
| --- | --- |
| Gsm + studio: camera starten en koppelen | Geslaagd: "Verbonden met laptop (direct)", studio toont "gsm verbonden" |
| Toestemming geweigerd → hulpvak met stappen | Geslaagd |
| Geen camera-toegang door onveilig adres → hulpvak met internetkoppeling | Geslaagd (nagebootst) |
| Laptop onbereikbaar → hulpvak na 3 pogingen | Geslaagd |
| `npm test` (23 tests) | Geslaagd |
| Echte gsm op schoolwifi, iPhone Safari met eigen certificaat | Niet uitgevoerd |

## v1.4.0 — 2026-12-07
Omgeving: Linux-container in de cloud (Claude), Node.js v22.23.5, Chromium (Playwright, headless). **Niet** op Windows of op de laptop van de eigenaar. Dependencies geïnstalleerd met `npm ci --ignore-scripts`, dus zonder ffmpeg-binary en zonder spraakmodel.

| Test | Resultaat |
| --- | --- |
| `npm test`: 10 eenheidstests (`beveiliging.test.js`) | Geslaagd (10/10) |
| `npm test`: 13 integratietests tegen de echte server (`server.test.js`) | Geslaagd (13/13) |
| Kwetsbaarheid aangetoond op de originele code: cross-site WebSocket naar de studio ging open; `/api/info` met vreemde Host gaf 200 | Bevestigd vóór de fix; beide geweigerd na de fix |
| Browser (Chromium): studio laden, cookie gezet, WebSocket verbonden (readyState 1), les maken via de UI-API, koppelvenster met QR en knop "Nieuwe gsm-sleutel", geen consolefouten, geen HTTP-fouten | Geslaagd |
| `npm audit` op de lockfile (202 pakketten) | 0 kwetsbaarheden |
| `node --check` op server.js, studio.js en het paneelscript | Geslaagd |
| Samenvoegen, transcriberen, samenvatten via Claude | Niet uitgevoerd (geen ffmpeg/model in de testomgeving; code niet gewijzigd) |
| Gsm-camera, WebRTC, tunnel via Cloudflare, firewallknop, paneel in de Claude-desktopapp | Niet uitgevoerd (vraagt Windows-laptop en gsm; zie handmatig testplan) |
