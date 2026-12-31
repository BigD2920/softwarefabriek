# JobHunter — visuele fidelity en native acceptatie (A–D)

**Status: voorstel voor aparte implementatie-PR; geen bouw- of productiegoedkeuring.** Behoud de beveiligde eigenaar-only leesbron, alle bestaande gevalideerde functies en de goedkeuringsgrenzen. Deze afspraak is geen reden om de webversie opnieuw te publiceren, OAuth-scopes te verruimen, echte sollicitaties af te wijzen of te versturen. De referenties zijn statische synthetische concepten, geen werkende app, exacte meetbestanden of licentieclaim.

## 1. Bron van waarheid en diagnose

Visueel gecontroleerd op basis van de originele, volledige repo-PNG's uit [#630](https://github.com/BigD2920/softwarefabriek/pull/630), vastgezet op commit [34ee1077](https://github.com/BigD2920/softwarefabriek/commit/34ee1077641cd6179dd86d5a331ec5b52c4ffdef). Zie ook de bijbehorende manifests; geen nieuw beeld nodig. Gebruik deze bestanden bij de review, niet de miniatuurkleuren in de huidige thema-instellingen.

| Richting | Exact referentiebeeld (niet als UI-achtergrond gebruiken) | SHA256 |
| --- | --- | --- |
| A Folio Focus | [1673 × 940](https://github.com/BigD2920/softwarefabriek/blob/34ee1077641cd6179dd86d5a331ec5b52c4ffdef/docs/design/templates/jobhunter/r02-01-folio-focus/v1/reference.png) | `ee15200b109a33d50f822de0f5e5b258614b09165b7bbf5e07329baf1f410c69` |
| B Signal Terminal | [1673 × 940](https://github.com/BigD2920/softwarefabriek/blob/34ee1077641cd6179dd86d5a331ec5b52c4ffdef/docs/design/templates/jobhunter/r02-02-signal-terminal/v1/reference.png) | `5d506528055ef15eec11ddaa64821a51aba1b958c97ebf023fecde310034353c` |
| C Nordic Lola | [1717 × 916](https://github.com/BigD2920/softwarefabriek/blob/34ee1077641cd6179dd86d5a331ec5b52c4ffdef/docs/design/templates/jobhunter/r02-03-nordic-lola/v1/reference.png) | `f3782cdc2cbbc655231d79422e4e63785bdaada66a12a63fbcd2f95327966505` |
| D Lounge Ink | [1672 × 941](https://github.com/BigD2920/softwarefabriek/blob/34ee1077641cd6179dd86d5a331ec5b52c4ffdef/docs/design/templates/jobhunter/r02-04-lounge-ink/v1/reference.png) | `8c8e3d7f11e26967ee1c8994a9a6a5c88371974b0bcc475ff9e56eb09cb8ae63` |

De web-v3 van [#643](https://github.com/BigD2920/softwarefabriek/pull/643), merge `490f6509132f8231df03aaf85802decbc061c3e8`, is qua functies verbeterd, maar ziet er ook bij een correcte installatie nog anders uit:

- `apps/jobhunter/server/eigenaar/bouw.cjs` hergebruikt de legacy `kaarten.html/css/js` en injecteert presentatie via regex: geen nieuwe app-shell. `.k-grid` blijft op PC 2 kolommen kaarten, detail vervangt de hoofdinhoud. Referenties tonen juist één kaartlijst **naast** een blijvend lees-/detailpaneel.
- `thema.cjs` voegt 64px-rail en kleuren/radius/heading toe, maar navigatie opent details-elementen en scrolt naar secties; geen actieve hoofdbestemming. Filters en instellingen bezetten navigatieplekken van Favorieten en Vergelijken. C gebruikt Georgia in plaats van de duidelijke sans uit het beeld. D gebruikt donkerpaars in de hele inhoud in plaats van warm crème met uitsluitend aubergine chrome. A mist folder-tab silhouet en apart ochre navigatie-accent.
- `vinden.cjs` plaatst zoekopdracht, uitleg, reset én vergelijking (zelfs leeg) boven filters, historie en vacatures. Instellingen staan vooraan in het hoofdscherm. Dit is een gestapelde beheerpagina, niet de compacte werkruimte uit de beelden. De aparte, volledige regel “Privé · Alleen lezen · Echte tracker, geen voorbeeldgegevens” kan een kleine altijd-zichtbare pill worden zonder de betekenis te verliezen.
- De geselecteerde beelden hebben echte visuele hiërarchie (grote paginaheading, compacte metadata met iconen, herkenbare geselecteerde kaart, score/status aparte tokens, detailtabs). De huidige kaarttekst heeft reisband plus generieke chips, veel herhaalde randen en dezelfde interacties in alle thema's. Een kleurwissel, cache wissen of browser opnieuw laden kan dit niet oplossen.

Dit is een broncode- en referentiebeeldaudit; geen actuele screenshots met privédata, geen claim over welke live build de eigenaar op een bepaald moment ziet. De v3-functionaliteit en regressietests blijven de functionele baseline.

## 2. Eén native componentmodel, vier herkenbare thema’s

Bouw één nieuwe presentatieshell of gedeelde platformcomponenten vanuit dezelfde geteste domeinlogica. Niet vier applicaties; niet de mockup als screenshot-image; geen browseradresbalk/Apple statusicoontjes uit de concepten namaken. Windows en Android krijgen echte app-window/OS-statusbalk, terugnavigatie en installatie/updates als afzonderlijk aantoonbaar werk. Een WebView-wrapper zonder deze platformcriteria is geen bewijs van een volwaardige native app.

**Desktop (>=1200 logische px/dp):**

- Eén vaste donkere rail, breedte 72 (A/C), 88–96 (B/D met tekst indien passend), verticale iconen 24 met interactiegebied 48. Logo bovenaan, Vacatures/Favorieten/Vergelijken/Geschiedenis (vier bestemmingen), instellingen onderaan met tandwiel. Actieve bestemming heeft vorm, kleur én toegankelijk label. Niet laten scrollen naar verstopte details-secties. Geen dubbele horizontale navigatie uit B nodig.
- Header hoogte 64, merk links, Alleen lezen pill rechts of naast paginatitel, iconen zoek en verversen uitsluitend als die acties bestaan. Geen niet-werkende bel of profiel uit mockups. Beschikbaarheidsfout als compacte status, blijvende duidelijke melding offline/verbinding verloren, nooit vals “Gelijk”.
- Main padding 24–32, titel Vacatures 38/44 (A/D serif, B/C sans); toolbar direct eronder: zoek (functie/bedrijf/gemeente), filter, sortering, teller, vergelijkingbadge als 1–2 geselecteerd. Compacte labels/help, geen volledige uitleg-box. Filterpop-over of toegankelijk zijpaneel; reset zichtbaar zodra actief. Nooit valse 42 vacatures uit mock.
- Onder toolbar 52:48 master/detail met 20–24 tussenruimte of 1px scheiding. Lijst minimaal 420, detail minimaal 440 op 1280; beschikbare breedte fluid. Elke paneel scrolt onafhankelijk, selectie behoudt lijstscroll. Eerste geldige kaart in synthetische preview geselecteerd; productie kan zonder selectie beginnen met een rustige instructie. Geen selectie-autorisatie impliceren.
- Bij 720–1199: compacte rail 64, één lijstpaneel + volwaardig overlay/detailpaneel met terug; indien 2 pane minima passen, mag split-view. Geen tweekoloms raster van losse kaarten. Bij 720 of smaller: bottom nav, geen horizontale scrol.
- Resultaatkaart (desktop ongeveer 132–184 hoog, content bepaalt definitieve hoogte), 16–20 padding, gap 12; titel 22–26/1.15 semibold/bold, bedrijf/gemeente 14–16, metadata 14, score 16–22; title wraps i.p.v. afkappen. Score rechtsboven als “4/5” en label “Score” waar nodig, echte schaal (5,10,100). Geordende iconen: locatie, klok/reistijd, loon, kalender/deadline. Status onderaan als pill met tekst, compare in rechterhoek, favorite ster (alleen als functie werkt), kleine afwijsoptie in reserved actiezone. Hele kaart is een toegankelijk selectievlak; aparte knoppen stoppen selectie-event en hebben eigen labels.
- Detail blijft rechts: titel + bedrijf, score en bekende metadata, echte tabs Conceptbrief/Geschiedenis, leesbaar briefvlak 16/1.55, breedte ongeveer 65 tekens. Tab focus/keyboard, echte inhoud of expliciete lege staat, een eventuele link pas in details met veilig openen en géén externe auto-navigation. Historie-rij met datum/actie, nooit fictieve tijd of afgeleid event. Nooit brieven of urls in vergelijking.
- Vergelijken heeft aparte bestemming én compacte actieve teller, geen lege vergelijkbox vóór vacatures. Twee gekozen actuele unieke vacatures naast elkaar; onbekend expliciet, verwijderen/wissen, focus terug. Favorieten is een echte bestemming zodra toegestane opslag bestaat, anders duidelijk uitgeschakeld met korte reden (geen fake ster-effect of tracker-write). Geschiedenis apart toegankelijk; instellingen alleen bij eigen bestemming/paneel, thema-voorbeelden daar.

**Android (360/390 dp, portrait, tablet idem fluid):**

- App header 56dp (logo/naam, kleine leesbadge en werkende acties), inhoud padding 16dp. Paginakop 28–32sp, toolbar één of twee compacte rijen, eventuele actieve chips scrollen alleen intern met toegankelijke weergave; geen verstopte horizontale pagina-scroll.
- Onder toolbar meteen eerste kaart en bij normale fontmaat tweede kaart zichtbaar zonder eerst door formulierpanelen te scrollen. Kaartpadding 12–16dp, gap 12, titel 20–22sp, metadata 13–14sp, score 16–18. Bij grotere fontmaat auto-height en meer regels; geen afgekapte kritieke tekst. Datum, gemeente/reistijd, loon/status altijd beschikbaar ook bij onbekend.
- Bottom nav vier gelijkwaardige bestemmingen Vacatures/Favorieten/Vergelijken/Geschiedenis: 64–72dp + systeem-inset, iconen 22–24dp en labels 12sp, target minimaal 48dp. Actieve selectie duidelijk. Instellingen bereikbaar via werkend overflow/tandwiel in header of nav-actie. Nav verbergt nooit laatste card/bottom action.
- Tap kaart naar detailpagina; systeemterug + zichtbare terugknop behouden zoekterm, positie, filters en selectie. Brief tabs, historie en lange tekst zonder overlappen. Vergelijk scherm toont twee kolommen wanneer leesbaar, anders per attribuut twee waardes in onder elkaar gegroepeerde rijen (geen zijwaartse scroll).
- Filters in bottom sheet of volwaardig scherm; afsluiten/Toepassen/Reset, voorspelbaar teruggedrag. Sortering direct herbruikbaar. Respecteer toetsenbord/insets/rotatie; geen hardcoded mockupstatusbalk, geen fixed-height tekst.

**Iconen en oppervlak:** één consistente lokaal ingebouwde vector-outline set, 24 viewbox, stroke 1.7–2, rounded joins/caps; korte tekstlabels of tooltips, niet uitsluitend kleur. Geen aankoop of externe iconen/fonts vereist: systeemlettertype voor interface; voor serif gebruik lokaal beschikbare/geïnstalleerde/meegeleverde legitieme serif (met bewezen licentie vóór distributie), Georgia op Windows als fallback, Android systeem-serif. Geen CDN, willekeurige externe afbeelding of private avatar. Mascot is één subtiele, generieke Keeshond-kop uit gekozen *richting* (niet doen alsof het exacte echte Lola-foto is). Maak een afzonderlijk eigen lokaal asset met bewezen herkomst wanneer licentie/toestemming duidelijk is. Tot dan een sober lokaal vectoralternatief, geen screenshotcrop zonder licentiereview. C/D maximaal 1 in merkheader, 32–40dp; A/B 0. Nooit in intro, kaarten, detail, loading of doppelte mascot. Geen “Hallo, ik ben Lola”-tekst.

## 3. Concrete kandidaat-tokens (ontwerpkeuzes, geen gemeten pixeldump)

Basisschaal logisch px/dp: 4, 8, 12, 16, 20, 24, 32, 40, 48; basis body 16/1.45, meta 13–14/1.4, captions minimaal 12/1.4, focusring 2px + offset 2–3, icon 20/24. Interactietarget 44×44 CSS/48×48 dp Android; op desktop eveneens liefst 44. Decoratieve randen 1px; geselecteerde rand 2px; geen dikke dubbele rand. Rustige schaduw alleen bij A/C kaart of detail (0 3px 12px met 6% opacity), blur/gradient niet nodig. Contrast van decoratieve border hoeft niet als interactieve affordance te dienen; geef besturing, focus en kaartselectie een zichtbare contrastrand. Geen bewegende mascotte of achtergrond.

| Token | A Folio | B Signal | C Nordic | D Lounge |
|---|---|---|---|---|
| canvas | #F8F3EB | #171B1F | #F7F5ED | #FCF1E8 |
| surface | #FFFAF1 | #22272D | #FFFCF5 | #FFF7EF |
| text | #241C18 | #F3F5F6 | #1E2C24 | #291B25 |
| muted | #67584D | #BAC3CA | #536055 | #6A515D |
| accent | #A33D24 | #FF9134 | #315D47 | #842A49 |
| accent text | #FFFFFF | #1B150E | #FFFFFF | #FFFFFF |
| rail/header chrome | #1D2122 | #12171A | #192E23 | #2D1426 |
| rail ink | #F9F5ED | #F3F5F6 | #F5F8F0 | #FFF3EB |
| rail active | #F6AD27 | #FF9134 | #DDE8D2 | #F7A9B7 |
| selected bg | #F9EEDF | #2C2926 | #EEF1E4 | #F8DEDE |
| decorative line | #D5C6B4 | #626B74 | #B7C2AE | #D6B9BD |
| radius surface/card | 10/8 (folder tab) | 10/8 | 16/12 | 16/12 |
| typography | editorial serif titles | bold sans, mono brief or data accents | clean bold sans | bold italic serif titles, plain UI |

Contrastberekening voorgestelde kleuren (WCAG-relatieve luminantie; niet gelijk aan volledige toegankelijkheidsreview): per A/B/C/D normale tekst op canvas 15.16/15.83/13.35/14.78:1; muted op surface 6.56/8.41/6.46/6.72:1; accent op surface 6.21/6.70/7.35/8.22:1; accenttekst op accent 6.46/8.06/7.53/8.72:1; rail active op rail 8.45/8.04/11.36/9.13:1. Verifieer werkelijk gerenderde states inclusief disabled, hover, chips en focus afzonderlijk. Statuspalet licht: `#285F45` op `#E5EFDC` (Open), `#805207` op `#F7E5CB` (Wacht/Concept), `#9D2C28` op `#F9DCDA` (Afgewezen indien echt bekend). Donker B: groen `#77D9A1`, amber `#F7CE77`, rood `#FF8C86` op donkere chip `#30373E`. Altijd tekst + eventueel symbool, nooit status puur kleur/icon.

**Signature per thema:**
- A: papierachtige folders; maak folder-tab als eenvoudige decoratieve vector/CSS contour boven de kaart (12 px hoog, 35% breed), geen overlappend tekstdeel. Warm lichte header én werkruimte, terracotta geselecteerde kaart/score en tabunderline; apart ocher rail highlight. Serif titel en brief, sans metadata, geen mascot.
- B: vrijwel zwarte matte werkruimte, opvallend oranje geselecteerde kaartrand; compact bold sans, monospace uitsluitend korte datavelden/brief als leesbaar, scorebadge oranje normale/groen beste bekende score met getal. Geen mascot; geen matrix-animatie, geen neon.
- C: lichte crème werkruimte, donkere forest rail en zachte sage pill/selected border. Sans bold (geen Georgia). Eén kleine grijze generieke Keeshond in merkheader. Vriendelijke pilltabs en ronde kaarten, rustig en niet speels.
- D: **licht** warm crème werkvlak (geen algemene dark mode); donkere aubergine rail én header, blush geselecteerde kaart en railactive, burgundy score/tabunderline; grote bold italic serif heading, plain sans voor metadata. Eén kleine Keeshond in header, niet tweede in intro. Geen extra illustraties.

## 4. Functionaliteit, state en veilige grenzen

Behoud exact geverifieerde domeinregels van #643: accent-/hoofdletterongevoelig zoeken, max twee unieke actuele records vergelijken (onbekend onderaan, geen valse afleiding), deadline alleen eenduidig, score op bekende schaal; historiek, maildetail en read-only label. Lege/loading/error/offline toestanden en “geen resultaat” zijn echte schermen. Geen tracking-/persoonlijke gegevens in testartefacts, code, externe AI, foto's, logs of screenshots. Shared UI component neemt pure data en capability-bound handlers, nooit privédata in CSS, previews of ontwerpassets.

De afwijsvraag van eigenaar als toekomstig ontwerp: rustige kleine X/meer-optie per kaart, target >=44/48; tap opent pop-over (desktop) of compacte bottom sheet (mobile): “Te ver”, “Loon te laag”, “Niet interessant”, “Anders” met eigen tekst, annuleren/sluiten en na eventuele bevoegde bevestigde write undo indien echt ondersteund. **Huidige leesrechten:** geen live write/approval/send, geen fake “Afgewezen”, affordance niet actief; in synthetische fixture mag lokaal alleen het componentgedrag worden bewezen met duidelijke demo-markering. Favorieten eveneens geen impliciete write: uitsluitend sessielokaal wanneer expliciet als zodanig gemarkeerd, definitieve opslag/sync pas aparte goedgekeurde implementatie. Geen automatische goedkeuring, verzending, tracking of credentialopslag. Een werkende sign-in, sync, updates, Android package en Windows installer vergen eigen release/security evidence.

## 5. Acceptance checklist (blokkeert claim “klaar”)

1. **A/B/C/D visuele screenshots:** synthetic fixture only, screenshots native content area zonder mockup-OS/chrome; Windows 1280×800 en 1440×900 op 100% en 125% scaling, Android 360×800 en 390×844 dp, tablet 768×1024, plus 200% tekst/zoom. Voor elk thema desktop en mobiel hetzelfde testdataset/state. Attach side-by-side exact referentiebeeld en gerenderde app, label build SHA, OS, toestel/viewport, schaal en theme-id. Minimaal twee onafhankelijke reviewers tekenen elke item af; geen automatische “pixel perfect” claim uit mockup.
2. **Structuur hard gate:** 4 echte nav-bestemmingen met current-state, desktop één lijst + vast detail naast elkaar bij >=1200, filters/instellingen niet als inleidende dozen, eerste kaart direct onder toolbar (desktop boven y=230 logisch px, mobiel boven y=205 bij normale fontmaat), geen lege compare-section. D lichte content, C sans, A folder-vorm/ochre rail, B donkere matte shell. C/D precies één of nul (placeholder zolang asset niet klaar) mascot; A/B nul. Geen begroeting, losse tweede mascot, niet-functionele bell. Per thema minstens typography, composition, accents en card shape expliciet gereviewd; alleen kleuren wijzigen faalt.
3. **Functionele gate:** zoek/filter/sort/reset, 2/2 vergelijking (3e geweigerd), clear/reload-sessiegedrag, selectie en terug, read-only, briefdetail/historie, onbekend/ongeldige deadline, fout/offline/empty/loading, long titles, duplicates. Reuse 57 v3 Node regressions; test op daadwerkelijke renderer naast logic-tests. UI-tekst en echte data nooit gemockt bij productieclaims. Theme-keuze mag als niet-gevoelige preference behouden, geen trackerrecords lokaal bewaren zonder goedkeuring.
4. **Accessibility gate:** WCAG 2.2 AA als productdoel: 4.5:1 normale tekst/3:1 grote tekst, 3:1 relevante bediening/focus; keyboard tab/shift-tab, Enter/Space, Escape/back; Windows Narrator en Android TalkBack handmatig; labels/rollen/current/expanded/status/live-region juist; geen focusverlies bij filter/refresh/back, focus terug na dialog; touch targets, system font scale, reduced motion, niet alleen kleur.
5. **Platform gate:** daadwerkelijke Windows installer/installed app launch, Android APK/App Bundle geïnstalleerd en apparaatlaunch; app-update/rollback apart bewezen, stand-alone zonder actieve desktop indien sync nodig en goedgekeurd; app-binaries geen geheime config/fixture/private data. App-identiteit, install/uninstall en foutmeldingen op beide platforms aantoonbaar. Geen browser-only/PWA als “native” rapporteren; pakket, signature/vertrouwen, versie en kanaal expliciet. Goede screenshots bewijzen nog geen app-uitrol.
6. **Security & release:** exact SHA van build, regressies en review; geen uitbreiding leesrechten, geen echte actie, geen secrets/logs, geen externe AI met privédata, geen embedded mockup/URL als productie-data; afzonderlijke bevoegde uitrol/deployment. Onbekend gedrag niet als werkend presenteren. Laat eigenaar als laatste A–D visueel vergelijken; toestemming voor designrichting betekent geen toestemming voor transacties, tracking of live uitrol.

## 6. Werkvolgorde zonder overlap

- Eerst gemeenschappelijk shell/route-state + dataloze synthetic fixture en screenshot-harness; bestaande logica/owner backend intact.
- Daarna card/detail/filter/compare/favorites-capability componenten, vier tokens + theme-specific signatures, toetsenbord/toegankelijkheid.
- Onafhankelijk Windows/Android package- en runtimewerk; native screenshots pas na echte build. Houd backend/auth/sync in bestaande afzonderlijk geclaimde werkstromen. Stop bij niet-bewezen capability; niet opvullen met fake UI.
- Deze docs-PR reserveert uitsluitend `docs/design/templates/jobhunter/FIDELITY.md`. Geen bestaande catalogusbody, manifests, hashes, launcher-/gallerymodule, server, app of deployment wijzigen. 
