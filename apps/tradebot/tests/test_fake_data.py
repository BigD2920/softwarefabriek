import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fake_data import (
    ALLES,
    crashCandles,
    candlesMetGat,
    dalendeCandles,
    stijgendeCandles,
    zijwaartseCandles,
)
from tradebot.contract import valideerCandles

STAP = 3_600_000


class FakeDataTests(unittest.TestCase):
    def test_stijgend(self):
        candles = stijgendeCandles()
        self.assertEqual(len(candles), 24)
        valideerCandles(candles)
        closes = [candle["close"] for candle in candles]
        self.assertTrue(all(b > a for a, b in zip(closes, closes[1:])))

    def test_dalend(self):
        candles = dalendeCandles()
        self.assertEqual(len(candles), 24)
        valideerCandles(candles)
        closes = [candle["close"] for candle in candles]
        self.assertTrue(all(b < a for a, b in zip(closes, closes[1:])))

    def test_zijwaarts(self):
        candles = zijwaartseCandles()
        self.assertEqual(len(candles), 24)
        valideerCandles(candles)
        closes = [candle["close"] for candle in candles]
        self.assertLess(max(closes) / min(closes), 1.05)
        self.assertFalse(all(b > a for a, b in zip(closes, closes[1:])))
        self.assertFalse(all(b < a for a, b in zip(closes, closes[1:])))

    def test_crash(self):
        candles = crashCandles()
        self.assertEqual(len(candles), 24)
        valideerCandles(candles)
        closes = [candle["close"] for candle in candles]
        crash = len(candles) // 2
        self.assertLess(closes[crash], closes[crash - 1] * 0.9)
        self.assertLessEqual(min(closes), closes[crash])

    def test_gat_in_de_tijd(self):
        candles = candlesMetGat()
        self.assertEqual(len(candles), 23)
        valideerCandles(candles)
        tijden = [candle["ts"] for candle in candles]
        verschillen = [eind - begin for begin, eind in zip(tijden, tijden[1:])]
        self.assertIn(2 * STAP, verschillen)
        self.assertNotIn(0, verschillen)

    def test_gelijke_seed_gelijke_data(self):
        for maak in ALLES.values():
            with self.subTest(maak=maak.__name__):
                self.assertEqual(maak(seed=11), maak(seed=11))

    def test_ander_seed_kan_anders_uit_vallen(self):
        self.assertNotEqual(stijgendeCandles(seed=1), stijgendeCandles(seed=2))


if __name__ == "__main__":
    unittest.main()