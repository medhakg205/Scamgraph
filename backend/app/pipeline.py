"""The glue. Every new report goes through the same steps:

    extract -> analyse URLs -> store, correlate and score in one transaction

Reports are re-scored after every submission because a new report can change
the exact indicators shared by older reports.
"""
import hashlib
import json
import logging
import os
import re
import threading
import unicodedata
from difflib import SequenceMatcher
from typing import List, Optional
from urllib.parse import urlsplit

from app import config, database as db
from app.errors import APIError
from app.extraction import extract_indicators, normalize_url
from app.integrations.graph_builder import build_graph
from app.integrations.scoring import score_report
from app.integrations.url_analysis import analyze_url
from app.utils import level_for, now_iso
from role_b_detection import detect_behaviour

log = logging.getLogger("scamgraph")

_lock = threading.RLock()
_graph_cache: dict = {"nodes": [], "edges": [], "campaigns": []}


def analyze_urls(urls: List[str]) -> dict:
    results = [{"url": u, **analyze_url(u)} for u in urls]
    if not results:
        return {"score": 0, "reasons": [], "urls": []}
    worst = max(results, key=lambda r: r["score"])
    return {"score": worst["score"], "reasons": worst["reasons"], "urls": results}


def _evidence_reports(reports: List[dict]) -> List[dict]:
    # Keep all reports visible, but near-identical reports with the same evidence
    # cannot corroborate each other or increase the number of graph connections.
    unique = []
    seen = {}
    fingerprints = set()
    for report in reports:
        # The optional form URL is evidence for a genuine report, but changing
        # that field cannot make a copied message an independent observation.
        message_indicators = extract_indicators(report["text"])
        key = tuple((kind, tuple(sorted(values))) for kind, values in sorted(message_indicators.items()))
        normalized = unicodedata.normalize("NFKC", report["text"]).casefold()
        text = " ".join(re.findall(r"\w+", normalized)) or normalized.strip()
        fingerprint = hashlib.sha256(json.dumps((key, text), ensure_ascii=False).encode()).digest()
        if fingerprint in fingerprints:
            continue
        fingerprints.add(fingerprint)
        candidates = seen.setdefault(key, [])
        if any(text == candidate or SequenceMatcher(None, *sorted((candidate, text))).ratio() >= 0.88
               for candidate in candidates):
            continue
        candidates.append(text)
        unique.append(report)
    return unique


def _rebuild(connection) -> dict:
    reports = db.list_reports(connection=connection)
    evidence = _evidence_reports(reports)
    graph = build_graph(evidence, [])
    by_id = {r["id"]: r for r in reports}
    graph_nodes = {n["id"]: n for n in graph["nodes"]}
    shared = {r["id"]: {kind: set() for kind in r["indicators"]} for r in reports}
    for edge in graph["edges"]:
        a, b = edge["source"], edge["target"]
        for kind, label in (("phones", "phone number"), ("payment_ids", "payment identifier"),
                            ("emails", "email address"), ("urls", "full URL")):
            common = set(by_id[a]["indicators"][kind]) & set(by_id[b]["indicators"][kind])
            for value in common:
                if f"Shared {label}: {value}" in edge["reason"].split("; "):
                    shared[a][kind].add(value)
                    shared[b][kind].add(value)

    for report in reports:
        rid = report["id"]
        node = graph_nodes.get(rid)
        if node is None:
            node = {"id": rid, "type": "report", "label": f"{report['category']} · {rid}",
                    "category": report["category"], "campaign_id": None}
            graph["nodes"].append(node)
        risk = score_report(report["url_analysis"], [],
                            {"shared_indicators": {k: sorted(v) for k, v in shared[rid].items()}},
                            behaviour_result=detect_behaviour(report["text"]))
        node["risk"] = risk
        db.update_derived(rid, risk, node["campaign_id"], connection=connection)
    return graph


def rebuild_all() -> None:
    global _graph_cache
    with _lock:
        with db.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            graph = _rebuild(connection)
        _graph_cache = graph


def get_graph() -> dict:
    with _lock:
        return _graph_cache


def _insert(connection, category, text, url=None, created_at=None):
    indicators = extract_indicators(text, extra_urls=[url] if url else None)
    return db.insert_report(category, text, indicators, analyze_urls(indicators["urls"]),
                            created_at or now_iso(), connection=connection)


def ingest_report(category: str, text: str, url: Optional[str] = None,
                  request_key: Optional[str] = None) -> dict:
    global _graph_cache
    with _lock:
        with db.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            if request_key:
                payload_hash = hashlib.sha256(json.dumps((category, text, url)).encode()).hexdigest()
                previous = connection.execute(
                    "SELECT payload_hash, report_id FROM report_requests WHERE request_key = ?",
                    (request_key,),
                ).fetchone()
                if previous:
                    if previous["payload_hash"] != payload_hash:
                        raise APIError(409, "submission_conflict", "This submission key was already used for another report.")
                    return db.get_report(previous["report_id"], connection=connection)
            report_id = _insert(connection, category, text, url)
            if request_key:
                connection.execute("INSERT INTO report_requests VALUES (?, ?, ?)",
                                   (request_key, payload_hash, report_id))
            graph = _rebuild(connection)
            report = db.get_report(report_id, connection=connection)
        _graph_cache = graph
        return report


def check_url(raw_url: str) -> Optional[dict]:
    """Used by the browser extension. Returns None if the URL cannot be read."""
    normalized = normalize_url(raw_url)
    if not normalized:
        return None
    live = analyze_url(raw_url)
    matches = [r for r in db.list_reports() if normalized in r["indicators"]["urls"]]
    if not matches:
        reasons = list(live["reasons"])
        if not urlsplit(normalized).query:
            reasons.append("Assessment covers the supplied resource. Query-specific reports may not match.")
        return {"url": normalized, "known": False, "score": live["score"],
                "level": level_for(live["score"]), "reasons": reasons}

    best = max(matches, key=lambda r: r["risk"]["score"])
    score = max(best["risk"]["score"], live["score"])
    reasons = [f"Matched {len(matches)} stored report(s); reporter independence is unknown."]
    extra = live["reasons"] if live["score"] > best["risk"]["score"] else []
    for reason in best["risk"]["reasons"] + extra:
        if reason not in reasons:
            reasons.append(reason)
    return {"url": normalized, "known": True, "score": score,
            "level": level_for(score), "reasons": reasons}


def seed_if_empty() -> int:
    if not config.SEED_ON_EMPTY or db.count_reports() > 0 or not os.path.exists(config.SEED_FILE):
        return 0
    with open(config.SEED_FILE, encoding="utf-8") as f:
        items = json.load(f)
    global _graph_cache
    with _lock:
        with db.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            if connection.execute("SELECT 1 FROM reports LIMIT 1").fetchone():
                return 0
            for item in items:
                _insert(connection, item["category"], item["text"], item.get("url"), item.get("created_at"))
            graph = _rebuild(connection)
        _graph_cache = graph
    log.info("Seeded %d demo reports", len(items))
    return len(items)
