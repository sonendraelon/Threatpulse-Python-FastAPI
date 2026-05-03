from datetime import datetime, timezone

from pymongo import MongoClient

from app.config import settings
from celery_app import celery_app

MOCK_FEED = [
    {
        "title": "CVE-2024-12345: Example RCE in demo service",
        "description": "A remote code execution vulnerability affects the demo threat feed parser.",
        "source": "mock_nvd",
        "severity": "critical",
        "threat_type": "cve",
        "tags": ["rce", "demo"],
        "reference_url": "https://nvd.nist.gov/vuln/detail/example",
    },
    {
        "title": "Threat actor cluster OCEAN-PHISH targets finance sector",
        "description": "Credential phishing campaigns using lookalike domains reported by industry partners.",
        "source": "mock_isac",
        "severity": "high",
        "threat_type": "threat_actor",
        "tags": ["phishing", "finance"],
        "reference_url": None,
    },
    {
        "title": "Dark web listing: bulk credentials for sale",
        "description": "Automated monitoring observed a new marketplace thread offering credential dumps.",
        "source": "mock_darkweb",
        "severity": "medium",
        "threat_type": "dark_web",
        "tags": ["credentials", "marketplace"],
        "reference_url": None,
    },
]


@celery_app.task(name="threatpulse.ingest_mock_feeds")
def ingest_mock_feeds() -> dict:
    now = datetime.now(timezone.utc)
    client = MongoClient(settings.mongodb_uri)
    try:
        db = client[settings.mongodb_db]
        inserted = 0
        for item in MOCK_FEED:
            exists = db.threats.find_one({"title": item["title"]})
            if exists:
                continue
            doc = {
                **item,
                "published_at": now,
                "created_at": now,
            }
            db.threats.insert_one(doc)
            inserted += 1
        return {"inserted": inserted, "skipped": len(MOCK_FEED) - inserted}
    finally:
        client.close()
