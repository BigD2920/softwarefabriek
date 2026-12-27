# Onderzoek: bestaande sollicitatietools voor JobHunter

Datum: 2026-12-27 · Bron: websearch (alle bronnen gedateerd 2026) · Regels: alleen verzonnen/algemeen, geen gegevens van de eigenaar.

## 1. Tools en open source projecten onderzocht

| # | Tool | Type | Licentie | Gratis? | Bron |
|---|------|------|----------|---------|------|
| 1 | OpenCATS | ATS (self-hosted) | MPL 2.0 | Ja (self-host) | github.com/opencats/OpenCATS |
| 2 | Job Application Tracker (waddington) | Sollicitatie-tracker (self-hosted) | Niet vermeld | Ja | github.com/waddington/job-application-tracker |
| 3 | JobCtrl | Sollicitatie-tracker (self-hosted, Go binary) | Niet vermeld | Ja | github.com/karl-cta/jobctrl |
| 4 | JobSync | Sollicitatie-tracker + AI (self-hosted) | Niet vermeld | Ja | github.com/Gsync/jobsync |
| 5 | OSApplyTrack | Sollicitatie-tracker + AI discovery (self-hosted) | Niet vermeld | Ja | github.com/CryptoJones/OSApplyTrack |
| 6 | jlog | Sollicitatie-tracker + Chrome-extensie | MIT | Ja (Cloudflare free tier) | jlog.ai |
| 7 | Teal | Sollicitatie-tracker (SaaS) | Commercieel | Beperkt (unlimited jobs, AI achter betaalmuur) | teal.com |
| 8 | Huntr | Kanban tracker + clipper (SaaS) | Commercieel | Beperkt (~100 jobs) | huntr.com |
| 9 | Simplify | Autofill + tracker (SaaS) | Commercieel | Ja (tracking), AI achter betaalmuur | simplify.jobs |
| 10 | Trello / Notion / Airtable | DIY kanban/database | Commercieel (free tier) | Ja (beperkt) | trello.com, notion.so, airtable.com |

## 2. Wat werkt goed per tool

**OpenCATS:** Bewegde kandiaten, jobs, submissions, recruiting CRM. Bewezen workflow voor recruiters. Zelf-hosted, geen vendor lock-in.

**Job Application Tracker (waddington):** Kanban board, recruiter CRM, interview rounds, follow-up reminders, offers vergeleken side by side, Sankey-funnel. Local-first: data in plain files op eigen schijf, optionele git backups. Geen AI, geen cloud, geen account, geen tracking.

**JobCtrl:** Eén Go-binary, SQLite, geen cloud-afhankelijkheden. Dashboard per periode, 12-week timeline, activiteits-heatmap, journey funnel. Paste een job-link en bedrijf/titel/salaris worden automatisch ingevuld. Herinnering na 10 dagen stilte, na 30 dagen "geen antwoord". Bulk status wijzigingen. JSON backup, CSV export. Licht/dark thema, mobiel layout.

**JobSync:** AI resume review, job matching, applicatie analytics. Local AI via Ollama of OpenAI-compatible server. Browser extensie voor vacature-match. Data blijft op eigen server.

**OSApplyTrack:** Multi-tenant, self-hosted. Pipeline (lead → applied → screen → onsite → offer), bedrijfs-blacklist, achtergrond poller voor nieuwe vacatures. Docker compose. One-click JSON export, account verwijdering, geen telemetrie.

**jlog:** Chrome extensie die applicaties registreert bij indienen op LinkedIn, Greenhouse, Lever, Ashby, Wellfound, YC. Autofill op formulieren. AI key voor pagina-extractie. Cloudflare free tier voor één persoon.

**Huntr:** Visueel kanban, browser clipper voor vacatures. Gratis tot ~100 vacatures.

**Simplify:** Automatisch loggen bij indienen, autofill over standaard portalen. Gratis tracking.

**Trello/Notion/Airtable:** DIY kanban/database. Flexibel, gratis voor individuen, maar handmatig onderhoud.

## 3. Wat gebruikers irriteren

- OpenCATS: oude codebase, beveiligingsupdates zelf installeren.
- ATS-tools algemeen: zwaar voor één persoon, built voor recruiters/teams, niet voor individuele sollicitanten.
- SaaS-tools (Teal, Huntr, Simplify): AI-functies achter betaalmuur, gratis tier beperkt (Huntr ~100 jobs).
- Trello/Notion/Airtable: geen automatisering, alles handmatig invoeren, geen vacature-extractie, geen follow-up herinneringen automatisch.
- Veel tools: geen export naar eigen formaat, vendor lock-in risico.

## 4. 10 beste ideeën voor JobHunter

| # | Idee | Waarom | Werk | €0? |
|---|------|--------|------|-----|
| 1 | Local-first opslag (plain files/json op eigen schijf) | Geen cloud, geen account, data blijft bij gebruiker (zoals waddington-tracker en JobCtrl) | Middel | Ja |
| 2 | Kanban board met stadia (nieuw → gescoord → brief → goedgekeurd → verstuurd → antwoord → afgesloten) | Visueel inzicht in pipeline (zoals Huntr, JobCtrl) | Middel | Ja |
| 3 | Paste job-link → bedrijf/titel/salaris automatisch invullen | Bespaar handmatig typen (zoals JobCtrl) | Groot | Ja |
| 4 | Follow-up herinnering (10 dagen stilte, 30 dagen geen antwoord) | Niets door de vingers laten glijden (zoals JobCtrl) | Klein | Ja |
| 5 | Chrome/browser extensie: vacature van elke pagina opslaan | Snel vacatures toevoegen terwijl je surft (zoals jlog, JobSync) | Groot | Ja |
| 6 | One-click JSON/CSV export, geen vendor lock-in | Data blijft van gebruiker (zoals OSApplyTrack, JobCtrl) | Klein | Ja |
| 7 | Local AI via Ollama voor brief-schrijven en resume-review | Geen API-kosten, privacy (zoals JobSync) | Groot | Ja |
| 8 | Dashboard met 12-week timeline en activiteits-heatmap | Inzicht in voortgang (zoals JobCtrl) | Middel | Ja |
| 9 | Bedrijfs-blacklist + zoekcriteria per gebruiker | Vermijd herhaalde sollicitaties bij ongewenste bedrijven (zoals OSApplyTrack) | Klein | Ja |
| 10 | Bulk status wijzigingen + waarschuwing bij dubbele sollicitatie | Efficiënt bij veel vacatures (zoals JobCtrl) | Klein | Ja |

## 5. Wat we NIET moeten overnemen

- **ATS-functies voor recruiters** (kandidaat-beheer, submissions, hiring-activity): JobHunter is voor individuele sollicitanten, niet voor werving & selectie teams.
- **Betaalde AI-abonnementen** (Teal+, Huntr Pro, Simplify+): past niet bij "alles is gratis" regel van JobHunter.
- **Multi-tenant / team-samenwerking**: JobHunter is persoonlijk, geen team-ATS.
- **Cloud-only of account-verplicht**: conflict met local-first en privacy.
- **Automatisch indienen van sollicitaties zonder goedkeuring**: schendt de "alleen tik van eigenaar keurt goed" regel.

## 6. Bronnen

- github.com/opencats/OpenCATS — OpenCATS ATS
- github.com/waddington/job-application-tracker — local-first tracker
- github.com/karl-cta/jobctrl — Go binary tracker
- github.com/Gsync/jobsync — AI tracker met Ollama
- github.com/CryptoJones/OSApplyTrack — multi-tenant tracker
- jlog.ai — Chrome extensie tracker
- teal.com, huntr.com, simplify.jobs — SaaS trackers
- trello.com, notion.so, airtable.com — DIY tools
