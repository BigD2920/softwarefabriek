# JobHunter J6 — Nakijk- en breekverslag (#466)

Nagekeken door: `antigravity` op `origin/main` (31-12-2026). Geen code gewijzigd.

## Scope & gedraaide tests
- `node --test apps/jobhunter/server/logica.test.js apps/jobhunter/mobiel/sync/bron.test.js apps/jobhunter/mobiel/desktop/desktop.test.js apps/jobhunter/kaarten/tests/bron.test.js` → **81/81 pass** (`0 fail`).
- Code-audit van J1 (`server/Code.gs`, `server/logica.js`), J2 (`mobiel/sync/bron.js`), J4 (`mobiel/desktop/scherm.js`, `desktop.js`), kaartenscherm (`kaarten/kaarten.js`) en privacyscan op heel `apps/jobhunter/`.
- **Niet getest:** echte Google Spreadsheet / Apps Script `/exec`-implementatie, echt Android-toestel of echte browser-runtime.

---

## Bevindingen

### 1. [BLOKKEREND] Verkeerde rij bij dubbel `id` (ander bedrijf of soort)
- **Waar:** `apps/jobhunter/mobiel/sync/bron.js:325`, `apps/jobhunter/mobiel/desktop/scherm.js:506`, `apps/jobhunter/kaarten/kaarten.js:70,97,121`
- **Bewijs:** De server (`server/logica.js:358-374`) identificeert rijen op `(id, bedrijf, soort)` en laat twee rijen met hetzelfde `id` maar ander `bedrijf` of ander `soort` toe (getest in `server/logica.test.js` test 22). `bron.js:123` (`vervangItem`) vergelijkt wél op `id + soort + bedrijf`, maar `bron.js:325` (`beslis(id, keuze)`) zoekt enkel op `String(x.id) === String(id)`.
- **Gevolg:** Bij twee rijen met hetzelfde `id` (bv. `Sollicitatie` en `Follow-up`, of twee bedrijven met hetzelfde nummer) pakt `beslis` altijd het **eerste** item uit `cache.items` en keurt/wijst de verkeerde rij goed of af.
- **Advies:** Gebruik een samengestelde sleutel `(id, bedrijf, soort)` of geef het volledige item (of `{ id, bedrijf, soort }`) mee aan `beslis()`.

### 2. [BLOKKEREND] Offline wachtrij gaat definitief verloren bij `SLEUTEL` of tijdelijke `NOODSTOP`
- **Waar:** `apps/jobhunter/mobiel/sync/bron.js:134-137, 201-218`
- **Bewijs:** In `verwerkWachtrij()` verwijdert regel 202 (`cache.wachtrij.shift()`) de beslissing onvoorwaardelijk zodra `!r.netwerk`. Als de gebruiker offline beslissingen heeft klaargezet, de app heropent voordat de sleutel is ingevuld (`krijgSleutel() === null` → `{ netwerk: false, antwoord: { ok: false, code: 'SLEUTEL' } }`), of zolang de noodstop tijdelijk aan staat (`code === 'NOODSTOP'`), worden alle wachtende beslissingen meteen uit de wachtrij gegooid.
- **Gevolg:** Offline beslissingen gaan stil en definitief verloren.
- **Advies:** Laat taken in `cache.wachtrij` staan en stop de lus (`break`) bij `code === 'SLEUTEL'` of `code === 'NOODSTOP'` (net als bij `r.netwerk`), met een duidelijke statusmelding.

### 3. [VERBETEREN] `alleen_lezen` wordt niet direct geblokkeerd op het desktopscherm
- **Waar:** `apps/jobhunter/mobiel/desktop/scherm.js:500-516`
- **Bewijs:** `kiesBeslissing()` controleert `if (noodstop)` (regel 501), maar niet `if (alleenLezen)` (bv. bij afwijkende kolomkoppen). `kaarten/kaarten.js:66` blokkeert `alleenLezen` wél direct.
- **Gevolg:** Gebruiker kan op `g`/`n` drukken, ziet 10 seconden een undo-balk en krijgt pas daarna een fout van de server.

### 4. [VERBETEREN] Race-conditie aan het einde van `verwerkWachtrij()`
- **Waar:** `apps/jobhunter/mobiel/sync/bron.js:175, 220-231`
- **Bewijs:** `meld(...)` op regel 222/224 roept listeners synchroon aan terwijl `loopBezig` pas in de `.then()`-microtask op regel 230 weer op `null` wordt gezet. Een `beslis()` tijdens die melding ziet `if (loopBezig) return loopBezig` en wacht op een al afgeronde lus.
- **Advies:** Zet `loopBezig = null` in een `finally`-blok vóór de laatste `meld(...)`, of controleer na de lus of `cache.wachtrij.length > 0`.

### 5. [KLEIN] Mogelijk echt VDAB-vacaturenummer in oude test
- **Waar:** `apps/jobhunter/app/tests/tracker.test.js:239, 243`
- **Bewijs:** Bevat URL `https://www.vdab.be/vindeenjob/vacatures/75224159/admin`. Dat 8-cijferige nummer lijkt op een mogelijk echt (oud) VDAB-ID; vervang door een duidelijk verzonnen nummer (bv. `12345678`, zoals `test.js:76` nummer `1` gebruikt).

---

## Controle op de 6 vragen uit #466
1. **Verloren beslissing / verkeerde rij:** 2 blokkers gevonden (bevindingen 1 en 2) + 1 race-conditie (bevinding 4).
2. **Per ongeluk mailen of goedkeuren zonder tik:** **OK.** `Code.gs` en `logica.js` bevatten geen `GmailApp`, `MailApp`, `UrlFetchApp`, `DriveApp` of `AI mag versturen` (`logica.test.js` test 39). Sneltoetsen (`g`/`n`) staan uit in invoervelden en hebben een 10s undo-venster.
3. **Gsm en desktop tegelijk iets anders beslissen:** **OK.** Server gebruikt `LockService.getScriptLock()` (`Code.gs:27`), optimistische versiecontrole (`fingerprint`, `logica.js:781`) en idempotentie via `verzoek_id` (`logica.js:723-740`). De tweede poging krijgt `VERANDERD` + nieuwe stand.
4. **Sleutel- of adreslek:** **OK.** `bron.js:64,132-163` bewaart de sleutel nooit in `localStorage` en geeft geen ruwe foutteksten door. Server geeft bij foute sleutel alleen `{ ok: false, code: 'SLEUTEL' }` (`logica.js:868-871`).
5. **Noodstop overal:** **Grotendeels OK.** Server leest de noodstopcel vlak vóór elke schrijfactie opnieuw (`logica.js:759`) en eist exact `'uit'`. Beide UI's blokkeren bij `noodstop === true`. Enige lek is bevinding 2 (offline wachtrij verdwijnt bij `NOODSTOP` i.p.v. gepauzeerd te blijven).
6. **Echte persoon of vacature in publieke repo:** Geen echte namen, e-mails, bedrijven of `/exec`-adressen gevonden. Alleen kleine opmerking bij het 8-cijferige VDAB-ID in bevinding 5.
