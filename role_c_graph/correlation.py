"""Build a graph of reports connected by shared threat indicators."""

from collections import defaultdict
from copy import deepcopy
from itertools import combinations
from urllib.parse import urlsplit

import networkx as nx

from .similarity import normalize_similarity_links


INDICATOR_LABELS = {
    "phones": "phone number",
    "payment_ids": "payment identifier",
    "emails": "email address",
    "urls": "full URL",
}


def _identifies_url_resource(value):
    """Require a web URL with a path or query beyond the service hostname."""
    try:
        url = urlsplit(value)
        return bool(
            url.scheme in {"http", "https"}
            and url.hostname
            and (url.path.strip("/") or url.query)
        )
    except ValueError:
        return False


def _natural_id_key(report_id):
    """Sort IDs like 'r2' before 'r10' while remaining deterministic for arbitrary strings."""
    if isinstance(report_id, str) and report_id.startswith("r") and report_id[1:].isdigit():
        return (0, int(report_id[1:]), report_id)
    return (1, 0, str(report_id))


def build_graph(reports, similar_links, *, similarity_threshold=None):
    """Return JSON-ready report nodes, explained edges, and a campaign list.

    Valid source, target, and similarity records annotate existing edges.
    Exact shared indicators determine edges and suspected campaign membership.
    The threshold defaults to Role B's configured value.
    """
    graph = nx.Graph()
    reports_by_indicator = {kind: defaultdict(set) for kind in INDICATOR_LABELS}
    for report in reports:
        report_id = report["id"]
        if report_id in graph:
            raise ValueError(f"Duplicate report ID: {report_id}")

        graph.add_node(
            report_id,
            type="report",
            label=report.get("text") or report_id,
            risk=deepcopy(report.get("risk")),
        )

        indicators = report.get("indicators") or {}
        for kind, report_ids_by_value in reports_by_indicator.items():
            values = indicators.get(kind)
            if not isinstance(values, list):
                continue
            for value in values:
                if not isinstance(value, str):
                    continue
                value = value.strip()
                if not value or (kind == "urls" and not _identifies_url_resource(value)):
                    continue
                report_ids_by_value[value].add(report_id)

    for kind, report_ids_by_value in reports_by_indicator.items():
        for value, report_ids in sorted(report_ids_by_value.items()):
            reason = f"Shared {INDICATOR_LABELS[kind]} {value}"
            for source, target in combinations(sorted(report_ids, key=_natural_id_key), 2):
                graph.add_edge(source, target)
                graph.edges[source, target].setdefault("evidence", []).append(reason)

    for link in normalize_similarity_links(similar_links, graph, threshold=similarity_threshold):
        source, target = link["source"], link["target"]
        if graph.has_edge(source, target):
            graph.edges[source, target]["evidence"].append(
                f"Supporting wording similarity (score {link['similarity']})"
            )

    campaign_members = sorted(
        (sorted(component, key=_natural_id_key) for component in nx.connected_components(graph) if len(component) >= 2),
        key=lambda members: _natural_id_key(members[0]),
    )

    return {
        "nodes": [{"id": report_id, **data} for report_id, data in graph.nodes(data=True)],
        "edges": [
            {"source": source, "target": target, "reason": ". ".join(data["evidence"]) + "."}
            for source, target, data in graph.edges(data=True)
        ],
        "campaigns": [
            {
                "id": f"c{number}",
                "label": f"Suspected campaign {number}",
                "report_ids": members,
                "report_count": len(members),
            }
            for number, members in enumerate(campaign_members, start=1)
        ],
    }
