# Werkploeg — geïsoleerde dashboardcomponent

**Status:** concept/front-end integratie-eenheid, niet gemount, geen echte telemetrie, geen bevoegdheidsclaim of verzendactie. De Softwarefabriek is de bovenliggende werkplek. Aparte core en bevoegde launcher-montage blijven aparte PR's. Gebruiker ziet managers (maximaal twee door bron aangewezen) apart in sobere pak-avatar, workers als gelijkwaardige collega's met verschillende aantoonbare sterktes/capabilities en per toestel beschikbaarheid. Geen model hoger rangschikken op provider/land of willekeurige punten.

## Schermen
- Compacte NL werkbank: overzicht, toestelfilter, projectfilter, zoekbox; betrouwbare bronstatus, laatste echte snapshot en expliciete offline/onbekende toestand. Geen pulsanimatie als bewijs van werk.
- Managers: maximaal twee gelijkwaardige stoelen, eigen opdrachten/review/dispatch/handover en bronstatus, lege stoel zegt “Niet bevestigd”. Geen managerrechten door dit UI-onderdeel toegekend.
- Uitvoerders: gelijke kaartbreedtes en typografie, rustige status en sterktes; per werkende instantie/toestel zien wat bewezen draait, project/taak, heartbeat, quota/terug beschikbaar indien werkelijk bekend. Geen claims uit activiteit alleen.
- Werkstroom: wachtrij, geblokkeerd, nakijken, overdracht en huidige uitgifte. Toon onzekerheden, ontbrekende bron en stale heartbeat expliciet. Blokkerende reden en veilige vervolgstap uitsluitend uit contract; geen autonome dispatch/review/merge in UI.
- Windows/PC: dark rail/matte oppervlak, brede werkbank met twee managers boven korte werkstroom, gelijke workers in responsive cards. Android 360/390: één kolom, labels en keyboard/touch targets, filters inpassen; gebruik echte focus, geen horizontale pagina-scroll, geen animatie als statusindicatie.
- Gegevens en display uitsluitend via gecontroleerde lokale core-contract boundary; nooit prompts, API-keys, credentials, echte computernaam, email, private repo path, installatielijst of logs in repo. Testdata is generiek fictief en wordt nooit automatisch als live weergegeven. Geen netwerk, polling, kosten, providerdispatch of persistentie in deze component.

## Scope / acceptatie
Eigen map `launcher/werkploeg-ui/` getest met pure projectie en synthetic DOM-fixtures; geen mount van code, geen bestaande launcher-HTTP/CSS/index, gallery, updater of workflow wijzigen. Core-contract en UI apart reviewen. Echte live data vereist bewezen adapter + runtime integratie; screenshots, Windows/Android runtime, heartbeat/quota zelf en dispatch worden hier niet geclaimd. Rollback: deze nieuwe geïsoleerde bestanden verwijderen. 
