---
name: browserkeuze-en-wachttijd-testen
description: Gebruik dit als een lokaal venster of browser pas na een minimumwachttijd mag openen en de keuze puur en testbaar moet zijn.
---
Stappen:
1. Zet de keuze in een zuivere functie `kiesBrowser({ platform, url, env, bestaan })`; geef `env` en `bestaan` altijd mee, lees nooit `process.env` of `fs` binnen de functie.
2. Sta alleen een lokale url toe met een vaste regex; gooi anders een fout.
3. Geef een object terug `{ commando, argumenten, shell: false }` en val op Windows terug op `rundll32.exe url.dll,FileProtocolHandler` in plaats van `cmd /c start`.
4. Start de browser met `spawn(commando, argumenten, { shell: false, detached: true })`.
5. Maak `wachtEnOpen({ controleer, minMs, timeoutMs, intervalMs, nu, slaap })` met injecteerbare klok en slaapfunctie.
6. Controleer pas als `nu() - start >= minMs`; open daarna bij de eerste geslaagde controle en stop op `timeoutMs`.
7. Test de wachttijd met een nepklok die de tijd ophoogt in `slaap`, en assert `duurMs >= 5000` en dat elk controlemoment op zijn minst 5000 ms ligt.
8. Test time-out, Chrome vóór Edge, Edge64 vóór Edge x86, `--app=`, ongeldige url's en dat launcher/start `wachtEnOpen` aanroepen en geen `cmd start` of `AbortSignal.timeout(2000)` meer bevatten.
9. Neem het gedeelde bestand op in de installer-workflow als kopiactie.

_Geschreven door particle, nagekeken door kilo-auto._
