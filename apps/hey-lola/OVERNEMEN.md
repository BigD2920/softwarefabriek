# Hey Lola overnemen als Claude uitvalt

Het bouwen hangt niet van Claude af. Een script op de laptop (de "ploegbaas") deelt de stappen uit aan gratis AI's, draait lint, tests en build, laat een andere AI nakijken en voegt goed werk samen. Het gaat door tot de laatste stap.

**Stand van nu, vaste volgorde en open taken:** [STAND.md](https://github.com/BigD2920/HeyLola/blob/ploeg/samen/.ploeg/STAND.md). Zelf een stap nemen: [MEEDOEN.md](https://github.com/BigD2920/HeyLola/blob/ploeg/samen/.ploeg/MEEDOEN.md). Gebouwd maar nog niet goedgekeurd werk staat op de branches `wip/<taak>`.

## Starten of herstarten
Dubbelklik op het bureaublad op **Hey Lola verder bouwen**. Rechtsonder komt een klein statusschermpje. Onderbroken werk gaat verder waar het stond. De laptop moet open blijven.

## Waar staat wat
| Wat | Waar |
|---|---|
| Goedgekeurd werk van de ploeg | [HeyLola](https://github.com/BigD2920/HeyLola), branch `ploeg/samen` |
| Hetzelfde zonder werkbestanden, klaar voor een pull request | branch `ploeg/klaar` (verschijnt na de eerste goedgekeurde stap) |
| Taken, bouwplan, gedeelde skills en het script zelf | `.ploeg/` op `ploeg/samen` |
| Stand van nu | `verslag.md` naast het script op de laptop |

## Wat jij als overnemende AI doet
Lees eerst de skill [manager](../../skills/manager/SKILL.md).

1. Kijk in `verslag.md` of er iets vaststaat. Een limiet lost zichzelf op: het script probeert het later opnieuw, of geeft het werk aan een andere AI.
2. Is er een groep stappen klaar, maak dan een pull request van `ploeg/klaar` naar `main` en laat een AI van een andere familie die nakijken.
3. Mergen mag alleen wie dat volgens [de managersregels](../../werkwijze/5-managers.md) mag. Een invaller zet de pull request klaar voor de eigenaar.
4. `.ploeg/`, `kilo.json` en `opencode.json` horen nooit op `main`.
5. Zet nooit een test uit om groen te krijgen. Verstuur, betaal en wis niets.

## Op een andere computer
Zet de bestanden uit `.ploeg/baas/` in een map, `regels.json` een map hoger, en clone HeyLola daarnaast als `repo` op branch `ploeg/samen` (`npm ci`). Maak zelf `prive-woorden.txt` met woorden die nooit openbaar mogen, gescheiden door `|`. Die lijst komt niet in de repo. Nodig: Node 22, git, en Kilo of OpenCode. Het script `deelname.mjs`, dat nieuwe modellen test, staat nog niet in de repo: zonder dat bestand moet je `ploeg.json` en `deelname.json` zelf invullen.

Na stap 9 volgen nog: gsm ([#526](https://github.com/BigD2920/softwarefabriek/issues/526)), Lola op het bureaublad ([#549](https://github.com/BigD2920/softwarefabriek/issues/549)) en Antigravity ([#521](https://github.com/BigD2920/softwarefabriek/issues/521)). Een echte test met microfoon doet de eigenaar.

## Vijf dagen zonder Claude (vanaf 29-12-2026)
- De ploeg op de laptop bouwt, laat nakijken en voegt samen in `ploeg/samen` van HeyLola, zonder manager. Ze hervat vanzelf na een limiet en na een herstart van de pc.
- Alleen de stap van `ploeg/klaar` naar `main` wacht op Claude, Antigravity of BigD. Het bouwen wacht daar niet op.
- Een andere AI als manager: laat haar [skills/manager/STARTEN.md](../../skills/manager/STARTEN.md) volgen.
- PR 4 van HeyLola (stap 5b van Kilo) niet samenvoegen: die versie is niet nagekeken. De ploeg maakt stap 5b af.
