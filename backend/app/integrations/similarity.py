"""Role B semantic similarity (with lexical fallback) wired into the backend."""
import logging
import warnings

from app import config
from role_b_detection import find_similar as _role_b_find_similar

log = logging.getLogger("scamgraph")
_warned_fallback = False


def find_similar(report: dict, others: list) -> list:
    global _warned_fallback
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always", RuntimeWarning)
        matches = _role_b_find_similar(
            report,
            others,
            threshold=config.SIMILARITY_THRESHOLD,
        )
    if caught and not _warned_fallback:
        _warned_fallback = True
        log.warning("%s", caught[0].message)
    return matches
