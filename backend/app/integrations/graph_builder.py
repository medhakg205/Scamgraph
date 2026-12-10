"""Role C threat correlation (NetworkX + campaign clustering) wired into the backend."""
import re
from collections import Counter

from app import config
from app.utils import id_number
from role_c_graph.correlation import build_graph as _role_c_build_graph

_REASON_COLON_RE = re.compile(
    r"^(Shared\s+(?:phone number|payment identifier|email address|full URL))\s+(.+?)\.?$",
    re.IGNORECASE,
)


def _format_reason(raw_reason: str) -> str:
    parts = []
    for part in raw_reason.split(". "):
        cleaned = part.strip().rstrip(".")
        if not cleaned:
            continue
        match = _REASON_COLON_RE.match(cleaned)
        parts.append(f"{match.group(1)}: {match.group(2)}" if match else cleaned)
    return "; ".join(parts)


def build_graph(reports: list, similar_links: list) -> dict:
    base = _role_c_build_graph(
        reports, similar_links, similarity_threshold=config.SIMILARITY_THRESHOLD
    )
    by_id = {r["id"]: r for r in reports}

    edges = []
    for edge in base["edges"]:
        source, target = sorted((edge["source"], edge["target"]), key=id_number)
        reasons = list(dict.fromkeys(_format_reason(edge["reason"]).split("; ")))
        edges.append({
            "source": source,
            "target": target,
            "reason": "; ".join(reasons),
            "weight": len(reasons),
        })

    # Enrich the campaign labels while keeping Role C's IDs and membership.
    enriched_campaigns = []
    campaign_of = {}
    for c in base["campaigns"]:
        ids = c["report_ids"]
        top = [cat for cat, _ in Counter(by_id[i]["category"] for i in ids if i in by_id).most_common(3)]
        label = c["label"]
        if label.startswith("Suspected campaign") and top:
            label = f"Campaign {c['id']}: {', '.join(top)} ({len(ids)} reports)"
        enriched_campaigns.append({
            "id": c["id"],
            "label": label,
            "report_ids": ids,
            "report_count": len(ids),
        })
        for rid in ids:
            campaign_of[rid] = c["id"]

    nodes = [
        {
            "id": r["id"],
            "type": "report",
            "label": f"{r['category']} · {r['id']}",
            "risk": r.get("risk"),
            "category": r["category"],
            "campaign_id": campaign_of.get(r["id"]),
        }
        for r in reports
    ]
    return {"nodes": nodes, "edges": edges, "campaigns": enriched_campaigns}
