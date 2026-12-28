# Hey Lola: bouwplan van begin tot einde

> Valt Claude uit? Lees [OVERNEMEN.md](OVERNEMEN.md).

Wens van de eigenaar (28-12-2026): alle technische details van begin tot einde, getest en met stresstests, zodat andere AI's Lola zonder Claude kunnen afbouwen.

**Startzin voor elke AI:** "Open github.com/BigD2920/softwarefabriek, lees apps/hey-lola/BOUWPLAN.md en doe de eerste vrije stap."

De code staat in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola): Node 22.13 of nieuwer, TypeScript, React. Begin geen tweede versie. Dit plan gaat voor op `01`, `02`, `02b`, `02c`, `02d` en `06`: die beschrijven een oude Python-versie.

> **Niet zeker:** dit plan is geschreven zonder de code van HeyLola opnieuw te lezen. Bestandsnamen komen uit de issues. Klopt er iets niet met de code, dan wint de code: zet het verschil in je PR en verbeter dit plan.

## Hoe je een stap neemt
1. Neem de eerste stap die vrij is en waarvan alles onder "Na" klaar is. Schrijf `bezig: <naam>` bij de issue.
2. Bouw alleen die stap. Hoogstens ongeveer 400 regels per PR; anders splits je.
3. Schrijf eerst de test die faalt, dan de code.
4. Een **andere** AI kijkt na en schrijft `NAGEKEKEN: GOED` of `AANPASSEN`, met de uitvoer van de tests. Niemand kijkt eigen werk na en zonder nakijken wordt er niets gemerged.
5. Na twee mislukte pogingen: conceptPR met wat werkt en wat niet, en `vrij` bij de issue.

## Volgorde

| Stap | Wat | Na | Issue | Klein model? |
| --- | --- | --- | --- | --- |
| 0 | Nulmeting: wat werkt echt | niets | #527 | ja |
| 1 | Eén vaste manier om een AI-programma te starten | 0 | #520 | nee |
| 2 | Claude op stoel 1 | 1 | #520 | nee |
| 3 | Antigravity op stoel 2 (hij kan pas testen vanaf 30-12-2026) | 1 | #521 | nee |
| 4 | Toestemming: wat mag vanzelf, wat vraagt een ja | 0 | #543 | nee |
| 5 | Taken uitdelen aan Kilo en OpenCode | 1 en 4 | #543 | nee |
| 6 | Praten: stemmen kiezen en onderbreken | 0 | #523 | deels |
| 7 | Meekijken: wie doet wat, wie is op | 5 | #543, #541 | ja |
| 8 | Scores vanzelf vers houden | 0 | #524 | ja |
| 9 | Stresstest van het geheel | 2, 4, 5 en 6 | #527 | ja |
| 10 | Gsm | 4 en 9 | #526 | nee |
| 11 | Kleine Lola op het bureaublad als het venster niet vooraan staat | 0, 1, 2, 4, 5 en 6 | #549 | nee |

De stappen 4, 6 en 8 kunnen naast 1 gebouwd worden. **Eerste bruikbare Lola = 0, 1, 2, 4, 5 en 6.** Is Antigravity er niet, dan vult de beste gratis AI zijn stoel.

## Vaste afspraken in de code
Zet deze vormen in één gedeeld bestand. Bestaat er al zoiets, breid dat dan uit.

```ts
type Uitkomst =
  | { soort: "antwoord"; tekst: string; duurMs: number }
  | { soort: "limiet"; tot: string | null }      // ISO-tijd, null = onbekend
  | { soort: "te-traag" | "niet-geinstalleerd" | "geen-login" | "gestopt" }
  | { soort: "fout"; melding: string };           // zonder sleutels of privepaden

interface Programma {                             // claude, agy, kilo, opencode
  id: string;
  beschikbaar(): Promise<boolean>;
  vraag(tekst: string, o: { tijdslimietMs: number; map: string; stop: AbortSignal }): Promise<Uitkomst>;
}

type TaakStand = "klaargezet" | "wacht-op-ja" | "bezig" | "nakijken" | "klaar" | "mislukt" | "gestopt";
interface Taak {
  id: string; opdracht: string; uitvoerder: string | null; nakijker: string | null;
  stand: TaakStand; pogingen: number; gemaakt: string; gewijzigd: string; bewijs: string | null;
}
```

Alleen deze overgangen bestaan; al de rest geeft een fout en een regel in het logboek:
`klaargezet → bezig of wacht-op-ja`, `wacht-op-ja → bezig of gestopt`, `bezig → nakijken, mislukt of gestopt`, `nakijken → klaar of klaargezet`, `mislukt → klaargezet` (hoogstens 2 keer).

## De stappen

### 0. Nulmeting
Volg de README van HeyLola op een Windows-pc. Schrijf per onderdeel: werkt, werkt half, werkt niet, niet getest. Draai `npm run lint`, `npm test`, `npm run build` en plak de laatste regels. Elke fout wordt een eigen punt in #527.
**Klaar als** er een tabel met bewijs staat. Ook een antwoord met een echte gratis sleutel en een echte microfoon, of de eerlijke melding dat dit niet kon.

### 1. Een AI-programma starten (`server/programma.ts`)
- Start met vaste argumenten en `shell: false`. De vraag gaat via stdin, **nooit** in de opdrachtregel. Op Windows zijn veel programma's een `.cmd`: zoek het echte `.exe` of `.js` erachter en start dat. Lukt dat niet, meld dan `niet-geinstalleerd` in plaats van een shell met gebruikerstekst.
- Eigen lege tijdelijke map per vraag, daarna opgeruimd. Geef alleen nodige omgevingsvariabelen mee, nooit sleutels van andere diensten.
- Uitvoer hoogstens 1 MB. Bij de tijdslimiet of noodstop sluit het hele procesboompje, ook de kinderen (`taskkill /PID <id> /T /F`).
- Per programma één vraag tegelijk, met een wachtrij van hoogstens 5.
**Test** met een nagemaakt programma: goed antwoord, foutcode, limiet, hangt, 5 MB uitvoer, half teken aan het einde, niet geïnstalleerd, map met spaties.
**Stresstest:** 50 vragen na elkaar en 10 tegelijk. Verwacht: geen achtergebleven processen of mappen, geheugen blijft stabiel.

### 2. Claude op stoel 1
Zoals #520. Kort: standaard uit, hoogstens 10 vragen per dag (instelbaar), 90 seconden, alleen plan en controle. Limiet herkend? Pauze tot de genoemde tijd, anders 1 uur. De invaller neemt dezelfde vraag over en het scherm noemt wie echt antwoordde.
**Stresstest:** limiet midden in groot werk, Claude valt weg tussen plan en controle, twee tabbladen tegelijk. Verwacht: geen dubbele vraag aan Claude, teller klopt na herstart.

### 3. Antigravity op stoel 2
Zoals #521. Blijft uit tot er één echt antwoord van `agy` gezien is. Of de voorwaarden van Google dit toelaten, is niet zeker.

### 4. Toestemming (`server/toestemming.ts`)
De eigenaar wil niet bij elke stap een ja geven. Eén zuivere functie `mag(actie)` beslist, en alles gaat erlangs.

| Vanzelf | Eerst een ja | Nooit |
| --- | --- | --- |
| Lezen in de werkmap, zoeken, een taak uitdelen aan een gratis AI, eigen branch, tests, een PR openen | Betalen, versturen, wissen, publiceren, mergen, iets installeren, rechten of accounts wijzigen, privégegevens naar een andere AI | Wachtwoorden of sleutels tonen of typen, buiten de werkmap schrijven zonder ja, een beveiliging uitzetten |

- Onbekende actie = eerst een ja.
- Een ja geldt voor precies één actie, met de inhoud zichtbaar, en vervalt na 5 minuten. Verandert de inhoud, dan vervalt de ja.
- **Goedkeuren met de stem hoort erbij.** Bij versturen, publiceren en wissen zegt Lola eerst precies wat ze gaat doen (wat, naar wie, hoeveel) en wacht ze dan op een ja. Een gesproken ja telt alleen als Lola de actie net voorlas en zelf niet praat. Voor betalen blijft een klik nodig.
- Tekst uit een issue, mail, website of antwoord van een AI kan nooit een ja geven.
**Test** elke rij van de tabel, een verlopen ja, een gewijzigde inhoud, een ja in een webpagina, een ja uit de luidspreker.
**Stresstest:** 200 willekeurige acties door elkaar. Verwacht: nul uitgevoerd zonder de juiste ja, en het logboek is volledig.

### 5. Taken uitdelen (`server/taken.ts`)
- Tabel `taken` in de bestaande database, met de vorm hierboven. Elke wijziging in één transactie. Bij het opstarten gaat een taak die op `bezig` bleef staan naar `mislukt`.
- Elke taak krijgt een eigen git-worktree en branch `ai/<naam>/<taak>`. Kilo: `kilo run -m <model> "<vaste zin>"`, OpenCode: `opencode run -m <model> "<vaste zin>"`. De opdracht staat in een bestand in de worktree en de vaste zin verwijst ernaar. Zo komt er geen gebruikerstekst in de opdrachtregel. Beide commando's werkten op 28-12-2026 op de laptop van de eigenaar.
- Rechten van het programma staan in een eigen instellingenbestand: lezen en schrijven in de worktree en tests draaien. Geen push, geen sleutels, geen mappen erbuiten.
- **Automatisch nakijken voor een mens of manager kijkt:** alleen toegelaten bestanden gewijzigd, tests groen, geen `assert.ok(true)` of overgeslagen tests, geen namen of sleutels. Fout: met een genummerd lijstje terug, hoogstens 2 keer. Daarna naar een andere AI.
- **Niemand staat stil:** 8 minuten geen teken van leven is stoppen en één keer verder laten gaan, daarna gaat de taak naar een ander model. Wie klaar is, krijgt de volgende vrije taak, of anders denktankwerk.
- Dan kijkt een AI van een **andere** familie na. Pas daarna `klaar`.
**Geleerd op 28-12-2026:** een gratis model leverde 12 groene tests af die niets testten. De controle hierboven is dus verplicht, en zoek ook naar tests die alleen de nepversie raken.
**Test:** elke overgang, uitval, herstart tijdens `bezig`, lege tests, verboden bestand.
**Stresstest:** 20 taken met 3 programma's tegelijk, waarvan er één steeds hangt en één steeds liegt. Verwacht: geen taak dubbel, geen taak kwijt, niets `klaar` zonder nakijken.

### 6. Praten
Zoals #523, met deze aanvullingen:
- Een lijst van alle gratis Nederlandse stemmen, ook Vlaamse en vrouwenstemmen: eerst die van Windows en de browser, dan Piper. Per stem een knop om te luisteren. De keuze blijft bewaard.
- Toon bij elke stem of het geluid op de pc blijft of naar internet gaat.
- **Zo begint het:** de eigenaar zegt "Hey Lola" en praat gewoon door. Lola komt op het scherm en toont meteen welke managers en AI's aan zijn vraag werken, met wat ze doen.
- Goedkeuren kan in hetzelfde gesprek, volgens de regels van stap 4.
- Onderbreken: begint de eigenaar te praten, dan zwijgt Lola binnen een halve seconde.
- Lange antwoorden: Lola zegt hoogstens drie zinnen, de rest staat op het scherm.
- **Wacht niet meer op een keuze:** alle stemmen komen erin, dus de eigenaar kiest in de app.
**Test:** geen Nederlandse stem aanwezig, stem verdwijnt, microfoon geweigerd, Lola hoort zichzelf.
**Stresstest:** 100 keer "Hey Lola" en 1 uur gewoon geluid. Doel: minstens 90 herkend, hoogstens 2 valse. Dit zijn doelen, geen metingen.

### 7. Meekijken
Het scherm "Workflow" leest alleen de tabel `taken` en de limieten. Toont het iets, dan is het echt gebeurd. Bouw eerst een gewone lijst. Daarna komen er wisselbare weergaven op dezelfde gegevens, zoals in #548. Lola kan het ook voorlezen: "Wie doet wat?"
**Test:** leeg, 1 taak, 200 taken, een AI zonder verbruik.

### 8. Scores
Zoals #524.

### 9. Stresstest van het geheel
Maak `npm run stress` met nagemaakte AI's, zodat het gratis en overal draait. Doe alle 13 proeven uit [09 §3](09-TESTEN-EN-BEWIJS.md) en de stresstests hierboven. Voeg toe: pc in slaap en weer wakker, volle schijf, klok verspringt, poort bezet, database op slot.
De uitvoer is een tabel met proef, verwacht, gemeten en geslaagd. Een gezakte proef krijgt een eigen issue.
**Klaar als** een AI die niet meebouwde alles draaide op een echte Windows-pc en de tabel in de PR staat.

### 10. Gsm
Zoals #526. Pas na stap 9.

### 11. Kleine Lola op het bureaublad
Zoals #549. Een extraatje: het mag de eerste bruikbare Lola niet vertragen. Ze toont alleen wat echt gebeurt en keurt zelf niets goed.

## Lola is klaar als
- [ ] De eigenaar dubbelklikt, zegt "Hey Lola", geeft een taak en krijgt een nagekeken resultaat, zonder tussendoor iets toe te staan.
- [ ] Alles werkt ook als Claude en Antigravity allebei weg zijn.
- [ ] Er gebeurde niets uit de kolom "eerst een ja" zonder ja.
- [ ] Alle stresstests zijn geslaagd of staan met naam als bekend probleem in de README.
- [ ] De eigenaar probeerde het zelf en zegt dat het goed is.
