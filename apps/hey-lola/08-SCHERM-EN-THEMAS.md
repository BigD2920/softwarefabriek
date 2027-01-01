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
- **Statusbalk** (rechts boven, klein): aantal AI's beschikbaar, managers (stoel 1 / stoel 2 / invaller), waarschuwing bijna-op. Klik = naar de Agents-pagina.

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
10. **Agents:** de pagina met bovenaan de **Citrep** (scorekaart van de AI's), diepgaand per AI, de jury-controle en de sitrep van The Council. Zie §7.

## 5. Thema's

Twee soorten, zoals de eigenaar bij The Council gewend is (concept overnemen, geen code):

### Kleurthema's
Alleen kleuren: achtergrond, tekst, accent, balken. Voorbeeldnamen: **Lola** (zacht roze op donker, het standaardthema), **Nacht** (bijna zwart), **Papier** (licht, warm wit), **Oceaan**, **Bos**, **Kust**, **Retro**, **Matrix**.

### Stijlthema's met sfeer
Vorm, lettertype, hoeken en eventueel een **achtergrond**. Voorbeeld: **Dennenbos** — donkere groene kleuren, silhouetten van dennenbomen in de achtergrond, kalme beweging (heel traag, uit te zetten). Andere ideeën: **Regen** (dunne streepjes), **Kalmthout** (heide-paars + dennengroen), **Sterrenhemel**, **Vlaamse Leeuw**, **Ninja**, **Viking**, **Kust**.

**Hoe het werkt:**
- Themapakket = map `themes/<naam>/` met `theme.json` (kleuren, lettertype, hoeken) en optioneel `background.svg` + `motion.css`.
- Instellingen → Thema: raster met blokjes (kleurstalen). **Bij hover** verandert de app meteen naar een voorbeeld (zonder op te slaan). Klik = kiezen en opslaan. "Terug naar standaard" is één klik.
- Nieuwe thema's toevoegen later: map erin, app vindt hem. Ook leuk voor andere AI's om te maken.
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

## 7. De Agents-pagina (tandwiel → Agents → Citrep)

Beslist 28-12: via het tandwiel onderaan ga je naar **Agents**. Bovenaan staat **Citrep**, de scorekaart van de AI's die elkaars werk of code controleren en een cijfer geven. De regels voor eerlijk scoren staan in `03` §4b; de taak is T3.11.

**Van boven naar onder:**

1. **Citrep — de scorekaart.** Alle AI's, beste eerst. Per AI: totaalscore, score per taaksoort (tekst, code, plan, samenvatten), aantal oordelen, status (aan/uit/cooldown/op), en een kleine trendpijl (7 dagen). Boven de kaart een regel "Hoe eerlijk is dit?" (klik = 4 regels uitleg: blind, familie uit, ijkvragen, harde feiten wegen mee). AI's met minder dan 5 oordelen staan op **N/B**, niet op een getal.
2. **Diepgaand per AI.** Klik op een AI → eigen blad: balkjes per categorie, trend 7 en 30 dagen, aantal oordelen, gemiddelde snelheid, mislukkingen, 2 sterke en 2 zwakke antwoorden met de reden van de jury, van wie de oordelen kwamen, en het gewicht van zijn score.
3. **Jury-controle.** De beoordelaars zelf: gemiddelde, spreiding, score op de ijkvragen, gewicht en waarschuwingen ("lijkt mild voor X", "geeft altijd hetzelfde cijfer").
4. **Sitrep (The Council).** Kaart of knop "Open sitrep" met de sitrep van The Council (alleen lezen, geen gedeelde database). Staat netjes verborgen als er geen sitrep is.

**Vorm:** gewoon Nederlands, korte regels, kleine balkjes en kleuren (groen = sterk, oranje = midden, rood = zwak). Geen tabel met 40 kolommen; "Alles tonen" klapt de ruwe cijfers open. Ook op de telefoon één kolom.

## 8. Looks: ontwerp 3 en de mic-knop

- **Ontwerp 3** van het voorbeeld van de eigenaar (Google Sites) is het **startpunt** voor de look: kleuren, ronding, typografie. Neem over wat past; leesbaarheid en thema's gaan voor. De beelden zijn nog niet in de repo → de eigenaar uploadt ze; tot dan de basislook hierboven.
- **Mic-knop (niet lelijk):** één ronde knop, plat lijntekening-icoon (geen 3D, geen gradient), zachte accentkleur van het thema, kort label eronder. Standen: **rust** (stil), **luistert** (dunne ring die zacht ademt), **denkt** (kleine stip), **spreekt** (ring). Drukken = praten, nog eens = stoppen. Op de telefoon groot genoeg om goed te raken (min. 56 px). Contrast ≥ 4,5:1, te bedienen met spatiebalk en schermlezer ("Praten, knop").
