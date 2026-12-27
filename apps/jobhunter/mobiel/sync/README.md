# JobHunter J2 — verbinding en synchronisatie

Schermen (J3 gsm, J4 desktop, J8 eerste start) praten alleen met `bron.js`. Ze kennen geen `fetch`, geen sleutel en geen wachtrij-opmaak.

## Gebruik

```js
const bron = JHSyncBron.maakBron({
  adres: appConfig.scriptAdres,        // web-app-adres uit de app-configuratie, nooit in de repo
  krijgSleutel: () => appConfig.sleutel, // functie; de sleutel wordt nooit bewaard of gelogd
  opslag: window.localStorage,          // of een eigen opslag met getItem/setItem
  fetchFn: (adres, init) => fetch(adres, init),
  zichtbaar: () => !document.hidden,
});

bron.opVerandering((stand) => tekenScherm(stand)); // meteen en bij elke wijziging
await bron.start();   // ververst bij openen en daarna elke 60 s zolang zichtbaar
// knop "Verversen": await bron.ververs();
// knop "Goedkeuren": await bron.beslis(id, "goedkeuren");
// "Later" is alleen scherm: niet aanroepen of bron.beslis(id, "later") doet niets.
// bij sluiten: bron.stop();
```

`stand` is altijd een van:

| `toestand` | Betekenis |
|---|---|
| `gelijk` | Lijst is opgehaald, wachtrij leeg. |
| `bezig` | Nu aan het versturen of verversen. |
| `wachtrij` | `aantal` beslissingen wachten (offline of nog niet verstuurd). |
| `fout` | `code` en `uitleg` horen erbij; bij `OFFLINE` met `offline: true` staat de laatst gekende lijst klaar. |

`bron.lees()` geeft `{ ok, items, gelezen_op, noodstop, alleen_lezen, melding, offline }`; bij een fout ook `code`/`uitleg`. Offline krijgt de schermbouwer de laatst gekende `items` met `gelezen_op` terug.

`bron.beslis(id, keuze)` geeft:

- `{ ok: true, item }` — verstuurd en verwerkt;
- `{ ok: true, in_wachtrij: true, aantal, verzoek_id }` — geen verbinding; later wordt hetzelfde `verzoek_id` opnieuw gebruikt;
- `{ ok: false, code, uitleg }` — bijvoorbeeld `VERANDERD` (met `item` van de nieuwe stand), `NOODSTOP`, `SLEUTEL`, `NIET_GEVONDEN`, `DUBBEL`, `FOUT`;
- `{ ok: true, later: true }` — alleen voor keuze "later": er is niets bewaard of verstuurd.

## Offline en VERANDERD

- Een beslissing gaat eerst in een bewaarde wachtrij (opslag) en wordt in volgorde verstuurd, steeds met hetzelfde `verzoek_id`. De server doet het werk dan maar één keer, ook als het antwoord onderweg verloren ging.
- Bij `VERANDERD` wordt de beslissing uit de wachtrij gehaald en niet doorgeduwd. De schermen krijgen de nieuwe `item` via `bron.lees()` en via `opVerandering` (`toestand: "fout"`, `code: "VERANDERD"`, `item`), zodat de eigenaar opnieuw kan kiezen.
- Bij een app die sluit met een volle wachtrij staat de wachtrij in de opslag; de volgende `start()` of `ververs()` verstuurt die opnieuw.

## Nep-bron voor schermbouwers

`nep-bron.js` heeft dezelfde methoden (`lees`, `beslis`, `opVerandering`, `stand`, `start`, `stop`) met drie verzonnen items. Extra: `zetOffline()`, `zetOnline(true)` en `zetNoodstop(true)` om toestanden te tonen zonder echte verbinding of sleutel.

## Testen

```powershell
node --test apps/jobhunter/mobiel/sync/bron.test.js
```
