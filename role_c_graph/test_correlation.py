import json
import unittest
from copy import deepcopy
from itertools import combinations
from pathlib import Path

from role_b_detection import score_report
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
        self.assertEqual(len(self.result["campaigns"]), 3)
        for campaign in self.result["campaigns"]:
            self.assertEqual(campaign["report_ids"], self.expected["campaigns"][campaign["id"]])
            self.assertEqual(campaign["report_count"], len(campaign["report_ids"]))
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


class CampaignTests(unittest.TestCase):
    def setUp(self):
        self.reports = [
            {"id": "a", "indicators": {"phones": ["shared"]}},
            {"id": "b", "indicators": {"phones": ["shared"], "emails": ["bridge"]}},
            {"id": "c", "indicators": {"emails": ["bridge"]}},
            {"id": "d", "indicators": {"payment_ids": ["second group"]}},
            {"id": "e", "indicators": {"payment_ids": ["second group"]}},
            {"id": "isolated"},
        ]

    def test_campaign_creation(self):
        self.assertEqual(build_graph(self.reports, [])["campaigns"], [
            {"id": "c1", "label": "Suspected campaign 1",
             "report_ids": ["a", "b", "c"], "report_count": 3},
            {"id": "c2", "label": "Suspected campaign 2",
             "report_ids": ["d", "e"], "report_count": 2},
        ])

    def test_indirect_connections_create_no_extra_edges(self):
        result = build_graph(self.reports[:3], [])
        self.assertEqual(result["campaigns"][0]["report_ids"], ["a", "b", "c"])
        self.assertEqual(
            {frozenset((edge["source"], edge["target"])) for edge in result["edges"]},
            {frozenset(("a", "b")), frozenset(("b", "c"))},
        )

    def test_isolated_report_remains_a_node_outside_campaigns(self):
        result = build_graph(self.reports, [])
        self.assertIn("isolated", {node["id"] for node in result["nodes"]})
        for campaign in result["campaigns"]:
            self.assertNotIn("isolated", campaign["report_ids"])
        self.assertEqual(build_graph(self.reports[-1:], [])["campaigns"], [])

    def test_campaigns_are_deterministic_across_report_orderings(self):
        expected = build_graph(self.reports, [])["campaigns"]
        for reports in (list(reversed(self.reports)), self.reports[3:] + self.reports[:3]):
            self.assertEqual(build_graph(reports, [])["campaigns"], expected)

    def test_empty_dataset(self):
        self.assertEqual(build_graph([], []), {"nodes": [], "edges": [], "campaigns": []})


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

    def test_wording_and_malformed_similarity_input_cannot_create_an_edge(self):
        reports = [{"id": key, "text": "Complete the demo verification form."} for key in ("a", "b")]
        self.assertEqual(build_graph(reports, [])["edges"], [])
        self.assertEqual(build_graph(reports, object())["edges"], [])


class SimilarityEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.reports = [
            {"id": "a", "indicators": {"phones": ["+910000000001"]}},
            {"id": "b", "indicators": {"phones": ["+910000000001"]}},
            {"id": "c", "indicators": {"payment_ids": ["holding-desk@demo-pay.example"]}},
            {"id": "d", "indicators": {"payment_ids": ["holding-desk@demo-pay.example"]}},
            {"id": "isolated"},
        ]
        self.exact = build_graph(self.reports, [])

    def test_annotations_keep_the_exact_reason_and_accept_the_threshold(self):
        result = build_graph(self.reports, [
            {"source": "b", "target": "a", "similarity": 0.78},
        ])
        self.assertEqual(result["edges"], [
            {"source": "a", "target": "b",
             "reason": "Shared phone number +910000000001. Supporting wording similarity (score 0.78)."},
            self.exact["edges"][1],
        ])
        self.assertEqual(result["nodes"], self.exact["nodes"])
        self.assertEqual(result["campaigns"], self.exact["campaigns"])

    def test_duplicate_pairs_have_one_annotation_at_the_highest_score(self):
        links = [
            {"source": "a", "target": "b", "similarity": 0.8},
            {"source": "b", "target": "a", "similarity": 0.94},
            {"source": "a", "target": "b", "similarity": 0.94},
        ]
        result = build_graph(self.reports, links)
        self.assertEqual(result, build_graph(self.reports, links[::-1]))
        self.assertEqual(len(result["edges"]), 2)
        reason = result["edges"][0]["reason"]
        self.assertEqual(reason.count("Supporting wording similarity"), 1)
        self.assertIn("(score 0.94)", reason)

    def test_invalid_matches_leave_the_graph_unchanged(self):
        invalid = [None, {}, "invalid", {"source": "a", "target": "b"}]
        for score in (None, True, "0.99", -0.1, 0.7799, 1.01, float("nan"), float("inf")):
            invalid.append({"source": "a", "target": "b", "similarity": score})
        invalid.extend(
            {"source": source, "target": target, "similarity": 0.99}
            for source, target in (("a", "a"), ("a", "missing"), ("missing", "b"), ([], "b"), ("a", {}))
        )
        for link in invalid:
            with self.subTest(link=link):
                self.assertEqual(build_graph(self.reports, [link]), self.exact)
        self.assertEqual(build_graph(self.reports, None), self.exact)

    def test_similarity_cannot_join_campaigns_or_attach_isolates(self):
        result = build_graph(self.reports, [
            {"source": "b", "target": "c", "similarity": 1},
            {"source": "a", "target": "isolated", "similarity": 0.99},
        ])
        self.assertEqual(result, self.exact)

    def test_numeric_campaign_order_and_inputs_survive_wording_annotations(self):
        reports = [
            {"id": "r10", "indicators": {"phones": ["+910000000001"]}},
            {"id": "r2", "indicators": {"phones": ["+910000000001"]}},
            {"id": "r11", "indicators": {"phones": ["+910000000002"]}},
            {"id": "r3", "indicators": {"phones": ["+910000000002"]}},
        ]
        links = [{"source": "r10", "target": "r2", "similarity": 0.9}]
        before = deepcopy((reports, links))
        graph = build_graph(reports, links)
        self.assertEqual([c["report_ids"] for c in graph["campaigns"]], [["r2", "r10"], ["r3", "r11"]])
        self.assertEqual(graph["campaigns"], build_graph(reports[::-1], links)["campaigns"])
        self.assertEqual((reports, links), before)

    def test_similarity_explanation_does_not_add_exact_identifier_risk(self):
        exact_edge = self.exact["edges"][0]
        annotated_edge = build_graph(self.reports, [
            {"source": "a", "target": "b", "similarity": 0.91},
        ])["edges"][0]
        self.assertNotEqual(annotated_edge["reason"], exact_edge["reason"])
        self.assertEqual(score_report(None, [], annotated_edge), score_report(None, [], exact_edge))

        wording_reason = annotated_edge["reason"].removeprefix(exact_edge["reason"] + " ")
        self.assertEqual(
            score_report(None, [], {"reason": wording_reason}),
            score_report(None, [], None),
        )


if __name__ == "__main__":
    unittest.main()
