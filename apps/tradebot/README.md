# Tradebot (T2): skelet en testdata

Status: T2 van #448. Alleen nepgeld: geen echte orders, geen API-sleutels, geen
netwerk en €0.

## Doel

Dit map is het skelet voor de tradebot: de controles voor candle, order en trade en
verzonnen testdata met vaste seed. De rest van de bouw komt in aparte stappen
(koersen ophalen, strategieën, backtest, risicomuur, paper trading). T2 doet niets
met live data of echte orders.

## Grenzen

- Alleen nepgegevens en simulatie. Geen code die een echte order plaatst, ook niet
  uitgeschakeld of "voor later".
- Geen API-sleutels of accounts; latere koersbronnen blijven gratis en zonder
  account.
- Een AI verandert nooit een risicolimiet en verlaagt nooit een testdrempel om te
  slagen.
- Geen beloftes over winst; slechte resultaten worden even duidelijk gemeld als
  goede.
- Openbare repo: geen namen, adressen, sleutels of privégegevens; alle voorbeelden
  zijn verzonnen.

## Bestanden

| Bestand | Wat |
| --- | --- |
| `tradebot/__init__.py` | exports van de controles en versie |
| `tradebot/contract.py` | `valideerCandle`, `valideerOrder`, `valideerTrade`, `valideerCandles` |
| `tests/fake_data.py` | vijf patronen met vaste seed: stijgend, dalend, zijwaarts, crash, gat |
| `tests/test_contract.py` | tests voor elke geweigerde fout en geldige input |
| `tests/test_fake_data.py` | tests voor de patronen en de vaste seed |

## Het contract (afspraak uit #448)

Candle: dict met `ts` (int, begin in milliseconden UTC), `open`, `high`, `low`,
`close` en `volume` (float).

Order: dict met `pair` (str), `side` (`"buy"` of `"sell"`), `price` (float),
`amount` (float) en `ts` (int). De ordervelden zijn de keuze voor T2; T6 moet met
dezelfde veldnamen blijven werken. De risicomuur (T6) is de enige weg naar een
order; deze module controleert alleen de vorm.

Trade: dict met `pair` (str), `entry_ts` en `exit_ts` (int), `entry`, `exit`,
`size`, `fees` en `pnl` (float) en `reason` (str).

Een signaal op candle N wordt pas uitgevoerd op de open van candle N+1. De strategie
krijgt alleen afgesloten candles, oudste eerst; die deel komt in een latere stap.

## Controles

`valideerCandle` en `valideerCandles` weigeren:

- geen dict, een lege of geen-lijst reeks, of een ontbrekend veld;
- `ts` dat geen heel getal is, of tijden die niet stijgen;
- NaN of oneindig in een getalveld;
- negatieve prijzen of volume (nul is voor candle-prijzen toegestaan);
- `high` lager dan `low`.

`valideerOrder` weigert ook een lege `pair`, een `side` anders dan `buy`/`sell`, en
prijs of amount van 0 of lager.

`valideerTrade` weigert ook een `exit_ts` dat niet later is dan `entry_ts`, een
lege `pair` of `reason`, en entry/exit/size van 0 of lager. `fees` mag niet
negatief zijn; `pnl` mag negatief zijn (een verlies).

## Starten op Windows

Python 3.12, geen extra pakketten. Vanaf de repo-root:

```
python -m unittest discover apps/tradebot/tests
```

De uitkomst nu is 27 tests, OK. De tests gebruiken alleen lokale fake data; er is
geen netwerk nodig.

## Wat T2 niet doet

Geen koersopphaling, geen strategie, geen backtest, geen risicomuur, geen
paper-order en geen dashboard. Die komen in de volgende taken.