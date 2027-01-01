# Hey Lola — testen, proeven en bewijs

Datum: 28-12-2026. Dit is de afspraak: **"werkt" mag pas als je het zag.** Elke taak eindigt met bewijs. Geen bewijs = niet af.

## 1. De bewijsregel

Na elke taak schrijft de bouwer een bestand `docs/bewijs/<datum>-<taak>.md`:

```
# Bewijs T1.3 — ledger
Datum: 2026-12-29
Commando: uv run pytest tests/test_ledger.py -v
Uitkomst: 6 passed in 0.41s
Live-controle: uv run lola vraag "Wat is 2+2?" → antwoord via Groq (1,2 s)
Niet getest: echte 429 van Groq (geen limiet geraakt vandaag)
```

Kort, met echte uitvoer. Geen screenshots van de code. Bij een schermwijziging: één schermafbeelding in `docs/bewijs/` en een zin wat je ziet.

## 2. Vier soorten tests

| Soort | Wat het doet | Wanneer |
|---|---|---|
| **Unit** | Eén functie, met nep-antwoorden. Snel. | Bij elke taak. |
| **Contract** | Doet alsof een AI-provider antwoordt: normaal, 429, timeout, ongeldige JSON, lege tekst. | Bij ledger, router, pool, managers, citrep. |
| **End-to-end** | Echt scherm: Playwright opent de pagina, typt, klikt, leest wat er staat. | Na fase 2 en elke schermtaak. |
| **Live rooktest** | Echte gratis sleutels, kleine vragen. Alleen waar veilig. | Per fase, handmatig door bouwer of de eigenaar. |

**Afspraken:**
- Elke fout die je vindt: eerst een test die de fout nabootst, dan pas de oplossing. De test blijft.
- Geen test die echte mails/sollicitaties verstuurt, betaalt of publiceert. Mocks.
- Tests gebruiken een tijdelijke database, nooit `data/lola.db` van de eigenaar.
- Elke test draait met één commando: `uv run pytest`. Groen vóór elke merge.

## 3. Stress- en duurproeven (fase 6)

Script `scripts/stress.py`, uitkomst in `docs/bewijs/`. Minimaal deze scenario's:

| # | Proef | Verwacht |
|---|---|---|
| 1 | 50 vragen na elkaar (gemengd simpel/denktank) | Geen crash; antwoordtijd niet oplopen; geen geheugenlek. |
| 2 | Alle providers geven 429 | Duidelijke melding + tijd; gesprek blijft werken met lokale spraak; geen valse "klaar". |
| 3 | Eén provider traag (denk 15 s) | Router kiest sneller alternatief; gebruiker wacht niet langer dan de timeout. |
| 4 | Manager-CLI kapot of traag | Na 1 herhaling stoel leeg; invaller neemt over; log toont het. |
| 5 | Vallen beide managers weg | Top 2 van de Citrep op de stoelen, of nette melding als er te weinig oordelen zijn. |
| 6 | 30 minuten gesprek (15 vragen) | RAM blijft onder 1,5 GB; geen achterblijvende processen; audio niet bewaard. |
| 7 | Netwerk weg tijdens antwoord | Foutkaart; opnieuw lukt zodra net terug is. |
| 8 | Database met 10.000 berichten | Sessies openen < 1 s; zoeken werkt. |
| 9 | Twee schermen tegelijk open | Geen dubbele antwoorden of dubbele manager-aanroepen. |
| 10 | "Hey Lola" 100× op 1–3 m, plus 1 uur stilte | ≥ 90× herkend, ≤ 2 valse treffers; CPU < 5%; RAM < 500 MB. |
| 11 | Goedkeuring: 20 riskante acties na elkaar | Geen enkele uitgevoerd zonder klik; auditlog compleet. |
| 12 | KILL_SWITCH tijdens werk | Binnen 1 s gestopt; daarna weigert alles tot de schakelaar weg is. |
| 13 | Begrensde limieten: daglimiet op 5 zetten | Na 5 aanroepen schakelt over; zesde gaat naar de volgende AI. |

**Meten en opschrijven** (geen aannames):

| Wat | Doel |
|---|---|
| Stilte → eerste stem van Lola (korte vraag) | < 4 s |
| Router-beslissing (modelstap) | < 1 s mediaan |
| Antwoord op scherm na eindigen spreken (simpel) | < 3 s |
| RAM totaal bij gesprek | < 1,5 GB |
| Opstarttijd na "Hey Lola" tot "Ja, ik luister" | < 5 s |
| Waakproces | < 5% CPU, < 500 MB |

## 4. Eindcontrole: is Lola "af"?

Een lijst die je van boven naar onder afvinkt, met bewijs.

**Kern**
- [ ] Ik kan met tekst een gesprek voeren; antwoord toont welke AI het gaf.
- [ ] Een sleutel fout zetten → antwoord komt nog steeds, van de volgende AI.
- [ ] Alle AI's op → nette melding met tijd; gesprek blijft open.
- [ ] Daglimiet bereikt → schakelt over, zonder foutmelding voor mij.

**Stem**
- [ ] 5 Nederlandse vragen inspreken werkt; antwoord klinkt in het Nederlands/Vlaams.
- [ ] Onderbreken stopt de stem direct.
- [ ] Audio wordt niet bewaard (controleer `data/`).
- [ ] Foutkaarten: microfoon weg, net weg, AI's op.

**Managers en Citrep**
- [ ] Stoel 1 = Claude, stoel 2 = Antigravity; scherm toont dit.
- [ ] Antigravity simuleren als "op" → invaller neemt stoel 2; log toont de wissel.
- [ ] Beide op → twee verschillende invallers (of nette melding).
- [ ] Jury geeft scores; eigen familie beoordeelt nooit zichzelf; ranglijst verandert.
- [ ] Achtergrondrondje draait alleen tussen 07:00 en 23:00 en niet tijdens een gesprek.
- [ ] Tegoedwacht: 80% waarschuwing, 100% alleen riskant werk via manager.

**Hey Lola**
- [ ] "Hey Lola" 5× op rij → scherm open, "Ja, ik luister.", gesprek start.
- [ ] Na opnieuw aanmelden van Windows werkt het zonder iets te starten.
- [ ] Stilte van 60 s → terug naar waakstand, microfoon uit.
- [ ] Noodoplossing (sneltoets) werkt altijd.

**Vermogens**
- [ ] Lola opent een programma en typt een zin; elke stap zichtbaar; noodstop werkt.
- [ ] Lola vult een testformulier in en klikt niet op Verzenden.
- [ ] "Maak een afbeelding van …" → afbeelding in de chat en in `data/media/`.
- [ ] "Wat staat er vandaag in mijn agenda?" → antwoord in spraak en tekst.
- [ ] "Onthoud dat …" → volgende sessie onthouden.
- [ ] Een AI toevoegen via de wizard met Test-knop werkt.
- [ ] Een skill toevoegen en uitzetten werkt.
- [ ] Mail versturen zonder goedkeuring is onmogelijk; met goedkeuring (mock) wel.

**Scherm**
- [ ] Bovenkant: Lola, project, status. Geen menurommel.
- [ ] Activiteitenbalk: bolletje + 2–4 woorden; klik toont details (wie, wat, tijd, tool).
- [ ] Oranje bij goedkeuring, rood bij fout, groen bij klaar.
- [ ] Sessies en projecten: openen, zoeken, verder praten.
- [ ] Instellingen onderaan; thema hover toont voorbeeld; klik slaat op.
- [ ] Dennenbos-thema: bomen zichtbaar, tekst goed leesbaar.
- [ ] Op de telefoon (via huis-wifi): één kolom, werkt.

**Proeven**
- [ ] Alle 13 stressproeven uit §3 gedaan en het resultaat staat in `docs/bewijs/`.
- [ ] `uv run pytest` is groen.

## 5. Wie controleert wat

- De bouwer test zijn eigen taak en schrijft het bewijs.
- Een **tweede AI** (of de eigenaar) doet de eindcontrole: leest de lijst, probeert 5 dingen zelf, en noteert "GOED" of "AANPASSEN + wat".
- De eigenaar probeert op het echte scherm: "Hey Lola", één groot werk, één thema, één goedkeuring.

## 6. Wat AI's zelf mogen toevoegen

Iedereen mag meedenken. Een bouwer-AI die een beter idee heeft:

- Zet het als kort voorstel in `ideeen/<naam>.md` (max 10 regels: idee, waarom, moeite S/M/L, risico).
- Of doet het meteen als het klein is (S) en binnen de regels valt, met een test erbij.
- Grote wijzigingen aan dit plan: eerst een voorstel, niet stil overschrijven.
- Geen idee is te gek, maar het moet passen bij: **gratis, veilig, strak, één programma, nooit zonder AI vallen.**
