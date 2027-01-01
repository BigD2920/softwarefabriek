---
name: uitdelen-randgevallen-testen
description: Gebruik dit als je edge-case-tests wilt toevoegen voor server/uitdelen.ts (stap 5b). Het laat zien hoe je Uitdelen aanstuurt met nep-GitBewerkingen en nep-Programma, zonder secrets in de testcode.
---
1. Maak een tijdelijke werkmap met fs.mkdtempSync(path.join(os.tmpdir(), 'lola-...')) en ruim die op in finally.
2. Maak een echte Taken met new DatabaseSync(':memory:') en een taak via taken.maak(opdracht).
3. Bouw nep-Programma-objecten: id, beschikbaar() => true, vraag(...) => { soort: 'antwoord', tekst: ... } of { soort: 'fout', melding } / 'gestopt' / 'limiet'.
4. Bouw nep-GitBewerkingen: maakBranch, maakWorktree (map aanmaken), verwijderWorktree (rmSync), commitInWorktree. Override elke methode met een functie die een fout gooit om een git-fout af te dwingen.
5. Roep uitdelen.verwerkVolgendeTaak() aan en assert op de Uitkomst-soort ('geslaagd', 'program-fout', 'naar-andere-ai', 'gestopt') en op taken.haal(id)?.stand.
6. Controleer dat de worktree `.wt-<id>` weg is na afloop met !fs.existsSync.
7. Zet nergens letterlijke sleutels, naam, werkgever, adres of e-mail in de test. Bouw sleutelachtige waarden uit losse stukken (sleutel(...)) of laat ze weg; de geheime-controle wordt al afgedekt in tests/nakijken.test.ts.
8. Gebruik geen skip, only, todo, eslint-disable, @ts-nocheck of assertie die altijd waar is (bijv. assert.ok(true)).

_Geschreven door kilo-open, nagekeken door particle._
