# LesRecorder

Lessen opnemen met je laptop én je gsm. Alles wordt bewaard op je laptop in **Documenten\Lesopnames**.

## Eerste keer (±5 min)
1. Pak de zip uit, bv. naar `Documenten\LesRecorder`.
2. Dubbelklik **START.bat**.
   - Staat Node.js er nog niet op, dan wordt het automatisch geïnstalleerd. Sluit daarna het venster en dubbelklik START.bat opnieuw.
   - De eerste start installeert de onderdelen (ffmpeg, spraakherkenning). Dit gebeurt één keer.
3. Krijg je een **Windows-firewallmelding** voor Node.js? Vink **privé én openbaar** aan en klik *Toegang toestaan*. Zonder die stap kan je gsm niet verbinden.
4. De studio opent in je browser (**Chrome of Edge**): `http://localhost:8080`.

## Elke les
1. Dubbelklik START.bat en kies of maak de les (**+ Nieuwe les**).
2. Klik **📱 Gsm koppelen**, scan de QR-code met je gsm en aanvaard de certificaatwaarschuwing:
   - Android: *Geavanceerd → Doorgaan*
   - iPhone: *Toon details → Bezoek website*

   Tik daarna op **Start camera**.
3. Hang de gsm aan de lader. Het scherm blijft vanzelf aan; met **🌙 Scherm dimmen** spaar je batterij.
4. **● Opnemen** (of spatie). Wissel tussen beelden met de toetsen **1–9**.
5. Na de les ga je naar **Bibliotheek**. Daar zijn drie knoppen:
   - **Samenvoegen**: maakt één aflevering.
   - **Transcriberen**: zet de spraak om naar tekst, op je eigen laptop.
   - **Samenvatten**: maakt een studiesamenvatting.

## Tekst leesbaar maken
- **Scrollwiel** op het beeld zoomt in rond de muis, **slepen** verschuift het beeld.
- **Shift + slepen** tekent een kader en zoomt daarop in. **Dubbelklik** zet alles terug.
- Bij **Presets** kies je Whiteboard, Krijtbord, Beamer, Papier of Tekst maximaal. Met **T** zet je tekstmodus aan of uit.
- Fijn bijstellen kan met helderheid, contrast, middentonen, verzadiging, scherpte, zwart-wit, inverteren, draaien en spiegelen.
- **Layout 7 (Loep + overzicht)** toont een ingezoomd stuk groot en het hele bord klein, met een rood kader waar je kijkt.
- Bij **Gsm-camera (hardware)** stel je optische zoom, focus, belichting, witbalans en zaklamp in. Dat werkt alleen op Android/Chrome; op een iPhone heb je enkel de digitale zoom.
- **📸 Bord vastleggen (F)** maakt een foto en daarnaast een "scanner"-versie (zwart op wit).
- Een lagere framerate (bv. 15 fps) geeft scherpere tekst.

## Samenvatting met AI
- **Zonder API-sleutel**: klik *Prompt kopiëren*, plak in een AI-chat naar keuze (bv. Claude, ChatGPT of Gemini) en plak het antwoord terug bij *Samenvatting zelf plakken*.
- **Automatisch**: zet je sleutel in de omgevingsvariabele `ANTHROPIC_API_KEY` (veiligst) of in `config.json` bij `"anthropicApiKey"`, en herstart. De omgevingsvariabele gaat voor. De API wordt apart betaald. Deel of zip `config.json` nooit mee.

## Beveiliging (vanaf v1.4.0)
- De studio (`http://localhost:8080`) aanvaardt alleen verzoeken van zichzelf. Andere websites in je browser kunnen je lessen, opnames en het gsm-beeld niet meer lezen of aansturen.
- Na een herstart van de server herlaadt de studio zichzelf één keer (nieuwe sessie).
- **🔑 Nieuwe gsm-sleutel** (in *Gsm koppelen*): heeft iemand je QR-code gezien of gefotografeerd? Maak een nieuwe sleutel. De gsm verliest de verbinding en oude QR-codes werken niet meer; scan de nieuwe code.
- Een gsm kan hoogstens 120 foto's per 10 minuten uploaden.

## Problemen
| Probleem | Oplossing |
|---|---|
| Gsm verbindt niet | Zelfde wifi? Schoolnetwerken blokkeren vaak toestellen onderling. Zet dan op de laptop **Mobiele hotspot** aan en verbind je gsm daarmee. Controleer ook de firewall (stap 3). |
| Camera op gsm stopt | Niet vergrendelen en niet van app wisselen. Kom je terug naar de pagina, dan start de camera opnieuw. |
| Studio loopt traag (fps rood) | Kies 720p, of zet laptopcamera of schermdelen uit als je ze niet nodig hebt. |
| Transcriptie te traag of te slecht | In `config.json` kan `whisperModel` op `onnx-community/whisper-base` (sneller) of `onnx-community/whisper-large-v3-turbo` (beter, trager). |

Niets wordt ooit echt gewist: verwijderde delen gaan naar `Lesopnames\_prullenbak`.
