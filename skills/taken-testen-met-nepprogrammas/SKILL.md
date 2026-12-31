---
name: taken-testen-met-nepprogrammas
description: Gebruik dit als een server child process, geneste tests of nagemaakte AI-programma's getest moeten worden op Windows zonder netwerk.
---
Stappen:
1. Zet `LOLA_DATA_DIR` op een tijdelijke map vóór `await import('../server/...')`, zodat de echte database niet wordt aangeraakt.
2. Geef de koppeling een ingespoten `db`, `nu`, `toestemmingen`, `git`, `voerTestenUit` en `maakProgramma`; zo loop je door de echte Toestemmingen, Taken, Uitdelen en nakijken zonder externe AI.
3. Laat een nepprogramma de opdracht uit `opdracht.txt` in `o.map` lezen, zodat je controleert dat gebruikersinhoud nooit in de opdrachtregel komt.
4. Draai tests in een worktree met `execFileSync(process.execPath, ['--import', import.meta.resolve('tsx'), '--test', '--test-reporter=tap', ...bestanden])`; geen `npx`, dus geen installatie via het netwerk.
5. Verwijder `NODE_OPTIONS` en `NODE_TEST_CONTEXT` uit `env` van dat kindproces: anders onderdrukt Node's test runner de uitvoer van een geneste `node --test` en krijg je een lege string.
6. Maak `git branch` idempotent (`git show-ref --verify --quiet refs/heads/<branch>`): een taak die teruggaat naar `klaargezet` hergebruikt anders een al bestaande branch en faalt.
7. Geef een `AbortSignal` mee aan `Uitdelen` en `programma.vraag`; bij noodstop stopt zo ook een hangend procesboompje.
8. Controleer bestandspaden vlak voor lezen en schrijven met `fs.realpath` (of de map erboven bij een nieuw bestand) en `path.relative` tegen de echte werkmap; test `..`, absoluut pad, junction, gelijk beginnende map en een toegestaan bestand.
9. Valideer een worktree ná `git maakWorktree` én ná `realpath`: `path.dirname(echt) === fs.realpathSync(werkmap)` en controleer ook `opdracht.txt` zelf op junctions; gebruik daarna alleen het gevalideerde pad voor schrijven, programma, tests en commit.
10. Laat bij `mag(actie) === 'eerst-ja'` nooit doorvallen naar uitvoeren als `vraag()` geen verzoekId gaf; geef na een goedgekeurde actie dezelfde werkmap- en programma-waarschuwing als bij een vanzelf-actie.
11. Ruim tijdelijke mappen in een `after`-hook op met `maxRetries`; een open SQLite-verbinding op Windows geeft anders EPERM.

_Geschreven door kilo-auto, nagekeken door kilo-open._
