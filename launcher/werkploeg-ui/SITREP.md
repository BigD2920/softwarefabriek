# SITREP in de Werkploeg — read-only
Deze module sluit aan op de bestaande Werkploeg-tab. De enige bron voor scores,
bijdragen en peer-reviews blijft **docs/sitrep/sitrep.json**, gegenereerd door
scripts/sitrep.mjs. De module bezit geen ledger, schrijft geen review en start
geen AI, opdracht, netwerkverzoek of apparaatverbinding.

- Schema v1, maximaal 512 KiB UTF-8; volledige relevante projectie of expliciet
  onbeschikbaar. Alleen score-, bijdrage-, review- en fair-scorevelden worden
  getoond. Onbekend is N/B, geen nulscore. Geen link of HTML uit de bron geopend.
- Momentopname generatedAt en fair.factsAt zijn zichtbaar. De UI noemt feiten
  ouder dan 48 uur verouderd (weergavedrempel, geen officiële scoreberekening).
  Peerlabels komen uit SITREP; GitHub-review-labels bewijzen hier geen
  AI-identiteit of live status. Fair-status/laatste PR worden niet als actief
  weergegeven.
- Rolvoorstellen zijn expliciet afgeleid van werkwijze/agenten.md en
  werkwijze/5-managers.md (30-12-2026), geen gemeten capaciteiten of actuele
  installatie. Code/review kunnen ook historisch SITREP-bewijs hebben; research
  en ontwerp worden niet uit algemene cijfers gegokt. Ontwerp toont o.a.
  Gemini/Google AI Studio als voorstel, ook zonder score. De twee vaste
  managerzetels worden altijd getoond; de interim-notitie is historisch.
- Werkelijke machine, aanwezigheid, limieten en dispatch blijven uitsluitend
  bij de afzonderlijke geverifieerde Werkploeg-waarneming. Deze module levert
  geen fabricage van "actief".

Native mount-contract: bundel sitrep-kern.mjs, sitrep-weergave.mjs,
sitrep.css en exact de openbare canonieke SITREP-momentopname. De host kan
de bron vooraf valideren via leesSitrep(raw), dat een frozen projectie of
null teruggeeft. Monteer monteerSitrep(root,{snapshot: raw, inventory: optioneleInventaris}); bij wisselen
van tab view.destroy(). CSS is scoped op .sf-sitrep.

Test: node --test launcher/tests/werkploeg-sitrep-kern.test.mjs launcher/tests/werkploeg-sitrep-weergave.test.mjs.
Browser/native integratie en echte toestelstatus worden buiten dit geïsoleerde
contract getest. Geen verandering aan bestaande dashboard, native packager of
canonieke SITREP-publicatie.


Optionele toestelbron (pas meeverpakken na goedgekeurde merge van de eigen
bron-PR): werkwijze/toestel-inventaris.json, schema v1, maximaal 32 KiB UTF-8.
leesToestelInventaris(raw) geeft gevalideerde projectie of null. De twee
waarnemingen tonen aantallen toen geresolveerde commando's, geregistreerde
sessies, tijdprecisie en eventueel één historisch verzendbewijs. De aantallen
worden niet als huidige installatie of actieve AI's gepresenteerd; iedere
sessiestatus is uitdrukkelijk toen waargenomen, beschikbaarheid onbekend, geen
precies quotum/resultaat/facturering. De prijsbron-URL wordt niet geprojecteerd.
Ontbrekende/ongeldige bron toont een lege eerlijke toestand, geen fictieve
apparaten. De bron-test wordt expliciet overgeslagen zolang de afzonderlijke
goedgekeurde bron ontbreekt; synthetische schema/DOM-tests blijven actief.
