# Kilo Top 50 — AI Trade Bot

Datum: 2026-12-27 · Bekeken: issues #357/#436 (nul project nog) · Aantal: 10

## 1. Paper-trading eerst, nooit live zonder goedkeuring
- Idee: bot draait standaard in paper-trading modus met echte marktdata maar geen echt geld.
- Waarom: veilig testen zonder financieel risico.
- Werk: middel · €0: ja

## 2. Backtesting met fee/slippage-simulatie
- Idee: historische data met realistische transactiekosten en slippage, geen ideale prijzen.
- Waarom: backtest resultaten zijn realistischer, geen vals optimistisch beeld.
- Werk: middel · €0: ja

## 3. Strategie-Werker vs Risico-Controleur gescheiden
- Idee: twee aparte modules; Werker stelt trades voor, Controleur keurt af of wijst af.
- Waarom: dubbele check voorkomt dat één foutieve strategie het kapitaal vernietigt.
- Werk: middel · €0: ja

## 4. Harde deterministische code-limietlaag
- Idee: code-laag die hard afdwingt: max risico per trade, daily drawdown kill-switch, geen withdraw-rechten op API-sleutels.
- Waarom: zelfs als de AI strategie gek wordt, kan ze niet meer verliezen dan de limiet.
- Werk: middel · €0: ja

## 5. Fysieke noodstop
- Idee: aparte knop (of apart commando) die alle trading direct stopt, ongeacht AI-toestand.
- Waarom: directe interventie bij onverwacht gedrag.
- Werk: klein · €0: ja

## 6. API-sleutels zonder withdraw-rechten
- Idee: API-key mag alleen lezen en handelen, nooit geld opnemen.
- Waarom: bij key-lek kan aanvaller geen geld stelen.
- Werk: klein · €0: ja

## 7. Gratis marktdata alleen (Binance WebSocket, Yahoo Finance)
- Idee: gebruik alleen gratis databronnen, geen betaalde abonnementen.
- Waarom: €0 data-kosten, toegankelijk voor iedereen.
- Werk: klein · €0: ja

## 8. Open source backtesting engine (vectorbt/backtrader)
- Idee: bestaande gratis Python-libraries gebruiken voor backtesting.
- Waarom: wiel niet opnieuw uitvinden, bewezen technologie.
- Werk: middel · €0: ja

## 9. Trade-log met volledige traceerbaarheid
- Idee: elke trade wordt gelogd met reden, strategie, controleurs-beslissing, tijdstip.
- Waarom: naderhand analyseren wat goed of fout ging.
- Werk: klein · €0: ja

## 10. Geen echt geld zonder expliciete eigenaar-goedkeuring
- Idee: live-trading alleen na aparte bevestiging van de eigenaar, niet automatisch.
- Waarom: eigenaar behoudt controle over echt geld.
- Werk: klein · €0: ja
