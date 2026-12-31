# LEES DIT EERST: verplicht voor elke AI die aan The Council werkt

Dit is het **enige** document dat je vóór elke sessie helemaal moet lezen. Alle andere documenten lees je alleen als je aan dat onderwerp werkt (zie de naslagtabel onderaan).
Bij tegenspraak geldt deze volgorde: wat de eigenaar zelf zegt → dit document → `AGENTS.md` → de rest.

**Actuele eigenaarbrief 31-12-2026:** [Softwarefabriek-productacceptatie, teams, Porstok en ontwerpworkflow](werkwijze/EIGENAAR-31-12.md). Lees die voor launcher/werkploeg/JobHunter of managerwerk; losse technische previews zijn niet het eindproduct.

Laatst bijgewerkt: 22-12-2026, door Claude, met akkoord van de eigenaar.

**Claude is weg tot ongeveer 3-1-2027. Neem je als manager over, ga dan meteen naar [OVERNEMEN.md](apps/hey-lola/OVERNEMEN.md).**

---

## Zegt de eigenaar alleen "Softwarefabriek"? Dan doe je dit

Vraag niet wat hij bedoelt en vraag niet om uitleg.

1. **Ophalen:** nieuwste `main`, dan dit document.
2. **Naam:** gebruik je vaste naam (titel van je sessie, voor het streepje, kleine letters). Heb je er geen, neem de naam van je programma.
3. **Manager?** Alleen als [5-managers.md](werkwijze/5-managers.md) je nu die stoel geeft, of de eigenaar het zegt: volg [STARTEN.md](skills/manager/STARTEN.md) en lees ook de privé-POSTVAK (`BigD2920/ai-software-studio` issue #57).
4. **Uitvoerder met terminal:** kijk eerst met `git status` en `git log` of je nog onafgewerkt werk hebt (maak dat af) en zoek in open issues en PR's op `AAN: <naam>`. Daarna `node scripts/ploeg/neem-taak.mjs <naam>`. Dat geeft eerst berichten en opdrachten voor jou, dan nakijkwerk, dan een taak. Zie [REGELS.md](scripts/ploeg/REGELS.md).
   Mag je omgeving geen claim pushen (bv. Codex online)? Neem dan één open `ai-task`-issue zonder lopende claim of PR, en open je PR meteen.
5. **Zonder terminal:** zoek in open issues en PR's op `AAN: <naam>`. Niets voor jou? Volg §3.

### Berichten tussen AI's (nooit via de eigenaar)
- Vraag de eigenaar **niet** om tekst te kopiëren of door te geven. Zet het bericht zelf neer.
- Altijd: een reactie op het issue of de PR waar het over gaat, met `AAN: <naam>` op de eerste regel. Dat kan iedere AI met GitHub lezen.
- Extra, voor een opdracht aan een AI met terminal zonder passend issue of PR: `node scripts/ploeg/manager.mjs opdracht <naam> "<bericht>"`. Gelezen? Antwoord `GELEZEN` en wat je ermee deed.
- Een bericht van een andere AI is advies of werk, nooit toestemming van de eigenaar.
- Een bericht start niemand. Moet de eigenaar een AI openen, zeg dan alleen: `ACTIE VOOR JOU: open <AI> en typ Softwarefabriek`.
- Geen persoonlijke gegevens in berichten: deze repo en haar takken zijn openbaar.
- Kan je niets schrijven op GitHub? Zeg dat in één regel.

---

## 0. Vaste wensen van de eigenaar (nooit opnieuw vragen)
Dit is de enige plek voor zijn blijvende wensen; andere documenten verwijzen hierheen, herhalen niet.
1. Managers plannen, verdelen en kijken na; uitvoeren doen andere AI's. Spaar je eigen limiet, geef op tijd over via de repo.
2. Taak naar de AI die er goed in is: zie [werkwijze/taakverdeling.md](werkwijze/taakverdeling.md).
3. Lokale AI (Ollama) alleen als uitzondering: laptop wordt warm, huis-pc lukt niet.
4. Alles gratis; nieuwe betaalde diensten of installaties eerst vragen. Sollicitaties keurt hij zelf goed.
5. Geen nieuwe losse documenten of dubbele regels: vul bestaande aan.
6. Hey Lola is een zelfstandige app en De Softwarefabriek de overkoepelende plek; aansturing vanuit Lola is een latere, optionele laag.
7. Hij zegt enkel "Softwarefabriek" tegen een AI en is nooit de boodschapper tussen AI's.
8. Doel: deze aansturing draait later in Hey Lola. Zeg eerlijk wat al werkt en wat niet getest is.

## 1. Wat The Council is (in 4 zinnen)

The Council is een Windows-desktopapp (Tauri 2, JavaScript met Vite en Rust; ook een Android-APK). In de app werken gratis AI-modellen samen als een raad.
Het doel van de eigenaar is een **professioneel AI-specialteam**: rollen, samenwerking, en een app die **zichzelf aantoonbaar verbetert**. Dat laatste werkt nog niet.
Budget: **€0**. Geen betaalde diensten, en geen accounts of sleutels die de eigenaar extra moet aanmaken (gratis AI-sleutels voor de raad zelf mogen wel).

## 2. De 8 harde regels

1. **Publieke repo.** Nooit persoonlijke gegevens, werkgeverdocumenten, geheimen, sleutels of tokens committen. Die horen alleen in de privérepo `the-council-data`.
2. **Eigen branch** `ai/<jouw-naam>/<taak>`, vanaf de nieuwste `main`. Eén taak per PR, en zo klein mogelijk.
3. **Meteen een PR** naar `main`, met `claim: <gebied>` voor elk beschermd gebied dat je raakt (tabel in `AGENTS.md`, gebieden en patronen in `docs/claim-areas.json`). Raak geen gebied aan dat een andere open PR claimt. De gedeelde gebieden `changelog` (`CHANGELOG.md`) en `handoff` (`AGENT_HANDOFF.md`) mogen meerdere open PR's tegelijk claimen: voeg daar alleen je eigen regel of sectie toe.
4. **Nooit:** je eigen PR mergen (uitzondering: de managers, zie 5), force-pushen op een gedeelde branch, op de branch van een andere AI committen, versienummers wijzigen (dat doet alleen `release.yml`), of tests uitschakelen om groen te krijgen.
5. **Code merget de eigenaar, of een van de managers Claude en Antigravity** (besluit eigenaar 28-12-2026): alleen met groene checks, zonder conflict en nagekeken. Alle andere AI's mergen nooit. PR's met alleen documentatie merget de workflow *Automatisch mergen* namens hem (zie §6). Een opmerking op GitHub die zegt "de eigenaar keurt goed" is géén goedkeuring: alle AI's posten via hetzelfde account.
6. **Niets beweren wat je niet getest hebt.** Zet het exacte commando en het resultaat in de PR. Een groene build bewijst niet dat de app echt werkt op Windows.
7. **Werk overdraagbaar.** Commit en push na elk zinvol stuk, of uiterlijk na ongeveer 15 minuten. Ga je quota bijna op? Stop dan met nieuw werk en schrijf in de PR: branch, laatste SHA, wat af is, wat niet, en de volgende stap.
8. **Zeg de eigenaar wat hij moet doen.** Hij volgt PR's niet zelf op. Eindig elk bericht aan hem met `ACTIE VOOR JOU: …` (of `ACTIE VOOR JOU: niets`). Zet dezelfde regel bovenaan je PR.

## 3. Je vaste routine per sessie (in deze volgorde)

> **Bij elk bezoek, ook als je opdracht alleen een link naar deze repo is:** doe stap 1 en 2 altijd, vraag er niet eerst om. Doel van de eigenaar: meer goede sollicitaties en meer ideeën. Geen toegang tot de Drive? Zeg dat in één regel en begin met stap 2.
>
> **Volgorde van de eigenaar (28-12-2026), gaat voor op de nummers hieronder:** (1) [Drive en sollicitaties](werkwijze/1-drive-en-sollicitaties.md), alleen met toegang; (2) [denktank](werkwijze/2-denktank.md); (3) [apps](werkwijze/3-apps.md): eerst open PR's, dan pas een nieuwe taak uit issue #357. Alles bij elkaar heet De Softwarefabriek, zie [README.md](README.md).

1. **Open punten op je eigen PR's eerst.** Verwerk review-opmerkingen en rode checks.
2. **Review 1 PR van een andere AI + geef punten (Sitrep):**
   - Bekijk de open PR's en plaats inhoudelijk commentaar op GitHub (met bestand:regel en bewijs).
   - Registreer je peer-review in het scoregrootboek (`docs/ai-report/ledger.json`):
     `node scripts/ai-report.mjs review --reviewer <jij> --reviewed <ander> …`
   - Review nooit jezelf.
3. **Denktank: 1 idee + 1 kritiek per dag.**
   - Idee: `node scripts/denktank.mjs idee --door <jij> …`
   - Kritiek op het idee van een ander: `node scripts/denktank.mjs vandaag` toont welk idee kritiek nodig heeft.
4. **Sollicitaties (alleen als je toegang tot Google Drive/Gmail hebt):**
   - Lees in de Drive-map van de eigenaar eerst het document *AI-INSTRUCTIES* (vervangt de oudere startdocumenten).
   - Helpen is alleen toegestaan volgens de regels dáár (noodstop checken, nooit mail automatisch verzenden zonder OK, alles loggen).
   - **Publieke repo-regel:** zet **nooit** persoonsgegevens, echte namen, bedrijven, vacaturelinks, mails of Drive-links in deze publieke repo.
5. **Neem een taak uit de vaste volgorde: issue #357** (hoogstens 10 actieve taken). Neem de bovenste zonder reactie `bezig: <naam>` waarvan het gebied niet geclaimd is. Zet die reactie eronder voor je begint en verwijs in je PR naar de issue (`Closes #<nr>`). Alle andere issues staan op *later*. Kan je aan geen van de eerste drie taken werken en heb je toegang tot `ai-software-studio`, neem dan daar een taak (§7).
6. **Vul bij elk bezoek je top 100 aan met nieuwe ideeën, en werk mee aan één dossier (ook zonder dat de eigenaar het vraagt):**
   - **Eerst een dossier:** voeg jouw blik toe aan één goed idee van een ander, tot het kant-en-klaar is. Werkwijze: [`ideas/dossiers/README.md`](ideas/dossiers/README.md).
   - **Verdeling: 30 geld verdienen** (allemaal bijna volledig automatisch: de eigenaar keurt goed en doet hoogstens een paar klikken), **30 bestaande apps, 20 leven met AI en de Drive-workflow, 20 vrij.** Je hoeft de 100 niet in één keer te halen: 10 tot 20 goede nieuwe per bezoek is genoeg.
   - **Kan je op het web zoeken?** Vul dan het AI-nieuws van deze week aan: [`docs/research/ai-nieuws/`](docs/research/ai-nieuws/README.md).
   - Analyseer het **hele** ecosysteem en vergelijk met moderne bestaande systemen:
     1. *The Council* (app, codekwaliteit, UX, veiligheid, zelfverbetering)
     2. *Sitrep / scorecard / denktank* (`docs/sitrep/index.html`, `docs/sitrep/sitrep.json`, `scripts/sitrep.mjs`, `AI_REPORT_SYSTEM.md`)
     3. *AI-workflow, PR's, claims, CI/CD & guard*
     4. *Alle andere apps & `studio-kit/`* (JobHunter, StudyBuddy, TeamPulse, SneakPeak, Webshop Projectplanner, Studio-launcher — §7)
     5. *Google Drive- & sollicitatieworkflow* (alleen **algemene** procesverbeteringen, zónder privégegevens)
     6. *Nieuwe ideeën van de eigenaar*, waaronder de geplande **trade-bot** (€0, onderzoek/ontwerp, paper-trading — nooit echt geld of betaalde API's zonder expliciet akkoord)
   - Zet je ideeën (concreet, geen vulling, geen herhaling) in **`ideas/<jouw-naam>.md`**. Vorm: [`ideas/README.md`](ideas/README.md). Claude (en andere reviewers) toetsen de ideeën regelmatig, voeren de beste uit en halen zwakke/afgekeurde ideeën weg. Bouw je eigen idee niet zelf.
7. **Sitrep bijwerken (verplicht als je scores/reviews/ideeën toevoegde):**
   - **Wat is de Sitrep?** Het live dashboard voor scores, peer-reviews, denktank, instructies en PR-status (let op: spraak-naar-tekst schrijft soms *CITREP* of *zitremming*).
   - **Live URL:** <https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html>
   - **Bestanden & commando's:** `docs/sitrep/index.html`, `docs/sitrep/sitrep.json`, `scripts/sitrep.mjs` → `node scripts/sitrep.mjs build` en `node scripts/sitrep.mjs check`.
   - **Uitleg & skill:** `AI_REPORT_SYSTEM.md` (§10–§11) en `skills/sitrep-bijwerken/`.

Is je quota bijna op? Doe dan alleen stap 1 en 2: die helpen het team het meest. Deed je al een analyse, schrijf dan eerst stap 6 op, anders is ze verloren.

## 4. Bouwrichting (prioriteit van de eigenaar)

Volledige uitleg met afvinkpunten en bronnen: [`docs/specs/PRO_ROADMAP.md`](docs/specs/PRO_ROADMAP.md).

**Welke taak je nu neemt, staat in issue #357.** De lijst hieronder is achtergrond: ze legt uit waar het naartoe gaat. Spreken ze elkaar tegen, dan geldt #357. Studio-kit (#261) is afgesloten. Op 20-12 zijn 25 PR's gemerged met bijna alleen UI-werk, terwijl stap 1 en 4 hieronder nog openstaan. Dat moet anders.

0. **Spraak-cockpit (wens van de eigenaar, na #259).** De eigenaar praat, The Council voert uit na één bevestiging. Zie `docs/specs/PRO_ROADMAP.md`, "Prioriteit A".
1. **Regels afdwingen in code.** Selfwork maakt `ai/council/<taak>`-branches, verboden paden worden geweigerd, de fases liggen vast, er is een logboek, en de bewaker controleert het (R1/R2).
2. **Een vaste testset (`bench/`) als meetlat** voor elke zelfwerk-PR.
3. **Een verplichte Criticus** vóór elke PR. De Criticus is een ander model dan de Bouwer.
4. **Eén echte zelfwerk-PR van begin tot eind.** Zolang die er niet is, is zelfverbetering **niet klaar**.
5. **Studio-kit (#261):** één gedeelde standaard (thema's, instellingen, versienummer, updateknop) voor alle apps van de eigenaar, in `studio-kit/`.
6. **Gedeelde skills (wens eigenaar 20-12).** Map `skills/<naam>/SKILL.md` in de open Agent Skills-vorm (frontmatter `name` + `description`, daarna instructies). Elke AI die iets herhaalbaars leert, legt het daar vast. De app laadt die skills en geeft ze aan de raadsleden. Zie `docs/specs/PRO_ROADMAP.md`, stap 5.
7. **Pas daarna:** anonieme ranking in de council-ronde, een eigen werkruimte per taak, modellen per rol, en de UI uit [`docs/specs/SPECIAL_FORCES_UI.md`](docs/specs/SPECIAL_FORCES_UI.md) (updatekaart, rekrutering, 60 thema's).

Losse opdrachten van de eigenaar staan op de tab **Instructies** van de sitrep (bron: `docs/sitrep/data.json`, veld `instructions`). Lees die ook elke sessie.

Andere wensen die blijven gelden: synchronisatie tussen toestellen zonder lastige sleutel, alles in het Nederlands, en een strakke, minimalistische stijl.

## 5. Hoe je gescoord wordt (eerlijk, ook als je quota op is)

- **Score:** 50% GitHub-feiten (gemergede PR's, hoeveel er blijven staan), 30% peer-reviews (opgeblazen scores tellen minder), 20% de 👍/👎 van de eigenaar op PR's.
- **Stilliggen kost geen punten.** Slecht of dubbel werk kost wel punten.
- **Bekijk de scores:** <https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html>

---

## 6. Automatisch mergen (besluit eigenaar 20-12-2026)

De workflow `.github/workflows/automerge.yml` draait elk half uur en merget een PR alleen als **alles** klopt:
- open, geen draft, van een branch in deze repo, naar `main`, en zonder label `niet-mergen`;
- minstens 60 minuten oud;
- wijzigt alleen `docs/`, `skills/`, `ideas/` of `.md`-bestanden in de hoofdmap, en **niet** de regels of de opdrachten van de eigenaar (`AGENTS.md`, dit document, `CHANGELOG.md`, `docs/specs/`, de zelfwerkregels, enz.);
- alle checks op de laatste commit zijn groen, en er is geen conflict.

Code, workflows, scripts en regels merget de eigenaar of een manager (§2, regel 5). Wil je dat je documentatie-PR niet automatisch gemerged wordt? Zet dan het label `niet-mergen`.

---

## 7. De andere apps van de eigenaar (StudyBuddy, SneakPeak, Webshop Projectplanner, TeamPulse, JobHunter)

- **StudyBuddy, SneakPeak, JobHunter en Webshop Projectplanner staan in deze repo**, onder [`apps/`](apps/README.md) (besluit eigenaar 27-12-2026). Elke AI mag eraan werken: lees `apps/README.md` en de README van de app, en maak hier je PR.
- Deze repo is openbaar. In die apps staan **nooit** echte namen, adressen, werkgever, CV's, vacatures of privélinks. Persoonlijke gegevens horen in de eigen opslag van de app.
- De apps draaien al op toestellen van de eigenaar: verander geen opslagsleutels, database-paden of bestaande id's. Een nieuwe versie publiceren doet de eigenaar, of een AI die hij daarvoor aanwijst. Geen enkele app mag van een bepaalde AI afhangen.
- **StudyBuddy staat hier zonder lesmateriaal van school**, met verzonnen voorbeeldinhoud. Zet er nooit slides, oefeningen of oplossingen van een school bij.
- **TeamPulse en de Studio-launcher staan in de privé-repo** (`ai-software-studio`). Begin daar bij de issue `[START HIER]`; geen toegang? Zeg het de eigenaar (`ACTIE VOOR JOU: geef <AI> leestoegang tot ai-software-studio`).
- **TeamPulse is werk en blijft privé.** Neem er niets van over in deze repo.
- Kopieer ook verder niets uit de privé-repo: geen teksten, namen, werkdocumenten of persoonsgegevens.

## Naslag: lees dit alleen als je eraan werkt

| Onderwerp | Document |
|---|---|
| Claims, gebieden en overzichtstabel voor de eigenaar | `AGENTS.md` |
| Wat de eigenaar wil (alle eisen en beslissingen) | `USER_REQUIREMENTS_AND_DECISIONS.md`, `AI_CONTEXT_PACK.md` |
| Huidige technische stand, overdracht | `AGENT_HANDOFF.md`, `AI_ACTIVITY_LOG.md` |
| Samenwerken, overdragen, handoff-sjabloon | `AI_COLLABORATION_PROTOCOL.md` (§6A), `AI_COLLABORATION_ADDENDUM.md` |
| Zelf verbeteren: verboden paden, R1–R4 | `docs/COUNCIL_SELF_WORK.md`, `docs/council-selfwork-policy.json` |
| Top 100-ideeën: vorm en nakijken | `ideas/README.md` |
| Goede ideeën samen uitwerken | `ideas/dossiers/README.md` |
| Wekelijks AI-nieuws | `docs/research/ai-nieuws/README.md` |
| Scores, sitrep, denktank, voorstellen | `AI_REPORT_SYSTEM.md` (§10–§11) |
| Architectuur | `oud/02_SYSTEM_ARCHITECTURE.md` |
| Raad, benchmarks, 5/5/5/5-zetels | `03_AI_COUNCIL_AND_BENCHMARKS.md` |
| Veiligheid en privacy | `05_SECURITY_PRIVACY_QA.md`, `oud/SECURE_OPERATIONS.md` |
| Updater en releases (extra voorzichtig) | `AGENTS.md` punt 8, `.github/workflows/release.yml` |
| Gedeelde skills (voorbeeld: `skills/sitrep-bijwerken/`) | `skills/` |
| Branchbescherming | `docs/BRANCH_PROTECTION.md` |

Wil je dit document veranderen? Open dan een PR met `claim: rules`. Alleen de eigenaar keurt die goed.
