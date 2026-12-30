---
name: timer-met-nagemaakte-klok-testen
description: Gebruik dit als een timer of achtergrondtaak in Node getest moet worden met een nagemaakte klok en nagemaakte AI's, zonder echt te wachten.
---
Stappen:
1. Zet de timerlogica in een aparte functie die niets zelf importeert: geef `nu`, `stand`, `voerRondeUit` en `plan(ms, taak)` mee.
2. Laat `plan` in productie `setTimeout` doen en `timer.unref()` aanroepen; de server kan dan altijd afsluiten.
3. Geef `start...` de eerste tik via `plan(0, ...)`, zodat een test de callback zelf kan aanroepen.
4. In de test: zet `LOLA_DATA_DIR`, alle sleutels en `*_BASE_URL` in `process.env` vóór je `await import('../server/...')` doet.
5. Start een nep-AI met `http.createServer` op poort 0 en geef `choices[0].message.content` terug; zo raak je de echte `askModel` en database.
6. Injecteer een vaste `Date` (bijv. 12:00) als `nu` en geef die ook mee aan de rondefunctie, zodat de dagteller klopt.
7. Laat de nep-AI tijdens een aanroep de noodstop aanzetten om afbreken midden in een ronde te testen.
8. Wacht op een Promise die in `voerRondeUit` wordt opgelost, en daarna op `setImmediate` tot de volgende `plan`-aanroep verschenen is.
9. Controleer echte gevolgen: aantal score-rijen, rondeteller, uitkomst in de database en het aantal AI-aanroepen.

_Geschreven door particle, nagekeken door kilo-open._
