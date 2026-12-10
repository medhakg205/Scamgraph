"""Focused tests for the independent Role B analysis helpers."""

import json
import unittest
from unittest.mock import patch
import warnings

from role_b_detection import analysis
from role_b_detection.analysis import (
    analyze_url,
    detect_behaviour,
    find_similar,
    score_report,
)


class UrlAnalysisTests(unittest.TestCase):
    def test_normal_url_has_no_heuristic_findings(self):
        result = analyze_url("https://jobs.example.org/openings")
        self.assertEqual(result["score"], 0)
        self.assertEqual(result["level"], "low")
        self.assertIn("reputation was not checked", result["reasons"][0])

    def test_malformed_and_unsupported_urls_are_cautioned(self):
        self.assertGreater(analyze_url("https://")["score"], 0)
        unsupported = analyze_url("javascript:alert(1)")
        self.assertGreater(unsupported["score"], 0)
        self.assertTrue(any("scheme" in reason for reason in unsupported["reasons"]))

    def test_ip_and_suspicious_structure_are_detected(self):
        ip_result = analyze_url("http://192.0.2.10/login")
        self.assertTrue(any("IP address" in reason for reason in ip_result["reasons"]))
        suspicious = analyze_url("https://secure-paypal-login.example/path%2Fnext")
        self.assertTrue(any("resembles" in reason for reason in suspicious["reasons"]))
        self.assertTrue(any("percent encoding" in reason for reason in suspicious["reasons"]))

    def test_excessive_subdomains_and_exact_brand_hosts(self):
        nested = analyze_url("https://a.b.c.d.e.f.example/path")
        self.assertTrue(any("subdomains" in reason for reason in nested["reasons"]))
        ordinary = analyze_url("https://google.com/search")
        self.assertFalse(any("resembles" in reason for reason in ordinary["reasons"]))

    def test_shortener_is_a_caution_not_a_maliciousness_claim(self):
        result = analyze_url("https://bit.ly/abc123")
        self.assertEqual(result["level"], "low")
        self.assertTrue(any("destination is unverified" in reason for reason in result["reasons"]))

    def test_empty_url_and_json_serializability(self):
        self.assertEqual(analyze_url(None)["score"], 0)
        json.dumps(analyze_url("https://example.org"))


class BehaviourTests(unittest.TestCase):
    def test_ordinary_words_are_not_enough(self):
        result = detect_behaviour("Payment verification is available; please review it when convenient.")
        self.assertEqual(result["indicators"], [])
        self.assertEqual(result["score"], 0)

    def test_upfront_fee_and_urgent_payment_patterns(self):
        fee = detect_behaviour("Pay a registration fee before your internship interview.")
        self.assertIn("upfront_fee", fee["indicators"])
        urgent = detect_behaviour("Urgent: transfer the deposit within 2 hours to keep the booking.")
        self.assertIn("urgent_payment", urgent["indicators"])

    def test_otp_sensitive_information_and_coercion(self):
        result = detect_behaviour(
            "Reply with your OTP and provide your bank information, unless you pay today your account will be suspended."
        )
        self.assertIn("otp_request", result["indicators"])
        self.assertIn("credential_request", result["indicators"])
        self.assertIn("coercive_threat", result["indicators"])

    def test_sensitive_personal_information_request(self):
        result = detect_behaviour("Please upload your passport and date of birth for the application.")
        self.assertIn("sensitive_personal_data", result["indicators"])

    def test_guaranteed_offers_and_suspicious_payment_methods(self):
        result = detect_behaviour("Guaranteed jobs and rewards. Send payment using gift cards.")
        self.assertIn("guaranteed_offer", result["indicators"])
        self.assertIn("suspicious_payment_method", result["indicators"])

    def test_direct_payment_ultimatum_is_coercive(self):
        result = detect_behaviour("Pay today or your reservation will be cancelled.")
        self.assertIn("coercive_threat", result["indicators"])

    def test_empty_message(self):
        self.assertEqual(detect_behaviour("")["score"], 0)


class SimilarityTests(unittest.TestCase):
    def test_transformer_path_returns_related_and_filters_unrelated(self):
        class FakeModel:
            def encode(self, texts, normalize_embeddings):
                self.normalize_embeddings = normalize_embeddings
                return [[1.0, 0.0], [0.95, 0.05], [0.0, 1.0]]

        model = FakeModel()
        with patch.object(analysis, "_load_transformer_model", return_value=model):
            matches = find_similar(
                {"id": "a", "text": "A report about a suspicious internship fee."},
                [
                    {"id": "b", "text": "A recruiter requested an internship fee."},
                    {"id": "c", "text": "A weather report about rain."},
                ],
            )
        self.assertEqual([match["report_id"] for match in matches], ["b"])
        self.assertTrue(model.normalize_embeddings)

    def test_empty_self_duplicate_id_and_threshold_handling(self):
        with patch.object(analysis, "_load_transformer_model") as loader:
            self.assertEqual(find_similar({"id": "a", "text": " "}, []), [])
            loader.assert_not_called()
        with patch.object(analysis, "_load_transformer_model", return_value=None):
            with warnings.catch_warnings():
                warnings.simplefilter("ignore", RuntimeWarning)
                matches = find_similar(
                    {"id": "a", "text": "The same internship fee is requested."},
                    [
                        {"id": "a", "text": "The same internship fee is requested."},
                        {"id": "b", "text": "The same internship fee is requested."},
                        {"id": "b", "text": "A duplicate ID with unrelated content."},
                    ],
                )
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]["report_id"], "b")
        self.assertEqual(find_similar({"id": "a", "text": ""}, [{"id": "b", "text": ""}]), [])

    def test_unavailable_model_warns_that_fallback_is_lexical(self):
        with patch.object(analysis, "_load_transformer_model", return_value=None):
            with self.assertWarnsRegex(RuntimeWarning, "lexical-only fallback"):
                find_similar(
                    {"id": "a", "text": "A recruiter requests an internship fee."},
                    [{"id": "b", "text": "A recruiter requests an internship fee."}],
                )

    def test_threshold_validation(self):
        with self.assertRaises(ValueError):
            find_similar({"id": "a", "text": "text"}, [], threshold=1.1)

    def test_exported_threshold_configures_default_calls(self):
        class FakeModel:
            def encode(self, texts, normalize_embeddings):
                return [[1.0, 0.0], [0.6, 0.8]]

        with patch.object(analysis, "SIMILARITY_THRESHOLD", 0.5):
            with patch.object(analysis, "_load_transformer_model", return_value=FakeModel()):
                matches = find_similar(
                    {"id": "a", "text": "query"}, [{"id": "b", "text": "candidate"}]
                )
        self.assertEqual(matches, [{"report_id": "b", "similarity": 0.6}])


class RiskScoringTests(unittest.TestCase):
    def test_score_boundaries_and_result_shape(self):
        self.assertEqual(score_report({}, [], None)["level"], "low")
        self.assertEqual(score_report({}, [], None, {"score": 100})["score"], 35)
        low_boundary = score_report({"score": 100}, [], None, {"score": 25})
        self.assertEqual((low_boundary["score"], low_boundary["level"]), (39, "low"))
        suspicious_boundary = score_report({"score": 100}, [], None, {"score": 29})
        self.assertEqual((suspicious_boundary["score"], suspicious_boundary["level"]), (40, "suspicious"))
        capped = score_report(
            {"score": 100}, [{"report_id": "other", "similarity": 0.9}], None, {"score": 100}
        )
        self.assertEqual((capped["score"], capped["level"]), (69, "suspicious"))
        dangerous_boundary = score_report(
            {"score": 100}, [], {"phones": ["demo"]}, {"score": 45}
        )
        self.assertEqual((dangerous_boundary["score"], dangerous_boundary["level"]), (70, "dangerous"))

    def test_single_report_and_semantic_copies_cannot_force_dangerous(self):
        links = [{"report_id": f"copy-{index}", "similarity": 0.99} for index in range(20)]
        result = score_report({"score": 100}, links, None, {"score": 100})
        self.assertLessEqual(result["score"], 69)
        self.assertEqual(result["level"], "suspicious")

    def test_exact_phone_and_payment_evidence_are_strong_and_deduplicated(self):
        campaign = {
            "shared_indicators": {"phones": ["demo-phone", "demo-phone"], "payment_ids": ["demo-pay"]},
            "reason": "Shared phone number demo-phone. Shared payment identifier demo-pay.",
        }
        result = score_report({}, [], campaign)
        self.assertEqual(result["score"], 49)
        self.assertEqual(
            result["reasons"],
            [
                "Exact shared evidence: shared phone number across distinct reports contributed 24 points.",
                "Exact shared evidence: shared payment identifier across distinct reports contributed 25 points.",
            ],
        )

    def test_semantic_similarity_is_limited_and_duplicate_ids_do_not_stack(self):
        links = [
            {"report_id": "same", "similarity": 0.9},
            {"report_id": "same", "similarity": 0.99},
            {"report_id": "other", "similarity": 0.95},
        ]
        result = score_report({}, links, None)
        self.assertEqual(result["score"], 8)
        self.assertEqual(len(result["reasons"]), 1)

    def test_json_serializability_and_score_range(self):
        result = score_report(analyze_url("http://192.0.2.3/login"), [], None, detect_behaviour("Send your OTP now."))
        self.assertGreaterEqual(result["score"], 0)
        self.assertLessEqual(result["score"], 100)
        json.dumps(result)


if __name__ == "__main__":
    unittest.main()