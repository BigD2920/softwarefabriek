# Hey Lola — scherm, activiteit en thema's

Datum: 28-12-2026. Doel: **strak, minimalistisch, heel functioneel.** Veel van wat er gebeurt, zie je pas als je erop klikt. Geen menurommel, geen lappen tekst.

## 1. De indeling (één scherm)

```
┌──────────────────────────────────────────────────────────────┐
│  Lola        [Project: —]                          (status)  │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│                       GESPREK                                 │
│   jij rechts of onder, Lola links of boven                  │
│   korte antwoorden; "meer" klapt open                        │
│                                                              │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  ● Claude plant   ● Groq antwoordt   ● klaar   (klik →)     │
│  [ tekstvak …………………………………… ]  (mic)  (stop)               │
│  ⚙ Instellingen                          Home · Sessies      │
└──────────────────────────────────────────────────────────────┘
```

- **Boven:** naam "Hey Lola" links. Projectnaam (of niets). Rechts hooguit 3 kleine iconen (geschiedenis/vergrootglas, microfoonstatus). Geen knoppenrij.
- **Midden:** het gesprek. Lola's antwoorden standaard **kort** (max ~4 regels); lange antwoorden hebben een "meer"-knop.
- **Onder de chat:** de **activiteitenbalk** met gekleurde bolletjes (zie §2).
- **Onderaan:** één tekstvak + microfoonknop (groot) + stopknop. Daaronder of linksonder: **Instellingen**, **Home**, **Sessies**. Meer niet.
- **Navigatie (3 plekken):**
  - **Home:** chat van nu + "Verder waar je was" (laatste sessies) + projecten.
  - **Sessies:** lijst van vroegere gesprekken, gegroepeerd per project. Zoeken bovenaan. Klik = verder praten.
  - **Instellingen:** onderaan. Zie §4.
- **Projecten:** een project is een map (bv. "Lola", "Sollicitaties", "School"). Het groepeert sessies en onthoudt een korte context (3 regels). Aanmaken: "+ Project".
- **Telefoon:** zelfde scherm, in één kolom. Activiteitenbalk klapt in tot een klein bolletje.

## 2. De activiteitenbalk (wat gebeurt er nu echt)

Zoals de "writer"-regel bij Freebuff: je ziet in één oogopslag wat er loopt, en pas als je klikt zie je de details.

**Balk:** rijen van max 5 naast elkaar. Elke rij: gekleurd bolletje + 2–4 woorden + tijd.

| Kleur | Betekenis |
|---|---|
| grijs | wacht (in de rij) |
| blauw (pulseert licht) | bezig |
| groen | klaar |
| oranje | wacht op jouw goedkeuring |
| rood | mislukt (met korte reden) |

Bijvoorbeeld: `● Claude plant` `● Groq antwoordt` `● Citrep scoort` `● klaar 14:02`

**Klik op een rij → detailpaneel** (schuift uit langs rechts, of openklappend op de telefoon). Daarin staat in gewone taal:

- Wat de stap was ("Claude maakte een plan van 4 stappen").
- Wie het deed (AI-naam, model, stoel of invaller).
- Wat hij kreeg (de vraag, ingekort) en wat hij teruggaf (ingekort, "meer" voor alles).
- Tijd, duur, tokens/aanroepen.
- Welke tool ("browser: bol.com", "bestand: data/werk/notitie.md").
- Bij oranje: de goedkeuringskaart met **Goed** en **Nee**.
- Bij rood: de fout in gewone taal + "Opnieuw".

**Regels:**
- Standaard is de balk **stil**: alleen bolletjes, geen tekstbrij.
- Alleen bij oranje of rood licht hij op.
- Alles wordt bewaard in `data/lola.db` (`tasks`, `usage`, `approvals`), zodat je later terugkijkt.
- Geen lange logs in het chatscherm. De chat bevat alleen het gesprek.

## 3. Data zien als je het wil ("kleurtjes")

- Elke taak heeft een statuskleur (tabel hierboven). Een taak van vroeger openen: klik op de tijdlijn of op een bericht → "Bekijk stappen".
- **Spraakvraag:** "Lola, wat heb je gedaan?" → de laatste taak in 3 regels, met de stappen.
- **Meer data:** knop "Alles tonen" in het detailpaneel (tokens, limieten, providers, tijden).
- **Statusbalk** (rechts boven, klein): aantal AI's beschikbaar, managers (stoel 1 / stoel 2 / invaller), waarschuwing bijna-op. Klik = naar tab "Ranglijst/Managers".

## 4. Instellingen (onderaan, één kolom)

Eén lijst, geen diepe bomen. Elke regel opent een klein paneel.

1. **Thema** (zie §5) — met hover-voorbeeld.
2. **Spraak:** stem, snelheid, stilte-pauze, microfoon, waakwoord aan/uit, sneltoets.
3. **AI's:** lijst met alle AI's (aan/uit, limieten, status). "+ AI toevoegen" (wizard met Test-knop).
4. **Managers:** stoelen, grens aanroepen per dag, cooldown, "invaller actief" uitleg.
5. **Citrep:** ranglijst, achtergrondrondjes aan/uit.
6. **Skills & plugins:** lijst, aan/uit, "+ toevoegen", "maak een skill".
7. **Geheugen:** bekijken, verwijderen.
8. **Goedkeuringen:** geschiedenis van wat jij goed- of afkeurde.
9. **Algemeen:** autostart, noodstop, KILL_SWITCH, taal (Nederlands), over Lola (versie).

## 5. Thema's

Twee soorten, zoals Diego bij The Council gewend is (concept overnemen, geen code):

### Kleurthema's
Alleen kleuren: achtergrond, tekst, accent, balken. Voorbeeldnamen: **Lola** (zacht roze op donker, het standaardthema), **Nacht** (bijna zwart), **Papier** (licht, warm wit), **Oceaan**, **Bos**, **Kust**, **Retro**, **Matrix**.

### Stijlthema's met sfeer
Vorm, lettertype, hoeken en eventueel een **achtergrond**. Voorbeeld: **Dennenbos** — donkere groene kleuren, silhouetten van dennenbomen in de achtergrond, kalme beweging (heel traag, uit te zetten). Andere ideeën: **Regen** (dunne streepjes), **Kalmthout** (heide-paars + dennengroen), **Sterrenhemel**, **Vlaamse Leeuw**, **Ninja**, **Viking**, **Kust**.

**Hoe het werkt:**
- Themapakket = map `themes/<naam>/` met `theme.json` (kleuren, lettertype, hoeken) en optioneel `background.svg` + `motion.css`.
- Instellingen → Thema: raster met blokjes (kleurstalen). **Bij hover** verandert de app meteen naar een voorbeeld (zonder op te slaan). Klik = kiezen en opslaan. "Terug naar standaard" is één klik.
- Nieuwe thema's toevoegen later: map erin, app vindt hem. Ook leuk voor andere AI's om te maken (zie `09-TESTEN-EN-BEWIJS.md` en de uitnodiging in `06`).
- **Leesbaarheid gaat altijd voor:** contrast van tekst op de achtergrond minimaal 4,5:1. Een drukke achtergrond (bomen, sterren) is altijd vaag/laag contrast en staat nooit achter tekst zonder laag.
- **Beweging:** standaard heel subtiel; "minder beweging" (systeeminstelling) zet alle animatie uit.
- Thema-onthoud: per toestel (pc en telefoon mogen verschillen).

## 6. Kleine regels die het "strak" houden

- Maximaal **3 knoppen** zichtbaar tegelijk in het hoofdscherm (Praten/mic, Stop, Instellingen).
- Eén accentkleur per thema. Kleur betekent iets (status), nooit versiering.
- Geen pop-ups behalve de goedkeuringskaart en de microfoonvraag.
- Elke fout = 1 zin + "Opnieuw". Geen technische rommel; die staat in het detailpaneel.
- Korte antwoorden als standaard. "Meer" voor de rest.
- Toetsenbord: `Esc` = stoppen, `Ctrl+K` = sessies zoeken, `Ctrl+,` = instellingen.
- Schermlezer en toetsenbord moeten alles kunnen bereiken.
