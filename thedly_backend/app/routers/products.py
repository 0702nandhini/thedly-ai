from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from app.db import products, searches
from app.schemas import Rupees
from app.security import optional_user
from app.services.ai import embed_query
from app.services.catalog import DETAIL_FIELDS, LIST_FIELDS, get_product, products_by_ids, public, semantic_scores
from app.services.limits import Visitor, take
from app.services.pricing import price_history

router = APIRouter(prefix="/products", tags=["products"])

SORTS = {
    "price_asc": (lambda p: p["lowest"]["price"], False),
    "price_desc": (lambda p: p["lowest"]["price"], True),
    "rating": (lambda p: (p["rating"], p["rating_count"]), True),
    "savings": (lambda p: p["savings"], True),
}
SEMANTIC_FLOOR = 0.55  # minimum cosine similarity for an AI-search match
SEMANTIC_BAND = 0.07   # keep matches within this distance of the best one
AI_SEARCHES = (60, timedelta(minutes=5))  # per visitor; after that only names and brands are matched


def _csv(value: str | None) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()] if value else []


@router.get("/meta")
async def catalog_meta():
    pipeline = [
        {"$sort": {"rating_count": -1}},  # so `images` lists the most popular products first
        {"$group": {
            "_id": "$category",
            "count": {"$sum": 1},
            "brands": {"$addToSet": "$brand"},
            "min_price": {"$min": "$lowest.price"},
            "max_price": {"$max": "$lowest.price"},
            "images": {"$push": "$image"},
        }},
        {"$sort": {"_id": 1}},
    ]
    groups = await (await products.aggregate(pipeline)).to_list()
    return {"categories": [
        {"name": g["_id"], "count": g["count"], "brands": sorted(g["brands"]),
         "min_price": g["min_price"], "max_price": g["max_price"],
         "images": [i for i in g["images"] if i][:3]}
        for g in groups
    ]}


@router.get("/search")
async def search(
    visitor: Visitor,
    q: str = Query("", max_length=200),
    category: str | None = None,
    brands: str | None = None,
    platforms: str | None = None,
    min_price: Rupees | None = None,
    max_price: Rupees | None = None,
    min_rating: float | None = None,
    sort: Literal["relevance", "price_asc", "price_desc", "rating", "savings"] = "relevance",
    save: bool = False,
    user: dict | None = Depends(optional_user),
):
    query: dict = {}
    if category:
        query["category"] = category
    if brand_list := _csv(brands):
        query["brand"] = {"$in": brand_list}
    if platform_list := _csv(platforms):
        query["listings.platform"] = {"$in": platform_list}
    if min_price is not None or max_price is not None:
        query["lowest.price"] = {k: v for k, v in (("$gte", min_price), ("$lte", max_price)) if v is not None}
    if min_rating:
        query["rating"] = {"$gte": min_rating}

    docs = [public(d) for d in await products.find(query, LIST_FIELDS).to_list()]
    q = " ".join(q.split())
    ai_used = False

    if q:
        if user and save:
            await searches.update_one(
                {"user_id": user["_id"], "query": q.lower()},
                {"$set": {"ts": datetime.now(timezone.utc)}}, upsert=True,
            )
        tokens = q.lower().split()
        relevance = {}
        for d in docs:
            haystack = f"{d['name']} {d['brand']} {d['category']} {d.get('variant') or ''}".lower()
            if all(t in haystack for t in tokens):
                relevance[d["id"]] = 2.0

        # Exact name/brand matches win; otherwise fall back to AI semantic matching.
        use_ai = not relevance and await take(f"search:{visitor}", *AI_SEARCHES)
        if use_ai and (vector := await embed_query(q)):
            scores = await semantic_scores(vector, limit=30, category=category)
            best = max(scores.values(), default=0)
            for pid, score in scores.items():
                if score >= SEMANTIC_FLOOR and score >= best - SEMANTIC_BAND:
                    relevance[pid] = score
                    ai_used = True
        docs = sorted((d for d in docs if d["id"] in relevance), key=lambda d: relevance[d["id"]], reverse=True)

    if sort in SORTS:
        key, reverse = SORTS[sort]
        docs.sort(key=key, reverse=reverse)
    return {"results": docs, "total": len(docs), "ai": ai_used}


@router.get("/deals")
async def deals(limit: int = Query(8, ge=1, le=24)):
    docs = await products.find({}, LIST_FIELDS).sort([("savings", -1), ("rating_count", -1)]).limit(limit).to_list()
    return [public(d) for d in docs]


@router.get("/compare")
async def compare(ids: str):
    id_list = _csv(ids)[:3]
    if not id_list:
        raise HTTPException(400, "Provide product ids")
    return await products_by_ids(id_list, DETAIL_FIELDS)


@router.get("/{pid}")
async def product_detail(pid: str):
    return public(await get_product(pid, DETAIL_FIELDS))


@router.get("/{pid}/history")
async def product_history(pid: str):
    rows, stats = price_history(await get_product(pid, {"listings": 1, "price_date": 1}))
    return {"series": rows, "stats": stats}


@router.get("/{pid}/similar")
async def similar(pid: str):
    product = await get_product(pid, {"embedding": 1})
    scores = await semantic_scores(product["embedding"], limit=7)
    return await products_by_ids([i for i in scores if i != pid][:6])
