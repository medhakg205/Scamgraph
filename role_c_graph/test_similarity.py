import unittest
from copy import deepcopy
from unittest.mock import call, patch

from role_c_graph.similarity import find_graph_similarity_links, similarity_links_from_matches


class SimilarityAdapterTests(unittest.TestCase):
    def test_conversion_filters_matches_and_keeps_strongest_undirected_pair(self):
        matches = {
            "a": [
                {"report_id": "b", "similarity": 0.8},
                {"report_id": "c", "similarity": 0.78},
                {"report_id": "d", "similarity": 0.77},
                {"report_id": "a", "similarity": 0.99},
                {"report_id": "missing", "similarity": 0.99},
                {"report_id": "d", "similarity": True},
                None,
            ],
            "b": [{"report_id": "a", "similarity": 0.94}],
            "c": None,
            "missing": [{"report_id": "b", "similarity": 0.99}],
        }
        original = deepcopy(matches)
        self.assertCountEqual(similarity_links_from_matches(matches, ["a", "b", "c", "d"]), [
            {"source": "b", "target": "a", "similarity": 0.94},
            {"source": "a", "target": "c", "similarity": 0.78},
        ])
        self.assertEqual(matches, original)

    @patch("role_b_detection.analysis.find_similar")
    def test_collector_reuses_role_b_and_compares_each_pair_once(self, find_similar):
        reports = [
            {"id": "a", "text": "Interview fee"},
            {"id": "b", "text": "Registration fee"},
            {"id": "c", "text": "Verification form"},
        ]
        find_similar.side_effect = [
            [{"report_id": "b", "similarity": 0.91}],
            [{"report_id": "c", "similarity": 0.84}],
        ]
        self.assertEqual(find_graph_similarity_links(iter(reports)), [
            {"source": "a", "target": "b", "similarity": 0.91},
            {"source": "b", "target": "c", "similarity": 0.84},
        ])
        self.assertEqual(find_similar.call_args_list, [
            call(reports[0], reports[1:]),
            call(reports[1], reports[2:]),
        ])

    @patch("role_b_detection.analysis.find_similar")
    def test_collector_skips_detection_without_a_report_pair(self, find_similar):
        self.assertEqual(find_graph_similarity_links([]), [])
        self.assertEqual(find_graph_similarity_links([{"id": "a"}]), [])
        find_similar.assert_not_called()
