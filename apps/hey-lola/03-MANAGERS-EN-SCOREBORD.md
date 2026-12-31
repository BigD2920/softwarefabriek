# Hey Lola — managers, invaller en de Citrep

Datum: 28-12-2026. Dit is de kern van de vraag van de eigenaar: **altijd twee managers, en daarna een werkvolg.**

## 1. De twee stoelen

| Stoel | Manager | Rol | Wanneer |
|---|---|---|---|
| Stoel 1 | **Claude** | Plan maken, code/antwoord reviewen, eindcontrole | Plan, code, risico, eindcontrole |
| Stoel 2 | **Antigravity** | Werk verdelen, parallelle zoek/uitvoertaken, ops | Verdelen, uitvoeren, web |
| Invaller | **Hoogste Citrep-score** (gratis AI) | Neemt de rol van de lege stoel over | Zodra een stoel leeg is |

**Regel:** er zijn altijd twee stoelen gevuld, als er minstens twee kandidaten zijn.
Kandidaten, in volgorde: de eigen manager → de beste gratis AI op de Citrep voor die taaksoort.

- **Claude op** (quota-fout, timeout, niet ingelogd) → stoel 1 = beste Citrep-score voor dat soort taak.
- **Antigravity op** → stoel 2 = beste Citrep-score (niet dezelfde als stoel 1).
- **Beide op** → de **twee beste AI's van dat moment** (twee hoogste Citrep-scores) op de twee stoelen, **bij voorkeur van verschillende providers**. Zo blijven ze gespreid en valt geen enkele te snel uit (beslist 28-12). Staat er geen met minstens 5 oordelen? → meld: "Geen manager beschikbaar. Ik werk met de gratis AI's." en doe het werk met workers.
- **Manager terug** (cooldown voorbij) → stoel terug naar de manager; de invaller gaat terug naar de pool.
- Een **invaller** mag niet zijn eigen werk beoordelen en niet de taak krijgen die hij zelf als manager verdeelde. (Zie §4.)

### Hoe Lola merkt dat een manager "op" is

Lola kan het echte tegoed van Claude/Antigravity **niet lezen**. Dat zit in hun eigen app. **Zeker.**
Lola merkt het aan de aanroep:

| Signaal | Betekenis | Actie |
|---|---|---|
| Exitcode 0 en antwoord | werkt | normaal |
| Fout met "quota", "limit", "usage", "429", "credit" | op | stoel leeg, cooldown 6 u |
| Fout met "login", "auth", "401" | niet ingelogd | stoel leeg, melding aan de eigenaar |
| Timeout (120 s) | traag of vast | 1× opnieuw; dan stoel leeg, cooldown 1 u |
| CLI niet gevonden | niet geïnstalleerd | stoel leeg, melding aan de eigenaar |

Daarnaast de **eigen teller**: aantal manager-aanroepen per dag en week (`manager_calls`). In Instellingen kiest de eigenaar een zachte grens. Bij 80%: waarschuwing. Bij 100%: manager alleen nog voor riskant werk; de rest via invaller. Het scherm toont eerlijk: "Eigen telling — het echte tegoed kan Lola niet zien."

## 2. De werkvolg (vast)

```
1. Router        soort = simpel | denktank | plan | code | risico
2. Klein werk    → 1 gratis worker (of denktank) → klaar
3. Groot werk    → stoel 1: PLAN (stappen + klaar-als)
                 → stoel 2: VERDEEL (wie doet wat, welke tools)
                 → gratis workers: VOER UIT (parallel waar kan)
                 → stoel 1 of 2: KEUR GOED / AANPASSEN (1 regel reden)
                 → Lola: ANTWOORD in spraak + op scherm
4. Riskante stap → goedkeuringskaart → wacht op klik van de eigenaar
5. Altijd        → jury geeft scores → Citrep bijgewerkt
```

Spelregels om managers zuinig te gebruiken:

- Een manager krijgt **nooit** het bulkwerk. Alleen plan, verdeling, review, eindcontrole of iets riskants.
- **Maximaal 3 manager-aanroepen** per opdracht in versie 1. Meer nodig? Vraag het eerst aan de eigenaar.
- Is een taak simpel? Dan komt er geen manager aan te pas.
- Manager-antwoorden zijn kort en vast van vorm (plan = genummerde stappen, max 8; review = "GOED" of "AANPASSEN" + 1 regel).

## 3. Hoe Lola een manager aanroept

- Via de **lokale CLI met de login van de eigenaar**: Claude Code (`claude`) en Antigravity (`agy`). Zo gebruikt het zijn abonnement en geen betaalde API-sleutel. **Onzeker of dit voor beide mag en werkt** (voorwaarden en techniek). Test het in T3.1 en noteer het.
- Nooit via een betaalde API-sleutel.
- Commando's, prompts en timeouts staan in `config/managers.yaml`.
- Geen shell-injectie: vaste argumentenlijst, geen `shell=True`, invoer als apart argument of via stdin.
- Elke aanroep wordt gelogd in `manager_calls` (zonder inhoud van gesprekken, wel stoel, soort taak, gelukt, foutcode, tijd).

## 4. De Citrep (het scorebord)

**Wat:** een ranglijst van alle gratis AI's (en later de managers) per taaksoort. AI's geven elkaar **constant** scores. De hoogste mag invallen als manager.

**Categorieën:** `tekst`, `code`, `plan`, `samenvatten`. (Stem laten we weg; dat is geen taalmodel.)

**Wie geeft scores (de jury):**

- 2 beoordelaars per antwoord, gekozen uit de gratis pool.
- Nooit hetzelfde model als de kandidaat, nooit dezelfde familie (bv. geen Gemma die Gemini beoordeelt), nooit dezelfde beoordelaar twee keer voor hetzelfde antwoord.
- **Blind:** de beoordelaar ziet de antwoorden zonder modelnaam, willekeurig genommerd.
- De jury telt ook mee in `usage` en de daglimieten.

**Criteria (elk 1–5):**

| Criterium | Vraag aan de jury |
|---|---|
| Juist | Klopt het antwoord? Geen verzinsels? |
| Nederlands | Is het goed Nederlands? |
| Nuttig | Helpt het de vraag echt verder? |
| Snelheid | **Niet door jury** — gemeten in milliseconden, omgezet naar een score. |

**Score per AI:**

- Gemiddelde van de laatste 30 oordelen per categorie; ouder dan 14 dagen telt half.
- **Minimum 5 oordelen** om op de ranglijst te staan en om invaller te mogen zijn.
- Gelijkspel: de snellere AI gaat voor; daarna de AI die minder gebruikt is.
- Een AI die 3× op rij een ongeldig of leeg antwoord gaf, zakt 1 punt tot hij weer slaagt.

**Juryvraag (vast, kort):**

> Je beoordeelt 3 antwoorden op deze vraag: «{vraag}». Antwoorden (blind): A: … B: … C: …
> Geef voor elk antwoord een cijfer 1–5 voor juist, Nederlands en nuttig. Antwoord alleen als JSON:
> `[{"antwoord":"A","juist":4,"nederlands":5,"nuttig":4,"reden":"kort"}]`
> Weet je het niet zeker? Geef een lager cijfer en zeg dat in de reden. Verzin niets.

**Achtergrondrondjes (constant scores geven):**

- Elke 6 u (instelbaar), alleen als de pc aan staat, Lola niet in gesprek is, en tussen 07:00 en 23:00.
- Eén korte gratis oefenvraag (bv. "Leg uit wat een mug is, in 2 zinnen" of een klein codevraagje). 3 AI's antwoorden, 2 andere beoordelen.
- Max 3 rondjes per dag. Telt mee in de ledger. Zo verandert de ranglijst ook als de eigenaar niets vraagt.

**Eerlijkheid:**

- De ranglijst is een hulpmiddel, geen waarheid. Het scherm toont aantal oordelen en datum van de laatste ronde.
- Modelfamilies veranderen en limieten veranderen. Scores van 14+ dagen wegen half.

## 4b. Eerlijk scoren: voorkeur en platte cijfers eruit (beslist 28-12)

De eigenaar: "het moet wel eerlijk zijn; ze mogen elkaar geen voorkeursscore geven of altijd dezelfde score." Zo dwingen we dat af (taak T3.10):

1. **Ijkvragen.** 10 vaste oefenvragen met een bekend goed antwoord (3 goed, 3 half, 3 fout, 1 leeg). Elke beoordelaar krijgt af en toe zo'n vraag. Zo meten we of hij streng of mild is en of hij foute antwoorden herkent.
2. **Jury-kwaliteit wegen.** Per beoordelaar houden we bij: gemiddelde, spreiding, hoe vaak hij hetzelfde cijfer geeft, hoe vaak hij afwijkt van de andere beoordelaar. Te mild, te streng of te vlak → zijn score telt half of niet mee (gewicht 0,5 of 0) en er staat een waarschuwing.
3. **Geen platte cijfers.** Geeft een jury 3× hetzelfde cijfer voor één kandidaat, dan moet hij een korte reden plus één concreet punt geven. Anders telt de score niet.
4. **Rotatie.** Dezelfde beoordelaar beoordeelt dezelfde kandidaat max 2× per week. Over tijd minstens 3 verschillende beoordelaars per kandidaat.
5. **Blind en familie uit.** Modelnamen verborgen, volgorde willekeurig, nooit hetzelfde model of dezelfde familie als de kandidaat (zoals in §4).
6. **Harde feiten wegen mee.** Snelheid (gemeten ms), mislukkingen/timeouts, en of het antwoord aangepast moest worden (manager zei "AANPASSEN" of de eigenaar klikte "fout"). Voorstel gewicht: **jury 60% · harde feiten 25% · duim van de eigenaar 15%**. Aanpasbaar in `config/providers.yaml`.
7. **Voorkeur opsporen.** Geeft beoordelaar X kandidaat Y steeds veel hoger dan andere beoordelaars (verschil > 1,5 punt), dan krijgt die combinatie minder gewicht en verschijnt een waarschuwing ("jury X lijkt mild voor Y").
8. **N/B mag.** Een AI met minder dan 5 oordelen staat op "nog niet beoordeeld", nooit op een verzonnen score.

**Diepgaand per AI (wat je op de Agents-pagina ziet, taak T3.11):** score per taaksoort, trend 7 en 30 dagen, aantal oordelen, gemiddelde snelheid, mislukkingen, 2 sterke en 2 zwakke antwoorden met de juryreden, van wie de oordelen kwamen, het gewicht van zijn score, en de laatste ronde. Zo zie je wie van de gratis AI's overall het beste werkt.

## 5. Wat het scherm toont

- **Statusbalk:** actieve AI's, "stoel 1: Claude / invaller X", "stoel 2: Antigravity / invaller Y", waarschuwing bij 80% teller, "manager op".
- **Tab Ranglijst:** per AI de score per categorie, aantal oordelen, laatste ronde, kleine balk.
- **Tab Managers:** stoelen, cooldown-tijd, aanroepen vandaag/deze week, schakelaar "achtergrondrondjes aan/uit", grens instellen.
- **Goedkeuringen:** kaart met wat er gaat gebeuren en knoppen Goed / Nee. Nooit automatisch doorgaan.
- **Agents-pagina (tandwiel → Agents):** bovenaan de Citrep-scorekaart, diepgaand per AI, jury-controle en de sitrep van The Council. Zie `08-SCHERM-EN-THEMAS.md` §7.

## 6. Testgevallen die zeker in `tests/` moeten

1. Stoel 1 faalt met quota → invaller neemt over; log toont de wissel.
2. Beide managers falen → twee verschillende invallers; nooit dezelfde AI twee keer.
3. Minder dan 2 kandidaten → nette melding, werk gaat door met workers.
4. Jury: eigen familie nooit beoordelaar; dubbele beoordelaar wordt vervangen.
5. Score: min. 5 oordelen; veroudering na 14 dagen; gelijkspel → sneller eerst.
6. Tegoedwacht: 80% waarschuwing; 100% → alleen riskant werk via manager.
7. Manager terug uit cooldown → stoel terug naar manager.
8. Achtergrondrondje start niet tijdens een gesprek of buiten de uren.
9. Eerlijkheid: jury die altijd hetzelfde cijfer geeft of één kandidaat voortrekt → gewicht omlaag/zakt uit + waarschuwing (zie T3.10).
