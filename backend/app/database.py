from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.config import settings

_client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(settings.mongodb_uri)
    return _client


def get_db() -> AsyncIOMotorDatabase:
    return get_client()[settings.mongodb_db]


async def connect_db() -> None:
    db = get_db()
    await db.threats.create_index([("title", "text"), ("description", "text")])
    await db.threats.create_index("severity")
    await db.threats.create_index("threat_type")
    await db.threats.create_index("published_at")
    await db.users.create_index("email", unique=True)


async def close_db() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None
