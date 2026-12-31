# D1 — Galerijcomponent (nog niet gemount)

Dit is een zelfstandige component **binnen de bestaande canonieke launcher**, geen tweede site of framework. De root van de component wordt door de toekomstige launcher-mount aangeleverd. De actuele launcher blijft ongewijzigd.

## Contract

```js
import { maakGalerij } from "./ontwerpen/galerij.mjs";
// Laad galerij.css via de toekomstige expliciete launcher-allowlist.
const component = maakGalerij(bestaandeContainer, {
  catalogus: gevalideerdeD1Referenties, // array met leesReferentie-projecties
  beeldResolver: async (referentie, { signal }) => {
    // De toekomstige HOST levert de exact toegestane, begrensde PNG-bytes.
    // Geen URL, externe bron, private screenshot of pad uit onbetrouwbare data.
    return reedsGevalideerdePngBytes; // Uint8Array
  },
  opslag: geverifieerdeLokaleStorageAdapter // optioneel; null = sessie
});
// Bij unmount:
component.vernietig();
```

Dit is alleen een contractvoorbeeld; de placeholders werken niet zelfstandig. Host voert index/manifestvalidatie via `leesIndex`/`leesReferentie` uit; de component controleert bovendien de kleine referentieprojectie en absolute byte-/pixel-/padenlimieten. Geen arbitrary URL, HTML of SVG. De expliciet geïnjecteerde resolver moet per exacte (appId, candidateId, version, SHA) de vertrouwde allowlist gebruiken, overschrijdingen weigeren, uitsluitend een Uint8Array met PNG-bytes retourneren en het meegegeven AbortSignal respecteren. Het mag geen algemene proxy worden. De component doet zelf geen fetch, route-, file- of netwerkaanroep. Voor het tonen worden de bytes gekopieerd, PNG-header, dimensies en SHA-256 opnieuw gecontroleerd via de D1-kern. Object-URL is lokaal, alleen zolang nodig; errors tonen generieke tekst, afgebroken/verouderde resultaten worden genegeerd en object-URL's bij pagina-/filterwissel en unmount ingetrokken. Maximaal acht kaartbeelden en twee vergelijkbeelden per render; samen maximaal 24.000.000 gedeclareerde/geverifieerde pixels (~96 MB RGBA indicatief, geen harde browsergeheugengarantie). Vergelijkbeelden krijgen voorrang, overige beelden boven de grens worden vóór resolveraanroep geweigerd met een zichtbare melding. De 13 gekozen referenties uit #630 (manifestcontrole, grootste 1.573.352 pixels) passen inclusief de acht grootste kaart- plus twee grootste vergelijkbeelden: 11.813.248 pixels. De kern valideert hash/header/dimensies, geen volledige PNG-decoder of visuele privacytest; de cataloguscontrole blijft een aparte gate.

App/ronde/schermfilters, favorieten, native keuzelijsten voor helderheid/stijl/gemak (1–5), vaste ontwerpvoorkeur, maximaal twee volledige referenties naast elkaar (onder elkaar op gsm), versie-id, privacyvriendelijke gestructureerde export (kopieerbaar; geen verzending). Beelden blijven volledige borden met hun eigen desktop-/gsm-panelen; geen schijnprecisie of verzonnen uitsnede. De statische referenties blijven expliciet niet functioneel getest en niet goedgekeurd voor bouw.

Opslag is opt-in via de door de launcher aangeboden lokale adapter (alleen de D1-kernsleutel `softwarefabriek-ontwerpen-v1`); zonder adapter of bij fout blijft de voorkeur in het huidige componentgeheugen. Corrupte opslag wordt niet stil overschreven. Voor elke opslagactie wordt de huidige ruwe waarde opnieuw gelezen en met de laatst gelezen/zelf geschreven waarde (ook null) vergeleken. Bij afwijking blijft de wijziging in sessiegeheugen, met zichtbare conflictmelding; de andere waarde wordt niet overschreven. Dit is optimistische detectie, geen atomaire compare-and-swap of cross-tab-lock; een simultane schrijfrace tussen lezen en schrijven blijft mogelijk. De component heeft geen vrije-tekstveld; bestaande vrije tekst in lokale kernvoorkeuren wordt niet in export opgenomen. Geen echte sollicitaties, emails, accounts, sleutels of privébeelden in voorkeuren. Geen gedeelde ledger, sync, automatische AI-werkopdracht, publicatie of uitvoering vanuit feedback. De keuze 'verfijnen' is een voorkeur, geen bouwopdracht.

## Toegankelijkheid en latere integratie

Scoped CSS; geen globale launcher-overrides, fonts, assets of frameworks. Native buttons/selects/checks, unieke per-versie labels, focusherstel bij vergelijken, statusmelding en mobiele layout met knoppen minimaal 44px. Belangrijk: daadwerkelijke launcherfocusrooster, kleurcontrast met de gekozen launcher-shell, 360/390px en desktop/200% zoom moeten na integratie met echte Chromium en mobiel worden getest.

Volgorde:
1. #628 / #629 plan en #630 geverifieerde openbare, synthetische catalogus.
2. #636 kern vóór deze afhankelijke component. Gebruik uitsluitend zijn geteste projecties.
3. #634 loopback-serverhardening en apart geteste statische asset-allowlist/assetregister voor de exacte index/manifests/PNGs en deze module/CSS. Geen directory browsing of brede file proxy.
4. Reconcilieer open #564/#572 en canonieke launcher; pas daarna een afzonderlijke mount-PR (geen huidige wijzigingen in index.html, scherm.mjs of start.mjs). Gebruik bestaande navigatie, geen tweede app. Lege/foutcatalogus mag nooit een bestaande app blokkeren. Bij unsupported storage of gate-fout sessie/lege toestand. Behoud eventuele bestaande launcher functionaliteit.
5. Echte browser-/toestelproef en onafhankelijke review; geen automatische merge/deploy. D2 en volgende fasen (AI-capability registry, veilige outbound pipeline, maandledger en experimentele designs) blijven afzonderlijke taken.

Test: `node --test launcher/tests/ontwerpen-galerij.test.mjs`: synthetische PNG, core-validatie, DOM-simulatie (geen echte browser), fout/succes resolver, async race/abort/revoke, filter/paginering, max twee vergelijkingen, lokale voorkeuren/export, opslag-/hashfout, twee gemounte componenten met extern gewijzigde opslag, aggregate pixelbudget, scoped CSS. Browser-layout/zoom, echt assetregister en werkelijke launcher-mount zijn nog niet getest. Rollback: verwijder uitsluitend component, stijl, test en dit document; geen schema- of productiemigratie.
