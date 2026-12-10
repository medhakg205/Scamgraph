from fastapi import APIRouter, Query

from app import pipeline
from app.errors import APIError
from app.models import CheckResult

router = APIRouter(tags=["extension"])


@router.get("/check", response_model=CheckResult)
def check(url: str = Query(..., min_length=1, max_length=2048)):
    result = pipeline.check_url(url)
    if result is None:
        raise APIError(422, "invalid_url", "That does not look like a valid web address")
    return result
