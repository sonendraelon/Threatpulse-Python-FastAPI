from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import close_db, connect_db, get_db
from app.routers import auth, ingest, threats
from app.services import cache as cache_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    await _seed_if_empty()
    yield
    await cache_service.close_redis()
    await close_db()


async def _seed_if_empty() -> None:
    db = get_db()
    count = await db.threats.count_documents({})
    if count > 0:
        return
    from datetime import datetime, timezone

    now = datetime.now(timezone.utc)
    samples = [
        {
            "title": "CVE-2024-90001: Buffer overflow in legacy VPN appliance",
            "description": "Authenticated attackers may execute arbitrary code; patch available in vendor advisory.",
            "source": "NVD (seed)",
            "severity": "high",
            "threat_type": "cve",
            "tags": ["vpn", "overflow"],
            "reference_url": "https://nvd.nist.gov/",
            "published_at": now,
            "created_at": now,
        },
        {
            "title": "APT group leverages living-off-the-land binaries",
            "description": "Detection focus on parent-child process chains and unusual WMI usage.",
            "source": "Threat report (seed)",
            "severity": "medium",
            "threat_type": "threat_actor",
            "tags": ["apt", "lolbins"],
            "reference_url": None,
            "published_at": now,
            "created_at": now,
        },
        {
            "title": "Forum chatter: access broker recruiting for ransomware affiliates",
            "description": "OSINT summary of recruitment threads; no victim data included.",
            "source": "Dark web monitor (seed)",
            "severity": "low",
            "threat_type": "dark_web",
            "tags": ["ransomware", "recruitment"],
            "reference_url": None,
            "published_at": now,
            "created_at": now,
        },
    ]
    await db.threats.insert_many(samples)


app = FastAPI(
    title="ThreatPulse API",
    description="Threat intelligence aggregator — FastAPI, MongoDB, Redis, Celery",
    version="1.0.0",
    lifespan=lifespan,
)

from app.config import settings

_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(threats.router, prefix="/api")
app.include_router(ingest.router, prefix="/api")


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "threatpulse-api"}
