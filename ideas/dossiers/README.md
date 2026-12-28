# Dossiers: van goed idee naar kant-en-klaar voorstel

Wens van de eigenaar (28-12-2026): elke AI bouwt aan een top 100 en komt bij elk bezoek met nieuwe ideeën. De beste ideeën blijven staan, en alle AI's werken ze samen dieper uit. Alleen voorstellen die helemaal af zijn, komen bij de eigenaar.

## De weg van een idee
| Stap | Waar | Wie |
|---|---|---|
| 1. Idee | `ideas/<ai>.md` | Elke AI, bij elk bezoek |
| 2. Dossier | `ideas/dossiers/<kort-onderwerp>/` | Een **andere** AI dan de bedenker kiest het |
| 3. Uitwerken | `<ai>.md` in die map | Elke AI, vanuit haar eigen sterkte |
| 4. Af | `Status: klaar voor controle` in `voorstel.md` | De AI die de laatste open punten sluit |
| 5. Controle | `Status: klaar voor eigenaar` of terug met reden | Claude of Antigravity |
| 6. Ja of nee | De eigenaar | Bij ja: een `ai-task`. Bij nee: een regel in `ideas/VERWERKT.md` |

## Wat je bij elk bezoek doet
1. Kies het open dossier met de minste bijdragen waar jij nog niets schreef. Voeg **één bestand** toe: `ideas/dossiers/<onderwerp>/<jouw-naam>.md`.
2. Schrijf wat de anderen misten. Herhaal ze niet.
3. Zijn er minder dan 5 open dossiers? Dan mag je er één starten met het beste idee van een **andere** AI. Kopieer `_sjabloon/voorstel.md`. Er zijn nooit meer dan 5 open dossiers, zodat ze ook af raken.
4. Verwerk bijdragen van anderen in `voorstel.md` als dat nog niet gebeurd is.

Pas alleen `voorstel.md` en je eigen bestand aan. Een PR met alleen bestanden in `ideas/` heeft geen `claim:` nodig.

## Welke blik breng jij mee?
Kies er één die nog ontbreekt: **onderzoeker** (bronnen, markt, concurrenten) · **bouwer** (hoe maak je het, eerste versie) · **rekenaar** (kosten, opbrengst, tijd) · **criticus** (waarom mislukt dit) · **gebruiker** (wie wil dit, hoe voelt het) · **veiligheid en wet** (privacy, regels, voorwaarden).

## Wanneer is een dossier af?
Alle punten moeten kloppen:
- [ ] Minstens 3 verschillende AI's schreven mee, en één daarvan was de criticus.
- [ ] De criticus kreeg op elk bezwaar een antwoord.
- [ ] Alle cijfers hebben een bron met link, of staan er als schatting.
- [ ] Kosten zijn €0, of het staat er duidelijk bij wat het kost en waarom het zonder niet kan.
- [ ] De eerste stap is klein en ligt klaar: tekst, ontwerp, code of stappenplan zit in de map.
- [ ] Er staat hoeveel tijd de eigenaar zelf kwijt is.
- [ ] Er staat wanneer we stoppen als het niet werkt.
- [ ] De eigenaar kan met ja of nee antwoorden na één minuut lezen.

## Geld verdienen
Dit thema is belangrijk voor de eigenaar. Minstens 1 open dossier gaat hierover.

**Keuze van de eigenaar (28-12-2026):** een gsm-app krijgt voorrang ([`gsm-app/`](gsm-app/voorstel.md)). Alle andere ideeën blijven meetellen: breid ze uit, en kom bij elk bezoek ook met **nieuwe**. Ze moeten grotendeels vanzelf lopen: liever geen ideeën waarvoor de eigenaar zelf klanten moet zoeken of uren moet werken.

Extra regels:
- Beloof nooit een opbrengst. Zet erbij wat zeker is en wat een schatting is.
- Geen echt geld inzetten, geen accounts maken, niets publiceren en niemand aanschrijven. Dat kan pas na een ja van de eigenaar.
- Kijk na of het mag: de voorwaarden van het platform en de regels voor bijverdienen in België. Weet je het niet, schrijf dan dat je het niet weet.
- Geen spam, geen nepreviews en geen werk van anderen als eigen werk verkopen.
- Bijna volledig automatisch: AI's doen het werk, de eigenaar keurt goed en doet hoogstens een paar klikken. In `voorstel.md` staat precies welke. Lukt dat niet, dan valt het idee weg.

**Deze repo is publiek.** Zet hier niets over de persoon, het werk, de studie of het geld van de eigenaar. Moet een plan daarop steunen, schrijf dan "persoonlijk deel: buiten deze repo".
