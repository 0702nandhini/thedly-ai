"""Emails people whose target price has been reached."""

from fastapi import HTTPException

from app.db import alerts, users
from app.services.catalog import products_by_ids
from app.services.mailer import send


async def notify_price_drops(query: dict | None = None) -> int:
    """Check the alerts matching `query` (all by default) and return how many emails were sent.

    `notified` marks an alert as emailed. It is cleared when the price rises above the target
    again, so the next drop sends a new email.
    """
    items = await alerts.find(query or {}).to_list()
    found = {p["id"]: p for p in await products_by_ids(list({a["product_id"] for a in items}))}
    sent = 0
    for alert in items:
        product = found.get(alert["product_id"])
        if not product:
            continue
        reached = product["lowest"]["price"] <= alert["target_price"]
        if reached == alert.get("notified", False):
            continue
        if reached:
            user = await users.find_one({"_id": alert["user_id"]})
            if not user:
                continue
            try:
                await send("price_drop", user, event=product["id"], product=product, target=alert["target_price"])
            except HTTPException:
                continue  # not marked, so the next check tries again
            sent += 1
        await alerts.update_one({"_id": alert["_id"]}, {"$set": {"notified": reached}})
    return sent
