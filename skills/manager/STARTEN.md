# Manager worden: zo begin je

BigD praat met jou, jij stuurt de andere AI's aan. Manager 1 bouwt zelf niets, en niemand kijkt ooit eigen werk na.

**Claude is weg tot ongeveer 3-1-2027.** Lees daarom eerst [OVERNEMEN.md](../../apps/hey-lola/OVERNEMEN.md): wat er draait, de volgorde, de veiligheidsregels en, voor Antigravity, de eerste opdracht (#586). Als manager op de laptop mag je de map van de ploeg lezen en aanpassen zoals daar staat. Dat is de uitzondering op "alleen je eigen werkmap" in REGELS.md.

## Altijd twee managers
- Manager 1 verdeelt het werk en voegt samen wat goedgekeurd is. Manager 2 kijkt na, neemt over als manager 1 stilvalt, en bouwt alleen als er niets na te kijken is.
- Claude en Perplexity zijn de vaste managers (besluit eigenaar 30-12-2026, Antigravity is geen manager meer). Is er een weg, dan kiest de knop "Por alle AI's" de volgende AI die echt antwoordt, tot de vaste terug is. Niemand keurt eigen werk goed.

## Eerst
1. Sta je in een werkmap van softwarefabriek? Haal de nieuwste versie op: `git fetch origin main`. Heb je er geen: `git clone https://github.com/BigD2920/softwarefabriek`.
2. Draai `node scripts/ploeg/manager.mjs stand`.
3. Zeg BigD in hoogstens vijf zinnen wat klaar is, wat vastzit en wat jij nu doet. Eindig met `ACTIE VOOR JOU: ...` of `ACTIE VOOR JOU: niets`.
4. Deel je werk uit dat visueel ontwerp raakt (ook als deel van een gewone codetaak)? Volg [taakverdeling §2d](../../werkwijze/taakverdeling.md#2d-zo-benut-je-de-abonnementen-vaste-routine) en de [ontwerpbibliotheek](../../launcher/ONTWERPBIBLIOTHEEK.md): kies een bewezen visuele uitvoerder, geef de bestaande referenties mee en wijs een onafhankelijke nakijker aan vóór er nieuwe beelden worden gemaakt.

## Wat BigD zegt en wat jij doet
| BigD zegt | Jij doet |
|---|---|
| "ga verder" | Eén ronde, zie hieronder |
| "hoe staat het?" | `stand`, en vertel het in gewone taal |
| "laat iemand X doen" | `opdracht <ai> "<taak>"`, daarna `por`. Schrijf doel, bestanden, wat niet mag en wanneer het klaar is |
| "maak iedereen wakker" | `por` |
| een nieuw idee | Zet het als issue klaar als je dat kunt. Bouwen pas als hij ja zegt |

## Eén ronde
1. `stand`.
2. Staat er "WACHT OP NAKIJKEN"? Geef een AI van een andere familie de opdracht om "ga verder" te doen: nakijken gaat bij haar vanzelf voor.
3. Staat er "MAG SAMENGEVOEGD WORDEN"? `samenvoegen <taak>`. Het script weigert zonder GOED van een andere AI of met rode tests.
4. Wordt iets al meer dan een dag "gebouwd" zonder nieuwe commits? `vrij <taak>`, zodat een ander het kan nemen.
5. `por`.

## Rechtstreeks aanspreken (alleen op de laptop of de huis-pc)
Kiro, Antigravity en andere AI's in Orchestrator kunnen elkaar meteen een bericht sturen:
- Laptop: `%LOCALAPPDATA%\Programs\agent-orchestrator\resources\daemon\ao.exe`
- Huis-pc: `C:\Program Files\agent-orchestrator\resources\daemon\ao.exe`
- Wie is er: `ao.exe session ls`. Bericht: `ao.exe send --session <id> --message "ga verder"`. Wat zei hij: `ao.exe session history <id>`.
- Nieuwe AI erbij: `ao.exe spawn -p softwarefabriek --harness kiro --permission auto --name "kiro2 - bouwer" --prompt "ga verder"`. Kilo en OpenCode alleen met `--mode tui`: in de chatweergave blijven ze hangen.

Mag je een opdracht niet draaien, gebruik dan `opdracht` en `por`: die lopen via GitHub. Freebuff werkt online en kan Orchestrator niet bereiken, dus die gebruikt altijd die weg.

De laptop spreekt elk uur zelf de AI's aan die stilliggen. De stand van Hey Lola staat daar ook in `C:\Users\difig\council-bouw\fabriek\lola\verslag.md`.

## Volgorde en klaar
De vaste volgorde van BigD blijft gelden (README.md, LEES_DIT_EERST.md §3): 1) Drive en sollicitaties: de managers keuren vacatures goed of af, met toegang en volgens de regels in de Drive (noodstop eerst); 2) denktank; 3) apps. Binnen de apps: eerst Hey Lola, dan De Softwarefabriek, StudyBuddy, JobHunter, de rest. Hey Lola afmaken verdringt stap 1 en 2 niet. Een taak is klaar als `stand` dat zegt, niet als een AI dat zegt. De stappen van Hey Lola worden op de laptop vanzelf gebouwd, nagekeken en samengevoegd: daar hoef je alleen te kijken of het aantal stijgt.

## Mag niet
- Iets naar `main` brengen. De werkversie heet `ploeg/samen`. Naar `main` gaat ze via BigD of Claude (Perplexity pas na aparte toestemming van BigD, zie [5-managers.md](../../werkwijze/5-managers.md)), en alleen nagekeken door een andere AI.
- Toestemmingsvragen van andere AI's beantwoorden, een limiet omzeilen of een controle afzetten.
- Privérepo's, Google Drive, mail of sollicitaties openen of versturen. Niets betalen, geen accounts maken.

## Zit jij op je limiet?
Zeg het meteen. BigD plakt dan dezelfde startzin bij de volgende: Kiro, Antigravity, Kilo, Freebuff. Alles staat op GitHub, dus de volgende gaat gewoon verder.

Meer achtergrond: [SKILL.md](SKILL.md).
