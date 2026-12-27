# Studio-onderdeel: universeel ⚙-menu (studio-menu) · v1.0.0

Het vaste instellingenmenu voor **alle** apps van de studio (D-018, eigenaar 2026-12-08).
Eén tandwiel ⚙ opent een rij iconen; elk icoon opent zijn eigen paneel (D-011).

| Icoon | Paneel | Bron |
|---|---|---|
| 🎨 | Thema (Zoals mijn toestel / Licht / Donker) en kleuren (kleurpaletten van de app) | `app-settings` |
| 🔠 | Tekstgrootte (Klein, Normaal, Groot, Extra groot) en ruimere regels | `app-settings` |
| ♿ | Hoog contrast en minder beweging | `app-settings` |
| … | Eigen items van de app (`extra`), bv. 📥 / 📦 studiepakket | app |
| 🔄 | Versie en updates | `update-check` |

## Bestanden
- `glue.js`: `StudioMenu.create(...)`, plakt `gear-menu`, `app-settings` en `update-check` samen.
- `build.py`: maakt `studio-menu.js` en `studio-menu.css` (één bundel om in een app met één bestand te plakken). Draai `python3 build.py` na elke wijziging aan een van de onderdelen.
- `demo.html`, `test.js` (Playwright, `node test.js`: 20 controles).

## Gebruik
```js
const m = StudioMenu.create({
  plek: document.getElementById('studioGear'), label: 'Instellingen',
  app: 'Mijn app', versie: '1.0.0', datum: '2026-12-08', sleutel: 'mijn-app', basisTekst: '16px',
  nieuw: ['Wat er nieuw is in deze versie.'],
  paletten: [{ id: 'standaard', naam: 'Blauw', staal: '#1f5fae' },
             { id: 'paars', naam: 'Paars', staal: '#6b4eff', licht: { '--accent': '#6b4eff' }, donker: { '--accent': '#a993ff' } }],
  contrast: { licht: { '--muted': '#333' }, donker: { '--muted': '#ddd' } },
  extra: [{ id: 'x', icon: '📦', label: 'Iets van de app', build: () => paneelElement }],
  db: window.claude && window.claude.use ? window.claude.use('db') : null,
});
```
Kleuren van het menu zelf: `--sas-acc`, `--sas-line`, `--sgm-*`, `--sup-*` op `:root` naar de variabelen van de app laten wijzen.

## Regels voor een app
- De app moet licht én donker ondersteunen via CSS-variabelen en `data-theme` op `<html>` volgen.
- Paletten veranderen alleen CSS-variabelen; ze mogen geen tekst onleesbaar maken (contrast nakijken in licht en donker).
- Teksten zijn in rem/em of volgen `body{font-size}`, zodat 🔠 werkt zonder horizontaal scrollen.
- Versienummer gaat altijd omhoog (zie `update-check/README.md`).


## Optie `installeer` (2026-12-14, JobHunter 0.2.0)
`StudioMenu.create({..., installeer: true})` toont in het 🔄-paneel een knop "💻 Download als app" (via `claude.use('desktop').install`). Werkt alleen in de Claude-desktopapp; elders verschijnt een korte uitleg. Standaard uit, dus andere apps veranderen niet tot ze de optie aanzetten en opnieuw bouwen.
