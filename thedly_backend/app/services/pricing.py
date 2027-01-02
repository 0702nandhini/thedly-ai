"""Store prices and the 90-day price history.

Current prices are real store prices captured on the catalog's `price_date`, or, for a
listing with a `seen` date, found through a web search that day (shown as approximate).
A listing with `differs` is another version of the product, e.g. with more storage.
There is no live store API, so the history before that date is a deterministic
simulation that always ends exactly at the current price.
"""

import random
from datetime import date, timedelta

HISTORY_DAYS = 90


def _rng(*parts) -> random.Random:
    return random.Random(":".join(map(str, parts)))


def _round_price(value: float) -> int:
    step = 100 if value >= 2000 else 10
    return max(round(value / step) * step - 1, 99)


def _simulated(pid: str, platform: str, current: int, offset: int) -> int:
    """Price `offset` days before the capture date (offset 0 = real price)."""
    if offset == 0:
        return current
    premium = _rng(pid, platform).uniform(0.02, 0.09) * min(offset / 30, 1)
    weekly = _rng(pid, platform, offset // 7).uniform(-0.02, 0.02)
    cycle, phase = divmod(offset + _rng(pid).randint(0, 44), 45)
    sale = _rng(pid, platform, cycle).uniform(0.04, 0.09) if phase < 4 else 0.0
    return _round_price(current * (1 + premium + weekly - sale))


def summarize(listings: list[dict]) -> tuple[dict, int]:
    """Lowest listing and the saving versus the next-cheapest store, for the same version of the product."""
    ordered = sorted((item for item in listings if "differs" not in item), key=lambda item: item["price"])
    lowest = {"platform": ordered[0]["platform"], "price": ordered[0]["price"]}
    savings = ordered[1]["price"] - ordered[0]["price"] if len(ordered) > 1 else 0
    return lowest, savings


def price_history(product: dict) -> tuple[list[dict], dict]:
    end = date.fromisoformat(product["price_date"])
    rows = []
    for offset in range(HISTORY_DAYS - 1, -1, -1):
        row = {"date": (end - timedelta(days=offset)).isoformat()}
        for item in product["listings"]:
            row[item["platform"]] = _simulated(product["_id"], item["platform"], item["price"], offset)
        rows.append(row)

    stats = {}
    for item in product["listings"]:
        series = [row[item["platform"]] for row in rows]
        stats[item["platform"]] = {
            "current": series[-1],
            "low": min(series),
            "high": max(series),
            "avg": round(sum(series) / len(series)),
            "week_ago": series[-8],
        }
    return rows, stats
