from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from app.db import alerts, embed_cache, products, searches, users
from app.schemas import AlertIn
from app.security import current_user
from app.services.ai import normalize, query_key
from app.services.catalog import LIST_FIELDS, get_product, products_by_ids, public, semantic_scores
from app.services.mailer import send
from app.services.price_alerts import notify_price_drops

router = APIRouter(prefix="/me", tags=["me"])


# ── Wishlist ────────────────────────────────────────────────
@router.get("/wishlist")
async def wishlist(user: dict = Depends(current_user)):
    return await products_by_ids(user.get("wishlist", [])[::-1])


# Not under /wishlist/, where "email" would be read as a product id.
@router.post("/wishlist-email")
async def email_wishlist(user: dict = Depends(current_user)):
    items = await wishlist(user)
    if not items:
        raise HTTPException(400, "Your wishlist is empty")
    await send("wishlist", user, products=items)
    return {"ok": True}


@router.post("/wishlist/{pid}")
async def add_to_wishlist(pid: str, user: dict = Depends(current_user)):
    await get_product(pid, {"_id": 1})
    await users.update_one({"_id": user["_id"]}, {"$addToSet": {"wishlist": pid}})
    return {"ok": True}


@router.delete("/wishlist/{pid}")
async def remove_from_wishlist(pid: str, user: dict = Depends(current_user)):
    await users.update_one({"_id": user["_id"]}, {"$pull": {"wishlist": pid}})
    return {"ok": True}


# ── Search history ──────────────────────────────────────────
@router.get("/history")
async def search_history(user: dict = Depends(current_user)):
    docs = await searches.find({"user_id": user["_id"]}).sort("ts", -1).limit(20).to_list()
    return [{"query": d["query"], "ts": d["ts"]} for d in docs]


@router.delete("/history")
async def clear_history(user: dict = Depends(current_user)):
    await searches.delete_many({"user_id": user["_id"]})
    return {"ok": True}


# ── Price alerts ────────────────────────────────────────────
@router.get("/alerts")
async def list_alerts(user: dict = Depends(current_user)):
    items = await alerts.find({"user_id": user["_id"]}).sort("created_at", -1).to_list()
    found = {p["id"]: p for p in await products_by_ids([a["product_id"] for a in items])}
    result = []
    for a in items:
        if product := found.get(a["product_id"]):
            current = (product["lowest"] or {}).get("price")
            result.append({
                "id": str(a["_id"]),
                "product": product,
                "target_price": a["target_price"],
                "triggered": current is not None and current <= a["target_price"],
            })
    return result


@router.post("/alerts", status_code=201)
async def create_alert(body: AlertIn, background: BackgroundTasks, user: dict = Depends(current_user)):
    await get_product(body.product_id, {"_id": 1})
    alert = {"user_id": user["_id"], "product_id": body.product_id}
    await alerts.update_one(alert, {
        "$set": {"target_price": body.target_price, "notified": False},
        "$setOnInsert": {"created_at": datetime.now(timezone.utc)},
    }, upsert=True)
    background.add_task(notify_price_drops, alert)  # the price may already be at the target
    return {"ok": True}


@router.delete("/alerts/{alert_id}")
async def delete_alert(alert_id: str, user: dict = Depends(current_user)):
    try:
        oid = ObjectId(alert_id)
    except InvalidId as exc:
        raise HTTPException(404, "Alert not found") from exc
    await alerts.delete_one({"_id": oid, "user_id": user["_id"]})
    return {"ok": True}


# ── Personalized recommendations ────────────────────────────
@router.get("/for-you")
async def for_you(user: dict = Depends(current_user)):
    wishlist = user.get("wishlist", [])
    alert_ids = await alerts.distinct("product_id", {"user_id": user["_id"]})
    seed_ids = list(dict.fromkeys(wishlist + alert_ids))
    vectors = [d["embedding"] async for d in products.find({"_id": {"$in": seed_ids}}, {"embedding": 1})]
    recent = await searches.find({"user_id": user["_id"]}).sort("ts", -1).limit(5).to_list()
    vectors += [d["v"] async for d in embed_cache.find({"_id": {"$in": [query_key(s["query"]) for s in recent]}})]

    if not vectors:
        popular = await products.find({}, LIST_FIELDS).sort([("rating", -1), ("rating_count", -1)]).limit(8).to_list()
        return {"personalized": False, "products": [public(d) for d in popular]}

    taste = normalize([sum(col) / len(vectors) for col in zip(*vectors)])
    scores = await semantic_scores(taste, limit=8 + len(seed_ids))
    picks = [pid for pid in scores if pid not in seed_ids][:8]
    return {"personalized": True, "products": await products_by_ids(picks)}
