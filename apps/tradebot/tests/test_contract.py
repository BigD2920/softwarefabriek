import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from tradebot.contract import (
    CANDLE_VELDEN,
    ORDER_VELDEN,
    TRADE_VELDEN,
    Fout,
    valideerCandle,
    valideerCandles,
    valideerOrder,
    valideerTrade,
)

GOEDE_CANDLE = {
    "ts": 1_700_000_000_000,
    "open": 100.0,
    "high": 101.5,
    "low": 99.0,
    "close": 100.5,
    "volume": 12.5,
}

GOEDE_ORDER = {
    "pair": "BTC/EUR",
    "side": "buy",
    "price": 100.0,
    "amount": 0.01,
    "ts": 1_700_000_000_000,
}

GOEDE_TRADE = {
    "pair": "BTC/EUR",
    "entry_ts": 1_700_000_000_000,
    "exit_ts": 1_700_003_600_000,
    "entry": 100.0,
    "exit": 101.0,
    "size": 0.01,
    "fees": 0.001,
    "pnl": 0.009,
    "reason": "test",
}


class CandleTests(unittest.TestCase):
    def test_goede_candle(self):
        self.assertEqual(valideerCandle(GOEDE_CANDLE), GOEDE_CANDLE)

    def test_ontbreekt_ieder_veld(self):
        for veld in CANDLE_VELDEN:
            with self.subTest(veld=veld):
                candle = dict(GOEDE_CANDLE)
                del candle[veld]
                with self.assertRaisesRegex(Fout, f"ontbrekend veld: {veld}"):
                    valideerCandle(candle)

    def test_nan_en_oneindig(self):
        for veld in ("open", "high", "low", "close", "volume"):
            for waarde in (math.nan, math.inf, -math.inf):
                with self.subTest(veld=veld, waarde=waarde):
                    candle = dict(GOEDE_CANDLE)
                    candle[veld] = waarde
                    with self.assertRaisesRegex(
                        Fout, f"{veld} mag niet NaN of oneindig zijn"
                    ):
                        valideerCandle(candle)

    def test_negatieve_prijzen_en_volume(self):
        for veld in ("open", "high", "low", "close", "volume"):
            with self.subTest(veld=veld):
                candle = dict(GOEDE_CANDLE)
                candle[veld] = -0.01
                with self.assertRaisesRegex(Fout, f"{veld} mag niet negatief zijn"):
                    valideerCandle(candle)

    def test_high_lager_dan_low(self):
        candle = dict(GOEDE_CANDLE, high=99.0, low=100.0)
        with self.assertRaisesRegex(Fout, "high mag niet lager zijn dan low"):
            valideerCandle(candle)

    def test_ts_hoe_getal(self):
        for ts in (1.5, "1700000000000", True, None):
            with self.subTest(ts=ts):
                candle = dict(GOEDE_CANDLE, ts=ts)
                with self.assertRaisesRegex(Fout, "ts moet een hele getal zijn"):
                    valideerCandle(candle)

    def test_ts_moet_stijgen(self):
        metStap = [
            GOEDE_CANDLE,
            dict(GOEDE_CANDLE, ts=GOEDE_CANDLE["ts"] + 3_600_000),
        ]
        self.assertEqual(valideerCandles(metStap), metStap)

        metGelijk = [GOEDE_CANDLE, dict(GOEDE_CANDLE, ts=GOEDE_CANDLE["ts"])]
        with self.assertRaisesRegex(Fout, "ts moet stijgen"):
            valideerCandles(metGelijk)

        metTerug = [GOEDE_CANDLE, dict(GOEDE_CANDLE, ts=GOEDE_CANDLE["ts"] - 1)]
        with self.assertRaisesRegex(Fout, "ts moet stijgen"):
            valideerCandles(metTerug)

    def test_candles_leeg_of_geen_lijst(self):
        with self.assertRaisesRegex(Fout, "candles is leeg"):
            valideerCandles([])
        with self.assertRaisesRegex(Fout, "candles moet een lijst zijn"):
            valideerCandles(GOEDE_CANDLE)  # type: ignore[arg-type]


class OrderTests(unittest.TestCase):
    def test_goede_order(self):
        self.assertEqual(valideerOrder(GOEDE_ORDER), GOEDE_ORDER)
        self.assertEqual(
            valideerOrder(dict(GOEDE_ORDER, side="sell")),
            dict(GOEDE_ORDER, side="sell"),
        )

    def test_ontbreekt_ieder_veld(self):
        for veld in ORDER_VELDEN:
            with self.subTest(veld=veld):
                order = dict(GOEDE_ORDER)
                del order[veld]
                with self.assertRaisesRegex(Fout, f"ontbrekend veld: {veld}"):
                    valideerOrder(order)

    def test_side_en_pair(self):
        with self.assertRaisesRegex(Fout, 'side moet "buy" of "sell" zijn'):
            valideerOrder(dict(GOEDE_ORDER, side="hold"))
        with self.assertRaisesRegex(Fout, "pair mag niet leeg zijn"):
            valideerOrder(dict(GOEDE_ORDER, pair="   "))

    def test_prijs_en_hoe_moeilijk(self):
        for veld in ("price", "amount"):
            for waarde in (0, -1, math.nan, math.inf, -math.inf):
                with self.subTest(veld=veld, waarde=waarde):
                    order = dict(GOEDE_ORDER)
                    order[veld] = waarde
                    with self.assertRaisesRegex(
                        Fout,
                        f"{veld} (mag niet nul of negatief zijn|mag niet NaN of oneindig zijn)",
                    ):
                        valideerOrder(order)

    def test_ts_hoe_getal(self):
        for ts in (1.5, "1700000000000", True, None):
            with self.subTest(ts=ts):
                order = dict(GOEDE_ORDER, ts=ts)
                with self.assertRaisesRegex(Fout, "ts moet een hele getal zijn"):
                    valideerOrder(order)


class TradeTests(unittest.TestCase):
    def test_goede_trade(self):
        self.assertEqual(valideerTrade(GOEDE_TRADE), GOEDE_TRADE)
        verlies = dict(GOEDE_TRADE, pnl=-1.0)
        self.assertEqual(valideerTrade(verlies), verlies)

    def test_ontbreekt_ieder_veld(self):
        for veld in TRADE_VELDEN:
            with self.subTest(veld=veld):
                trade = dict(GOEDE_TRADE)
                del trade[veld]
                with self.assertRaisesRegex(Fout, f"ontbrekend veld: {veld}"):
                    valideerTrade(trade)

    def test_tijden(self):
        with self.assertRaisesRegex(Fout, "exit_ts moet later zijn dan entry_ts"):
            valideerTrade(dict(GOEDE_TRADE, exit_ts=GOEDE_TRADE["entry_ts"]))
        with self.assertRaisesRegex(Fout, "exit_ts moet later zijn dan entry_ts"):
            valideerTrade(
                dict(GOEDE_TRADE, exit_ts=GOEDE_TRADE["entry_ts"] - 1)
            )

    def test_prijzen_grootte(self):
        for veld in ("entry", "exit", "size"):
            for waarde in (0, -1, math.nan, math.inf, -math.inf):
                with self.subTest(veld=veld, waarde=waarde):
                    trade = dict(GOEDE_TRADE)
                    trade[veld] = waarde
                    with self.assertRaisesRegex(
                        Fout,
                        f"{veld} (mag niet nul of negatief zijn|mag niet NaN of oneindig zijn)",
                    ):
                        valideerTrade(trade)

    def test_fees_negatief_en_pnl_negatief(self):
        with self.assertRaisesRegex(Fout, "fees mag niet negatief zijn"):
            valideerTrade(dict(GOEDE_TRADE, fees=-0.001))
        verlies = dict(GOEDE_TRADE, pnl=-1.0)
        self.assertEqual(valideerTrade(verlies), verlies)

    def test_paar_en_reden(self):
        with self.assertRaisesRegex(Fout, "pair mag niet leeg zijn"):
            valideerTrade(dict(GOEDE_TRADE, pair=""))
        with self.assertRaisesRegex(Fout, "reason mag niet leeg zijn"):
            valideerTrade(dict(GOEDE_TRADE, reason="   "))

    def test_ts_hoe_getal(self):
        for veld in ("entry_ts", "exit_ts"):
            for ts in (1.5, "1700000000000", True, None):
                with self.subTest(veld=veld, ts=ts):
                    trade = dict(GOEDE_TRADE)
                    trade[veld] = ts
                    with self.assertRaisesRegex(Fout, f"{veld} moet een hele getal zijn"):
                        valideerTrade(trade)


if __name__ == "__main__":
    unittest.main()