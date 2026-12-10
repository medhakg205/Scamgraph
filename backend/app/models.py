from enum import Enum
from typing import List, Literal, Optional, Union

from pydantic import BaseModel, Field, field_validator

from app.extraction import normalize_url


class Category(str, Enum):
    internship = "internship"
    phishing = "phishing"
    rental = "rental"
    payment = "payment"
    event = "event"
    other = "other"


class ReportIn(BaseModel):
    category: Category
    text: str = Field(min_length=5, max_length=5000)
    url: Optional[str] = Field(default=None, max_length=2048)

    @field_validator("text")
    @classmethod
    def strip_text(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 5:
            raise ValueError("text must be at least 5 characters")
        return v

    @field_validator("url")
    @classmethod
    def blank_url_is_none(cls, v):
        if v is None:
            return None
        v = v.strip()
        if v and normalize_url(v) is None:
            raise ValueError("must be a valid HTTP or HTTPS URL")
        return v or None


class Indicators(BaseModel):
    urls: List[str] = []
    phones: List[str] = []
    emails: List[str] = []
    payment_ids: List[str] = []


class Risk(BaseModel):
    score: int = Field(ge=0, le=100)
    level: Literal["low", "suspicious", "dangerous"]
    reasons: List[str] = []


class Report(BaseModel):
    id: str
    category: str
    text: str
    indicators: Indicators
    risk: Risk
    campaign_id: Optional[str] = None
    created_at: str


class Campaign(BaseModel):
    id: str
    label: str
    report_ids: List[str]
    report_count: int


class GraphNode(BaseModel):
    id: str
    type: str
    label: str
    risk: Union[Risk, Literal["low", "suspicious", "dangerous", "unknown"], int, None] = None
    category: Optional[str] = None
    campaign_id: Optional[str] = None


class GraphEdge(BaseModel):
    source: str
    target: str
    reason: str
    weight: int = 1


class Graph(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]
    campaigns: List[Campaign]


class CheckResult(BaseModel):
    url: str
    known: bool
    score: int
    level: Literal["low", "suspicious", "dangerous"]
    reasons: List[str]
