"""Role B URL analysis wired into the backend."""
from urllib.parse import urlsplit

from app.extraction import normalize_url
from role_b_detection import analyze_url as _role_b_analyze_url

TRUSTED = {"google.com", "github.com", "wikipedia.org", "microsoft.com", "apple.com"}


def analyze_url(url: str) -> dict:
    normalized = normalize_url(url)
    target = normalized or (url or "").strip()
    if not target:
        return {"score": 0, "reasons": []}

    host = (urlsplit(target).hostname or "").lower()
    bare = host[4:] if host.startswith("www.") else host
    if bare and any(bare == t or bare.endswith("." + t) for t in TRUSTED):
        return {"score": 0, "reasons": []}

    result = _role_b_analyze_url(target)
    reasons = [
        r for r in result.get("reasons", [])
        if r != "No notable structural URL heuristic was detected; reputation was not checked."
    ]
    return {"score": result.get("score", 0), "reasons": reasons}
