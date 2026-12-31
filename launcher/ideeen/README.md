# Ideeën — native launcher-module, lokaal concepten en read-only denktank

Dit is een geïsoleerde module voor de bestaande Softwarefabriek, geen tweede denktank of aparte app.

- Canonieke bron: `docs/denktank/ideas.json`, schema versie 1. De bestaande `scripts/denktank.mjs` en diens workflow blijven leidend. Het scherm leest alleen een gevalideerde momentopname die de integratie zelf levert; het module start geen CLI, API of netwerkverzoek.
- App-tags komen uit `apps/overzicht.json` (alleen ID en naam). Canonieke ideeën zonder tag of categorie blijven expliciet ongetagd; geen gegiste categorie. Lokale tags zijn overlays, geen wijziging van de bron.
- Canonieke statussen `idee / voorstel / ja / nee` zijn letterlijk read-only. Bij een voorstel is canonieke onafhankelijke kritiek vereist voor een lokale voorkeur. Lokale concepten en reviewmarkeringen zijn geen echte peerreview, stemmen, opdrachten, issues of goedkeuring. Bewerk een concept en de lokale voorkeur vervalt.
- Lokaal archiveren is omkeerbaar, geen delete. Lokale overlays zijn aan de inhoud van hun bron gebonden; na een bronwijziging behouden we de oude markeringen maar passen ze niet stil toe.
- Opslag: `softwarefabriek-ideeen-lokaal-v1`, alleen het huidige toestel. Geen sync, geen automatische export, geen provider, geen kosten. Bij ontbrekende/ongeldige opslag of een aangetroffen wijziging door een andere tab gaat de module zichtbaar naar sessie-only; bestaande opslag wordt niet overschreven. Geen claim van atomische cross-tab CAS. Limieten voorkomen onbegrensde opslag; niets wordt stil verwijderd.
- Alle getoonde tekst gebruikt `textContent`, geen HTML-injectie of automatisch geopende bronlinks. Lokale bewijsvelden zijn tekst, geen publieke upload.

## Integratiecontract

De native shell kan de module afzonderlijk bundelen en een eigen tab/container aanleveren:

```js
import { mountIdeeen } from "./ideeen/overzicht.mjs";
// Voeg ook ideeen/overzicht.css toe aan de gebundelde UI.
const view = mountIdeeen(container, {
  snapshot: canonicalDenktankSnapshot, // parsed JSON of de ruwe tekst; null = niet beschikbaar
  apps: canonicalAppRegistry,          // parsed JSON of tekst, alleen veilige ID/naam
  storage: localStorage,                // expliciet lokaal; kan ontbreken / falen
});
// bij unmount:
view.dispose();
```

Integratie mag alleen de openbare canonieke bron als momentopname meeverpakken, geen privémappen of generieke fetch/URL-fallback. Bij ontbrekende of ongeldige bron toont de module dat expliciet en blijft conceptinvoer lokaal bruikbaar. Geen wijziging aan launcher entry, native packager of productiegegevens in deze PR.

## Testen

`node --test launcher/tests/ideeen-kern.test.mjs launcher/tests/ideeen-overzicht.test.mjs`

De tests gebruiken echte openbare canonical bron/registry voor de adapter en synthetische fixtures voor mutaties, XSS-veilige tekst, archief, stale annotaties/opslagconflict en DOM-bediening. Browser/rendering/native integratie en echte toesteltest horen bij de aansluitende mount-PR.
