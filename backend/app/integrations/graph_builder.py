"""Role C threat correlation (NetworkX + campaign clustering) wired into the backend."""
import re
from collections import Counter, defaultdict

import networkx as nx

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
    base = _role_c_build_graph(reports, [])
    by_id = {r["id"]: r for r in reports}

    pair_reasons = defaultdict(list)
    for edge in base["edges"]:
        a, b = sorted((edge["source"], edge["target"]), key=id_number)
        formatted = _format_reason(edge["reason"])
        if formatted:
            for part in formatted.split("; "):
                if part not in pair_reasons[(a, b)]:
                    pair_reasons[(a, b)].append(part)

    for link in similar_links or []:
        src = link.get("source")
        dst = link.get("target")
        if src in by_id and dst in by_id and src != dst:
            key = tuple(sorted((src, dst), key=id_number))
            reason = f"Similar wording ({link['similarity']:.0%})"
            if reason not in pair_reasons[key]:
                pair_reasons[key].append(reason)

    edges = [
        {"source": a, "target": b, "reason": "; ".join(reasons), "weight": len(reasons)}
        for (a, b), reasons in pair_reasons.items()
    ]

    if not similar_links:
        campaigns = base["campaigns"]
    else:
        nx_graph = nx.Graph()
        nx_graph.add_nodes_from(by_id)
        nx_graph.add_edges_from((e["source"], e["target"]) for e in edges)
        components = sorted(
            (sorted(comp, key=id_number) for comp in nx.connected_components(nx_graph) if len(comp) >= 2),
            key=lambda ids: id_number(ids[0]),
        )
        campaigns = []
        for n, ids in enumerate(components, start=1):
            cid = f"c{n}"
            top = [c for c, _ in Counter(by_id[i]["category"] for i in ids).most_common(3)]
            campaigns.append({
                "id": cid,
                "label": f"Campaign {cid}: {', '.join(top)} ({len(ids)} reports)",
                "report_ids": ids,
                "report_count": len(ids),
            })

    # Enrich baseline Role C labels with category summary when not already formatted.
    enriched_campaigns = []
    campaign_of = {}
    for c in campaigns:
        ids = sorted(c["report_ids"], key=id_number)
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
