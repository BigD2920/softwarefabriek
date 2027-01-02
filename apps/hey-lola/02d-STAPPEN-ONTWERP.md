# Hey Lola — bouwstappen (aanvulling: ontwerp, thema's, workflow-weergave)

> **Let op (28-12-2026):** de app is gebouwd in Node en TypeScript, in [BigD2920/HeyLola](https://github.com/BigD2920/HeyLola). De Python-techniek hieronder is achterhaald; bouw geen tweede versie. Stand en vrije taken: [README.md](README.md).

Aanvulling op `02-STAPPEN.md`, `02b` en `02c`. Zelfde afspraken. Datum: 28-12-2026.
Zie `docs/ontwerp/ONTWERP.md` voor de 3 ontwerpborden, `ONTWERP-PROMPT.md` voor de plakprompt.

---

### T2.11 — Hoofdlook volgens bord 1 (Lola-stijl)
- **Doel:** het scherm ziet eruit als bord 1: donker, kaarten, keeshond, golf. Niet de oude console-stijl.
- **Hangt af van:** T2.1, T2.7.
- **Bestanden:** `web/style.css`, `web/index.html`, `web/app.js`, `web/lola-mascot.svg` (of png), `tests/test_look.py`.
- **Stappen:** kleurvariabelen uit `ONTWERP.md` §1 (thema "Lola" als standaard). Home: mascotte, "Lola luistert…", golf in teal→violet die meebeweegt met de stand (rust/luistert/denkt/spreekt). Kaarten met ronde hoeken, 1 onderwerp per kaart, 1 duidelijke actie. Mic-knop zoals `ONTWERP.md` §1 / `08` §8. Noodstopscherm zoals bord 1 scherm 9 (rood, "NOODSTOP IS ACTIEF", knop "Opnieuw inschakelen"). Telefoon: 1 kolom.
- **Klaar als:** tests: stand → juiste golf/kleur; contrast ≥ 4,5:1; "minder beweging" zet animatie uit. Schermafbeeldingen (Home rust + luistert, noodstop, telefoon) in `docs/bewijs/`.
- **Maat:** M.

### T2.12 — De 10 thema's van bord 2 in Instellingen
- **Doel:** alle thema's uit `ONTWERP.md` §2 kiezen met hover-voorbeeld.
- **Hangt af van:** T2.7, T2.11.
- **Bestanden:** `themes/lola/`, `themes/kalmthoutse-natuur/`, `themes/cosmic-nebula/`, `themes/premium-obsidian/`, `themes/frosted-glass/`, `themes/cyberpunk-hud/`, `themes/nordic-minimalist/`, `themes/eco-tech/`, `themes/retro-futuristisch/`, `themes/sci-fi-operator/`, `themes/art-deco/` (elk `theme.json` + optioneel `background.svg`/`motion.css`), `tests/test_themas_bord2.py`.
- **Stappen:** maak per thema het kleurenpalet (donker of licht volgens bord 2), eigen accent, eventueel een zachte achtergrond (bladeren, sterren, HUD-hoeken, hout). In de themakiezer komen ze naast "Lola". Hover = voorbeeld, klik = opslaan. Contrast ≥ 4,5:1 voor tekst; drukke achtergrond altijd vaag/laag contrast achter een egale laag. "Minder beweging" zet animatie uit.
- **Klaar als:** test: elk thema laadt, hover verandert zonder opslaan, klik slaat op, onbekend thema → Lola. Per thema 1 schermafbeelding in `docs/bewijs/`. Controle: leesbaarheid in licht (Nordic, Frosted) en donker (Cosmic, Cyberpunk, Sci-Fi).
- **Maat:** L (verdeel per 2–3 thema's als je wilt).

### T2.13 — Workflow-weergave "Stroom" volgens bord 3
- **Doel:** de workflow echt kunnen zien: wie doet wat, in welke stap.
- **Hangt af van:** T2.8 (activiteitenbalk), T2.11.
- **Bestanden:** `lola/activiteit.py` (stappen met kolom), `web/app.js`, `web/style.css`, `tests/test_stroom.py`.
- **Stappen:** standaardweergave = **modulaire kaartketen** (bord 3, concept 04): kolommen Jij → Router → Management → Werkers → Controle → Antwoord. Elke stap een kaartje met statuskleur en korte tekst; klik = hetzelfde detailpaneel als bij de bolletjes. Schakelaar "Lijst" / "Stroom" (standaard Lijst; Stroom opent ook als je op de activiteitenbalk klikt of als een groot werk loopt). Per thema mag een andere weergave horen (bv. natuurpad bij Kalmthoutse Natuur, HUD bij Cyberpunk HUD) — dezelfde stappen, andere vorm. Maximaal 1 rustige beweging tegelijk; "minder beweging" zet animatie uit; alles ook als lijst leesbaar (schermlezer).
- **Klaar als:** test: een denktankvraag en een groot werk geven de juiste kolommen en kaartjes met de juiste kleur; schakelaar werkt; klik opent het goede paneel. Live: één groot werk loopt zichtbaar door de keten. Schermafbeelding in `docs/bewijs/` (Lijst naast Stroom).
- **Maat:** M.

### T2.14 — Mascotte (keeshond) met standen
- **Doel:** de keeshond op Home die meeleeft met Lola.
- **Hangt af van:** T2.11.
- **Bestanden:** `web/mascot/` (svg of png), `web/mascot.js`, `tests/test_mascot.py`.
- **Stappen:** standen: rust, luistert (oren omhoog), denkt, spreekt, wacht op jouw klik, slaapt, noodstop (hesje, rood scherm). Klik = statusbalk open. Aan/uit in Instellingen. Stijl zoals bord 1 (zachte tekening). Later foto's van de eigenaar (zie T7.1).
- **Klaar als:** test: stand → juiste tekening; aan/uit werkt. Live: mascotte verandert bij een vraag. Schermafbeelding per stand in `docs/bewijs/`.
- **Maat:** S/M.
