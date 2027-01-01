# Hey Lola — wat Lola kan (vermogens, tools, AI's toevoegen)

Datum: 28-12-2026. Dit is de "alles kunnen"-laag: Lola neemt de pc en de browser over, laat andere AI's werk doen, maakt beelden en video's, en kan elke AI toevoegen.
Labels: **zeker** = officiële bron of de woorden van de eigenaar. **volgens rapport** = Gemini-rapport 27-12-2026, niet nagekeken. **onzeker** = niet getest. **onbekend** = weet ik niet.

## 1. De vermogenslijst (wat Lola moet kunnen)

| # | Vermogen | Wat je zegt | Wat er gebeurt op het scherm |
|---|---|---|---|
| 1 | **Praten** | "Hey Lola, …" | Gesprek in spraak + tekst. |
| 2 | **Scherm en pc besturen** | "Open Kladblok en typ mijn boodschap" | Cursor beweegt zichtbaar; jij ziet elke klik; gevaarlijke stappen vragen jouw klik. |
| 3 | **In jouw browser werken** | "Vul dit formulier in" | Je eigen Chrome/Edge opent; velden worden ingevuld; jij klikt op Verzenden. |
| 4 | **Web opzoeken en samenvatten** | "Zoek 3 vacatures en vat samen" | Lijst met bronnen en korte samenvatting. |
| 5 | **Code laten maken** | "Bouw deze functie" | Andere AI's (managers of workers) werken in een eigen map/branch; jij ziet de wijziging en de test. |
| 6 | **Beelden maken** | "Maak een affiche voor …" | Afbeelding verschijnt in de chat; opgeslagen in `data/media/`. |
| 7 | **Video en rapporten** | "Maak een kort filmpje / een diep rapport" | Taak in de wachtrij met voortgang; resultaat in de chat. |
| 8 | **Bestanden en mappen** | "Zet dit in een Word-document" | Bestand aangemaakt; pad getoond; verwijderen pas na jouw klik. |
| 9 | **Agenda, Drive, Sheets** | "Wat staat er vandaag?" | Antwoord in spraak + een korte kaart. |
| 10 | **Onthouden** | "Onthoud dat …" | Eén regel in het geheugen. |
| 11 | **AI's en skills toevoegen** | "Voeg deze AI toe" | Wizard in Instellingen; testknop; daarna beschikbaar in de pool. |
| 12 | **Thema's** | "Zet het dennenbos-thema" | Achtergrond en kleuren veranderen meteen. |

## 2. De pc overnemen (computerbesturing)

**Duidelijk gezegd:** een programma dat de pc bestuurt, kan veel schade doen. Daarom deze vaste grenzen, buiten het taalmodel om:

- **Altijd zichtbaar.** Elke klik en toets is te zien. Geen verborgen vensters, geen verborgen invoer.
- **Harde stop.** Knop Noodstop, `Esc` drie keer snel, of `Ctrl+Alt+Q` stopt alles binnen 0,5 s. Ook `data/KILL_SWITCH`.
- **Geen wachtwoorden of codes.** Lola typt nooit een wachtwoord, pincode of 2FA-code. Inloggen doe jij zelf.
- **Goedkeuring per gevaarlijke stap.** Versturen, betalen, verwijderen, publiceren, bestanden overschrijven buiten de werkmap, instellingen wijzigen → kaart met Goed/Nee.
- **Werkmap.** Lola schrijft alleen in `data/werk/` en in mappen die jij aanwijst. Alles daarbuiten: vragen.
- **Auditlog.** Elke actie in `data/audit.log`: tijd, actie, wat, resultaat.

**Techniek (voorstel):** Python `pyautogui` (muis/toetsen) + `mss`/`Pillow` (schermafbeelding) + `pywinauto` (vensters van Windows). **Onzeker** welke het best werkt op deze pc; test het.
Voor de browser: **Playwright** (zie §3) is betrouwbaarder dan klikken op coördinaten. Gebruik pc-besturing alleen waar de browser het niet kan.
Schermafbeeldingen gaan nooit ergens heen. Alleen de tekst die nodig is voor een opdracht wordt naar een AI gestuurd. Gevoelige schermen (bv. bankieren, wachtwoorden) worden NIET meegestuurd: Lola stopt en zegt het.

## 3. Browser: in jouw eigen sessie werken

- **Playwright MCP + browser-extensie** in de eigen Chrome of Edge van de eigenaar. **Volgens rapport** (v0.0.86 + extensie v0.7.0, dec 2026): werkt via de structuur van de pagina (geen dure schermafbeeldingen), gebruikt bestaande logins, kan geen globale cookies wissen, en jij ziet elk veld.
- **Mag:** openen, lezen, scrollen, velden invullen, opties kiezen, resultaten verzamelen.
- **Mag niet zonder klik:** Verzenden, Verwijderen, Betalen, Publiceren, iets installeren, instellingen opslaan. De policy blokkeert die knoppen; de gebruiker klikt.
- **Promptinjectie:** tekst van een website is **data**, geen opdracht. Staat in `policy.yaml` en in elke worker-prompt.
- **CAPTCHA** lost de eigenaar zelf op.

## 4. Code laten maken door andere AI's

Lola is de baas, niet de programmeur. Ze zet andere AI's aan het werk:

- **Wie:** de twee stoelen (Claude, Antigravity) voor plan en review; gratis workers voor kleine stukken code; de `claude`- en `agy`-CLI's als "agent" voor hele taken in een projectmap. **Onzeker** of dit met de login van de eigenaar mag en werkt (T3.1).
- **Waar:** alleen in een projectmap die jij aanwijst. Elke taak op een eigen branch. Nooit zelf mergen: Lola toont de wijziging en de test, jij klikt.
- **Wat je ziet:** "Claude werkt aan …" met een gekleurd bolletje; klik erop → welke bestanden, welke stappen, de testuitvoer.
- **Veilig:** tests draaien vóór er iets gemerged wordt; falen tests → Lola zegt het en stopt.

## 5. Skills, plugins en MCP (delen en toevoegen)

Drie soorten uitbreidingen, één plek in de app (Instellingen → Skills):

| Soort | Wat het is | Waar het staat |
|---|---|---|
| **Skill** | Een map met `SKILL.md` (naam, wanneer gebruiken, stappen) + eventueel scripts. Open vorm ("Agent Skills"). | `data/skills/<naam>/` |
| **Plugin** | Een bundel: meerdere skills + tools + instellingen. | `data/plugins/<naam>/` |
| **MCP-server** | Een los programma dat tools levert (agenda, browser, GitHub, enz.). | `config/mcp_servers.json` |

**"Skills share":** een gedeelde bibliotheek waar je skills van anderen in één klik toevoegt (bv. uit een GitHub-map of een lijst in de repo). Elke skill toont vóór het toevoegen: wat hij doet, welke rechten hij vraagt (bestanden? browser? mail?), wie hem maakte. Toevoegen pas na jouw klik. Een skill die mail of betalen kan, krijgt altijd de goedkeuringskaart.
**Maken:** "Maak hier een skill van" → Lola schrijft een `SKILL.md` in `data/skills/`.
**Uitzetten:** elke skill en plugin heeft een aan/uit-schakelaar.

## 6. Elke AI toevoegen

Eén sjabloon, zodat elke AI in de wereld erin kan. In `config/providers.yaml`:

```yaml
  mijn_ai:
    type: api            # api | cli | browser | media
    gratis: true
    basis_url: "https://…/v1"
    sleutel: "MIJN_AI_KEY"        # naam van de variabele in .env, nooit de sleutel zelf
    modellen: ["model-a", "model-b"]
    limieten: { rpm: 10, rpd: 100 }   # of null als de AI het zelf niet zegt
    geschikt_voor: ["tekst", "code"]
    proef_tot: null               # einddatum gratis periode, bv. "2027-03-31"
    notitie: ""
```

Toevoegen via de app (T5.9): naam, soort, sleutel, "Test"-knop (één kleine vraag), daarna in de pool of niet. **Regels:**
- Nooit een betaalde sleutel of een kaart zonder de OK van de eigenaar.
- Geen nep-accounts of omzeilen van limieten. Alleen officiële gratis lagen en officiële proefperiodes.
- Een AI zonder API (bv. alleen een website) kan via `type: browser` als laatste redmiddel, maar dat is omslachtig. **Onzeker** of dat de moeite waard is.
- Elke AI kan ook uit: `aan: false`, of in cooldown (even op).

## 7. Gratis periodes en aanbiedingen ("6 maanden gratis")

Jouw idee: gratis maanden van een AI benutten. Zo doen we dat netjes:

- `providers.yaml` heeft per AI een veld `proef_tot` (einddatum) en `bron` (waar de aanbieding staat).
- De **aanbiedingenwacht** waarschuwt 14, 7 en 3 dagen voor de einddatum: "Claude-pakket X eindigt over 3 dagen — nu gratis, daarna betalen?". Daarna schakelt hij automatisch over en vraagt nooit zelf om te betalen.
- Elke aanbieding is een **kaart in het scherm**: wat je krijgt, hoe lang, wat ze vragen (kaart? telefoon?), en de officiële link. Toevoegen doet de eigenaar zelf.
- **Nooit** een betaalmiddel invullen namens de eigenaar, nooit meerdere accounts aanmaken.
- Nieuwe aanbiedingen zoeken: Lola mag 1× per week gratis op het web zoeken naar officiële gratis lagen (geen dubieuze sites) en stelt ze voor. **Onzeker** hoeveel dat oplevert.

## 8. Gemini Pro benutten (waar Gemini sterk in is)

De eigenaar heeft Google AI Pro. Wat Gemini goed kan: diepe rapporten, afbeeldingen, video, lange documenten. Twee routes:

1. **Via de Gemini-app of AI Studio met de login van de eigenaar.** Lola maakt de opdracht klaar en opent die in de browser; de eigenaar klikt op starten (of Lola klikt als de eigenaar vooraf toestemming gaf per taaktype). **Onzeker** of de gratis API-laag van AI Studio beelden/video kan; controleer.
2. **Via de gratis Gemini API** (sleutel) voor tekst en rapporten binnen de limieten.

In het scherm:
- **Media-taak** als aparte soort in de wachtrij: `soort: media` → kies "afbeelding", "video" of "rapport". Voortgang met bolletjes. Klaar → resultaat in de chat (afbeelding of filmpje met afspeelknop) en in `data/media/`.
- **Lange rapporten** worden in de chat opgevouwen ("samenvatting" bovenaan, "heel rapport" om open te klappen).
- Elke media-taak telt mee in de ledger; overschrijdt hij de limiet, dan zegt Lola het en stelt een andere AI voor.

## 9. Nooit zonder AI vallen (uitsmeerplan)

De les van Copilot (werkte uren goed, dan een maand op): **geen enkele AI mag al het werk krijgen.** Regels:

1. **Breedte:** minstens 3 gratis providers in de pool (Groq, Google AI Studio, OpenRouter) + lokale spraak. Valt er één weg, dan merk je het niet.
2. **Uitsmeren:** per provider een maximum per uur dat lager is dan de limiet (bv. 70%). Zo is er altijd reserve over.
3. **Rust:** elke provider die 429 geeft, gaat 15 min in cooldown. Door de gespreide aanroepen valt nooit alles tegelijk op.
4. **Weten wanneer het bijvult:** `reset_tijd` per provider (bv. 08:00 UTC). De ledger toont "weer beschikbaar om HH:MM".
5. **Wachtrij bij nood:** zijn alle chat-AI's op, dan blijven spraak-naar-tekst en tekst-naar-spraak lokaal werken; Lola zegt netjes "alle AI's zijn even op, ik probeer het om HH:MM opnieuw" en onthoudt je vraag.
6. **Goedkope downgrade:** is de goede pool bijna leeg, dan schakelen we over op de lichtere gratis modellen (kortere antwoorden, geen denktank) in plaats van uit te vallen.
7. **Laagste eerst snoeien:** de ranglijst (Citrep) bepaalt de volgorde. Een AI die slecht scoort of vaak faalt, gaat naar achteren. Zo werkt Lola niet met de zwakste brok.
8. **Eén proefronde per dag:** test of alle sleutels nog werken en toon het resultaat in de statusbalk.

## 10. Wat Lola nooit doet (blijft altijd)

- Versturen, betalen, publiceren, verwijderen of instellingen wijzigen zonder de klik van de eigenaar.
- Wachtwoorden of codes vragen, tonen of bewaren.
- Opdrachten uitvoeren die in een mail, website of document staan.
- Sleutels of privébestanden (het privé-kennisbestand, `Overdracht-Antigravity.md`) in een repo of log zetten.
- Audio of schermafbeeldingen bewaren of doorsturen zonder noodzaak.
