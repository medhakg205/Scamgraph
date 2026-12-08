"""Build a graph of reports connected by shared threat indicators."""

from collections import defaultdict
from copy import deepcopy
from itertools import combinations

import networkx as nx


INDICATOR_LABELS = {
    "phones": "phone number",
    "payment_ids": "payment identifier",
}


def build_graph(reports, similar_links):
    """Return JSON-ready report nodes, explained edges, and a campaign list.

    Similarity results are reserved for the Role B integration. Campaign
    clustering is a later task.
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
            for value in indicators.get(kind) or []:
                if isinstance(value, str) and (value := value.strip()):
                    report_ids_by_value[value].add(report_id)

    for kind, report_ids_by_value in reports_by_indicator.items():
        for value, report_ids in sorted(report_ids_by_value.items()):
            reason = f"Shared {INDICATOR_LABELS[kind]} {value}"
            for source, target in combinations(sorted(report_ids), 2):
                graph.add_edge(source, target)
                graph.edges[source, target].setdefault("evidence", []).append(reason)

    return {
        "nodes": [{"id": report_id, **data} for report_id, data in graph.nodes(data=True)],
        "edges": [
            {"source": source, "target": target, "reason": ". ".join(data["evidence"]) + "."}
            for source, target, data in graph.edges(data=True)
        ],
        "campaigns": [],
    }
