"""Role B structural URL analysis wired into the backend."""
from role_b_detection import analyze_url as _role_b_analyze_url


def analyze_url(url: str) -> dict:
    result = _role_b_analyze_url(url)
    return {"score": result["score"], "reasons": result["reasons"]}
