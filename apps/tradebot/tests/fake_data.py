"""Verzonnen candles met vaste seed, zonder netwerk.

De vijf patronen zijn stijgend, dalend, zijwaarts, plotse crash en een gat in
de tijd. Dezelfde seed geeft altijd dezelfde data. Elke candle volgt het
schema uit #448: ts in milliseconden (UTC), en open/high/low/close/volume als
getallen. Er wordt geen live koers opgezocht.
"""

from __future__ import annotations

import random
from typing import Callable

BASE_TS = 1_700_000_000_000  # vaste start, 2023-11-14T22:13:20Z
STAP = 3_600_000  # 1 uur

Candle = dict[str, float | int]


def _candle(
    ts: int,
    opening: float,
    hoog: float,
    laag: float,
    sluiting: float,
    volume: float,
) -> Candle:
    return {
        "ts": ts,
        "open": float(opening),
        "high": float(hoog),
        "low": float(laag),
        "close": float(sluiting),
        "volume": float(volume),
    }


def _metPrijs(
    seed: int,
    aantal: int,
    beweging: float,
    *,
    crashIndex: int | None = None,
    crashPercentage: float = 0.25,
    gatIndex: int | None = None,
) -> list[Candle]:
    rnd = random.Random(seed)
    prijs = 100.0
    candles: list[Candle] = []
    for i in range(aantal):
        if gatIndex is not None and i == gatIndex:
            continue
        opening = prijs
        if crashIndex is not None and i == crashIndex:
            sluiting = opening * (1 - crashPercentage)
        else:
            sluiting = opening * (1 + beweging + rnd.uniform(-0.15, 0.15))
        hoog = max(opening, sluiting) * (1 + abs(rnd.uniform(0, 0.25)) / 100)
        laag = min(opening, sluiting) * (1 - abs(rnd.uniform(0, 0.25)) / 100)
        volume = 100 + rnd.uniform(0, 100)
        candles.append(_candle(BASE_TS + i * STAP, opening, hoog, laag, sluiting, volume))
        prijs = sluiting
    return candles


def stijgendeCandles(seed: int = 1, aantal: int = 24) -> list[Candle]:
    """Candles die elke keer stijgen; de seed beïnvloedt de kleine beweging."""
    return _metPrijs(seed, aantal, 0.5)


def dalendeCandles(seed: int = 2, aantal: int = 24) -> list[Candle]:
    """Candles die elke keer dalen; de seed beïnvloedt de kleine beweging."""
    return _metPrijs(seed, aantal, -0.5)


def zijwaartseCandles(seed: int = 3, aantal: int = 24) -> list[Candle]:
    """Candles die rond een vaste prijs zwieren, zonder duidelijke richting."""
    rnd = random.Random(seed)
    prijs = 100.0
    candles: list[Candle] = []
    for i in range(aantal):
        opening = prijs
        verschuiving = 0.4 if i % 2 == 0 else -0.4
        sluiting = opening + verschuiving + rnd.uniform(-0.05, 0.05)
        hoog = max(opening, sluiting) * (1 + abs(rnd.uniform(0, 0.1)) / 100)
        laag = min(opening, sluiting) * (1 - abs(rnd.uniform(0, 0.1)) / 100)
        volume = 100 + rnd.uniform(0, 50)
        candles.append(_candle(BASE_TS + i * STAP, opening, hoog, laag, sluiting, volume))
        prijs = sluiting
    return candles


def crashCandles(seed: int = 4, aantal: int = 24) -> list[Candle]:
    """Eerst stijgend, dan één duidelijke crash, daarna opnieuw stijgend."""
    return _metPrijs(seed, aantal, 0.5, crashIndex=aantal // 2, crashPercentage=0.25)


def candlesMetGat(seed: int = 5, aantal: int = 24) -> list[Candle]:
    """Stijgende candles met één uur overgelaten in de tijd."""
    return _metPrijs(seed, aantal, 0.5, gatIndex=aantal // 2)


ALLES: dict[str, Callable[..., list[Candle]]] = {
    "stijgend": stijgendeCandles,
    "dalend": dalendeCandles,
    "zijwaarts": zijwaartseCandles,
    "crash": crashCandles,
    "gat": candlesMetGat,
}