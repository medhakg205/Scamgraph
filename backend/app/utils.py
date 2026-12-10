from datetime import datetime, timezone

from app import config


def level_for(score: int) -> str:
    if score >= config.DANGEROUS_FROM:
        return "dangerous"
    if score >= config.SUSPICIOUS_FROM:
        return "suspicious"
    return "low"


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def id_number(report_id: str) -> int:
    """'r12' -> 12. Used to sort report IDs naturally."""
    digits = "".join(ch for ch in report_id if ch.isdigit())
    return int(digits) if digits else 0
