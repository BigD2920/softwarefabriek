# SneakPeak (APP-002, vroeger LesRecorder)

> Sinds 1.5.0 (D-013) heet de app SneakPeak. Installatiemap, firewallregel, certificaat en `package.json` heten nog `lesrecorder`, zodat bestaande installaties blijven werken. Deze map heette tot 20-12-2026 `apps/lesrecorder/`.

Lessen opnemen met laptopcamera, scherm en gsm-camera; samenvoegen tot één aflevering; lokaal transcriberen (Whisper via transformers.js); samenvatten met Claude (API-sleutel of kopieerprompt).

| Veld | Waarde |
| --- | --- |
| Versie | **1.5.0** (2026-12-08; paneel en server hebben één versienummer) |
| Status | Testfase |
| Bron van waarheid | Deze map. Gepubliceerd als privé Claude-artifact "LesRecorder"; alleen Claude publiceert. |
| Techniek | Node.js ≥ 20, Express 5, ws 8, ffmpeg-static, @huggingface/transformers, cloudflared, selfsigned, qrcode |
| Poorten | Studio `127.0.0.1:8080` (HTTP); gsm `0.0.0.0:8443` (HTTPS, self-signed) |
| Gebruikershandleiding | `app/LEESMIJ.md` |

## Mappen
- `index.html`: bedieningspaneel (Claude-desktopapp). Installeert, bijwerkt, start en stopt de server op de laptop.
- `app/server.js`: lokale server. `app/lib/beveiliging.js`: toegangscontrole (los testbaar). `app/lib/transcribe.js`: transcriptieproces.
- `app/public/`: studio, bibliotheek en gsm-pagina.
- `app/test/`: automatische tests.

## Nooit in Git (zie `.gitignore`)
`config.json` (bevat gsm-sleutel en eventueel API-sleutel), `.studio-token`, `cert/`, `node_modules/`, `modellen/`, opnames.

## Snel aan de slag (zonder Claude: installeren, starten en testen)
```bash
cd app && npm ci --ignore-scripts   # 1. Installeren (snel, zonder ffmpeg-/modeldownloads; volstaat voor tests)
node start.mjs                      # 2. Starten (vanuit apps/sneakpeak/): opent http://127.0.0.1:8080
cd app && npm test                  # 3. Testen: eenheids-, server- en los/Claude-paneeltests
```
De integratietests starten de echte server op willekeurige poorten in een tijdelijke map, met een eigen opslagmap. Ze raken je echte opnames niet.

## Los van Claude (`window.SneakPeakHost`)
- De lokale opname-server (`app/server.js`) draait volledig zelfstandig zonder Claude op `http://127.0.0.1:8080` (studio) en `https://0.0.0.0:8443` (gsm).
- Het bedieningspaneel (`index.html`) gebruikt `window.SneakPeakHost`: binnen Claude blijft `window.claude.use('desktop')` ongewijzigd werken; erbuiten opent het paneel rechtstreeks de lokale studio, bewaart het studio- en AI-adres lokaal (`sp-los-instellingen-v1`) en biedt uitvoer/invoer als JSON.
- Samenvatten zonder API-sleutel werkt met elke AI-chat (*Prompt kopiëren* → plakken in je AI → *Samenvatting zelf plakken*).

## Beveiligingsmodel (v1.4.0)
- **Studiopoort**: elke aanvraag moet `Host` `localhost`/`127.0.0.1` hebben (tegen DNS-rebinding), een eventuele `Origin` moet de studio zelf zijn, en `Sec-Fetch-Site: cross-site` is alleen toegelaten voor gewone navigatie naar de studiopagina. `/api`, `/media`, `/ws` en `/gsm/tunnel` vragen bovendien een sessietoken: als cookie `lrs` (HttpOnly, SameSite=Strict, gezet bij het laden van de studio) of als header `X-LR-Token` (paneel, leest `.studio-token`). Het token is nieuw bij elke start.
- **Gsm-poort**: gsm-sleutel vereist (vergelijking zonder tijdlek), alleen gsm-routes, WebSocket alleen met `rol=gsm` en `Origin` van dezelfde site of de eigen tunnel. Sleutel vernieuwbaar via `POST /api/gsm/nieuwe-sleutel`. Uploadlimiet 120 per 10 minuten.

Zie `CHANGELOG.md`, `TEST_PLAN.md`, `TEST_RESULTS.md` (het auditverslag met de codes LR-01 tot LR-07 staat in de privérepo).
