"""Npgeld-tradebot: alleen testdata en simulatie, geen live orders."""

from .contract import (
    Fout,
    valideerCandle,
    valideerCandles,
    valideerOrder,
    valideerTrade,
)

__all__ = [
    "Fout",
    "valideerCandle",
    "valideerCandles",
    "valideerOrder",
    "valideerTrade",
]
__version__ = "0.1.0"