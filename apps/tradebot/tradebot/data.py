# -*- coding: utf-8 -*-
"""Tradebot T3: ophalen van marktdata (Coinbase Exchange public candles)."""

import argparse
import json
import math
import os
import sqlite3
import time
import urllib.request
import urllib.error
from datetime import datetime, timezone

SOURCE = "coinbase-exchange"
MAX_POGINGEN = 5
MAX_CANDELS_PER_REQUEST = 300
REQUEST_TIMEOUT = 10

PAIRS = {"BTC/EUR": "BTC-EUR", "ETH/EUR": "ETH-EUR"}
TIMEFRAMES = {"1h": 3600, "1d": 86400}

TF_MS = {tf: sec * 1000 for tf, sec in TIMEFRAMES.items()}


class DataFout(Exception):
    pass


def parse_since(value):
    value = value.strip()
    if "T" in value:
        v = value.replace("Z", "+00:00")
        dt = datetime.fromisoformat(v)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    dt = datetime.strptime(value, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    return int(dt.timestamp() * 1000)


def db_path():
    env = os.environ.get("TRADEBOT_DB")
    if env:
        return env
    if os.name == "nt":
        base = os.environ.get("LOCALAPPDATA", os.path.expanduser("~"))
    else:
        base = os.environ.get("XDG_DATA_HOME", os.path.join(os.path.expanduser("~"), ".local", "share"))
    d = os.path.join(base, "softwarefabriek")
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, "tradebot.sqlite3")


def _connect(path=None):
    p = path or db_path()
    conn = sqlite3.connect(p)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS candles ("
        "source TEXT, pair TEXT, tf TEXT, ts INTEGER, "
        "open REAL, high REAL, low REAL, close REAL, volume REAL, "
        "PRIMARY KEY (source, pair, tf, ts))"
    )
    conn.commit()
    return conn


def _fetch_page(product, granularity, start_ms, end_ms):
    start_iso = datetime.fromtimestamp(start_ms / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    end_iso = datetime.fromtimestamp(end_ms / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    url = (
        "https://api.exchange.coinbase.com/products/{}/candles"
        "?granularity={}&start={}&end={}".format(product, granularity, start_iso, end_iso)
    )
    last_err = None
    for attempt in range(1, MAX_POGINGEN + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "tradebot/1.0"})
            with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            if not isinstance(data, list):
                raise DataFout("Ongeldig antwoord van Coinbase.")
            return data
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, json.JSONDecodeError, ValueError) as e:
            last_err = e
            if attempt < MAX_POGINGEN:
                time.sleep(min(30, 2 ** attempt))
    raise DataFout("Ophalen mislukt na {} pogingen: {}".format(MAX_POGINGEN, last_err))


def _parse_candles(raw, now_ms, tf_ms):
    result = []
    for row in raw:
        if not isinstance(row, list) or len(row) < 6:
            continue
        ts = int(row[0]) * 1000
        if ts + tf_ms > now_ms:
            continue
        o = float(row[3]); h = float(row[2]); l = float(row[1]); c = float(row[4]); v = float(row[5])
        if h < l:
            raise DataFout("Ongeldige candle: high < low.")
        for val in (o, h, l, c, v):
            if math.isnan(val) or math.isinf(val):
                raise DataFout("Ongeldige candle: NaN/inf.")
        result.append({"ts": ts, "open": o, "high": h, "low": l, "close": c, "volume": v})
    result.sort(key=lambda x: x["ts"])
    return result


def _missing_ranges(conn, source, pair, tf, since_ms, now_ms):
    tf_ms = TF_MS[tf]
    cur = conn.execute(
        "SELECT ts FROM candles WHERE source=? AND pair=? AND tf=?", (source, pair, tf)
    )
    existing = set(r[0] for r in cur.fetchall())
    last_closed_ts = (now_ms - tf_ms) // tf_ms * tf_ms
    first = since_ms - (since_ms % tf_ms)
    if first > last_closed_ts:
        return []
    missing = []
    cur_start = None
    ts = first
    while ts <= last_closed_ts:
        if ts not in existing:
            if cur_start is None:
                cur_start = ts
        else:
            if cur_start is not None:
                missing.append((cur_start, ts - tf_ms))
                cur_start = None
        ts += tf_ms
    if cur_start is not None:
        missing.append((cur_start, last_closed_ts))
    result = []
    for s, e in missing:
        if e < since_ms:
            continue
        s = max(s, first)
        if s <= e:
            result.append((s, e))
    return result


class SyncResult:
    def __init__(self, inserted=0, duplicates=0, fetched=0, gaps=None):
        self.inserted = inserted
        self.duplicates = duplicates
        self.fetched = fetched
        self.gaps = gaps if gaps is not None else []

    def __repr__(self):
        return "SyncResult(inserted={}, duplicates={}, fetched={}, gaps={})".format(
            self.inserted, self.duplicates, self.fetched, len(self.gaps))


def sync(pair, tf, since, path=None, now=None):
    if pair not in PAIRS:
        raise DataFout("Onbekend pair: {}".format(pair))
    if tf not in TIMEFRAMES:
        raise DataFout("Onbekend timeframe: {}".format(tf))
    product = PAIRS[pair]
    granularity = TIMEFRAMES[tf]
    tf_ms = TF_MS[tf]
    since_ms = parse_since(since)
    now_ms = now if now is not None else int(time.time() * 1000)

    conn = _connect(path)
    try:
        missing = _missing_ranges(conn, SOURCE, pair, tf, since_ms, now_ms)
        inserted_total = 0
        fetched_total = 0

        for (start_ms, end_ms) in missing:
            cur_start = start_ms
            while cur_start <= end_ms:
                cur_end = min(cur_start + (MAX_CANDELS_PER_REQUEST - 1) * tf_ms, end_ms)
                raw = _fetch_page(product, granularity, cur_start, cur_end + tf_ms)
                candles = _parse_candles(raw, now_ms, tf_ms)
                for cd in candles:
                    try:
                        conn.execute(
                            "INSERT INTO candles (source, pair, tf, ts, open, high, low, close, volume) VALUES (?,?,?,?,?,?,?,?,?)",
                            (SOURCE, pair, tf, cd["ts"], cd["open"], cd["high"], cd["low"], cd["close"], cd["volume"]),
                        )
                        inserted_total += 1
                    except sqlite3.IntegrityError:
                        pass
                fetched_total += len(candles)
                cur_start = cur_end + tf_ms
                if cur_start > end_ms:
                    break

        conn.commit()
        gaps = _missing_ranges(conn, SOURCE, pair, tf, since_ms, now_ms)
        duplicates = fetched_total - inserted_total
        return SyncResult(inserted=inserted_total, duplicates=duplicates, fetched=fetched_total, gaps=gaps)
    finally:
        conn.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pair", required=True)
    parser.add_argument("--tf", required=True)
    parser.add_argument("--since", required=True)
    args = parser.parse_args()
    try:
        res = sync(args.pair, args.tf, args.since)
        print("inserted={} duplicates={} fetched={} gaps={}".format(
            res.inserted, res.duplicates, res.fetched, len(res.gaps)))
    except DataFout as e:
        print("Fout: {}".format(e))
        raise SystemExit(1)


if __name__ == "__main__":
    main()
