import json
import unittest
from copy import deepcopy
from itertools import combinations
from pathlib import Path

from role_c_graph.correlation import build_graph


DEMO_DATA = Path(__file__).resolve().parents[1] / "demo_data"


class DemoCorrelationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reports = json.loads((DEMO_DATA / "reports.json").read_text(encoding="utf-8"))
        cls.expected = json.loads(
            (DEMO_DATA / "expected_campaigns.json").read_text(encoding="utf-8")
        )
        cls.result = build_graph(cls.reports, [])
        cls.reasons_by_pair = {
            frozenset((edge["source"], edge["target"])): edge["reason"]
            for edge in cls.result["edges"]
        }

    def test_all_26_reports_become_json_ready_nodes(self):
        nodes = self.result["nodes"]
        self.assertEqual(len(nodes), 26)
        for node, report in zip(nodes, self.reports):
            self.assertEqual(node, {
                "id": report["id"], "type": "report",
                "label": report["text"], "risk": report["risk"],
            })
        self.assertEqual(self.result["campaigns"], [])
        json.dumps(self.result)

    def test_shared_phone_numbers(self):
        members = set(self.expected["campaigns"]["c1"])
        expected = {
            frozenset(pair)
            for group in [("r1", "r2", "r3", "r7"), ("r4", "r5", "r6", "r7")]
            for pair in combinations(group, 2)
        }
        self.assertEqual({pair for pair in self.reasons_by_pair if pair <= members}, expected)
        for pair in expected:
            self.assertTrue(self.reasons_by_pair[pair].startswith("Shared phone number "))

    def test_shared_payment_identifiers(self):
        members = set(self.expected["campaigns"]["c2"])
        expected = {
            frozenset(pair)
            for group in [("r8", "r9", "r10", "r14"), ("r11", "r12", "r13", "r14")]
            for pair in combinations(group, 2)
        }
        self.assertEqual({pair for pair in self.reasons_by_pair if pair <= members}, expected)
        for pair in expected:
            self.assertTrue(self.reasons_by_pair[pair].startswith("Shared payment identifier "))

    def test_mixed_indicators_link_consecutive_reports_in_chain(self):
        members = self.expected["campaigns"]["c3"]
        pairs = [frozenset(pair) for pair in zip(members, members[1:])]
        expected_reasons = [
            "Shared phone number +910000000003.",
            "Shared email address attendee-desk@demo-mail.example.",
            "Shared full URL https://form-builder.example/attendee-check.",
            "Shared payment identifier attendee-desk@demo-pay.example.",
            "Shared phone number +910000000004.",
            "Shared email address badge-desk@demo-mail.example.",
        ]
        self.assertEqual(
            {pair: reason for pair, reason in self.reasons_by_pair.items() if pair <= set(members)},
            dict(zip(pairs, expected_reasons)),
        )

    def test_unrelated_reports_are_isolated_and_edges_stay_within_fixture_groups(self):
        unrelated = set(self.expected["unrelated_report_ids"])
        groups = [set(members) for members in self.expected["campaigns"].values()]
        for pair in self.reasons_by_pair:
            self.assertTrue(pair.isdisjoint(unrelated))
            self.assertTrue(any(pair <= group for group in groups))

    def test_edges_are_unique_explained_and_have_distinct_endpoints(self):
        self.assertEqual(len(self.result["edges"]), 30)
        self.assertEqual(len(self.result["edges"]), len(self.reasons_by_pair))
        for edge in self.result["edges"]:
            self.assertEqual(edge.keys(), {"source", "target", "reason"})
            self.assertNotEqual(edge["source"], edge["target"])
            self.assertTrue(edge["reason"].startswith("Shared "))

    def test_building_and_editing_the_result_leaves_input_unchanged(self):
        reports = deepcopy(self.reports)
        result = build_graph(reports, [])
        self.assertEqual(reports, self.reports)
        result["nodes"][0]["risk"]["reasons"].append("Edited output")
        self.assertEqual(reports, self.reports)


class CorrelationInputTests(unittest.TestCase):
    def test_empty_inputs_and_missing_indicator_values(self):
        self.assertEqual(build_graph([], []), {"nodes": [], "edges": [], "campaigns": []})
        reports = [
            {"id": "a"},
            {"id": "b", "indicators": None},
            {"id": "c", "indicators": {"phones": [None, "", "  "], "emails": None}},
            {"id": "d", "indicators": {"phones": [None, "", "  "], "payment_ids": []}},
        ]
        result = build_graph(reports, [])
        self.assertEqual(len(result["nodes"]), 4)
        self.assertEqual(result["edges"], [])

    def test_shared_service_hostname_with_different_paths_cannot_connect_reports(self):
        reports = [
            {"id": key, "indicators": {"urls": [
                "shortener.example", "https://shortener.example",
                "https://form-builder.example/", f"https://form-builder.example/{key}",
            ]}}
            for key in ("a", "b")
        ]
        self.assertEqual(build_graph(reports, [])["edges"], [])

    def test_duplicate_indicators_and_multiple_matches_produce_one_edge(self):
        indicators = {
            "phones": [" +910000000001 ", "+910000000001"],
            "payment_ids": ["holding-desk@demo-pay.example"],
            "emails": ["attendee-desk@demo-mail.example"],
            "urls": ["https://form-builder.example/?form=sample"],
        }
        reports = [{"id": key, "indicators": indicators} for key in ("a", "b")]
        self.assertEqual(build_graph(reports, [])["edges"], [{
            "source": "a", "target": "b",
            "reason": (
                "Shared phone number +910000000001. "
                "Shared payment identifier holding-desk@demo-pay.example. "
                "Shared email address attendee-desk@demo-mail.example. "
                "Shared full URL https://form-builder.example/?form=sample."
            ),
        }])

    def test_wording_and_unconfirmed_similarity_cannot_create_an_edge(self):
        reports = [{"id": key, "text": "Complete the demo verification form."} for key in ("a", "b")]
        self.assertEqual(build_graph(reports, [])["edges"], [])
        self.assertEqual(build_graph(reports, object())["edges"], [])


if __name__ == "__main__":
    unittest.main()
