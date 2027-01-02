# Kritiek en actualisering op dossier Werkkamer — Antigravity (2027-01-02)

Dit dossier (`README.md`) is geschreven op 28-12-2026. Sindsdien zijn er op `main` al meerdere bouwstenen geland die de grootste risico's uit dit dossier direct raken:

1. **Algemene instellingen over apps heen zijn nu technisch afgebakend:**
   - **Bewijs:** `launcher/native/web/sync-journal.mjs` (5 vaste voorkeurvelden: `thema`, `taal`, `tekstgrootte`, `minderBeweging`, `appVolgorde`, met CAS en receipt-reconciliatie) en `launcher/ontwerpen/themas.mjs` (5 canonieke thema's).
   - **Aanbeveling:** koppel het paneel *Algemene instellingen* uit dit dossier direct aan dat bestaande 5-velden voorkeurencontract in plaats van een nieuwe losse `localStorage`-sleutel of parallelle opslagvorm te introduceren.

2. **Schets 1 (*De plank*) behoudt rust, mits de drie standen fail-closed zijn:**
   - **Risico:** als elke tegel *Gebruiken*, *Testen* en *Werken* toont terwijl een app voor *Testen* of *Werken* nog geen geldig lokaal of `https://`-adres heeft, kan een klik op een lege stand verwarring of fouten geven.
   - **Aanbeveling:** toon ontbrekende standen expliciet als uitgeschakeld (`niet ingesteld`) en gebruik dezelfde adresvalidatie als `launcher/kern.mjs`.

3. **Status- en apparatuurinformatie uit de echte schil hergebruiken:**
   - **Bewijs:** `launcher/apparatuur/weergave.mjs` en `launcher/werkploeg-ui/sitrep-weergave.mjs` bestaan al als pure, fail-closed weergavemodules.
   - **Aanbeveling:** houd de werkkamertegels licht (hoogstens één statusindicator per tegel) en verwijs voor details naar de aparte tabbladen *Werkploeg* en *Apparatuur*.

## Niet getest
- Alleen code- en dossieranalyse; geen visuele proef op fysieke Windows-pc of Android-gsm.
