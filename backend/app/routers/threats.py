from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.config import settings
from app.database import get_db
from app.deps import get_current_user_id
from app.schemas import Severity, ThreatCreate, ThreatListResponse, ThreatOut, ThreatType
from app.services import cache as cache_service

router = APIRouter(prefix="/threats", tags=["threats"])


def _doc_to_out(doc: dict) -> ThreatOut:
    return ThreatOut(
        id=str(doc["_id"]),
        title=doc["title"],
        description=doc.get("description", ""),
        source=doc.get("source", ""),
        severity=Severity(doc["severity"]),
        threat_type=ThreatType(doc["threat_type"]),
        tags=list(doc.get("tags") or []),
        reference_url=doc.get("reference_url"),
        published_at=doc.get("published_at"),
        created_at=doc.get("created_at"),
    )


@router.get("", response_model=ThreatListResponse)
async def list_threats(
    q: str | None = None,
    severity: Severity | None = None,
    threat_type: ThreatType | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(25, ge=1, le=100),
    _: str = Depends(get_current_user_id),
):
    db = get_db()
    cache_payload = {
        "q": q,
        "severity": severity.value if severity else None,
        "threat_type": threat_type.value if threat_type else None,
        "skip": skip,
        "limit": limit,
    }
    ck = cache_service.cache_key("list", cache_payload)
    cached = await cache_service.get_json(ck)
    if cached is not None:
        return ThreatListResponse(**cached)

    filt: dict = {}
    if severity:
        filt["severity"] = severity.value
    if threat_type:
        filt["threat_type"] = threat_type.value

    if q and q.strip():
        query_filter = {**filt, "$text": {"$search": q.strip()}}
    else:
        query_filter = filt

    total = await db.threats.count_documents(query_filter)
    cursor = db.threats.find(query_filter).sort("published_at", -1).skip(skip).limit(limit)
    items = [_doc_to_out(d) async for d in cursor]
    body = ThreatListResponse(
        items=items,
        total=total,
        skip=skip,
        limit=limit,
    )
    await cache_service.set_json(ck, body.model_dump(mode="json"), settings.cache_ttl_seconds)
    return body


@router.get("/{threat_id}", response_model=ThreatOut)
async def get_threat(threat_id: str, _: str = Depends(get_current_user_id)):
    db = get_db()
    try:
        oid = ObjectId(threat_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid id")
    doc = await db.threats.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return _doc_to_out(doc)


@router.post("", response_model=ThreatOut, status_code=status.HTTP_201_CREATED)
async def create_threat(body: ThreatCreate, _: str = Depends(get_current_user_id)):
    db = get_db()
    now = datetime.now(timezone.utc)
    published = body.published_at or now
    doc = {
        "title": body.title,
        "description": body.description,
        "source": body.source,
        "severity": body.severity.value,
        "threat_type": body.threat_type.value,
        "tags": body.tags,
        "reference_url": body.reference_url,
        "published_at": published,
        "created_at": now,
    }
    res = await db.threats.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _doc_to_out(doc)
