"""Evidence extraction: pull URLs, phones, emails and payment IDs out of free text,
and normalise them so the same indicator always has the same form."""
import re
from typing import Iterable, List, Optional
from urllib.parse import urlsplit

from app import config

URL_RE = re.compile(r"(?:https?://|www\.)[^\s<>\"']+", re.IGNORECASE)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}")
# Payment handle such as name@bank (no dot after the @), e.g. UPI IDs.
UPI_RE = re.compile(r"(?<![\w.@\-])[A-Za-z0-9._\-]{2,}@[A-Za-z]{2,}(?![\w@\-]|\.\w)")
PHONE_RE = re.compile(r"(?<![\w.])\+?\d[\d \-()]{8,17}\d(?!\w)")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}")

TRAILING_PUNCT = ".,;:!?)]}'\""


def normalize_url(raw: str) -> Optional[str]:
    """Lowercase scheme and host, add http:// if missing, drop fragment and a bare '/'."""
    raw = (raw or "").strip().rstrip(TRAILING_PUNCT)
    if not raw:
        return None
    if "://" not in raw:
        raw = "http://" + raw
    try:
        parts = urlsplit(raw)
        host = parts.hostname
    except ValueError:
        return None
    if not host or "." not in host:
        return None
    scheme = parts.scheme.lower()
    netloc = parts.netloc.lower()
    path = "" if parts.path == "/" else parts.path
    query = f"?{parts.query}" if parts.query else ""
    return f"{scheme}://{netloc}{path}{query}"


def url_host(url: str) -> str:
    """Host without a leading 'www.' ('' if unreadable)."""
    normalized = normalize_url(url)
    if not normalized:
        return ""
    host = urlsplit(normalized).hostname or ""
    return host[4:] if host.startswith("www.") else host


def is_shared_service(host: str) -> bool:
    return any(host == s or host.endswith("." + s) for s in config.SHARED_SERVICES)


def normalize_phone(raw: str) -> Optional[str]:
    """Return '+<country><number>' or None if this does not look like a phone number."""
    raw = raw.strip()
    if DATE_RE.match(raw):
        return None
    digits = re.sub(r"\D", "", raw)
    cc = config.DEFAULT_COUNTRY_CODE
    if len(digits) == 10:
        digits = cc + digits
    elif len(digits) == 11 and digits.startswith("0"):
        digits = cc + digits[1:]
    if not 11 <= len(digits) <= 13:
        return None
    return "+" + digits


def _dedupe(items: Iterable[str]) -> List[str]:
    seen, out = set(), []
    for item in items:
        if item and item not in seen:
            seen.add(item)
            out.append(item)
    return out


def extract_indicators(text: str, extra_urls: Optional[List[str]] = None) -> dict:
    urls = [normalize_url(m.group()) for m in URL_RE.finditer(text)]
    urls += [normalize_url(u) for u in (extra_urls or [])]

    # Remove URLs, then emails, so later patterns do not match inside them.
    rest = URL_RE.sub(" ", text)
    emails = [e.lower() for e in EMAIL_RE.findall(rest)]
    rest = EMAIL_RE.sub(" ", rest)
    payment_ids = [p.lower() for p in UPI_RE.findall(rest)]
    rest = UPI_RE.sub(" ", rest)
    phones = [normalize_phone(m.group()) for m in PHONE_RE.finditer(rest)]

    return {
        "urls": _dedupe(urls),
        "phones": _dedupe(phones),
        "emails": _dedupe(emails),
        "payment_ids": _dedupe(payment_ids),
    }
