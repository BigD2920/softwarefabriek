# Hey Lola — plakprompt voor de look en de workflow-weergave

Kopieer alles tussen de lijnen naar een bouwer-AI (Claude, Antigravity, Gemini, …). Werkt samen met `06-OPDRACHT-VOOR-BOUWER.md`.

---

Je maakt het scherm van **Hey Lola** mooi. Het moet eruitzien als de ontwerpborden in `docs/ontwerp/`, niet als een oude console.

## Kijk eerst
- `docs/ontwerp/lola-schermen.webp` — de hoofdstijl (donker, kaarten, keeshond, golf).
- `docs/ontwerp/thema-bord.webp` — 10 thema's voor Instellingen.
- `docs/ontwerp/workflow-bord.webp` — 10 manieren om de workflow te tonen.
- `docs/ontwerp/ONTWERP.md` — de uitleg en de kleurcodes.
- `08-SCHERM-EN-THEMAS.md` — indeling en regels.

## Stijl (vast)
- Donkerblauwe achtergrond `#0B1220`, panelen `#111A2B`, kaarten `#16213A` met rand `#22304D`, tekst `#E8EDF7`, zachte tekst `#93A4C3`.
- Accenten: teal `#2DD4BF` en violet `#8B7CF6`. Status: klaar `#34D399`, wacht `#FBBF24`, fout `#F87171`.
- Lettertype: systeem-sans (Inter als het er is). Grote titels, korte teksten (max 4 regels; "meer" klapt open).
- Kaarten met ronde hoeken (16–20 px), zachte schaduw, één onderwerp per kaart, icoon links en pijl rechts.
- Eén duidelijke actie per scherm (bv. "Open & controleer op laptop").
- **Mascotte:** een schattige keeshond in zachte tekenstijl. Toon hem op Home, statisch of met 1 kleine beweging (knipperen/kwispelen). Geen foto, geen drukke animatie.
- **Stem:** op Home staat groot "Lola luistert…" met de golf in teal → violet die licht meebeweegt. Reageert op de echte stand: rust / luistert / denkt / spreekt.
- **Mic-knop:** één ronde knop, plat lijntekening-icoon, zachte accentkleur, label eronder. Geen 3D, geen gradient, geen schaduw die "kleeft". Drukken = praten, nog eens = stoppen. Op de telefoon min. 56 px. Toetsenbord: spatiebalk. Schermlezer: "Praten, knop".

## Schermen
1. **Home:** mascotte, "Lola luistert…", golf, gesprek, tekstvak, mic-knop, stopknop, kleine statusbalk. Onderaan de activiteitenbalk.
2. **Activiteitenbalk:** standaard stil: bolletje + 2–4 woorden + tijd (max 5). Klik = detailpaneel (wie, wat, tool, tijd, tokens, Goed/Nee bij oranje).
3. **Workflow-weergave "Stroom":** standaard de **modulaire kaartketen** van bord 3, concept 04. Kolommen: Jij → Router → Management (Claude, Antigravity; of invaller) → Werkers (gratis AI's) → Controle → Antwoord. Elke stap een kaartje met statuskleur. Schakelaar: "Lijst" (bolletjes) / "Stroom" (kaartketen). Klik op een kaartje = hetzelfde detailpaneel. In andere thema's mag de stroomweergave meeveranderen (bv. natuurpad bij Kalmthoutse Natuur, HUD bij Cyberpunk HUD).
4. **Instellingen → Thema:** raster met de 10 thema's van bord 2 (Kalmthoutse Natuur, Cosmic Nebula, Premium Obsidian, Frosted Glass, Cyberpunk HUD, Nordic Minimalist, Eco-Tech, Retro-Futuristisch, Sci-Fi Operator, Art Deco) plus **Lola** als standaard. Hover = voorbeeld meteen, klik = opslaan, "terug naar standaard".
5. **Instellingen → Agents:** bovenaan de Citrep-scorekaart, diepgaand per AI, jury-controle, sitrep-blok (zie `08` §7).
6. **Noodstop:** rood scherm (bord 1, scherm 9): "NOODSTOP IS ACTIEF", 1 knop "Opnieuw inschakelen".
7. **Telefoon:** één kolom. Grote knoppen; de activiteitenbalk klapt in tot één bolletje.

## Regels
- Rust: geen knipperende of bewegende achtergronden. Maximaal 1 zachte beweging tegelijk. "Minder beweging" (systeeminstelling) zet alle animatie uit.
- Contrast tekst/achtergrond ≥ 4,5:1; tekst op een achtergrondafbeelding altijd op een egale laag.
- Geen pop-ups behalve de goedkeuringskaart en de microfoonvraag. Maximaal 3 knoppen in het hoofdscherm (mic, stop, instellingen).
- Alle kleuren via themavariabelen (`:root[data-theme="…"]`), geen vaste kleuren in de HTML.
- Alles met toetsenbord en schermlezer te bedienen; elke knop heeft een leesbaar label.
- Werkt met de echte stand uit de API (`/api/status`, `/api/activiteit`, `/api/citrep`); geen verzonnen cijfers.

## Klaar als
- Schermafbeeldingen in `docs/bewijs/` voor: Home (rust + luistert), activiteitenbalk met open detailpaneel, "Stroom" met kaartketen, Agents-pagina, 3 thema's (Lola, Kalmthoutse Natuur, Cyberpunk HUD), noodstopscherm, en telefoon (1 kolom).
- Test: hover op een thema verandert het scherm zonder op te slaan; klik slaat op; "minder beweging" zet animatie uit; statuskleuren kloppen bij een live taak; donkere en lichte thema's houden contrast ≥ 4,5:1.
- Alles wat niet werkt of niet getest is, staat in je rapport.

---
