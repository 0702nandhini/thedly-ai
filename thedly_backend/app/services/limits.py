"""Usage limits, counted in MongoDB so they hold across restarts and several servers."""

import hashlib
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from app.db import rate_limits
from app.security import optional_user


def _id(key: str) -> dict:
    return {"_id": hashlib.sha256(key.encode()).hexdigest()}  # hashed: no email or IP address is stored


async def take(key: str, count: int, window: timedelta) -> bool:
    """Use one of the `count` turns `key` has per `window`. False when none are left."""
    entry = await rate_limits.find_one_and_update(
        _id(key), {"$inc": {"count": 1}, "$setOnInsert": {"expires_at": datetime.now(timezone.utc) + window}},
        upsert=True, return_document=True,
    )
    return entry["count"] <= count


async def give_back(key: str) -> None:
    await rate_limits.update_one(_id(key), {"$inc": {"count": -1}})


async def _visitor(request: Request, user: dict | None = Depends(optional_user)) -> str:
    """Who a limit counts for: the user, or the address of a guest."""
    # Behind the host's proxy every visitor has the proxy's address, so the forwarded one is used. It can be
    # faked: this keeps the free AI quota safe from heavy use, it is not a security barrier.
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return str(user["_id"]) if user else forwarded or (request.client.host if request.client else "unknown")


Visitor = Annotated[str, Depends(_visitor)]


async def spend(name: str, visitor: str, count: int, window: timedelta) -> None:
    """Use one of the visitor's turns. Raises 429 when none are left."""
    if not await take(f"{name}:{visitor}", count, window):
        raise HTTPException(429, "You’re going a little fast. Please wait a few minutes and try again.")


def limited(name: str, count: int, window: timedelta):
    """Route dependency: at most `count` requests per `window` for each visitor."""
    async def check(visitor: Visitor) -> None:
        await spend(name, visitor, count, window)

    return Depends(check)
