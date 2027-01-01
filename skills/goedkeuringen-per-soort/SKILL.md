---
name: goedkeuringen-per-soort
description: Gebruik dit als een nieuw onderdeel goedkeuringskaarten in de tabel approvals zet naast TaakKoppeling of AppsKoppeling.
---
1. Zet in elke goedkeuring een eigen `tool_name` en bewaar `actie.soort` in `payload_json`.
2. Laat elke `goedkeur()` alleen werken als `info.actie.soort` bij dat onderdeel hoort; anders `behandeld: false` teruggeven zodat een andere koppeling de kaart kan afhandelen.
3. Wacht altijd op `toestemmingen.geefJa(id, { bron: 'klik', nu })` en daarna `toestemmingen.gebruik(id, actie, nu)`; voer nooit direct uit.
4. Test: zonder klik verandert er niets, een `bron: 'tekst'` ja wordt geweigerd en na Nee blijft de lijst leeg.
5. Test ook dat een goedkeuring van het ene onderdeel niet per ongeluk door het andere wordt opgegeten.

_Geschreven door particle, nagekeken door gemini-licht._
