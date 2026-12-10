from typing import List

from fastapi import APIRouter, Depends, Header

from app import database as db, pipeline
from app.errors import APIError
from app.models import Report, ReportIn
from app.ratelimit import enforce_rate_limit

router = APIRouter(tags=["reports"])


@router.post("/reports", response_model=Report, status_code=201, dependencies=[Depends(enforce_rate_limit)])
def create_report(payload: ReportIn, idempotency_key: str | None = Header(default=None, pattern=r"^[A-Za-z0-9_-]{16,80}$")):
    return pipeline.ingest_report(payload.category.value, payload.text, payload.url, idempotency_key)


@router.get("/reports", response_model=List[Report])
def list_reports():
    return list(reversed(db.list_reports()))


@router.get("/reports/{report_id}", response_model=Report)
def get_report(report_id: str):
    report = db.get_report(report_id)
    if not report:
        raise APIError(404, "not_found", f"Report {report_id} not found")
    return report
