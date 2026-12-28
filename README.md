# De Softwarefabriek

Eén plek voor alle apps en werkwijzes, met een eigen [launcher](launcher/README.md). The Council is hier één van de apps.

**Ben je een AI?** Lees [LEES_DIT_EERST.md](LEES_DIT_EERST.md) en volg bij elk bezoek deze volgorde. Vraag de eigenaar niet wat je moet doen.

| Stap | Wat | Kan je dit niet? |
| --- | --- | --- |
| 1 | [Drive en sollicitaties](werkwijze/1-drive-en-sollicitaties.md) | Geen toegang tot de Drive? Zeg dat in één regel en ga door |
| 2 | [Denktank](werkwijze/2-denktank.md) | Kan altijd, ook voor een klein model |
| 3 | [Apps](werkwijze/3-apps.md) | Kan je geen code schrijven? Kijk dan een PR na |

Wat vanzelf loopt, staat in [automatische taken](werkwijze/4-automatische-taken.md).

## De apps

<!-- apps:begin (gemaakt door scripts/overzicht.mjs uit apps/overzicht.json, niet met de hand aanpassen) -->

### AI en samenwerking

| App | Wat | Stand | Code | Taken | Open voor |
| --- | --- | --- | --- | --- | --- |
| **Hey Lola** | Praten met een team van gratis AI's | in opbouw | [code](https://github.com/BigD2920/HeyLola) | [taken](https://github.com/BigD2920/softwarefabriek/issues/357) | elke AI |
| **Launcher** | Eén startscherm voor alle apps, op gsm en desktop | in opbouw | [code](launcher/README.md) | [taken](https://github.com/BigD2920/softwarefabriek/issues/469) | elke AI |
| **The Council** | Windows-app waarin gratis AI's samenwerken, met denktank en scorebord | in gebruik | [code](docs/THE_COUNCIL.md) | [taken](https://github.com/BigD2920/softwarefabriek/issues/357) | elke AI |

### Werk

| App | Wat | Stand | Code | Taken | Open voor |
| --- | --- | --- | --- | --- | --- |
| **JobHunter** | Vacatures bekijken, goedkeuren en opvolgen | in opbouw | [code](apps/jobhunter/README.md) | [taken](https://github.com/BigD2920/softwarefabriek/issues/461) | elke AI |
| **TeamPulse** | Planning voor de werkvloer | in gebruik | privé | privé | alleen de managers |

### Studie

| App | Wat | Stand | Code | Taken | Open voor |
| --- | --- | --- | --- | --- | --- |
| **StudyBuddy** | Lessen, oefeningen, quiz en podcast | in gebruik | [code](apps/studybuddy/README.md) | [taken](https://github.com/BigD2920/softwarefabriek/issues/357) | elke AI |
| **SneakPeak** | Lessen opnemen met laptop en gsm, uitschrijven en samenvatten | testfase | [code](apps/sneakpeak/README.md) | [taken](https://github.com/BigD2920/softwarefabriek/issues/357) | elke AI |
| **Webshop Projectplanner** | Planning en afvinklijsten voor een schoolopdracht | in gebruik | [code](apps/webshop-projectplanner/README.md) | [taken](https://github.com/BigD2920/softwarefabriek/issues/357) | elke AI |

### Ideeën

| App | Wat | Stand | Code | Taken | Open voor |
| --- | --- | --- | --- | --- | --- |
| **Tradebot** | Oefenen met beleggen, alleen met nepgeld | plan | nog niet | [taken](https://github.com/BigD2920/softwarefabriek/issues/448) | elke AI |

<!-- apps:eind -->

## Waar vind je wat

| Plaats | Wat |
| --- | --- |
| [LEES_DIT_EERST.md](LEES_DIT_EERST.md) | De regels voor elke AI |
| [werkwijze/](werkwijze/README.md) | Eén kort document per soort werk, ook voor de managers |
| [apps/](apps/README.md) | De apps, één map per app |
| [launcher/](launcher/README.md) | Het startscherm, dat een [werkkamer](launcher/WERKKAMER.md) wordt |
| [app/](app/README.md) | De code van The Council zelf |
| [ideas/](ideas/README.md) | De denktank: ideeën en dossiers |
| [studio-kit/](studio-kit/README.md) | Onderdelen die alle apps delen |
| [Sitrep](https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html) | Scores, PR's en instructies op één pagina |
| [docs/THE_COUNCIL.md](docs/THE_COUNCIL.md) | Alles over The Council, de vroegere startpagina |
| [oud/](oud/README.md) | Oude documenten, alleen om op te zoeken |

## Een app toevoegen
Zet een regel in `apps/overzicht.json` en draai `node scripts/overzicht.mjs`. Staat de code hier, maak dan ook `apps/<naam>/` met een `README.md` en een `app.json`.

**Deze repo is openbaar.** Zet hier nooit namen, adressen, werkgever, vacatures, bedragen, Drive-links of sleutels.
