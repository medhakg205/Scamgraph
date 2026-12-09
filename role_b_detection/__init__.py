"""Role B URL, behaviour, similarity, and report-risk analysis."""

from .analysis import (
    DEFAULT_MODEL_NAME,
    SCORING_WEIGHTS,
    SIMILARITY_THRESHOLD,
    analyze_url,
    detect_behaviour,
    find_similar,
    score_report,
)

__all__ = [
    "DEFAULT_MODEL_NAME",
    "SCORING_WEIGHTS",
    "SIMILARITY_THRESHOLD",
    "analyze_url",
    "detect_behaviour",
    "find_similar",
    "score_report",
]