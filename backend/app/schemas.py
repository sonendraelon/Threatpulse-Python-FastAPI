from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, EmailStr, Field


class Severity(str, Enum):
    critical = "critical"
    high = "high"
    medium = "medium"
    low = "low"
    info = "info"


class ThreatType(str, Enum):
    cve = "cve"
    threat_actor = "threat_actor"
    dark_web = "dark_web"
    other = "other"


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    name: str = Field(min_length=1, max_length=120)


class UserPublic(BaseModel):
    id: str
    email: EmailStr
    name: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ThreatCreate(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    description: str = Field(default="", max_length=20000)
    source: str = Field(default="manual", max_length=200)
    severity: Severity = Severity.medium
    threat_type: ThreatType = ThreatType.other
    tags: list[str] = Field(default_factory=list)
    reference_url: str | None = None
    published_at: datetime | None = None


class ThreatOut(BaseModel):
    id: str
    title: str
    description: str
    source: str
    severity: Severity
    threat_type: ThreatType
    tags: list[str]
    reference_url: str | None
    published_at: datetime | None
    created_at: datetime | None


class ThreatListResponse(BaseModel):
    items: list[ThreatOut]
    total: int
    skip: int
    limit: int


class IngestJobResponse(BaseModel):
    task_id: str
    status: str = "queued"


class TaskStatusResponse(BaseModel):
    task_id: str
    state: str
    result: Any | None = None
