"""Validatie voor de nepgeld-tradebot.

Alleen de standaardbibliotheek. Geen netwerk, geen API-sleutel en geen
orderplaatsing: dit module controleert alleen candle-, order- en trade-gegevens
uit verzonnen testdata of uit de gebruiker. Bij twijfel wordt een Fout
geworpen in plaats van geradicaliseerd of gegokt.
"""

from __future__ import annotations

import math
from typing import Any, Sequence

CANDLE_VELDEN = ("ts", "open", "high", "low", "close", "volume")
ORDER_VELDEN = ("pair", "side", "price", "amount", "ts")
TRADE_VELDEN = (
    "pair",
    "entry_ts",
    "exit_ts",
    "entry",
    "exit",
    "size",
    "fees",
    "pnl",
    "reason",
)


class Fout(ValueError):
    """De invoer is geen geldige candle, order of trade."""


def _dict(gegevens: Any, naam: str) -> dict:
    if not isinstance(gegevens, dict):
        raise Fout(f"{naam} moet een dict zijn")
    return gegevens


def _veld(gegevens: dict, veld: str, naam: str) -> Any:
    if veld not in gegevens:
        raise Fout(f"ontbrekend veld: {veld}")
    return gegevens[veld]


def _getal(
    gegevens: dict,
    veld: str,
    naam: str,
    *,
    minimum: float | None = None,
    strikt: bool = False,
) -> float:
    waarde = _veld(gegevens, veld, naam)
    if isinstance(waarde, bool) or not isinstance(waarde, (int, float)):
        raise Fout(f"{veld} moet een getal zijn")
    waarde = float(waarde)
    if not math.isfinite(waarde):
        raise Fout(f"{veld} mag niet NaN of oneindig zijn")
    if minimum is not None:
        if strikt:
            if waarde <= minimum:
                if minimum == 0:
                    raise Fout(f"{veld} mag niet nul of negatief zijn")
                raise Fout(f"{veld} moet groter zijn dan {minimum:g}")
        elif waarde < minimum:
            raise Fout(f"{veld} mag niet negatief zijn")
    return waarde


def _heelGetal(gegevens: dict, veld: str, naam: str) -> int:
    waarde = _veld(gegevens, veld, naam)
    if isinstance(waarde, bool) or not isinstance(waarde, int):
        raise Fout(f"{veld} moet een hele getal zijn")
    return waarde


def _tekst(gegevens: dict, veld: str, naam: str) -> str:
    waarde = _veld(gegevens, veld, naam)
    if not isinstance(waarde, str) or not waarde.strip():
        raise Fout(f"{veld} mag niet leeg zijn")
    return waarde


def valideerCandle(candle: dict) -> dict:
    """Controleer één candle en geef die ongewijzigd terug."""
    candle = _dict(candle, "candle")
    _heelGetal(candle, "ts", "candle")
    for veld in ("open", "high", "low", "close"):
        _getal(candle, veld, "candle", minimum=0)
    _getal(candle, "volume", "candle", minimum=0)
    if candle["high"] < candle["low"]:
        raise Fout("high mag niet lager zijn dan low")
    return candle


def valideerOrder(order: dict) -> dict:
    """Controleer een order. De risicomuur (T6) blijft de enige weg naar een order."""
    order = _dict(order, "order")
    _tekst(order, "pair", "order")
    side = _veld(order, "side", "order")
    if side not in ("buy", "sell"):
        raise Fout('side moet "buy" of "sell" zijn')
    _getal(order, "price", "order", minimum=0, strikt=True)
    _getal(order, "amount", "order", minimum=0, strikt=True)
    _heelGetal(order, "ts", "order")
    return order


def valideerTrade(trade: dict) -> dict:
    """Controleer een afgeronde trade. De waarden worden niet herberekend."""
    trade = _dict(trade, "trade")
    _tekst(trade, "pair", "trade")
    entry_ts = _heelGetal(trade, "entry_ts", "trade")
    exit_ts = _heelGetal(trade, "exit_ts", "trade")
    if exit_ts <= entry_ts:
        raise Fout("exit_ts moet later zijn dan entry_ts")
    _getal(trade, "entry", "trade", minimum=0, strikt=True)
    _getal(trade, "exit", "trade", minimum=0, strikt=True)
    _getal(trade, "size", "trade", minimum=0, strikt=True)
    _getal(trade, "fees", "trade", minimum=0)
    _getal(trade, "pnl", "trade")
    _tekst(trade, "reason", "trade")
    return trade


def valideerCandles(candles: Sequence[dict]) -> list[dict]:
    """Controleer een reeks candles en of de tijden oplopen."""
    if not isinstance(candles, (list, tuple)):
        raise Fout("candles moet een lijst zijn")
    if len(candles) == 0:
        raise Fout("candles is leeg")
    vorige: int | None = None
    for nummer, candle in enumerate(candles, start=1):
        valideerCandle(candle)
        ts = candle["ts"]
        if vorige is not None and ts <= vorige:
            raise Fout(
                f"ts moet stijgen: candle {nummer} heeft ts {ts} "
                f"na candle {nummer - 1} met ts {vorige}"
            )
        vorige = ts
    return list(candles)