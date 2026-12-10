"""Export the fictional ScamGraph demo for the standalone visualization."""

import json
from pathlib import Path

from role_c_graph.correlation import build_graph


DIRECTORY = Path(__file__).resolve().parent
DEMO_REPORTS = DIRECTORY.parents[1] / "demo_data" / "reports.json"


def export_graph(destination):
    reports = json.loads(DEMO_REPORTS.read_text(encoding="utf-8"))
    graph = build_graph(reports, [])
    destination.write_text(
        json.dumps(graph, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    destination = DIRECTORY / "graph.json"
    export_graph(destination)
    print(f"Exported demo graph to {destination}")
