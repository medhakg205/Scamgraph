"""The glue. Every new report goes through the same steps:

    extract -> analyse URLs -> save -> find similar -> build graph -> score everything

Reports are re-scored after every submission because a new report can change
the evidence for older ones (a phone number that now appears three times).
"""
import json
import logging
import os
import threading
from typing import List, Optional

from app import config, database as db
from app.extraction import extract_indicators, is_shared_service, normalize_url, url_host
from app.integrations.graph_builder import build_graph
from app.integrations.scoring import score_report
from app.integrations.similarity import find_similar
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


def compute_similar_links(reports: List[dict]) -> List[dict]:
    links = []
    for i, report in enumerate(reports):
        for match in find_similar(report, reports[:i]):
            links.append({"source": match["report_id"], "target": report["id"],
                          "similarity": match["similarity"]})
    return links


def rebuild_all() -> None:
    """Recompute links, graph, campaigns and risk for every report."""
    global _graph_cache
    with _lock:
        reports = db.list_reports()
        links = compute_similar_links(reports)
        graph = build_graph(reports, links)

        campaigns = {c["id"]: c for c in graph["campaigns"]}
        campaign_of = {n["id"]: n.get("campaign_id") for n in graph["nodes"]}
        edge_reasons = {r["id"]: [] for r in reports}
        for edge in graph["edges"]:
            if edge["source"] in edge_reasons:
                edge_reasons[edge["source"]].append(edge["reason"])
            if edge["target"] in edge_reasons:
                edge_reasons[edge["target"]].append(edge["reason"])

        risks = {}
        for report in reports:
            rid = report["id"]
            mine = [
                {"report_id": (l["source"] if l["target"] == rid else l["target"]),
                 "similarity": l["similarity"]}
                for l in links if rid in (l["source"], l["target"])
            ]
            campaign = campaigns.get(campaign_of.get(rid))
            reasons_for_report = edge_reasons.get(rid, [])
            if campaign or reasons_for_report:
                campaign_evidence = {
                    **(campaign or {}),
                    "reasons": reasons_for_report,
                }
            else:
                campaign_evidence = None

            behaviour = detect_behaviour(report["text"])
            risk = score_report(report["url_analysis"], mine, campaign_evidence, behaviour_result=behaviour)
            risks[rid] = risk
            db.update_derived(rid, risk, campaign["id"] if campaign else None)

        for node in graph["nodes"]:
            node["risk"] = risks.get(node["id"], {"score": 0, "level": "low", "reasons": []})
        _graph_cache = graph


def get_graph() -> dict:
    with _lock:
        return _graph_cache


def ingest_report(category: str, text: str, url: Optional[str] = None,
                  created_at: Optional[str] = None, rebuild: bool = True) -> dict:
    indicators = extract_indicators(text, extra_urls=[url] if url else None)
    url_analysis = analyze_urls(indicators["urls"])
    with _lock:
        report_id = db.insert_report(category, text, indicators, url_analysis, created_at or now_iso())
        if rebuild:
            rebuild_all()
        return db.get_report(report_id)


def check_url(raw_url: str) -> Optional[dict]:
    """Used by the browser extension. Returns None if the URL cannot be read."""
    normalized = normalize_url(raw_url)
    if not normalized:
        return None
    host = url_host(normalized)
    live = analyze_url(normalized)

    shared_service = is_shared_service(host)
    matches = [
        r for r in db.list_reports()
        if any(
            (normalize_url(u) == normalized if shared_service else url_host(u) == host)
            for u in r["indicators"]["urls"]
        )
    ]
    if not matches:
        return {"url": normalized, "known": False, "score": live["score"],
                "level": level_for(live["score"]), "reasons": live["reasons"]}

    best = max(matches, key=lambda r: r["risk"]["score"])
    score = max(best["risk"]["score"], live["score"])
    reasons = [f"Reported in {len(matches)} scam report(s)"]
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
    with _lock:
        for item in items:
            ingest_report(item["category"], item["text"], item.get("url"),
                          item.get("created_at"), rebuild=False)
        rebuild_all()
    log.info("Seeded %d demo reports", len(items))
    return len(items)
