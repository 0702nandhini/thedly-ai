"""Seed THEDLY's catalog into MongoDB from data/catalog.json.

Run from the backend folder:  venv\\Scripts\\python -m scripts.seed
The catalog holds real store prices captured on each product's `price_date`,
with official product images hosted on Cloudinary. Re-running updates it in
place, so the live site never shows an empty catalog, and emails
everyone whose target price has now been reached.

Every product needs prices from at least two stores. If one has fewer, nothing is
loaded and its name is printed.
"""

import asyncio
import json
from pathlib import Path

from pymongo import ReplaceOne
from pymongo.errors import OperationFailure
from pymongo.operations import SearchIndexModel

from app.config import settings
from app.db import client, products
from app.http import http
from app.services.ai import embed
from app.services.catalog import VECTOR_INDEX
from app.services.price_alerts import notify_price_drops
from app.services.pricing import summarize

CATALOG_FILE = Path(__file__).resolve().parent.parent / "data" / "catalog.json"
MIN_STORES = 2  # a comparison needs at least two prices


def build_product(item: dict) -> dict:
    lowest, savings = summarize(item["listings"])
    doc = {k: v for k, v in item.items() if k != "id"}
    return {"_id": item["id"], **doc, "lowest": lowest, "savings": savings}


def embedding_text(doc: dict) -> str:
    specs = ". ".join(f"{s['label']}: {s['value']}" for s in doc["specs"])
    return f"{doc['name']} by {doc['brand']}, {doc['category']}. {doc['summary']} {specs}."


async def ensure_vector_index() -> None:
    model = SearchIndexModel(
        name=VECTOR_INDEX,
        type="vectorSearch",
        definition={"fields": [
            {"type": "vector", "path": "embedding", "numDimensions": settings.embed_dim, "similarity": "cosine"},
            {"type": "filter", "path": "category"},
        ]},
    )
    try:
        existing = [i["name"] async for i in await products.list_search_indexes()]
        if VECTOR_INDEX not in existing:
            await products.create_search_index(model)
            print("Vector index created (Atlas builds it in about a minute).")
    except OperationFailure as exc:
        print(f"Vector index skipped ({exc.details.get('errmsg', exc)}); local similarity fallback will be used.")


async def main() -> None:
    catalog = json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    if single := [item["name"] for item in catalog if len(item["listings"]) < MIN_STORES]:
        raise SystemExit(f"Nothing loaded. Add a second store price for: {', '.join(single)}.")
    docs = [build_product(item) for item in catalog]
    vectors = await embed([embedding_text(d) for d in docs])
    for doc, vector in zip(docs, vectors):
        doc["embedding"] = vector

    await products.bulk_write([ReplaceOne({"_id": doc["_id"]}, doc, upsert=True) for doc in docs])
    await products.delete_many({"_id": {"$nin": [doc["_id"] for doc in docs]}})
    await ensure_vector_index()
    print(f"Seeded {len(docs)} products.")
    print(f"Sent {await notify_price_drops()} price-drop emails.")
    await http.aclose()
    await client.close()


if __name__ == "__main__":
    asyncio.run(main())
