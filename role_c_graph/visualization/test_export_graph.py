import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from role_c_graph.correlation import build_graph
from role_c_graph.visualization.export_graph import DEMO_REPORTS, export_graph


class GraphExportTests(unittest.TestCase):
    def test_export_serializes_the_actual_demo_graph(self):
        reports = json.loads(DEMO_REPORTS.read_text(encoding="utf-8"))
        with TemporaryDirectory() as directory:
            destination = Path(directory) / "graph.json"
            export_graph(destination)
            exported = json.loads(destination.read_text(encoding="utf-8"))

        self.assertEqual(exported, build_graph(reports, []))
        self.assertEqual(len(exported["nodes"]), 26)
        self.assertEqual(len(exported["edges"]), 30)
        self.assertEqual([campaign["report_count"] for campaign in exported["campaigns"]], [7, 7, 7])
        connected = {edge[key] for edge in exported["edges"] for key in ("source", "target")}
        self.assertEqual(len({node["id"] for node in exported["nodes"]} - connected), 5)
