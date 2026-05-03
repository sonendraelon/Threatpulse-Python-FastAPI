import hashlib
import json
from typing import Any

import redis.asyncio as redis

from app.config import settings

_redis: redis.Redis | None = None


def _get_redis() -> redis.Redis:
    global _redis
    if _redis is None:
        _redis = redis.from_url(settings.redis_url, decode_responses=True)
    return _redis


def cache_key(prefix: str, payload: dict[str, Any]) -> str:
    raw = json.dumps(payload, sort_keys=True, default=str)
    h = hashlib.sha256(raw.encode()).hexdigest()[:32]
    return f"threatpulse:{prefix}:{h}"


async def get_json(key: str) -> Any | None:
    r = _get_redis()
    val = await r.get(key)
    if val is None:
        return None
    return json.loads(val)


async def set_json(key: str, value: Any, ttl: int | None = None) -> None:
    r = _get_redis()
    ttl = ttl if ttl is not None else settings.cache_ttl_seconds
    await r.set(key, json.dumps(value, default=str), ex=ttl)


async def close_redis() -> None:
    global _redis
    if _redis is not None:
        await _redis.close()
        _redis = None
