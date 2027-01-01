# Hey Lola — ontwerp: stijl, thema's en workflow-weergave

Datum: 28-12-2026. Bron: 3 ontwerpborden die de eigenaar via Gemini maakte (28-12). De beelden staan in deze map:
- Bord 1, de hoofdstijl met 10 gsm-schermen, staat in de privérepo (`docs/hey-lola-ontwerp/`), want er staan echte gegevens op. Gebruik hier `hoofdscherm.webp`: dezelfde stijl, zonder gegevens.
- `workflow-kaartketen.webp`, `workflow-cirkel.webp` en `workflow-tijdlijn.webp`: uitgewerkte workflows (28-12). De eigenaar kiest nog.
- `thema-bord.webp` — bord 2: 10 thema's voor in Instellingen.
- `workflow-bord.webp` — bord 3: 10 manieren om de workflow te tonen.

Beslissing van de eigenaar: **deze stijl in plaats van de oude console-stijl.** Kalm, donker, modern, met de keeshond. Zie `BESLISSINGEN.md` nr. 17.

## 1. Hoofdrichting (bord 1)

- **Achtergrond:** diep donkerblauw (bijna zwart), zachte kaarten met ronde hoeken, dunne lichte rand. Weinig tekst, veel ruimte.
- **Kleuren:** koel blauw-grijs als basis, **accent 1 = teal/groen**, **accent 2 = violet/paars** (samen in de golf bij "Lola luistert…"). Groen = klaar, oranje = wacht op jou, rood = fout/noodstop.
- **Mascotte:** een schattige **keeshond** (die de naam Lola draagt in de beelden — de hond mag Lola voorstellen). In de home staat hij groot, met daaronder "Lola luistert…" en de zin "Zeg het maar!" (zonder naam in de publieke repo).
- **Stem:** een **golfvorm** in teal → violet die meebeweegt als Lola luistert of praat.
- **Kaarten:** één onderwerp per kaart, icoon links, titel, 1–2 regels, pijl rechts. Cijfers groot.
- **Knoppen:** één duidelijke actie per scherm (bv. "Open & controleer op laptop").
- **Noodstop:** apart, rood scherm met de hond in een hesje, tekst "NOODSTOP IS ACTIEF".

De 10 gsm-schermen op bord 1: 1 Home/voice chat · 2 Vacatures zoeken · 3 Formulier vulhulp · 4 Gespreksvoorbereiding · 5 Ochtendbriefing · 6 Budget & kosten · 7 Opvolgmails (concept) · 8 School · 9 Noodstop actief · 10 De denktank (status van de raad: Claude, Antigravity, 3 werkers).

**Voorstel kleurcodes (vastleggen in het thema "Lola"):**

| Rol | Kleur |
|---|---|
| achtergrond | `#0B1220` |
| paneel | `#111A2B` |
| kaart | `#16213A` |
| rand | `#22304D` |
| tekst | `#E8EDF7` |
| zachte tekst | `#93A4C3` |
| accent teal | `#2DD4BF` |
| accent violet | `#8B7CF6` |
| goed / klaar | `#34D399` |
| wacht / let op | `#FBBF24` |
| fout | `#F87171` |
| noodstop | `#7F1D1D` (rood scherm) |

## 2. De 10 thema's (bord 2) — in Instellingen → Thema

Elk thema is een pakket `themes/<naam>/` (zie `08` §5). De namen en sfeer komen van bord 2:

| # | Naam | Sfeer |
|---|---|---|
| 01 | **Kalmthoutse Natuur** | Diepgroen bos, bladeren, biophilic; hond in een kring van blad. |
| 02 | **Cosmic Nebula** | Ruimte, donkerblauw-paars, sterren, astronautenhelm. |
| 03 | **Premium Obsidian** | Bijna zwart met goud; luxe, rustig. |
| 04 | **Frosted Glass** | Licht en melkglas, zacht groen-blauw, doorschijnende panelen. |
| 05 | **Cyberpunk HUD** | Neon roze/cyaan op zwart, hoekige HUD-panelen, golfbalken. |
| 06 | **Nordic Minimalist** | Licht hout, zand, papillen; veel wit, weinig kleur. |
| 07 | **Eco-Tech** | Groen met lichtgevende bladeren, bioluminescent. |
| 08 | **Retro-Futuristisch** | Vintage tech, warm papier, oranje-bruin. |
| 09 | **Sci-Fi Operator** | Commandocentrum, donker, blauwe panelen, kleine meters. |
| 10 | **Art Deco** | Smaragdgroen met messing, sierlijke rand, geometrische motieven. |

Standaardthema blijft **Lola** (bord 1). De 10 hierboven komen erbij in de themakiezer, elk met hover-voorbeeld.

## 3. De workflow tonen (bord 3)

Bord 3 geeft 10 manieren om te laten zien wie wat doet. Kies er **één als standaard** en laat de rest per thema of als keuze toe:

| # | Concept | Kort |
|---|---|---|
| 01 | **Kalmthoutse Natuurpad** | Paden door het bos: Lola in het midden, pijlen naar Claude, Antigravity, workers. |
| 02 | **Glazen linten (waterval)** | Antwoorden stromen als glas van Lola naar de managers en verder. |
| 03 | **Baanringen** | Ring rond Lola: Claude, Antigravity, providers in een baan. |
| 04 | **Modulaire kaartketen (agent-rail)** ⭐ | Kolommen: Jij → Router → Management (Claude, Antigravity) → Werkers (Groq, Gemini, …) → Controle → Antwoord. Elke stap een kaartje met statuskleur. |
| 05 | **Neural light-threads** | Lichtdraden tussen Lola en de AI's. |
| 06 | **Levende proceskaart** | Radar/tijdlijn met pulserende stappen. |
| 07 | **Eco-Tech transportband** | Stralende buizen naar de workers. |
| 08 | **Cyber-HUD commandodek** | Donkere HUD met panelen en meters. |
| 09 | **Glazen knooppunt-graaf** | Klikbare graaf: ouders, subtaken, wie doet wat. |
| 10 | **Minimalistische lijn** | Dunne lijnen, zand, hout, heel rustig. |

**Advies:** standaard **04 Modulaire kaartketen**, omdat het strak, functioneel en goed leesbaar is en past bij de activiteitenbalk (`08` §2). Klik je op een kaartje, dan opent hetzelfde detailpaneel als bij de bolletjes. In thema's met een eigen sfeer (bv. Kalmthoutse Natuur, Cyberpunk HUD) mag de workflow-weergave meeveranderen (bv. 01 of 08). De weergave is een schakelaar: **"Lijst" (de stille bolletjes) · "Stroom" (de kaartketen)**. Standaard "Lijst"; "Stroom" klapt open als je op de activiteitenbalk klikt of als er een groot werk loopt.

Regels voor elke weergave: geen drukke animatie (max. 1 rustige beweging tegelijk), altijd statuskleur (grijs/blauw/groen/oranje/rood), tekst ≥ 12 px en contrast ≥ 4,5:1, alles ook als lijst te lezen (voor schermlezer), en "minder beweging" zet animatie uit.

## 4. Waar het moet komen

- **Home:** mascotte + "Lola luistert…" + golf + gesprek (bord 1, scherm 1).
- **Activiteitenbalk:** de stille bolletjes; klik = "Stroom" (bord 3, concept 04) met kaartjes en detailpaneel.
- **Instellingen → Thema:** de 10 thema's van bord 2 + Lola, met hover-voorbeeld.
- **Instellingen → Agents:** Citrep-scorekaart (zie `08` §7).
- **Noodstop:** het rode scherm van bord 1, scherm 9.

Zie ook `02d-STAPPEN-ONTWERP.md` (taken) en `ONTWERP-PROMPT.md` (plakprompt voor een bouwer-AI).
