import asyncio

from pymongo import ASCENDING, DESCENDING, AsyncMongoClient

from app.config import settings

client = AsyncMongoClient(settings.mongodb_uri, tz_aware=True)
db = client[settings.mongodb_db_name]

products = db.products
users = db.users
searches = db.searches
alerts = db.alerts
embed_cache = db.embed_cache
login_attempts = db.login_attempts
rate_limits = db.rate_limits


async def init_indexes() -> None:
    """All at once: this runs each time the server wakes up, while a visitor may be waiting."""
    await asyncio.gather(
        users.create_index("email", unique=True),
        *(expiring.create_index("expires_at", expireAfterSeconds=0) for expiring in (login_attempts, rate_limits, embed_cache)),
        products.create_index([("category", ASCENDING), ("brand", ASCENDING)]),
        searches.create_index([("user_id", ASCENDING), ("ts", DESCENDING)]),
        alerts.create_index([("user_id", ASCENDING), ("product_id", ASCENDING)], unique=True),
    )
