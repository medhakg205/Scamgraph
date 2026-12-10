"""Evidence extraction: pull URLs, phones, emails and payment IDs out of free text,
and normalise them so the same indicator always has the same form."""
import ipaddress
import re
from typing import Iterable, List, Optional
from urllib.parse import urlsplit

from app import config

URL_RE = re.compile(r"(?<![\w@.-])(?:(?:[a-z][a-z0-9+.-]*://|www\.)[^\s<>\"']+|(?:[\w-]+\.)+(?:example|test|invalid|com|org|net)(?![\w@-]|\.[\w-])(?:[/:?#][^\s<>\"']*)?)", re.IGNORECASE)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}")
# Payment handle such as name@bank (no dot after the @), e.g. UPI IDs.
UPI_RE = re.compile(r"(?<![\w.@\-])[A-Za-z0-9._\-]{2,}@[A-Za-z]{2,}(?![\w@\-]|\.\w)")
PHONE_RE = re.compile(r"(?<![\w.])(?:\+?\d|\(\d)[\d \-()]{8,17}\d(?!\w)")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}")

TRAILING_PUNCT = ".,;:!?)]}'\""


def normalize_url(raw: str) -> Optional[str]:
    """Canonical HTTP(S) resource, with query identity and without userinfo or fragment."""
    raw = (raw or "").strip()
    if not raw or any(ch.isspace() or ord(ch) < 32 for ch in raw) or "\\" in raw:
        return None
    if "://" not in raw:
        raw = "http://" + raw
    try:
        parts = urlsplit(raw)
        host = parts.hostname
        port = parts.port
        if not host or parts.scheme not in {"http", "https"}:
            return None
        try:
            address = ipaddress.ip_address(host)
        except ValueError:
            host = host.rstrip(".").encode("idna").decode("ascii")
            if len(host) > 253 or "." not in host or not all(
                re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label)
                for label in host.split(".")
            ):
                return None
        else:
            host = f"[{address}]" if address.version == 6 else str(address)
    except (ValueError, UnicodeError):
        return None
    default_port = 443 if parts.scheme == "https" else 80
    authority = host if port in (None, default_port) else f"{host}:{port}"
    path = "" if parts.path == "/" else parts.path
    query = f"?{parts.query}" if parts.query else ""
    return f"{parts.scheme}://{authority}{path}{query}"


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
    urls = [normalize_url(m.group().rstrip(TRAILING_PUNCT)) for m in URL_RE.finditer(text)]
    urls += [normalize_url(u) for u in (extra_urls or [])]

    # Remove URLs, then emails, so later patterns do not match inside them.
    rest = URL_RE.sub(" ", text)
    emails = [e.lower() for e in EMAIL_RE.findall(rest)]
    rest = EMAIL_RE.sub(" ", rest)
    payment_ids = [p.lower() for p in UPI_RE.findall(rest)]
    rest = UPI_RE.sub(" ", rest)
    phones = []
    for match in PHONE_RE.finditer(rest):
        prefix = rest[max(0, match.start() - 35):match.start()]
        if re.search(r"(?:invoice|transaction|reference|amount|order|inr|usd|rs)\s*(?:id|number|no\.?)?\s*[:#-]?\s*$|[₹$€]\s*$",
                     prefix, re.IGNORECASE):
            continue
        phones.append(normalize_phone(match.group()))

    return {
        "urls": _dedupe(urls),
        "phones": _dedupe(phones),
        "emails": _dedupe(emails),
        "payment_ids": _dedupe(payment_ids),
    }
