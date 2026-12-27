# Testplan LesRecorder

## Automatisch (`cd app && npm test`)
| Gebied | Test |
| --- | --- |
| Toegangscontrole (eenheid) | token via cookie/header, Host-allowlist, Origin, Fetch-metadata, gsm-Origin, limiet, geheimen |
| LR-01 | studio-WS zonder cookie / met vreemde Origin / met `rol=gsm` geweigerd; geldige studio aanvaard; gsm-WS zonder sleutel / vreemde Origin / `rol=studio` geweigerd |
| LR-02 | API, media, jobs, `/gsm/tunnel` zonder token → 401; vreemde Host → 403; cross-site POST met cookie → 403 |
| LR-03 | nieuwe sleutel maakt oude sleutel en oude cookie ongeldig |
| LR-06 | 429 na 120 uploads |
| Regressie | les maken, opnemen in stukjes (dubbel stukje genegeerd), stoppen, afspelen via `/media`, foto via gsm, lessenlijst, padvalidatie, `/api/info` lekt geen sleutel; binair gsm-beeld komt bij de studio aan |

## Handmatig op de laptop (Windows, Chrome of Edge)
1. Paneel bijwerken naar v1.4.0 → **Bijwerken** → **Starten**. Verwacht: lessen en QR-codes in het paneel.
2. Studio opent; badge "gsm niet verbonden"; geen foutmeldingen.
3. Gsm koppelen via QR (wifi en eventueel hotspot); camera start; beeld zichtbaar in de studio.
4. Opnemen 1 minuut met layoutwissels; stoppen; deel staat in de bibliotheek en speelt af.
5. Bord vastleggen (F) vanaf de gsm; foto verschijnt.
6. Samenvoegen (MP4), transcriberen, prompt kopiëren.
7. Server herstarten met de studio open → studio herlaadt één keer en werkt verder.
8. **🔑 Nieuwe gsm-sleutel** → gsm verliest verbinding; oude QR werkt niet; nieuwe QR werkt.
9. Internetkoppeling aan → gsm via tunnel-QR verbindt (controleert de Origin-check achter Cloudflare).
10. Firewallknop → in "Windows Defender Firewall met geavanceerde beveiliging" staat alleen nog "LesRecorder gsm" (TCP 8443), niet meer "LesRecorder gsm (node)".
