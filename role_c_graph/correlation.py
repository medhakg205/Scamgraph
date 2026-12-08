"""Build a graph of reports connected by shared threat indicators."""

from copy import deepcopy

import networkx as nx


def build_graph(reports, similar_links):
    """Return JSON-ready report nodes, explained edges, and a campaign list.

    Similarity results are reserved for the Role B integration. Campaign
    clustering is a later task.
    """
    graph = nx.Graph()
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

    return {
        "nodes": [{"id": report_id, **data} for report_id, data in graph.nodes(data=True)],
        "edges": [],
        "campaigns": [],
    }
