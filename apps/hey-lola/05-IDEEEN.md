# Hey Lola — ideeën

Datum: 28-12-2026. Niets hier is verplicht. Kies wat je goed vindt.
Labels: **mijn mening** = wat ik zou doen. **moeite** = S (uurtje werk), M (dagdeel), L (dag of meer).

## Al beslist (28-12-2026)

Zie `BESLISSINGEN.md`. Kort: naam Lola / "Hey Lola" · aparte app in `apps/hey-lola/` in de publieke repo van The Council · telefoon erbij, na de computer · sneltoets als noodoplossing · twee beste AI's van dat moment vullen de stoelen als de managers weg zijn, bij voorkeur van verschillende providers · desktop maatje keeshondje (later) · eerst functioneel, dan mooi.

## Alvast gekozen in het plan (vind je iets anders, zeg het)

1. **Eén nieuwe app, niet The Council ombouwen.** (mijn mening: ja — jij bent de oude beu, en een schone start is sneller klaar)
2. **Eigen klein scherm in de browser** in plaats van Open WebUI of Pipecat. (mijn mening: ja voor versie 1; later kan het groter)
3. **Lokale spraak-naar-tekst als hoofd**, Groq als terugval. (mijn mening: ja — gratis, privé, geen daglimiet)
4. **Twee stoelen + invaller uit de Citrep.** (jouw idee, zo uitgewerkt)
5. **Managers via hun eigen CLI met jouw abonnement**, niet via betaalde sleutels. (mijn mening: ja; wel eerst testen of het mag en werkt)

## Ideeën voor de managers

- **Pingpong-plan (S):** stoel 1 maakt een plan, stoel 2 mag het in 3 regels bekritiseren en aanvullen, dan gaat het naar de workers. Meer kwaliteit voor weinig manager-tegoed.
- **Zuinige modus (S):** knop "zuinig" — dan geen denktank, geen achtergrondrondjes, en managers alleen voor echt riskant werk. Handig als je bijna op bent.
- **Manager-terug-melding (S):** Lola zegt "Claude is er weer" als een manager uit de cooldown komt. Zo weet je dat je weer kan leunen op de kwaliteit.
- **Werkbriefje (S):** na elk groot werk laat Lola 1 regel achter in het geheugen: wat gedaan, wat klaar. Zo weet je volgende keer waar je stond.
- **"Wat heb je gedaan?" (S):** stemvraag die de laatste taak en stappen in gewone taal uitlegt.

## Ideeën voor de Citrep

- **Promotie en degradatie (S):** de top 2 van de Citrep krijgen vaker een taak; de onderste 2 alleen als het rustig is. Zo worden de beste AI's vanzelf de vaste workers.
- **Categorie "Nederlands" extra zwaar (S):** jij praat Nederlands; een AI die slecht Nederlands geeft, zakt dan sneller.
- **Beoordelaar-wissel (S):** elke week moet een beoordelaar ook eens een andere taaksoort beoordelen, zodat een AI niet "vriendjes" wordt van één onderwerp.
- **Ranglijst in één oogopslag (S):** kleine balkjes met de top 5, niet een lange tabel.
- **Eerlijkheidsregel (S):** laat op het scherm staan: "aantal oordelen" naast elke score. Een score uit 5 oordelen is nog zwak.

## Ideeën voor stem en "Hey Lola"

- **Twee waakwoorden (M):** "Hey Lola" voor een gesprek, en een kort commando als "Lola, stop" om direct te stoppen.
- **Stemcommando's (S):** "langzamer", "sneller", "herhaal", "stop", "stil" — kleine vaste woorden die de router direct herkent.
- **Fluistermodus (S):** als de microfoon heel zacht geluid hoort, zeg je "Lola, zachter". Handig 's avonds.
- **Stille tweede kans (S):** als het waakwoord twijfelt, laat het scherm heel licht knipperen; jij klikt of zegt nog eens.
- **Begin met een sneltoets (S):** zet de sneltoets op dag 1 klaar. Dan kun je altijd beginnen, ook als het waakwoord nog niet werkt.

## Ideeën voor het dagelijkse leven

- **Ochtendgroet (M):** "Goedemorgen Lola" → agenda + open punten + weer in 30 s.
- **Dagboek (S):** aan het einde van de dag 3 regels: waar je mee bezig was, wat af is, wat morgen.
- **Notitie in één zin (S):** "Onthoud dat …" werkt al via het geheugen. Later ook "wat heb ik onthouden over X?".
- **Wekker (S):** "Hey Lola, wek me om 7 uur" → geluid + stem. Lokaal, geen Google nodig.
- **Pauze (S):** "Lola, wees stil tot 9 uur" — waakwoord uit tot dan.

## Ideeën voor zuinig en veilig

- **Nooit stil vallen (M):** voor elke veelgebruikte gratis AI een reserve op een andere plek. Als alle chat-AI's op zijn, doet de lokale spraak nog steeds de omzetting en zegt Lola netjes wanneer het weer kan.
- **Onthoud de fout (S):** als een AI-limiet verloopt, schrijf de echte limiet die de provider teruggaf in `providers.yaml` met datum. Zo worden de grenzen vanzelf juist.
- **Proefronde per week (S):** één klein rondje per week dat controleert of alle gratis sleutels nog werken, en toont het op het scherm.
- **"Lola, wat kan je?" (S):** stemvraag die kort vertelt wat er werkt en wat niet (handig bij twijfel).
- **Bewaartermijn (S):** gesprekken na 30 dagen automatisch wissen, tenzij je ze vastzet. Idee, geen regel van jou.

## Later (fase 7 of verder)

- Eigen venster in plaats van browser (Tauri).
- Echt gelijktijdig praten en onderbreken (Pipecat/LiveKit).
- Gsm-app.
- Mail lezen en antwoorden opstellen (versturen pas na jouw klik).
- Samen met andere AI's brainstormen over dit project: een map `ideeen/` in de repo, zoals je bij The Council deed.
- Kleine leerlus: wanneer een antwoord werd afgekeurd, bewaar het als voorbeeld voor de jury ("zo moet het niet"). Niet om modellen te trainen, wel om betere juryvragen te maken.
- **Desktop maatje: een keeshondje** (beslist 28-12, taak T7.1). Reageert op wat Lola doet: denkt, praat, wacht op jouw klik, klaar. Stijl/foto's volgen van de eigenaar. Eenvoudige getekende versie tot dan.

## Nog te testen (geen beslissing van de eigenaar nodig)

1. Werken `claude` en `agy` headless met de login van de eigenaar en mag dat?
2. Lukt "Hey Lola" lokaal betrouwbaar? Zo niet: sneltoets (al beslist).
3. Wat kan de gratis Gemini API met beeld en video?
4. Kloppen de gratis limieten uit het Gemini-rapport nog?
