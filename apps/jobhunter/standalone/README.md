# JobHunter — standalone native preview

Afzonderlijke Windows- en Android-app-identiteit in bestaande JobHunter-map. Gebouwde lokale UI, geen webadres-wrapper of externe WebView-login. Hergebruikt de actuele eigenaar-kaarten, vier thema's en zoek-/vergelijklogica. Deze preview werkt standaard **ontkoppeld**. Gebruik uitsluitend de expliciet gemarkeerde, fictieve demonstratie totdat aparte native OAuth-registraties en een private Apps Script API-executable veilig zijn geprovisioneerd en getest. Geen echte data, geen credentials, geen extra Google-rechten, geen trackerwrites. Bestaande private webapp blijft ongewijzigd.

Doel van dit PR: echte native buildartefacten, lokale native levenscyclus, veilige read-only IPC en vier onderscheidende layouts. Zie de afzonderlijke native OAuth/distributie-audit voor de nog noodzakelijke machtigingen en tests. Geen automatische productie-installatie, release of merge.
