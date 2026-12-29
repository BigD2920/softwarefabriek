# Studio-onderdeel: volg De Softwarefabriek (softwarefabriek-volg) - v1.0.0

Laat een app de algemene instellingen van De Softwarefabriek volgen (issue #537). De afspraken staan in [`launcher/INSTELLINGEN.md`](../../../launcher/INSTELLINGEN.md).

`StudioVolg.create({ sleutel, opslag, hash, inst, paneel })` geeft `{ brug, volgt, markeerEigen, pasToe, volgWeer, paneel, versie }`.

## Wat het doet
- **Leest** alleen de onschuldige waarden uit het hash-fragment: `#sf-versie=1&sf-thema=donker&sf-taal=nl&sf-tekst=112&sf-beweging=0&sf-meldingen=1&sf-stem=0`. Onbekende of kapotte waarden vallen weg. Sleutels, wachtwoorden en noodstoppen worden nooit gelezen.
- **Past toe** wat de app kent via `StudioSettings` (`thema` -> `thema`, `tekstgrootte` -> `grootte`, `minderBeweging` -> `beweging`); de rest slaat het over.
- **Voorrang**: de app volgt de algemene instelling (`sf-volgt:<sleutel>` ontbreekt) tot de gebruiker in de app zelf iets aanpast (`markeerEigen`). Dan wint de app. De knop **Volg De Softwarefabriek** in het paneel (`volgWeer`) zet dat terug.
- **Zonder launcher**: geen hash, dan verandert er niets en werkt de app gewoon met haar eigen instellingen.

## In een app zetten (voorbeeld: Webshop Projectplanner)

```js
let volg = null;
const sm = StudioMenu.create({
  /* ... */
  extra: [
    { id: 'softwarefabriek', icon: '...', label: 'Volg De Softwarefabriek', build: () => volg.paneel() },
  ],
});
window.studioMenu = sm;
volg = StudioVolg.create({
  sleutel: 'webshop-planner', opslag: window.localStorage, hash: location.hash,
  inst: sm.inst, paneel: document.getElementById('studioGear'),
});
```

De app heeft eigen opmaak nodig voor `.sf-volg-paneel`, `.sf-volg-status` en `.sf-volg-knop` (de rest hergebruikt de `sas-`-klassen van `app-settings`).

## Beperkingen (eerlijk)
- Alleen voor apps zonder eigen hash-route: de launcher laat een bestaand fragment staan. Voor apps die het fragment zelf gebruiken, komt de brug van #473.
- Tekstgrootte, thema en minder beweging zijn getest; taal, meldingen en stem gaan mee maar de proefapp gebruikt ze (nog) niet.
- De paneeltekst en de voorrang zijn een voorstel; de eigenaar beslist nog.

## Test
`node test.js` (pure Node, geen browser nodig).
