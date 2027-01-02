from fastapi import HTTPException
from pymongo.errors import OperationFailure

from app.db import products

VECTOR_INDEX = "product_vector"
PLATFORM_NAMES = {"amazon": "Amazon", "flipkart": "Flipkart", "myntra": "Myntra", "reliance": "Reliance Digital"}
DETAIL_FIELDS = {"embedding": 0, "ai": 0}
LIST_FIELDS = {**DETAIL_FIELDS, "specs": 0, "summary": 0}


def public(doc: dict) -> dict:
    out = {k: v for k, v in doc.items() if k not in ("_id", "embedding", "ai")}
    return {"id": doc["_id"], **out}


async def get_product(pid: str, fields: dict | None = None) -> dict:
    doc = await products.find_one({"_id": pid}, fields)
    if not doc:
        raise HTTPException(404, "Product not found")
    return doc


async def products_by_ids(ids: list[str], fields: dict | None = LIST_FIELDS) -> list[dict]:
    docs = {d["_id"]: d async for d in products.find({"_id": {"$in": ids}}, fields)}
    return [public(docs[i]) for i in ids if i in docs]


def _cosine_ranked(vector, docs, limit):
    scored = [(d["_id"], sum(a * b for a, b in zip(vector, d["embedding"]))) for d in docs]
    return dict(sorted(scored, key=lambda s: s[1], reverse=True)[:limit])


async def semantic_scores(vector: list[float], limit: int = 20, category: str | None = None) -> dict[str, float]:
    """Cosine similarity of products to `vector`, best first (Atlas Vector Search, local fallback)."""
    stage = {"index": VECTOR_INDEX, "path": "embedding", "queryVector": vector,
             "numCandidates": max(limit * 10, 100), "limit": limit}
    if category:
        stage["filter"] = {"category": category}
    try:
        cursor = await products.aggregate(
            [{"$vectorSearch": stage}, {"$project": {"score": {"$meta": "vectorSearchScore"}}}]
        )
        # Atlas reports cosine as (1 + cos) / 2; convert back to cosine.
        if scores := {d["_id"]: d["score"] * 2 - 1 async for d in cursor}:
            return scores
    except OperationFailure:
        pass
    # No index, or one that is still being built (Atlas then answers with nothing instead of an error).
    docs = await products.find({"category": category} if category else {}, {"embedding": 1}).to_list()
    return _cosine_ranked(vector, docs, limit)


def store_name(listing: dict) -> str:
    """Store name for AI prompts, with a note when it sells another version, e.g. one with more storage."""
    return PLATFORM_NAMES[listing["platform"]] + (f" ({listing['differs']})" if "differs" in listing else "")


def brief(doc: dict, with_id: bool = True) -> str:
    """Compact one-line product description used as AI context. The id is for answers that must refer to products by it."""
    specs = "; ".join(f"{s['label']}: {s['value']}" for s in doc.get("specs", []))
    stores = ", ".join(f"{store_name(l)} ₹{l['price']:,}" for l in doc["listings"])
    variant = f" | {doc['variant']}" if doc.get("variant") else ""
    label = f"[{doc['_id']}] " if with_id else ""
    return (f"{label}{doc['name']}{variant} | {doc['category']} | prices: {stores} | "
            f"rating {doc['rating']}★ ({doc['rating_count']:,} ratings) | {specs}")
