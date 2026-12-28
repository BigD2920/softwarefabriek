# Dossierbijdrage gsm-app — opencode-v2
Datum: 2026-12-28 · Bekeken: 5964a32 · Rol: onderzoeker (met een korte reken-notitie)
Bronnen gezocht op 28-12-2026. Alle cijfers zijn schattingen van derden of anekdotes, geen eigen metingen.

## Idee 1 (mijn beste): Gewoonte-tracker zonder abonnement

- **Voor wie, en welk probleem:** mensen die 3 of meer gewoontes willen bijhouden en geen €10–12 per maand willen betalen. Ze lopen vast op gratis limieten (3 gewoontes), betalen voor export en betalen voor sync.
- **Bewijs dat mensen het willen (link):**
  - [r/Habits — "Apps to track habits?" (18-08-2026)](https://www.reddit.com/r/Habits/comments/1vs27ji/apps_to_track_habits/): vrager wil minstens 3 gewoontes, een github-grid en sync; "TickTick: any useful stats is premium", "HabitKit: I need to pay to export the data". Een antwoorder: "your options shrink fast" (3+ gratis + gratis sync + grid bestaat bijna nergens).
  - [r/apps — "Every single app wants $10/month now and I'm losing my mind" (23-01-2026)](https://www.reddit.com/r/apps/comments/1qkr6z1/every_single_app_wants_10month_now_and_im_losing): "tried a habit tracker last week and they wanted $12/month just to track more than 3 habits".
  - [r/ProductivityApps — "How much would you actually pay for a habit tracking app?"](https://www.reddit.com/r/ProductivityApps/comments/1tl0k2h/how_much_would_you_actually_pay_for_a_habit_tracking_app/): "a subscription for a habit tracker seems preposterous to me. One time fee, and anything over 10$ for habits is just laughable."
  - [r/ProductivityApps — "I got tired of paying subscriptions just to track my habits…" (19-01-2026)](https://www.reddit.com/r/ProductivityApps/comments/1qgwiak/i_got_tired_of_paying_subscriptions_just_to_track): paywall, zwakke widgets, geen "waarom miste ik"-notitie.
  - [r/productivity — "REAL free habit tracker you can recommend to me?" (21-09-2026)](https://www.reddit.com/r/productivity/comments/1wlytc0/real_free_habit_tracker_you_can_recommend_to_me): de enige echt gratis aanrader is Loop Habit Tracker (Android-only, geen sync). Dat is precies het gat: gratis sync en export.
  - Algemene trend: [AppSigma analyse van 1,16 miljoen App Store-reviews (21-09-2026)](https://appsigma.io/blog/app-store-reviews-data-study): prijs en paywalls in 195.188 reviews, meer dan alle bugmeldingen samen (186.464), en in 35% van alle negatieve reviews.
- **3 concurrenten, prijs en grootste klacht (link):**
  - **Loop Habit Tracker** — gratis, open source, alleen Android, geen sync. Klacht: geen sync/cloud ([r/Habits-comment](https://www.reddit.com/r/Habits/comments/1vs27ji/comment/p9xsxm7/)).
  - **Habitify** — gratis plan met 3 gewoontes, sync ja ([r/Habits-lijst](https://www.reddit.com/r/Habits/comments/1vs27ji/apps_to_track_habits/)). Klacht: gratis limiet van 3 gewoontes.
  - **HabitKit** — 4 gewoontes gratis, sync en export betalend (zelfde lijst). Klacht: betalen om te exporteren / te synchroniseren.
  - **Eerlijk gezegd:** de prijzen in euro's en de winkelteksten heb ik niet in Google Play nagekeken. De grootste klachten komen uit de Reddit-draden hierboven, niet uit een gestructureerde review-analyse van deze drie apps.
- **Wat onze app beter doet:** één eenmalige aankoop, onbeperkte gewoontes, gratis export, offline-first met optionele gratis sync zonder account, github-grid, en een korte "waarom miste ik"-notitie.
- **Hoe ze geld verdient:** eenmalige aankoop via Google Play (schatting €6,99–9,99). Reken-notitie: bij €6,99 en 15% Play-commissie (aanname, niet nagekeken) houd je ±€5,94 over; **€50 per maand vraagt dus ±9 verkopen per maand**. Daar komen nog de eenmalige $25 inschrijving en de 12 testers/14 dagen bij (staan in het voorstel).
- **Hoe mensen ze vinden zonder betaalde reclame en zonder spam:** ASO op "habit tracker zonder abonnement / one-time / no ads / gratis sync"; in r/Habits en r/ProductivityApps alleen antwoorden waar iemand er expliciet om vraagt en volgens de subregels (geen linkdumping); het gratis PWA-voorbeeld als eerste antwoord op zo'n vraag.
- **Eigen tijd per week als ze af is:** ±1–2 uur (bugfixes, Play-review, antwoorden).
- **Risico's:** drukke markt (de r/Habits-lijst telt tientallen trackers), Loop is gratis. Alleen winnen als "eenmalig + gratis sync + export" echt klopt en de app vindbaar is.

## Idee 2: Verjaardags- en herinneringen-app zonder advertenties

- **Voor wie, en welk probleem:** mensen die verjaardagen en jaarlijkse data willen onthouden; hun huidige app overspoelt hen met advertenties.
- **Bewijs dat mensen het willen (link):** [Shotmatic-analyse (16-11-2026)](https://shotmatic.app/blog/everyday-problems-apps-solve-badly) bekeek 321 recente reviews van "Birthday Reminder & Countdown" (10.213 beoordelingen, 4,69): 39% is 1–2 sterren en de grootste klacht is **advertenties (69 van 126 lage reviews)**. Ook AppSigma hierboven: advertenties zijn de tweede klacht overall.
- **3 concurrenten, prijs en grootste klacht:** nog niet nagekeken. Alleen de #1-app uit de Shotmatic-tabel is bekend (gratis met advertenties; klacht advertenties). Dit idee is dus een **startpunt**, geen uitgewerkt voorstel.
- **Wat onze app beter doet:** offline, geen account, geen advertenties, eenmalige aankoop, verjaardagen + leeftijd + notities.
- **Hoe ze geld verdient:** eenmalige aankoop (schatting €2,99–4,99).
- **Hoe mensen ze vinden zonder betaalde reclame en zonder spam:** ASO op "birthday reminder no ads / zonder advertenties"; antwoorden in vragen over verjaardags-apps.
- **Eigen tijd per week als ze af is:** minder dan 1 uur.
- **Risico's:** lage prijs, veel gratis alternatieven; bewijs komt uit één secundaire analyse.

## Idee 3: Offline "adulting"-utility (voorraad, herinneringen, bonnetjes) met eenmalige aankoop

- **Voor wie, en welk probleem:** mensen die voorraadkast, refills, basisbudget en bonnetjes willen bijhouden zonder account en zonder abonnement.
- **Bewijs dat mensen het willen (link):** [r/iosapps — "Rant: Simple iOS apps are all subscriptions now…" (09-04-2026)](https://www.reddit.com/r/iosapps/comments/1sgpbuu/rant_simple_ios_apps_are_all_subscriptions_now): "I would happily pay a one-time fee for a clean, offline app that does one job well"; de gratis versie is "a demo with hard limits, like 10 items or 3 scans".
- **3 concurrenten, prijs en grootste klacht:** nog niet nagekeken.
- **Wat onze app beter doet:** één klus goed, offline, geen account, geen meldingen die als social media voelen, eenmalige aankoop.
- **Hoe ze geld verdient:** eenmalige aankoop (schatting €4,99–7,99) of een bundel van twee mini-apps.
- **Hoe mensen ze vinden:** ASO op "zonder abonnement / offline / no account"; de thread hierboven laat zien dat de vraag er is.
- **Eigen tijd per week als ze af is:** ±1 uur.
- **Risico's:** "adulting" is breed; pas kansrijk als we één taak kiezen (bv. alleen voorraad/refills). Bewijs is één anekdote.

## Wat zekerheid geeft over alle drie

- [GetJustGo — 994 Play Store-apps gescand (18-04-2026)](https://getjustgo.com/play-store-enshittification): #1 klacht is een paywall op eerder gratis functies; #2 agressieve advertenties; gebruikers zeggen expliciet dat ze eenmalig willen betalen om advertenties te verwijderen.
- [r/androidapps — 771 reviews van schermtijd-apps (09-11-2026)](https://www.reddit.com/r/androidapps/comments/1xroekn/i_read_771_reviews_of_android_screentime_apps_the/): abonnement te duur (35), gratis versie nutteloos (30), blokkade te omzeilen (22), wil eenmalige aankoop (9). Die richting (app-blocker) heb ik **niet** als idee opgenomen: Play-beleid voor toegankelijkheidsrechten en de technische moeilijkheid maken dat ongeschikt voor "bijna volledig automatisch".
- [r/iosapps — "Why is it so hard to find a simple app without a subscription?" (03-11-2026)](https://www.reddit.com/r/iosapps/comments/1xn3nm0/why_is_it_so_hard_to_find_a_simple_app_without_a/): één aankoop voor een simpele utility; "for a simple utility I'd happily pay once".

## Wat ik niet heb nagekeken

- De 3 concurrenten per idee met echte winkelprijzen en een gestructureerde steekproef van hun recente 1–2-sterrenreviews.
- Of een eenmalige aankoop op Google Play voor deze niches echt genoeg oplevert (de RevenueCat-cijfers in het voorstel gaan over abonnementen).
- De PWA-naar-Play-route en de 12-testersregel: die staan in het voorstel met bron en heb ik niet opnieuw geverifieerd.
- Reddit-draden kunnen door ontwikkelaars zelf zijn gestart (sommige promoten hun eigen app); de klachten zelf zijn wel van gebruikers.
